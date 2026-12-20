import React from 'react';
import { Check, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatClock } from '../utils/date';

const PRESETS = [15, 25, 45, 60];

export const FocusTimerPanel: React.FC = () => {
  const {
    timerOpen,
    setTimerOpen,
    timerRunning,
    timerPresetMinutes,
    timerRemainingSec,
    timerMeta,
    setTimerPreset,
    toggleTimerRunning,
    resetTimer,
    logTimerNow,
  } = useApp();

  if (!timerOpen) return null;

  const totalSec = timerPresetMinutes * 60;
  const elapsedSec = totalSec - timerRemainingSec;
  const progressPct = totalSec > 0 ? Math.min(100, Math.round((elapsedSec / totalSec) * 100)) : 0;

  return (
    <div
      className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-[340px] overflow-hidden rounded-xl border border-[#DFE5E1] bg-white shadow-xl"
      role="region"
      aria-label="Pengatur waktu fokus"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#EFF3F0] px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#5B6760]">Timer Fokus</p>
          <p className="truncate text-xs font-semibold text-[#17211C]">{timerMeta.label}</p>
        </div>
        <button
          type="button"
          onClick={() => setTimerOpen(false)}
          aria-label="Tutup panel timer"
          className="rounded-md p-1 text-[#66756D] transition-colors hover:bg-[#EFF3F0] hover:text-[#17211C]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Clock Display */}
      <div className="px-4 py-5 text-center">
        <p className="font-mono text-4xl font-semibold tracking-tight text-[#17211C] tabular-nums">
          {formatClock(timerRemainingSec)}
        </p>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFF3F0]">
          <div
            className="h-full rounded-full bg-[#107C41] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Presets */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {PRESETS.map((m) => {
            const active = timerPresetMinutes === m && !timerRunning;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setTimerPreset(m)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                  active
                    ? 'bg-[#E6F4EC] text-[#0B5E31]'
                    : 'text-[#5B6760] hover:bg-[#EFF3F0] hover:text-[#17211C]'
                }`}
              >
                {m}m
              </button>
            );
          })}
        </div>

        {/* Controls */}
        <div className="mt-4 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={toggleTimerRunning}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#107C41] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B5E31]"
          >
            {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {timerRunning ? 'Jeda' : 'Mulai'}
          </button>

          <button
            type="button"
            onClick={resetTimer}
            aria-label="Reset timer"
            className="rounded-lg border border-[#DFE5E1] p-2 text-[#4D5B53] transition-colors hover:bg-[#EFF3F0]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          {elapsedSec >= 60 && (
            <button
              type="button"
              onClick={logTimerNow}
              className="inline-flex items-center gap-1 rounded-lg border border-[#B8DEC8] bg-[#E6F4EC] px-3 py-2 text-xs font-medium text-[#0B5E31] hover:bg-[#D5ECDF]"
            >
              <Check className="h-3.5 w-3.5" />
              Catat
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
