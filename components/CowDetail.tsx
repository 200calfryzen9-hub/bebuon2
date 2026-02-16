import React, { useState } from 'react';
import { Cow, BreedingStatus, EventType, Calf, BreedingEvent } from '../types';
import { ArrowLeft, Syringe, Baby, Activity, TrendingUp, History, Star, Pill, Plus, X, Trash2, Zap, Trophy, AlertTriangle, GitFork, Calendar, LucideIcon, Pencil, Save, Dna, ShoppingBag } from 'lucide-react';
import { GESTATION_DAYS } from '../constants';
import { addDays, formatDate, formatDateJP, daysBetween, parseDate } from '../utils/breedingService';
import { calculateCowRank } from '../utils/gamificationService';

interface CowDetailProps {
  cow: Cow;
  allCows: Cow[]; // Needed for lineage
  calves: Calf[];
  onBack: () => void;
  onAddEvent: (cowId: string, event: Partial<BreedingEvent>) => void;
  bullList: string[];
  onUpdateBullList: (newList: string[]) => void;
  onDelete: (cowId: string) => void;
  onUpdate: (cow: Cow) => void;
  onAddCalf: (calf: Calf) => void;
  onUpdateCalf: (calf: Calf) => void;
  onDeleteCalf: (calfId: string) => void;
}

type TabId = 'ACTION' | 'STATS' | 'HISTORY';

export const CowDetail: React.FC<CowDetailProps> = ({ 
    cow, allCows, calves, onBack, onAddEvent, bullList, onUpdateBullList, 
    onDelete, onUpdate, onAddCalf, onUpdateCalf, onDeleteCalf 
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('ACTION');
  
  // Modals state
  const [showInseminationModal, setShowInseminationModal] = useState(false);
  const [showCalvingModal, setShowCalvingModal] = useState(false);
  const [showCidrModal, setShowCidrModal] = useState(false);
  const [showPgModal, setShowPgModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCalfModal, setShowCalfModal] = useState(false); // New Calf or Edit Calf
  
  // Delete Confirmation State
  const [deleteStep, setDeleteStep] = useState(0); 

  // Edit Cow Form State
  const [editFormData, setEditFormData] = useState({
      name: cow.name,
      earTag: cow.earTag,
      birthDate: cow.birthDate,
      fatherName: cow.fatherName,
      motherFatherName: cow.motherFatherName,
      motherId: cow.motherId || ''
  });

  // Calf Management State
  const [selectedCalf, setSelectedCalf] = useState<Calf | null>(null); // If null, adding new
  const [calfForm, setCalfForm] = useState<{
      earTag: string, 
      birthDate: string, 
      sex: 'MALE' | 'FEMALE', 
      price: string, 
      weight: string, 
      grade: string,
      auctionDate: string
  }>({
      earTag: '', 
      birthDate: new Date().toISOString().split('T')[0], 
      sex: 'MALE', 
      price: '', 
      weight: '', 
      grade: '',
      auctionDate: ''
  });

  // Form states (Event Recording)
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Insemination Form
  const [insemDate, setInsemDate] = useState(todayStr);
  const [selectedBull, setSelectedBull] = useState(''); 
  const [isManagingBulls, setIsManagingBulls] = useState(false);

  // Calving Form
  const [calvingDate, setCalvingDate] = useState(todayStr);
  const [calfSex, setCalfSex] = useState<'MALE'|'FEMALE'>('MALE');
  const [calvingDifficulty, setCalvingDifficulty] = useState('正常');

  // CIDR Form
  const [cidrDate, setCidrDate] = useState(todayStr);
  const [cidrRemovalDate, setCidrRemovalDate] = useState(formatDate(addDays(new Date(), 9))); 

  // PG Form
  const [pgDate, setPgDate] = useState(todayStr);

  // Lineage Lookup
  const mother = allCows.find(c => c.id === cow.motherId);
  const grandMother = mother ? allCows.find(c => c.id === mother.motherId) : null;

  // Bull List Management
  const handleAddBullToList = () => {
    if (selectedBull && !bullList.includes(selectedBull)) {
      onUpdateBullList([...bullList, selectedBull]);
    }
  };

  const handleDeleteBullFromList = (bull: string) => {
    onUpdateBullList(bullList.filter(b => b !== bull));
  };

  const handleInseminate = () => {
    if (!selectedBull) return;
    onAddEvent(cow.id, {
        type: EventType.INSEMINATION,
        date: insemDate,
        details: `種雄牛: ${selectedBull}`,
        relatedId: selectedBull
    });
    setShowInseminationModal(false);
    setSelectedBull('');
  };

  const handleCalving = () => {
      onAddEvent(cow.id, {
          type: EventType.CALVING,
          date: calvingDate,
          details: `産子: ${calfSex === 'MALE' ? 'オス' : 'メス'}, 状態: ${calvingDifficulty}`,
          metadata: { difficulty: calvingDifficulty, calfSex }
      });
      
      // Auto-create calf record on calving event
      const newCalf: Calf = {
          id: Date.now().toString(),
          motherId: cow.id,
          birthDate: calvingDate,
          sex: calfSex,
          earTag: '', // To be filled later
      };
      onAddCalf(newCalf);

      setShowCalvingModal(false);
  };

  const handleCidrInsert = () => {
      onAddEvent(cow.id, {
          type: EventType.CIDR_INSERTION,
          date: cidrDate,
          details: `トンボ挿入 (抜去予定: ${formatDateJP(cidrRemovalDate, 'short')})`,
          metadata: { plannedRemovalDate: cidrRemovalDate }
      });
      setShowCidrModal(false);
  };

  const handlePgInjection = () => {
      onAddEvent(cow.id, {
          type: EventType.PG_INJECTION,
          date: pgDate,
          details: `PG注射`,
      });
      setShowPgModal(false);
  };

  const handleEditSave = () => {
      onUpdate({
          ...cow,
          name: editFormData.name,
          earTag: editFormData.earTag,
          birthDate: editFormData.birthDate,
          fatherName: editFormData.fatherName,
          motherFatherName: editFormData.motherFatherName,
          motherId: editFormData.motherId || undefined
      });
      setShowEditModal(false);
  };

  const openCalfModal = (calf?: Calf) => {
      if (calf) {
          setSelectedCalf(calf);
          setCalfForm({
              earTag: calf.earTag || '',
              birthDate: calf.birthDate,
              sex: calf.sex,
              price: calf.price ? calf.price.toString() : '',
              weight: calf.weight ? calf.weight.toString() : '',
              grade: calf.grade || '',
              auctionDate: calf.auctionDate || ''
          });
      } else {
          setSelectedCalf(null);
          setCalfForm({
              earTag: '',
              birthDate: todayStr,
              sex: 'MALE',
              price: '',
              weight: '',
              grade: '',
              auctionDate: ''
          });
      }
      setShowCalfModal(true);
  };

  const handleSaveCalf = () => {
      const calfData: Calf = {
          id: selectedCalf ? selectedCalf.id : Date.now().toString(),
          motherId: cow.id,
          earTag: calfForm.earTag,
          birthDate: calfForm.birthDate,
          sex: calfForm.sex,
          price: calfForm.price ? Number(calfForm.price) : undefined,
          weight: calfForm.weight ? Number(calfForm.weight) : undefined,
          grade: calfForm.grade,
          auctionDate: calfForm.auctionDate || undefined
      };

      if (selectedCalf) {
          onUpdateCalf(calfData);
      } else {
          onAddCalf(calfData);
      }
      setShowCalfModal(false);
  };

  const handleDeleteCalfWrapper = () => {
      if(selectedCalf && window.confirm('この子牛データを削除しますか？')) {
          onDeleteCalf(selectedCalf.id);
          setShowCalfModal(false);
      }
  };

  const getStatusColor = (status: BreedingStatus) => {
    switch (status) {
      case BreedingStatus.EMPTY: return 'text-red-600 bg-red-50 border-red-200';
      case BreedingStatus.PREGNANT: return 'text-green-600 bg-green-50 border-green-200';
      case BreedingStatus.CALVING_SOON: return 'text-purple-600 bg-purple-50 border-purple-200';
      case BreedingStatus.INSEMINATED: return 'text-blue-600 bg-blue-50 border-blue-200';
      case BreedingStatus.RECOVERY: return 'text-gray-600 bg-gray-50 border-gray-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusText = (status: BreedingStatus) => {
      switch (status) {
          case BreedingStatus.EMPTY: return '空胎 (要種付)';
          case BreedingStatus.PREGNANT: return '妊娠中';
          case BreedingStatus.CALVING_SOON: return '分娩間近';
          case BreedingStatus.INSEMINATED: return '種付済 (鑑定待)';
          case BreedingStatus.RECOVERY: return '分娩後休養';
          default: return '---';
      }
  };

  const cowRank = calculateCowRank(cow, calves);
  
  // Calculate age in days at auction
  const auctionAgeDays = (calfForm.auctionDate && calfForm.birthDate) 
      ? daysBetween(parseDate(calfForm.auctionDate), parseDate(calfForm.birthDate))
      : null;

  // Define tabs with strict typing
  const tabs: { id: TabId; icon: LucideIcon; label: string }[] = [
    { id: 'ACTION', icon: Activity, label: '管理' },
    { id: 'STATS', icon: TrendingUp, label: '成績・血統' },
    { id: 'HISTORY', icon: History, label: '履歴' },
  ];

  // --- Sub-Components for Tabs ---

  const ActionTab = () => (
    <div className="space-y-4 p-4">
      {/* Quick Status Card */}
      <div className={`p-4 rounded-xl border-2 flex items-center justify-between ${getStatusColor(cow.status)}`}>
        <div>
            <div className="text-xs font-bold uppercase opacity-70">現在の状態</div>
            <div className="text-xl font-bold">
                {getStatusText(cow.status)}
            </div>
        </div>
        <Activity size={32} className="opacity-50" />
      </div>
      
      {/* Important Info Strip (Added Pedigree) */}
      <div className="bg-white rounded-lg border border-gray-200 p-3 text-sm shadow-sm space-y-3">
          <div className="flex justify-between items-center border-b border-gray-100 pb-2">
              <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-wagyu-600" />
                  <span className="text-gray-500">生年月日</span>
              </div>
              <span className="font-bold text-gray-800">{formatDateJP(cow.birthDate)}</span>
          </div>
          <div className="flex items-start gap-2">
              <Dna size={16} className="text-wagyu-600 mt-1" />
              <div className="flex-1 grid grid-cols-2 gap-4">
                  <div>
                      <span className="text-[10px] text-gray-400 block mb-0.5">父</span>
                      <span className="font-bold text-gray-800 block text-base">{cow.fatherName || '---'}</span>
                  </div>
                   <div>
                      <span className="text-[10px] text-gray-400 block mb-0.5">母の父</span>
                      <span className="font-bold text-gray-800 block text-base">{cow.motherFatherName || '---'}</span>
                  </div>
              </div>
          </div>
      </div>

      {/* Action Buttons: 2x2 Grid */}
      <div className="grid grid-cols-2 gap-3">
        <button 
            onClick={() => {
                setInsemDate(todayStr);
                setShowInseminationModal(true);
            }}
            className="flex flex-col items-center justify-center p-4 bg-blue-600 text-white rounded-xl shadow-lg active:bg-blue-700 transition-colors"
        >
            <Syringe size={28} className="mb-2" />
            <span className="font-bold">種付け</span>
        </button>
        <button 
            onClick={() => {
                setCalvingDate(todayStr);
                setShowCalvingModal(true);
            }}
            className="flex flex-col items-center justify-center p-4 bg-pink-500 text-white rounded-xl shadow-lg active:bg-pink-600 transition-colors"
        >
            <Baby size={28} className="mb-2" />
            <span className="font-bold">分娩</span>
        </button>
        <button 
            onClick={() => {
                setCidrDate(todayStr);
                setCidrRemovalDate(formatDate(addDays(new Date(), 9)));
                setShowCidrModal(true);
            }}
            className="flex flex-col items-center justify-center p-4 bg-purple-500 text-white rounded-xl shadow-lg active:bg-purple-600 transition-colors"
        >
            <Pill size={28} className="mb-2" />
            <span className="font-bold">トンボ (CIDR)</span>
        </button>
        <button 
            onClick={() => {
                setPgDate(todayStr);
                setShowPgModal(true);
            }}
            className="flex flex-col items-center justify-center p-4 bg-orange-500 text-white rounded-xl shadow-lg active:bg-orange-600 transition-colors"
        >
            <Zap size={28} className="mb-2" />
            <span className="font-bold">PG注射</span>
        </button>
      </div>
      
      {/* Info Cards */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 space-y-2">
          <div className="flex justify-between py-2 border-b border-gray-100">
              <span className="text-gray-500">最終分娩日</span>
              <span className="font-medium">{formatDateJP(cow.lastCalvingDate || '')}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-gray-100">
              <span className="text-gray-500">最終種付日</span>
              <span className="font-medium">{formatDateJP(cow.lastInseminationDate || '')}</span>
          </div>
          <div className="flex justify-between py-2">
              <span className="text-gray-500">分娩予定日</span>
              <span className="font-bold text-wagyu-700">{formatDateJP(cow.expectedCalvingDate || '')}</span>
          </div>
      </div>
    </div>
  );

  const StatsTab = () => {
    const avgPrice = calves.length 
        ? Math.round(calves.reduce((sum, c) => sum + (c.price || 0), 0) / calves.length)
        : 0;

    return (
        <div className="p-4 space-y-4">
             {/* Rank Card */}
             <div className="bg-gradient-to-r from-gray-900 to-gray-800 p-6 rounded-xl text-white shadow-lg relative overflow-hidden">
                <div className="absolute right-0 top-0 opacity-10">
                    <Trophy size={120} />
                </div>
                <div className="relative z-10">
                    <div className="text-sm opacity-70 mb-1">母牛ランク</div>
                    <div className="flex items-baseline gap-2">
                        <div className={`text-5xl font-black italic 
                            ${cowRank === 'S' ? 'text-yellow-400' : 
                              cowRank === 'A' ? 'text-red-400' : 
                              cowRank === 'B' ? 'text-blue-400' : 'text-gray-400'}
                        `}>
                            {cowRank}
                        </div>
                        <span className="text-sm opacity-50">ランク</span>
                    </div>
                </div>
             </div>

            <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                    <div className="text-xs text-gray-500 mb-1">産子平均価格</div>
                    <div className="text-xl font-bold text-gray-900">
                        {avgPrice > 0 ? `¥${(avgPrice/10000).toFixed(0)}万` : '---'}
                    </div>
                </div>
                 <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                    <div className="text-xs text-gray-500 mb-1">分娩回数</div>
                    <div className="text-xl font-bold text-gray-900">{calves.length}回</div>
                </div>
            </div>

            {/* Maternal Lineage (Family Tree) */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <h3 className="font-bold text-gray-700 mb-4 flex items-center">
                    <GitFork className="mr-2" size={18} />
                    母系家系図 (改良の系譜)
                </h3>
                
                <div className="space-y-4 relative pl-2">
                    {/* Grand Mother */}
                    <div className="relative pl-6">
                        <div className="absolute left-0 top-2 w-4 h-4 rounded-full border-2 border-gray-300 bg-gray-100 z-10"></div>
                        <div className="absolute left-2 top-6 bottom-0 w-0.5 bg-gray-200 h-full"></div>
                        <div className="text-xs text-gray-400 mb-1">祖母牛 (母の母)</div>
                        {grandMother ? (
                            <div className="bg-gray-50 p-2 rounded border border-gray-200">
                                <div className="font-bold text-gray-700">{grandMother.name}</div>
                                <div className="text-xs text-gray-500">父: {grandMother.fatherName}</div>
                            </div>
                        ) : (
                            <div className="text-sm text-gray-400 italic">データなし</div>
                        )}
                    </div>

                    {/* Mother */}
                    <div className="relative pl-6">
                         <div className="absolute left-0 top-2 w-4 h-4 rounded-full border-2 border-gray-300 bg-gray-100 z-10"></div>
                         <div className="absolute left-2 top-0 bottom-0 w-0.5 bg-gray-200 -mt-4 h-full"></div>
                         <div className="text-xs text-gray-400 mb-1">母牛</div>
                         {mother ? (
                            <div className="bg-gray-50 p-2 rounded border border-gray-200">
                                <div className="font-bold text-gray-700">{mother.name}</div>
                                <div className="text-xs text-gray-500">父: {mother.fatherName}</div>
                            </div>
                         ) : (
                             <div className="text-sm text-gray-400 italic">データなし</div>
                         )}
                    </div>

                    {/* Self */}
                    <div className="relative pl-6">
                        <div className="absolute left-0 top-2 w-4 h-4 rounded-full border-2 border-wagyu-500 bg-wagyu-100 z-10"></div>
                        <div className="absolute left-2 top-0 h-4 w-0.5 bg-gray-200 -mt-4"></div>
                        <div className="text-xs text-wagyu-600 font-bold mb-1">本牛</div>
                        <div className="bg-wagyu-50 p-3 rounded border border-wagyu-200 shadow-sm">
                            <div className="font-bold text-gray-900 text-lg">{cow.name}</div>
                            <div className="flex gap-2 text-sm mt-1">
                                <span className="bg-white px-2 py-0.5 rounded border border-gray-200">父: {cow.fatherName}</span>
                                <span className="bg-white px-2 py-0.5 rounded border border-gray-200">母父: {cow.motherFatherName}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex justify-between items-center mt-6 mb-2">
                <h3 className="font-bold text-gray-700">産子リスト (クリックで編集・せり登録)</h3>
                <button onClick={() => openCalfModal()} className="text-xs bg-wagyu-100 text-wagyu-700 px-2 py-1 rounded flex items-center">
                    <Plus size={12} className="mr-1"/> 追加
                </button>
            </div>
            <div className="space-y-2">
                {calves.map(calf => (
                    <div 
                        key={calf.id} 
                        onClick={() => openCalfModal(calf)}
                        className="bg-white p-3 rounded-lg border border-gray-100 flex justify-between items-center hover:bg-gray-50 active:bg-gray-100 cursor-pointer"
                    >
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-bold">{formatDateJP(calf.birthDate, 'short')}</span>
                                <span className="text-xs bg-gray-100 px-1 rounded border border-gray-200 text-gray-600">
                                    {calf.earTag || 'ID未登録'}
                                </span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                                {calf.sex === 'MALE' ? '去勢' : '雌'} | {calf.grade || '-'}
                                {calf.auctionDate && ` | ${daysBetween(parseDate(calf.auctionDate), parseDate(calf.birthDate))}日齢`}
                            </div>
                        </div>
                        <div className="text-right">
                             {calf.price ? (
                                <div className="font-bold text-wagyu-700">¥{calf.price.toLocaleString()}</div>
                             ) : (
                                <div className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded">せり未登録</div>
                             )}
                        </div>
                    </div>
                ))}
                {calves.length === 0 && <div className="text-center text-gray-400 py-4">データなし</div>}
            </div>
        </div>
    );
  };

  const HistoryTab = () => (
      <div className="p-4">
          <div className="relative border-l-2 border-gray-200 ml-3 space-y-6">
              {[...cow.events].reverse().map((event, idx) => (
                  <div key={idx} className="mb-6 ml-6 relative">
                      <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-white border-2 border-gray-300"></span>
                      <div className="text-sm text-gray-500 mb-1">{formatDateJP(event.date)}</div>
                      <div className="font-bold text-gray-800">
                          {event.type === EventType.INSEMINATION ? '人工授精' : 
                           event.type === EventType.CIDR_INSERTION ? 'トンボ挿入' :
                           event.type === EventType.CIDR_REMOVAL ? 'トンボ除去' :
                           event.type === EventType.PG_INJECTION ? 'PG注射' :
                           event.type === EventType.CALVING ? '分娩' : event.type}
                      </div>
                      <div className="text-sm text-gray-600 bg-gray-50 p-2 rounded mt-1">
                          {event.details}
                      </div>
                  </div>
              ))}
               {cow.lastInseminationDate && (
                   <div className="mb-6 ml-6 relative">
                      <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-blue-100 border-2 border-blue-500"></span>
                      <div className="text-sm text-gray-500 mb-1">{formatDateJP(cow.lastInseminationDate)}</div>
                      <div className="font-bold text-gray-800">人工授精 (自動記録)</div>
                  </div>
               )}
                {cow.lastCalvingDate && (
                   <div className="mb-6 ml-6 relative">
                      <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-pink-100 border-2 border-pink-500"></span>
                      <div className="text-sm text-gray-500 mb-1">{formatDateJP(cow.lastCalvingDate)}</div>
                      <div className="font-bold text-gray-800">分娩 (自動記録)</div>
                  </div>
               )}
          </div>
      </div>
  );

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white px-4 py-3 shadow-sm flex items-center justify-between gap-4 z-10 sticky top-0">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 -ml-2 text-gray-600 active:bg-gray-100 rounded-full">
                <ArrowLeft size={24} />
            </button>
            <div>
                <h1 className="text-xl font-bold flex items-center gap-2">
                    {cow.name}
                    {cowRank === 'S' && <Star size={16} className="text-yellow-400 fill-yellow-400" />}
                </h1>
                <div className="font-mono flex items-baseline">
                    <span className="text-xs text-gray-400 mr-1 self-center">ID:</span>
                    {cow.earTag.length >= 10 ? (
                        <>
                            <span className="text-gray-400 text-xs">{cow.earTag.slice(0, cow.earTag.length - 5)}</span>
                            <span className="text-gray-900 text-lg font-bold">{cow.earTag.slice(-5)}</span>
                        </>
                    ) : (
                        <span className="text-gray-900 text-lg font-bold">{cow.earTag}</span>
                    )}
                </div>
            </div>
        </div>
        <div className="flex gap-2">
            <button 
                onClick={() => {
                    setEditFormData({
                        name: cow.name,
                        earTag: cow.earTag,
                        birthDate: cow.birthDate,
                        fatherName: cow.fatherName,
                        motherFatherName: cow.motherFatherName,
                        motherId: cow.motherId || ''
                    });
                    setShowEditModal(true);
                }}
                className="p-2 text-gray-400 hover:text-wagyu-600 hover:bg-wagyu-50 rounded-full transition-colors"
            >
                <Pencil size={20} />
            </button>
            <button 
                onClick={() => setDeleteStep(1)}
                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
            >
                <Trash2 size={20} />
            </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-white border-b border-gray-200">
        {tabs.map(tab => (
            <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors ${
                    activeTab === tab.id 
                    ? 'border-wagyu-500 text-wagyu-700' 
                    : 'border-transparent text-gray-400'
                }`}
            >
                <tab.icon size={16} />
                {tab.label}
            </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pb-20">
          {activeTab === 'ACTION' && <ActionTab />}
          {activeTab === 'STATS' && <StatsTab />}
          {activeTab === 'HISTORY' && <HistoryTab />}
      </div>

      {/* Edit Cow Info Modal */}
      {showEditModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-white w-full max-w-sm rounded-xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                  <div className="flex justify-between items-center mb-6">
                      <h3 className="text-lg font-bold">基本情報の編集</h3>
                      <button onClick={() => setShowEditModal(false)}><X size={24} className="text-gray-400" /></button>
                  </div>
                  
                  <div className="space-y-4">
                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">名号 (必須)</label>
                          <input 
                            type="text"
                            value={editFormData.name}
                            onChange={e => setEditFormData({...editFormData, name: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded-lg"
                          />
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">耳標番号 (ID/10桁推奨)</label>
                          <input 
                            type="text"
                            value={editFormData.earTag}
                            onChange={e => setEditFormData({...editFormData, earTag: e.target.value})}
                            placeholder="1234567890"
                            className="w-full p-2 border border-gray-300 rounded-lg font-mono"
                          />
                          <p className="text-xs text-gray-500 mt-1">※個体識別番号10桁、または下5桁を入力</p>
                      </div>
                      <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">生年月日</label>
                          <input 
                            type="date"
                            value={editFormData.birthDate}
                            onChange={e => setEditFormData({...editFormData, birthDate: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded-lg"
                          />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">父牛</label>
                            <input 
                                type="text"
                                value={editFormData.fatherName}
                                onChange={e => setEditFormData({...editFormData, fatherName: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded-lg"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">母の父</label>
                            <input 
                                type="text"
                                value={editFormData.motherFatherName}
                                onChange={e => setEditFormData({...editFormData, motherFatherName: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded-lg"
                            />
                        </div>
                      </div>
                       <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">母牛の選択 (家系図用)</label>
                          <select 
                            value={editFormData.motherId}
                            onChange={e => setEditFormData({...editFormData, motherId: e.target.value})}
                            className="w-full p-2 border border-gray-300 rounded-lg bg-white"
                          >
                              <option value="">選択なし</option>
                              {allCows.filter(c => c.id !== cow.id).map(c => (
                                  <option key={c.id} value={c.id}>
                                      {c.name} ({c.earTag.slice(-5)})
                                  </option>
                              ))}
                          </select>
                      </div>
                  </div>

                  <button 
                    onClick={handleEditSave}
                    className="w-full bg-wagyu-600 text-white font-bold py-3 rounded-xl mt-6 flex items-center justify-center gap-2"
                  >
                      <Save size={20} /> 保存する
                  </button>
              </div>
          </div>
      )}

      {/* Calf Management Modal */}
      {showCalfModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-white w-full max-w-sm rounded-xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                  <div className="flex justify-between items-center mb-6">
                      <h3 className="text-lg font-bold">
                          {selectedCalf ? '子牛情報・せり登録' : '子牛の追加'}
                      </h3>
                      <button onClick={() => setShowCalfModal(false)}><X size={24} className="text-gray-400" /></button>
                  </div>
                  
                  <div className="space-y-4">
                      {/* Basic Info */}
                      <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                          <h4 className="font-bold text-gray-600 mb-3 text-sm">基本情報</h4>
                          <div className="mb-3">
                              <label className="block text-xs font-medium text-gray-500 mb-1">個体識別番号 (10桁)</label>
                              <input 
                                type="text"
                                value={calfForm.earTag}
                                onChange={e => setCalfForm({...calfForm, earTag: e.target.value})}
                                placeholder="1234567890"
                                className="w-full p-2 border border-gray-300 rounded bg-white"
                              />
                          </div>
                          <div className="grid grid-cols-2 gap-2 mb-3">
                              <div>
                                  <label className="block text-xs font-medium text-gray-500 mb-1">生年月日</label>
                                  <input 
                                    type="date"
                                    value={calfForm.birthDate}
                                    onChange={e => setCalfForm({...calfForm, birthDate: e.target.value})}
                                    className="w-full p-2 border border-gray-300 rounded bg-white text-sm"
                                  />
                              </div>
                              <div>
                                  <label className="block text-xs font-medium text-gray-500 mb-1">性別</label>
                                  <select
                                     value={calfForm.sex}
                                     onChange={(e) => setCalfForm({...calfForm, sex: e.target.value as 'MALE' | 'FEMALE'})}
                                     className="w-full p-2 border border-gray-300 rounded bg-white text-sm"
                                  >
                                      <option value="MALE">オス (去勢)</option>
                                      <option value="FEMALE">メス</option>
                                  </select>
                              </div>
                          </div>
                      </div>

                      {/* Market Info */}
                      <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                          <h4 className="font-bold text-blue-800 mb-3 text-sm flex items-center gap-1">
                              <ShoppingBag size={14} /> せり出荷登録
                          </h4>
                          
                          <div className="mb-3">
                              <label className="block text-xs font-medium text-gray-500 mb-1">出荷日 (せり日)</label>
                              <input 
                                type="date"
                                value={calfForm.auctionDate}
                                onChange={e => setCalfForm({...calfForm, auctionDate: e.target.value})}
                                className="w-full p-2 border border-gray-300 rounded bg-white"
                              />
                              {auctionAgeDays !== null && (
                                  <div className="text-right text-xs text-blue-600 font-bold mt-1">
                                      出荷日齢: {auctionAgeDays}日
                                  </div>
                              )}
                          </div>

                          <div className="mb-3">
                              <label className="block text-xs font-medium text-gray-500 mb-1">販売価格 (税込)</label>
                              <div className="relative">
                                <span className="absolute left-3 top-2 text-gray-500">¥</span>
                                <input 
                                    type="number"
                                    value={calfForm.price}
                                    onChange={e => setCalfForm({...calfForm, price: e.target.value})}
                                    placeholder="0"
                                    className="w-full p-2 pl-6 border border-gray-300 rounded bg-white"
                                />
                              </div>
                          </div>

                           <div className="grid grid-cols-2 gap-2">
                              <div>
                                  <label className="block text-xs font-medium text-gray-500 mb-1">体重 (kg)</label>
                                  <input 
                                    type="number"
                                    value={calfForm.weight}
                                    onChange={e => setCalfForm({...calfForm, weight: e.target.value})}
                                    className="w-full p-2 border border-gray-300 rounded bg-white text-sm"
                                  />
                              </div>
                              <div>
                                  <label className="block text-xs font-medium text-gray-500 mb-1">枝肉規格/等級</label>
                                  <input
                                     type="text"
                                     value={calfForm.grade}
                                     onChange={(e) => setCalfForm({...calfForm, grade: e.target.value})}
                                     placeholder="例: A5, A4"
                                     className="w-full p-2 border border-gray-300 rounded bg-white text-sm"
                                  />
                              </div>
                          </div>
                      </div>
                  </div>

                  <div className="flex gap-2 mt-6">
                      <button 
                        onClick={handleSaveCalf}
                        className="flex-1 bg-wagyu-600 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2"
                      >
                          <Save size={20} /> 保存
                      </button>
                      {selectedCalf && (
                          <button 
                            onClick={handleDeleteCalfWrapper}
                            className="bg-red-50 text-red-500 p-3 rounded-xl"
                          >
                              <Trash2 size={20} />
                          </button>
                      )}
                  </div>
              </div>
          </div>
      )}
      
      {/* Delete Confirmation Modal Step 1 */}
      {deleteStep === 1 && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-white w-full max-w-sm rounded-xl p-6 shadow-2xl">
                  <div className="flex flex-col items-center text-center mb-6">
                      <div className="bg-red-100 p-3 rounded-full text-red-600 mb-4">
                          <Trash2 size={32} />
                      </div>
                      <h3 className="text-lg font-bold text-gray-900">この牛を削除しますか？</h3>
                      <p className="text-gray-500 mt-2">
                          「{cow.name}」のデータを削除しようとしています。
                      </p>
                  </div>
                  <div className="flex gap-3">
                      <button 
                        onClick={() => setDeleteStep(2)}
                        className="flex-1 bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700"
                      >
                          削除する
                      </button>
                      <button 
                        onClick={() => setDeleteStep(0)}
                        className="flex-1 bg-gray-100 text-gray-600 font-bold py-3 rounded-xl hover:bg-gray-200"
                      >
                          キャンセル
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Delete Confirmation Modal Step 2 */}
      {deleteStep === 2 && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-white w-full max-w-sm rounded-xl p-6 shadow-2xl border-2 border-red-500">
                  <div className="flex flex-col items-center text-center mb-6">
                      <div className="bg-red-100 p-3 rounded-full text-red-600 mb-4">
                          <AlertTriangle size={32} />
                      </div>
                      <h3 className="text-lg font-bold text-red-600">本当に削除してよろしいですか？</h3>
                      <p className="text-gray-600 mt-2 font-bold">
                          この操作は取り消せません。<br/>
                          関連する子牛のデータなども削除される可能性があります。
                      </p>
                  </div>
                  <div className="flex gap-3">
                      <button 
                        onClick={() => onDelete(cow.id)}
                        className="flex-1 bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700"
                      >
                          完全に削除
                      </button>
                      <button 
                        onClick={() => setDeleteStep(0)}
                        className="flex-1 bg-gray-100 text-gray-600 font-bold py-3 rounded-xl hover:bg-gray-200"
                      >
                          やめる
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Re-injecting Modals logic for Action Buttons (Already defined in state, just need JSX) */}
      {/* Insemination Modal */}
      {showInseminationModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center animate-fade-in p-4">
              <div className="bg-white w-full sm:w-96 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
                  <h3 className="text-lg font-bold mb-4">種付け記録</h3>
                  
                  <label className="block text-sm font-medium text-gray-700 mb-2">日付</label>
                  <input 
                    type="date"
                    value={insemDate}
                    onChange={(e) => setInsemDate(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg mb-2"
                  />
                  <p className="text-xs text-gray-500 mb-4">{formatDateJP(insemDate)}</p>

                  <label className="block text-sm font-medium text-gray-700 mb-2">種雄牛</label>
                  <div className="flex gap-2 mb-2">
                    <input 
                        type="text"
                        placeholder="種雄牛名を入力または選択"
                        value={selectedBull}
                        onChange={(e) => setSelectedBull(e.target.value)}
                        className="flex-1 p-2 border border-gray-300 rounded-lg"
                    />
                     <button 
                        onClick={handleAddBullToList}
                        disabled={!selectedBull || bullList.includes(selectedBull)}
                        className={`p-2 rounded-lg border ${!selectedBull || bullList.includes(selectedBull) ? 'text-gray-300 border-gray-200' : 'text-wagyu-600 border-wagyu-500 bg-wagyu-50'}`}
                     >
                         <Plus size={20} />
                     </button>
                     <button 
                        onClick={() => setIsManagingBulls(!isManagingBulls)}
                        className={`p-2 rounded-lg border ${isManagingBulls ? 'bg-gray-200 text-gray-800' : 'text-gray-500 border-gray-200'}`}
                     >
                         <Trash2 size={20} />
                     </button>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-6">
                      {bullList.map(bull => (
                          <div key={bull} className="relative group">
                            <button
                                onClick={() => setSelectedBull(bull)}
                                className={`px-3 py-2 rounded-full border text-sm ${selectedBull === bull ? 'bg-wagyu-600 text-white border-wagyu-600' : 'bg-gray-50 border-gray-200 text-gray-700'}`}
                            >
                                {bull}
                            </button>
                            {isManagingBulls && (
                                <button 
                                    onClick={() => handleDeleteBullFromList(bull)}
                                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]"
                                >
                                    <X size={8} />
                                </button>
                            )}
                          </div>
                      ))}
                  </div>

                  <button 
                    onClick={handleInseminate}
                    disabled={!selectedBull}
                    className={`w-full font-bold py-3 rounded-xl mb-2 text-white transition-colors ${!selectedBull ? 'bg-gray-300' : 'bg-wagyu-600 active:bg-wagyu-700'}`}
                  >
                      記録する
                  </button>
                   <button 
                    onClick={() => setShowInseminationModal(false)}
                    className="w-full bg-gray-100 text-gray-600 font-bold py-3 rounded-xl"
                  >
                      キャンセル
                  </button>
              </div>
          </div>
      )}

      {/* Calving Modal */}
      {showCalvingModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center animate-fade-in p-4">
              <div className="bg-white w-full sm:w-96 rounded-2xl p-6 shadow-2xl">
                  <h3 className="text-lg font-bold mb-4 text-pink-600">分娩記録</h3>
                  
                  <label className="block text-sm font-medium text-gray-700 mb-2">分娩日</label>
                  <input 
                    type="date"
                    value={calvingDate}
                    onChange={(e) => setCalvingDate(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg mb-2"
                  />
                  <p className="text-xs text-gray-500 mb-4">{formatDateJP(calvingDate)}</p>

                  <label className="block text-sm font-medium text-gray-700 mb-2">子牛の性別</label>
                  <div className="flex gap-3 mb-4">
                      <button 
                         onClick={() => setCalfSex('MALE')}
                         className={`flex-1 py-2 rounded-lg border ${calfSex === 'MALE' ? 'bg-blue-100 border-blue-500 text-blue-700' : 'border-gray-200'}`}
                      >
                          オス (去勢)
                      </button>
                      <button 
                         onClick={() => setCalfSex('FEMALE')}
                         className={`flex-1 py-2 rounded-lg border ${calfSex === 'FEMALE' ? 'bg-pink-100 border-pink-500 text-pink-700' : 'border-gray-200'}`}
                      >
                          メス
                      </button>
                  </div>

                  <label className="block text-sm font-medium text-gray-700 mb-2">分娩状態</label>
                   <div className="flex gap-2 overflow-x-auto mb-6">
                      {['正常', '難産', '介助', '死産'].map(diff => (
                          <button
                            key={diff}
                            onClick={() => setCalvingDifficulty(diff)}
                            className={`px-3 py-2 whitespace-nowrap rounded border text-sm ${calvingDifficulty === diff ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-200'}`}
                          >
                              {diff}
                          </button>
                      ))}
                  </div>

                  <button 
                    onClick={handleCalving}
                    className="w-full bg-pink-600 text-white font-bold py-3 rounded-xl mb-2"
                  >
                      記録する
                  </button>
                   <button 
                    onClick={() => setShowCalvingModal(false)}
                    className="w-full bg-gray-100 text-gray-600 font-bold py-3 rounded-xl"
                  >
                      キャンセル
                  </button>
              </div>
          </div>
      )}

      {/* CIDR Modal */}
      {showCidrModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center animate-fade-in p-4">
              <div className="bg-white w-full sm:w-96 rounded-2xl p-6 shadow-2xl">
                  <h3 className="text-lg font-bold mb-4 text-purple-600">トンボ (CIDR) 挿入</h3>
                  
                  <label className="block text-sm font-medium text-gray-700 mb-2">挿入日</label>
                  <input 
                    type="date"
                    value={cidrDate}
                    onChange={(e) => setCidrDate(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg mb-2"
                  />
                  <p className="text-xs text-gray-500 mb-4">{formatDateJP(cidrDate)}</p>

                  <label className="block text-sm font-medium text-gray-700 mb-2">抜去予定日 (発情誘起)</label>
                  <input 
                    type="date"
                    value={cidrRemovalDate}
                    onChange={(e) => setCidrRemovalDate(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg mb-2 bg-purple-50"
                  />
                  <p className="text-xs text-gray-500 mb-6">
                      {formatDateJP(cidrRemovalDate)}<br/>
                      ※抜去予定日の約2〜3日後に発情が予定されます。
                  </p>

                  <button 
                    onClick={handleCidrInsert}
                    className="w-full bg-purple-600 text-white font-bold py-3 rounded-xl mb-2"
                  >
                      記録する
                  </button>
                   <button 
                    onClick={() => setShowCidrModal(false)}
                    className="w-full bg-gray-100 text-gray-600 font-bold py-3 rounded-xl"
                  >
                      キャンセル
                  </button>
              </div>
          </div>
      )}

      {/* PG Modal */}
      {showPgModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center animate-fade-in p-4">
              <div className="bg-white w-full sm:w-96 rounded-2xl p-6 shadow-2xl">
                  <h3 className="text-lg font-bold mb-4 text-orange-600">PG注射</h3>
                  
                  <label className="block text-sm font-medium text-gray-700 mb-2">注射日</label>
                  <input 
                    type="date"
                    value={pgDate}
                    onChange={(e) => setPgDate(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg mb-2"
                  />
                  <p className="text-xs text-gray-500 mb-6">
                      {formatDateJP(pgDate)}<br/>
                      ※注射日の約3日後に発情が予定されます。
                  </p>

                  <button 
                    onClick={handlePgInjection}
                    className="w-full bg-orange-500 text-white font-bold py-3 rounded-xl mb-2"
                  >
                      記録する
                  </button>
                   <button 
                    onClick={() => setShowPgModal(false)}
                    className="w-full bg-gray-100 text-gray-600 font-bold py-3 rounded-xl"
                  >
                      キャンセル
                  </button>
              </div>
          </div>
      )}
    </div>
  );
};