import React, { useState, useEffect, useRef } from 'react';
import { Navigation } from './components/Navigation';
import { Dashboard } from './components/Dashboard';
import { CowList } from './components/CowList';
import { CowDetail } from './components/CowDetail';
import { Analytics } from './components/Analytics';
import { Settings } from './components/Settings';
import { MOCK_COWS, MOCK_CALVES } from './data/mockData';
import { DEFAULT_SETTINGS, MOCK_BULLS as INITIAL_BULLS } from './constants';
import { generateAlerts, calculateExpectedCalvingDate, addDays, formatDate } from './utils/breedingService';
import { Cow, BreedingEvent, EventType, BreedingStatus, GeneralEvent, FarmerProfile, Calf } from './types';
import { XP_TABLE, calculateLevelInfo, getFarmerTitle, checkNewBadges, getLevelReward } from './utils/gamificationService';
import { Trophy, Gift, Wifi, WifiOff } from 'lucide-react';
import { initFirebase, saveToRemote, subscribeToRemote } from './utils/firebaseService';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem('wagyu_settings');
    return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
  });

  const [cows, setCows] = useState<Cow[]>(() => {
    const saved = localStorage.getItem('wagyu_cows');
    return saved ? JSON.parse(saved) : MOCK_COWS;
  });
  const [calves, setCalves] = useState<Calf[]>(() => {
    const saved = localStorage.getItem('wagyu_calves');
    return saved ? JSON.parse(saved) : MOCK_CALVES;
  });
  const [selectedCowId, setSelectedCowId] = useState<string | null>(null);
  
  // New States for Bull List and General Calendar Events
  const [bullList, setBullList] = useState<string[]>(INITIAL_BULLS);
  
  // Persistence for General Events
  const [generalEvents, setGeneralEvents] = useState<GeneralEvent[]>(() => {
      const saved = localStorage.getItem('wagyu_general_events');
      return saved ? JSON.parse(saved) : [];
  });

  // Gamification State
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile>(() => {
      const saved = localStorage.getItem('wagyu_profile');
      return saved ? JSON.parse(saved) : {
        level: 1,
        xp: 0,
        nextLevelXp: 200,
        title: '見習い牛飼い',
        unlockedBadges: []
      };
  });

  const [showLevelUp, setShowLevelUp] = useState<{show: boolean, oldLevel: number, newLevel: number}>({show: false, oldLevel: 1, newLevel: 1});
  const [showXpGain, setShowXpGain] = useState<{show: boolean, amount: number}>({show: false, amount: 0});

  // Confetti effect state
  const [showConfetti, setShowConfetti] = useState(false);

  // Sync State
  const isRemoteUpdate = useRef(false);
  const [syncStatus, setSyncStatus] = useState<'OFFLINE' | 'ONLINE'>('OFFLINE');

  // Initialize Firebase if settings exist
  useEffect(() => {
      if (settings.sync?.enabled && settings.sync?.firebaseConfigString) {
          const success = initFirebase(settings.sync.firebaseConfigString);
          if (success) {
              setSyncStatus('ONLINE');
              
              // Subscribe to remote changes
              // Cows
              subscribeToRemote(settings.sync.familyId, 'cows', (val) => {
                  if (val) {
                      isRemoteUpdate.current = true;
                      setCows(val);
                  }
              });
              // Calves
              subscribeToRemote(settings.sync.familyId, 'calves', (val) => {
                  if (val) {
                      isRemoteUpdate.current = true;
                      setCalves(val);
                  }
              });
               // General Events
              subscribeToRemote(settings.sync.familyId, 'events', (val) => {
                  if (val) {
                      isRemoteUpdate.current = true;
                      setGeneralEvents(val);
                  }
              });
          }
      }
  }, [settings.sync?.enabled]);

  // Persistence Effects (Local & Remote)
  useEffect(() => { 
      localStorage.setItem('wagyu_cows', JSON.stringify(cows));
      if (settings.sync?.enabled && !isRemoteUpdate.current && syncStatus === 'ONLINE') {
          saveToRemote(settings.sync.familyId, 'cows', cows);
      }
      isRemoteUpdate.current = false; // Reset flag
  }, [cows]);

  useEffect(() => { 
      localStorage.setItem('wagyu_calves', JSON.stringify(calves));
      if (settings.sync?.enabled && !isRemoteUpdate.current && syncStatus === 'ONLINE') {
          saveToRemote(settings.sync.familyId, 'calves', calves);
      }
      isRemoteUpdate.current = false;
  }, [calves]);

  useEffect(() => { 
      localStorage.setItem('wagyu_general_events', JSON.stringify(generalEvents)); 
       if (settings.sync?.enabled && !isRemoteUpdate.current && syncStatus === 'ONLINE') {
          saveToRemote(settings.sync.familyId, 'events', generalEvents);
      }
      isRemoteUpdate.current = false;
  }, [generalEvents]);

  useEffect(() => { localStorage.setItem('wagyu_profile', JSON.stringify(farmerProfile)); }, [farmerProfile]);
  useEffect(() => { localStorage.setItem('wagyu_settings', JSON.stringify(settings)); }, [settings]);


  // Derived Alerts
  const alerts = generateAlerts(cows, settings);

  const handleCowClick = (cowId: string) => {
    setSelectedCowId(cowId);
  };

  const handleBack = () => {
    setSelectedCowId(null);
  };

  // Delete Cow Logic
  const handleDeleteCow = (cowId: string) => {
      // Remove cow
      setCows(prev => prev.filter(c => c.id !== cowId));
      // Remove related calves (Cascading delete)
      setCalves(prev => prev.filter(c => c.motherId !== cowId));
      // Go back to list
      setSelectedCowId(null);
  };

  // Update Cow Logic
  const handleUpdateCow = (updatedCow: Cow) => {
      setCows(prev => prev.map(c => c.id === updatedCow.id ? updatedCow : c));
  };

  // --- Calf Management Handlers ---
  const handleAddCalf = (newCalf: Calf) => {
      setCalves(prev => [...prev, newCalf]);
      handleGainXp(XP_TABLE[EventType.CALVING] || 50);
  };

  const handleUpdateCalf = (updatedCalf: Calf) => {
      setCalves(prev => prev.map(c => c.id === updatedCalf.id ? updatedCalf : c));
  };

  const handleDeleteCalf = (calfId: string) => {
      setCalves(prev => prev.filter(c => c.id !== calfId));
  };

  const handleResetSalesData = () => {
      // Clears sales data but keeps the calves
      setCalves(prev => prev.map(c => ({
          ...c,
          price: undefined,
          weight: undefined,
          grade: undefined,
          auctionDate: undefined
      })));
  };
  // --------------------------------

  const handleAddGeneralEvent = (event: Omit<GeneralEvent, 'id'>) => {
      setGeneralEvents(prev => [...prev, { ...event, id: Date.now().toString() }]);
      handleGainXp(XP_TABLE.NOTE || 10);
  };

  // Logic to add XP and check level
  const handleGainXp = (amount: number) => {
      // 1. Show floating XP
      setShowXpGain({show: true, amount});
      setTimeout(() => setShowXpGain({show: false, amount: 0}), 2000);

      setFarmerProfile(prev => {
          const newTotalXp = prev.xp + amount;
          const { level, nextLevelXp } = calculateLevelInfo(newTotalXp);
          
          if (level > prev.level) {
              // Level Up!
              setTimeout(() => {
                  setShowLevelUp({show: true, oldLevel: prev.level, newLevel: level});
                  setShowConfetti(true);
                  setTimeout(() => setShowConfetti(false), 4000);
              }, 500);
          }
          
          return {
              ...prev,
              xp: newTotalXp,
              level,
              nextLevelXp,
              title: getFarmerTitle(level)
          };
      });
  };

  // Check achievements whenever data changes
  useEffect(() => {
     // Flatten all events
     const allEvents = cows.flatMap(c => c.events);
     const newBadges = checkNewBadges(farmerProfile.unlockedBadges, cows, calves, allEvents);
     
     if (newBadges.length > 0) {
         setFarmerProfile(prev => ({
             ...prev,
             unlockedBadges: [...prev.unlockedBadges, ...newBadges.map(b => b.id)]
         }));
         // Could trigger a badge unlock modal here
         // alert(`新しいバッジを獲得しました: ${newBadges[0].name}`);
         setShowConfetti(true);
         setTimeout(() => setShowConfetti(false), 3000);
     }
  }, [cows, calves]);

  const handleAddEvent = (cowId: string, event: Partial<BreedingEvent>) => {
    // XP Logic
    const xpAmount = XP_TABLE[event.type as EventType] || 10;
    handleGainXp(xpAmount);

    // If it's a calving event, we should technically add a calf too, 
    // but the CowDetail modal handles that via handleAddCalf if using the specialized form.
    // For consistency, we mainly update cow status here.

    // Optimistic update
    setCows(prev => prev.map(cow => {
        if (cow.id !== cowId) return cow;

        const newEvents = [...cow.events, { ...event, id: Date.now().toString() } as BreedingEvent];
        let newStatus = cow.status;
        let newLastInsem = cow.lastInseminationDate;
        let newLastCalving = cow.lastCalvingDate;
        let newExpCalving = cow.expectedCalvingDate;

        if (event.type === EventType.INSEMINATION && event.date) {
            newStatus = BreedingStatus.INSEMINATED;
            newLastInsem = event.date;
            newExpCalving = calculateExpectedCalvingDate(event.date);
            
            setShowConfetti(true);
            setTimeout(() => setShowConfetti(false), 2000);
        } else if (event.type === EventType.CALVING && event.date) {
            newStatus = BreedingStatus.RECOVERY; 
            newLastCalving = event.date;
            newExpCalving = undefined; 
            
            setShowConfetti(true);
            setTimeout(() => setShowConfetti(false), 2000);
        }

        return {
            ...cow,
            events: newEvents,
            status: newStatus,
            lastInseminationDate: newLastInsem,
            lastCalvingDate: newLastCalving,
            expectedCalvingDate: newExpCalving
        };
    }));
  };

  // View Routing Logic
  let content;
  if (selectedCowId) {
    const cow = cows.find(c => c.id === selectedCowId);
    if (cow) {
        content = (
            <CowDetail 
                cow={cow}
                allCows={cows}
                calves={calves.filter(c => c.motherId === cow.id)}
                onBack={handleBack} 
                onAddEvent={handleAddEvent}
                bullList={bullList}
                onUpdateBullList={setBullList}
                onDelete={handleDeleteCow}
                onUpdate={handleUpdateCow}
                onAddCalf={handleAddCalf}
                onUpdateCalf={handleUpdateCalf}
                onDeleteCalf={handleDeleteCalf}
            />
        );
    } else {
        setSelectedCowId(null);
    }
  } else {
    switch (activeTab) {
      case 'dashboard':
        content = (
            <Dashboard 
                cows={cows} 
                alerts={alerts} 
                onCowClick={handleCowClick}
                generalEvents={generalEvents}
                onAddGeneralEvent={handleAddGeneralEvent}
                farmerProfile={farmerProfile}
            />
        );
        break;
      case 'list':
        content = <CowList cows={cows} onCowClick={handleCowClick} />;
        break;
      case 'analytics':
        content = (
            <Analytics 
                cows={cows} 
                calves={calves} 
                onResetData={handleResetSalesData}
            />
        );
        break;
      case 'settings':
        content = (
            <Settings 
                settings={settings} 
                onSave={setSettings}
                cows={cows}
                onImportCows={setCows}
            />
        );
        break;
      default:
        content = (
            <Dashboard 
                cows={cows} 
                alerts={alerts} 
                onCowClick={handleCowClick}
                generalEvents={generalEvents}
                onAddGeneralEvent={handleAddGeneralEvent}
                farmerProfile={farmerProfile}
            />
        );
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans max-w-md mx-auto relative shadow-2xl overflow-hidden">
        {/* Sync Indicator */}
        {settings.sync?.enabled && (
             <div className={`absolute top-0 right-0 p-2 z-50 ${syncStatus === 'ONLINE' ? 'text-green-500' : 'text-gray-400'}`}>
                 {syncStatus === 'ONLINE' ? <Wifi size={16} /> : <WifiOff size={16} />}
             </div>
        )}

        {/* Confetti Overlay */}
        {showConfetti && (
            <div className="absolute inset-0 z-50 pointer-events-none flex items-start justify-center overflow-hidden">
                <div className="w-full h-full animate-pop flex items-center justify-center">
                    <span className="text-6xl">🎉</span>
                </div>
            </div>
        )}

        {/* XP Gain Floating Text */}
        {showXpGain.show && (
            <div className="absolute top-20 right-4 z-50 animate-bounce">
                <div className="bg-yellow-400 text-white font-bold px-4 py-2 rounded-full shadow-lg">
                    +{showXpGain.amount} XP
                </div>
            </div>
        )}

        {/* Level Up Modal */}
        {showLevelUp.show && (
            <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 animate-fade-in">
                <div className="bg-white rounded-2xl p-8 text-center max-w-sm w-full shadow-2xl transform scale-100">
                     <div className="text-yellow-500 mb-4 flex justify-center">
                         <Trophy size={64} />
                     </div>
                     <h2 className="text-2xl font-black text-gray-900 mb-2">LEVEL UP!</h2>
                     <div className="flex items-center justify-center gap-4 text-xl font-bold mb-4">
                         <span className="text-gray-400">{showLevelUp.oldLevel}</span>
                         <span className="text-gray-300">→</span>
                         <span className="text-wagyu-600 text-3xl">{showLevelUp.newLevel}</span>
                     </div>
                     
                     <div className="mb-6">
                        <p className="text-gray-600 mb-2">新しい称号を獲得しました:</p>
                        <div className="font-bold text-lg text-wagyu-700 mb-4">{getFarmerTitle(showLevelUp.newLevel)}</div>
                        
                        {/* Reward Suggestion */}
                        <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-200">
                            <div className="text-xs font-bold text-yellow-800 uppercase mb-1">自分へのご褒美（自腹）</div>
                            <div className="text-lg font-bold text-gray-800 flex items-center justify-center gap-2">
                                <Gift size={20} className="text-pink-500" />
                                {getLevelReward(showLevelUp.newLevel)}
                            </div>
                        </div>
                     </div>

                     <button 
                        onClick={() => setShowLevelUp({ ...showLevelUp, show: false})}
                        className="w-full bg-wagyu-600 text-white font-bold py-3 rounded-xl shadow-lg active:scale-95 transition-transform"
                     >
                         最高！
                     </button>
                </div>
            </div>
        )}

        {/* Main Content Area */}
        <main className="h-screen overflow-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto relative scroll-smooth">
                {content}
            </div>
        </main>

        {/* Navigation (Only show if not in detail view) */}
        {!selectedCowId && (
            <Navigation currentTab={activeTab} onTabChange={setActiveTab} />
        )}
    </div>
  );
}