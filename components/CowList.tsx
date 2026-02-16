import React, { useState } from 'react';
import { Cow, BreedingStatus } from '../types';
import { Search, ChevronRight, Dna } from 'lucide-react';
import { formatDateJP } from '../utils/breedingService';

interface CowListProps {
  cows: Cow[];
  onCowClick: (cowId: string) => void;
}

export const CowList: React.FC<CowListProps> = ({ cows, onCowClick }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const filteredCows = cows.filter(cow => {
    const matchesSearch = cow.name.includes(searchTerm) || cow.earTag.endsWith(searchTerm);
    const matchesStatus = filterStatus === 'ALL' || cow.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: BreedingStatus) => {
    switch (status) {
      case BreedingStatus.EMPTY: return 'bg-red-100 text-red-800';
      case BreedingStatus.PREGNANT: return 'bg-green-100 text-green-800';
      case BreedingStatus.CALVING_SOON: return 'bg-purple-100 text-purple-800';
      case BreedingStatus.INSEMINATED: return 'bg-blue-100 text-blue-800';
      case BreedingStatus.RECOVERY: return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: BreedingStatus) => {
     switch (status) {
      case BreedingStatus.EMPTY: return '空胎';
      case BreedingStatus.PREGNANT: return '妊娠';
      case BreedingStatus.CALVING_SOON: return '分娩近';
      case BreedingStatus.INSEMINATED: return '種付済';
      case BreedingStatus.RECOVERY: return '休養';
      default: return status;
    }
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 pb-20">
      <div className="sticky top-0 bg-white z-10 p-4 shadow-sm border-b border-gray-200">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-3 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="名前または耳標番号下桁"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-100 border-none rounded-lg focus:ring-2 focus:ring-wagyu-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {['ALL', ...Object.values(BreedingStatus)].map((status) => (
                <button
                    key={status}
                    onClick={() => setFilterStatus(status)}
                    className={`whitespace-nowrap px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        filterStatus === status 
                        ? 'bg-wagyu-700 text-white shadow' 
                        : 'bg-white border border-gray-300 text-gray-600'
                    }`}
                >
                    {status === 'ALL' ? '全て' : getStatusLabel(status as BreedingStatus)}
                </button>
            ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filteredCows.map(cow => (
          <div
            key={cow.id}
            onClick={() => onCowClick(cow.id)}
            className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex justify-between items-center active:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-4">
               <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shadow-inner ${
                   cow.badges.includes('LEGEND') ? 'bg-yellow-100 text-yellow-700 ring-2 ring-yellow-400' : 'bg-gray-100 text-gray-600'
               }`}>
                  {cow.name.substring(0, 1)}
               </div>
               <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-gray-900">{cow.name}</h3>
                    <span className="text-xs text-gray-400 font-mono">#{cow.earTag.slice(-5)}</span>
                  </div>
                  {/* Pedigree Info */}
                  <div className="flex items-center gap-2 text-[10px] text-gray-500 mt-1">
                      <Dna size={12} className="text-gray-400" />
                      <span>{cow.fatherName || '-'}</span>
                      <span className="text-gray-300">|</span>
                      <span>{cow.motherFatherName || '-'}</span>
                  </div>
                  <div className="flex gap-2 mt-1.5">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${getStatusColor(cow.status)}`}>
                        {getStatusLabel(cow.status)}
                      </span>
                      {cow.expectedCalvingDate && (
                          <span className="text-[10px] text-gray-500 flex items-center">
                              予定: {formatDateJP(cow.expectedCalvingDate, 'short')}
                          </span>
                      )}
                  </div>
               </div>
            </div>
            <ChevronRight className="text-gray-300" size={20} />
          </div>
        ))}
      </div>
    </div>
  );
};