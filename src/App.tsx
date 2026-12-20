/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { FocusTimerPanel } from './components/FocusTimerPanel';
import { NotesView } from './components/NotesView';
import { QuizView } from './components/QuizView';
import { ReferenceView } from './components/ReferenceView';
import { ScheduleView } from './components/ScheduleView';
import { SimulatorView } from './components/SimulatorView';
import { TopBar } from './components/TopBar';

const ToastBanner: React.FC = () => {
  const { toast } = useApp();
  if (!toast) return null;

  const toneClass =
    toast.tone === 'error'
      ? 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#B42318]'
      : toast.tone === 'info'
        ? 'border-[#DFE5E1] bg-white text-[#17211C]'
        : 'border-[#B8DEC8] bg-[#E6F4EC] text-[#0B5E31]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-lg transition-all ${toneClass}`}
    >
      {toast.text}
    </div>
  );
};

const MainShell: React.FC = () => {
  const { activeTab } = useApp();

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F7] text-[#17211C]">
      <TopBar />

      <main className="flex-1 pb-16">
        {activeTab === 'jadwal' && <ScheduleView />}
        {activeTab === 'simulator' && <SimulatorView />}
        {activeTab === 'kuis' && <QuizView />}
        {activeTab === 'referensi' && <ReferenceView />}
        {activeTab === 'catatan' && <NotesView />}
      </main>

      <footer className="border-t border-[#DFE5E1] bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-[#66756D] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>KelasExcel · Kurikulum Pelatihan 3 Bulan (84 Sesi)</span>
          <span>Data progres, catatan, dan skor tersimpan otomatis di perangkat Anda.</span>
        </div>
      </footer>

      <FocusTimerPanel />
      <ToastBanner />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
