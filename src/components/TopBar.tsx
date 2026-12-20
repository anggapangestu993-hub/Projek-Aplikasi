import React from 'react';
import { Timer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavTab } from '../types/app';
import { formatClock } from '../utils/date';

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'jadwal', label: 'Jadwal' },
  { id: 'simulator', label: 'Simulator' },
  { id: 'kuis', label: 'Kuis' },
  { id: 'referensi', label: 'Referensi' },
  { id: 'catatan', label: 'Catatan' },
];

export const TopBar: React.FC = () => {
  const { activeTab, setActiveTab, timerOpen, setTimerOpen, timerRunning, timerRemainingSec } = useApp();

  return (
    <header className="sticky top-0 z-30 border-b border-[#DFE5E1] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('jadwal')}
          className="whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-[#107C41] transition-colors hover:text-[#0B5E31]"
        >
          KelasExcel
        </button>

        {/* Zone 2: 5 concise single-line nav links (desktop) */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-6 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-5 text-sm font-medium transition-colors ${
                  isActive ? 'text-[#17211C]' : 'text-[#5B6760] hover:text-[#17211C]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#107C41]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          type="button"
          onClick={() => setTimerOpen(!timerOpen)}
          className={`inline-flex whitespace-nowrap shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            timerRunning
              ? 'bg-[#E6F4EC] text-[#0B5E31] ring-1 ring-[#107C41]/30 hover:bg-[#D5ECDF]'
              : 'bg-[#107C41] text-white hover:bg-[#0B5E31]'
          }`}
        >
          <Timer className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">
            {timerRunning ? formatClock(timerRemainingSec) : 'Timer Fokus'}
          </span>
        </button>
      </div>

      {/* Compact mobile nav bar */}
      <nav
        aria-label="Navigasi seluler"
        className="flex items-center gap-1 overflow-x-auto border-t border-[#EFF3F0] px-3 py-1.5 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[#E6F4EC] text-[#0B5E31]'
                  : 'text-[#5B6760] hover:bg-[#EFF3F0] hover:text-[#17211C]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
