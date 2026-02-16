import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Calf, Cow } from '../types';
import { formatDateJP } from '../utils/breedingService';
import { GitFork, RotateCcw } from 'lucide-react';

interface AnalyticsProps {
  cows: Cow[];
  calves: Calf[];
  onResetData: () => void;
}

export const Analytics: React.FC<AnalyticsProps> = ({ cows, calves, onResetData }) => {
  // Process data for charts
  const salesData = calves
    .filter(c => c.price && c.price > 0)
    .map(c => {
        // Use auction date if available, otherwise birth date as fallback for year grouping
        const dateStr = c.auctionDate || c.birthDate;
        const date = new Date(dateStr);
        // Simple manual conversion or use formatter
        const jpYear = formatDateJP(date, 'year_only'); 
        return {
            name: jpYear, // Group by year (simplified)
            price: c.price ? c.price / 10000 : 0
        };
    });
  
  // Group by year for Chart (Aggregation)
  const groupedSalesData: {name: string, price: number, count: number}[] = [];
  salesData.forEach(item => {
      const existing = groupedSalesData.find(i => i.name === item.name);
      if (existing) {
          existing.price += item.price;
          existing.count += 1;
      } else {
          groupedSalesData.push({ name: item.name, price: item.price, count: 1 });
      }
  });
  
  // Calculate average for display
  const chartData = groupedSalesData.map(d => ({
      name: d.name,
      price: Math.round(d.price / d.count) // Display average price per year
  })).sort((a,b) => a.name.localeCompare(b.name)).slice(-5);

  const soldCalves = calves.filter(c => c.price && c.price > 0);
  const maxPrice = Math.max(...(soldCalves.map(c => c.price || 0))) || 0;
  const avgPrice = soldCalves.length > 0 
      ? Math.round(soldCalves.reduce((sum, c) => sum + (c.price || 0), 0) / soldCalves.length) 
      : 0;

  // --- Bloodline Analysis Logic ---
  const calculateBloodlineStats = (key: 'fatherName' | 'motherFatherName') => {
      const stats: Record<string, { total: number, count: number }> = {};
      
      calves.forEach(calf => {
          if (!calf.price) return;
          const mother = cows.find(c => c.id === calf.motherId);
          if (!mother) return;
          
          const bullName = mother[key];
          if (!bullName) return;

          if (!stats[bullName]) stats[bullName] = { total: 0, count: 0 };
          stats[bullName].total += calf.price;
          stats[bullName].count += 1;
      });

      return Object.entries(stats)
          .map(([name, data]) => ({ name, avg: Math.round(data.total / data.count) }))
          .sort((a, b) => b.avg - a.avg);
  };

  const fatherStats = calculateBloodlineStats('fatherName'); // Sire of Mother (Maternal Grandsire of Calf)
  const grandFatherStats = calculateBloodlineStats('motherFatherName'); // Mother's Father (Maternal Great-Grandsire of Calf)

  const handleReset = () => {
      if(window.confirm('販売データ(価格・せり日など)を全てリセットしますか？\n子牛の個体情報は残ります。')) {
          onResetData();
      }
  };

  return (
    <div className="p-4 space-y-6 pb-24">
      <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">経営分析</h1>
          <button 
            onClick={handleReset}
            className="text-xs text-gray-500 flex items-center gap-1 border border-gray-200 px-2 py-1 rounded hover:bg-gray-100"
          >
              <RotateCcw size={12} /> リセット
          </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4">
          <div className="bg-gradient-to-br from-wagyu-500 to-wagyu-700 p-4 rounded-xl text-white shadow-lg">
              <div className="text-xs opacity-80 mb-1">最高販売額</div>
              <div className="text-2xl font-bold">¥{(maxPrice/10000).toFixed(0)}万</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="text-xs text-gray-500 mb-1">平均せり価格</div>
              <div className="text-2xl font-bold text-gray-800">¥{(avgPrice/10000).toFixed(0)}万</div>
          </div>
      </div>

      {/* Chart Section */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm h-80">
          <h3 className="font-bold text-gray-700 mb-4">平均販売価格推移 (万円)</h3>
          {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                    <Tooltip 
                        cursor={{fill: '#f3f4f6'}}
                        contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'}}
                    />
                    <Bar dataKey="price" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
          ) : (
              <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                  販売データがありません
              </div>
          )}
      </div>

      {/* Bloodline Analysis */}
      <div className="space-y-4">
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <GitFork className="mr-2" /> 血統分析 (産子平均価格)
          </h2>

          {/* Father Stats */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
             <div className="p-4 bg-gray-50 border-b border-gray-100 font-bold text-gray-700 text-sm">
                 父牛別成績 (母牛の父)
             </div>
             <div className="divide-y divide-gray-100">
                 {fatherStats.length > 0 ? fatherStats.map((stat, idx) => (
                     <div key={idx} className="p-3 flex justify-between items-center">
                         <div className="flex items-center gap-3">
                             <span className="font-mono text-gray-400 text-sm w-4">{idx + 1}</span>
                             <span className="font-bold text-gray-800">{stat.name}</span>
                         </div>
                         <div className="text-wagyu-700 font-bold">¥{stat.avg.toLocaleString()}</div>
                     </div>
                 )) : (
                     <div className="p-4 text-center text-gray-400 text-sm">データがありません</div>
                 )}
             </div>
          </div>

          {/* Grandfather Stats */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
             <div className="p-4 bg-gray-50 border-b border-gray-100 font-bold text-gray-700 text-sm">
                 母の父別成績 (母牛の祖父)
             </div>
             <div className="divide-y divide-gray-100">
                 {grandFatherStats.length > 0 ? grandFatherStats.map((stat, idx) => (
                     <div key={idx} className="p-3 flex justify-between items-center">
                         <div className="flex items-center gap-3">
                             <span className="font-mono text-gray-400 text-sm w-4">{idx + 1}</span>
                             <span className="font-bold text-gray-800">{stat.name}</span>
                         </div>
                         <div className="text-wagyu-700 font-bold">¥{stat.avg.toLocaleString()}</div>
                     </div>
                 )) : (
                     <div className="p-4 text-center text-gray-400 text-sm">データがありません</div>
                 )}
             </div>
          </div>
      </div>
    </div>
  );
};