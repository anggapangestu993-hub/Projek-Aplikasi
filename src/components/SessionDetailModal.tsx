import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  FileText,
  Plus,
  Timer,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRICULUM, MONTHS_META, SESSION_TYPES } from '../data/curriculum';

interface SessionDetailModalProps {
  weekIndex: number;
  dayIndex: number;
  onClose: () => void;
}

export const SessionDetailModal: React.FC<SessionDetailModalProps> = ({
  weekIndex,
  dayIndex,
  onClose,
}) => {
  const {
    state,
    toggleDayDone,
    toggleTaskDone,
    startTimerForSession,
    openSimulatorScenario,
    openWeekQuiz,
    addNote,
  } = useApp();

  const week = CURRICULUM[weekIndex];
  const day = week.days[dayIndex];
  const month = MONTHS_META[week.monthIndex];
  const typeMeta = SESSION_TYPES[day.type];
  const progress = state.progress[weekIndex]?.[dayIndex] || {
    done: false,
    tasks: day.tasks.map(() => false),
  };

  const sessionNotes = state.notes.filter(
    (n) => n.weekIndex === weekIndex && n.dayIndex === dayIndex,
  );

  const [noteTitle, setNoteTitle] = useState(`Catatan: ${day.title}`);
  const [noteContent, setNoteContent] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    addNote({
      title: noteTitle,
      content: noteContent.trim(),
      tag: day.type === 'proyek' ? 'Proyek' : day.type === 'review' ? 'Ringkasan' : 'Rumus',
      weekIndex,
      dayIndex,
    });
    setNoteContent('');
    setShowNoteForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17211C]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-detail-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#DFE5E1] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#DFE5E1] px-6 py-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5B6760]">
              {month.shortLabel} · {week.label} · {day.dayName} · {typeMeta.label} · {day.duration}
            </p>
            <h2
              id="session-detail-title"
              className="mt-1.5 text-xl font-semibold tracking-tight text-[#17211C]"
            >
              {day.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail sesi"
            className="rounded-lg p-2 text-[#5B6760] transition-colors hover:bg-[#EFF3F0] hover:text-[#17211C]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleDayDone(weekIndex, dayIndex)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                progress.done
                  ? 'bg-[#E6F4EC] text-[#0B5E31] ring-1 ring-[#107C41]/30'
                  : 'bg-[#107C41] text-white hover:bg-[#0B5E31]'
              }`}
            >
              <Check className="h-4 w-4" />
              {progress.done ? 'Sesi Selesai' : 'Tandai Sesi Selesai'}
            </button>

            <button
              type="button"
              onClick={() => {
                startTimerForSession(Math.min(60, day.durationMinutes), {
                  label: `${week.label} · ${day.dayName}: ${day.title}`,
                  weekIndex,
                  dayIndex,
                });
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DFE5E1] bg-white px-4 py-2 text-sm font-medium text-[#17211C] transition-colors hover:bg-[#EFF3F0]"
            >
              <Timer className="h-4 w-4 text-[#107C41]" />
              Mulai Timer ({Math.min(60, day.durationMinutes)} mnt)
            </button>

            {day.simulatorScenarioId && (
              <button
                type="button"
                onClick={() => {
                  openSimulatorScenario(day.simulatorScenarioId!);
                  onClose();
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#DFE5E1] bg-white px-4 py-2 text-sm font-medium text-[#17211C] transition-colors hover:bg-[#EFF3F0]"
              >
                <Calculator className="h-4 w-4 text-[#107C41]" />
                Buka Simulator
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                openWeekQuiz(weekIndex);
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DFE5E1] bg-white px-4 py-2 text-sm font-medium text-[#17211C] transition-colors hover:bg-[#EFF3F0]"
            >
              <BookOpen className="h-4 w-4 text-[#4B409B]" />
              Kuis {week.label}
            </button>
          </div>

          {/* Checklist Tasks */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#17211C]">Daftar Tugas Harian</h3>
              <span className="text-xs text-[#5B6760] tabular-nums">
                {progress.tasks.filter(Boolean).length}/{day.tasks.length} selesai
              </span>
            </div>
            <ul className="divide-y divide-[#EFF3F0] rounded-lg border border-[#DFE5E1]">
              {day.tasks.map((task, ti) => {
                const isDone = progress.tasks[ti];
                return (
                  <li key={ti}>
                    <button
                      type="button"
                      onClick={() => toggleTaskDone(weekIndex, dayIndex, ti)}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F8F7]"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isDone
                            ? 'border-[#107C41] bg-[#107C41] text-white'
                            : 'border-[#C5D0C9] bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span
                        className={`text-sm leading-relaxed ${
                          isDone ? 'text-[#66756D] line-through' : 'text-[#17211C]'
                        }`}
                      >
                        {task}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Formula keywords */}
          {day.formulaKeywords && day.formulaKeywords.length > 0 && (
            <section className="rounded-lg bg-[#F6F8F7] px-4 py-3">
              <p className="text-xs font-medium text-[#5B6760]">Fokus rumus hari ini</p>
              <p className="mt-1 font-mono text-sm text-[#0B5E31]">
                {day.formulaKeywords.join('  ·  ')}
              </p>
            </section>
          )}

          {/* Session Notes */}
          <section className="border-t border-[#DFE5E1] pt-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#17211C]">Catatan Sesi Ini</h3>
              {!showNoteForm && (
                <button
                  type="button"
                  onClick={() => setShowNoteForm(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#107C41] hover:text-[#0B5E31]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Catatan
                </button>
              )}
            </div>

            {showNoteForm && (
              <form onSubmit={handleSaveNote} className="mb-4 space-y-3 rounded-lg bg-[#F6F8F7] p-4">
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Judul catatan"
                  className="w-full rounded-lg border border-[#DFE5E1] bg-white px-3 py-2 text-sm text-[#17211C] focus:border-[#107C41] focus:outline-none"
                />
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  rows={3}
                  placeholder="Tulis poin penting, pertanyaan, atau rumus yang baru Anda pahami..."
                  className="w-full resize-y rounded-lg border border-[#DFE5E1] bg-white px-3 py-2 text-sm text-[#17211C] focus:border-[#107C41] focus:outline-none"
                  required
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNoteForm(false)}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#5B6760] hover:bg-[#DFE5E1]/50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#107C41] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0B5E31]"
                  >
                    Simpan Catatan
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            )}

            {sessionNotes.length === 0 ? (
              <p className="text-sm text-[#66756D]">
                Belum ada catatan untuk sesi ini. Simpan ringkasan singkat agar mudah diulang saat review minggu.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sessionNotes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg border border-[#DFE5E1] bg-white px-4 py-3"
                  >
                    <div className="flex items-center gap-2 text-xs text-[#5B6760]">
                      <FileText className="h-3.5 w-3.5 text-[#107C41]" />
                      <span className="font-semibold text-[#17211C]">{note.title}</span>
                      <span aria-hidden="true">·</span>
                      <span>{note.tag}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#4D5B53]">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
