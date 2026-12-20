import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Flame,
  Plus,
  Search,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRICULUM } from '../data/curriculum';
import { NoteTag } from '../types/app';
import { formatIndonesianDate, getOffsetDateISO } from '../utils/date';

const NOTE_TAGS: NoteTag[] = ['Rumus', 'Proyek', 'Pertanyaan', 'Ringkasan', 'Tips'];

export const NotesView: React.FC = () => {
  const {
    state,
    streak,
    totalFocusMinutes,
    addNote,
    updateNote,
    deleteNote,
    exportBackupJSON,
    importBackupJSON,
    resetAllProgress,
    showToast,
  } = useApp();

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(state.notes[0]?.id || null);
  const [tagFilter, setTagFilter] = useState<NoteTag | 'all'>('all');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.notes.filter((n) => {
      if (tagFilter !== 'all' && n.tag !== tagFilter) return false;
      if (!q) return true;
      return `${n.title} ${n.content} ${n.tag}`.toLowerCase().includes(q);
    });
  }, [search, state.notes, tagFilter]);

  const activeNote =
    state.notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || null;

  const handleCreateNote = () => {
    const created = addNote({
      title: 'Catatan Baru',
      content: '',
      tag: 'Rumus',
    });
    setSelectedNoteId(created.id);
    setTagFilter('all');
    setSearch('');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importBackupJSON(String(reader.result || ''));
      if (!result.ok) {
        showToast(result.error || 'Gagal mengimpor file cadangan.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Last 14 days activity chart data
  const last14Days = useMemo(() => {
    const activitySet = new Set(state.activityDates);
    return Array.from({ length: 14 }, (_, idx) => {
      const daysAgo = 13 - idx;
      const iso = getOffsetDateISO(daysAgo);
      const mins = state.timerLogs
        .filter((l) => l.date === iso)
        .reduce((acc, l) => acc + l.minutes, 0);
      const label = new Date(`${iso}T12:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });
      return { iso, mins, active: activitySet.has(iso) || mins > 0, label };
    });
  }, [state.activityDates, state.timerLogs]);

  const maxMinutes = Math.max(30, ...last14Days.map((d) => d.mins));

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#DFE5E1] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-[#5B6760]">
            Ruang Pribadi · Tersimpan Otomatis di Perangkat Ini
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#17211C]">
            Catatan Belajar &amp; Streak
          </h1>
        </div>

        <button
          type="button"
          onClick={handleCreateNote}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#107C41] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B5E31]"
        >
          <Plus className="h-4 w-4" />
          Catatan Baru
        </button>
      </section>

      {/* Streak & 14-day Focus Activity Chart */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#DFE5E1] bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#17211C]">Aktivitas 14 Hari Terakhir</h2>
              <p className="text-xs text-[#66756D]">
                Berdasarkan sesi selesai, tantangan simulator, kuis, dan durasi Timer Fokus
              </p>
            </div>
            <p className="font-mono text-xs text-[#4D5B53] tabular-nums">
              Total waktu fokus: {totalFocusMinutes} menit
            </p>
          </div>

          <div className="mt-6 flex h-36 items-end justify-between gap-1.5">
            {last14Days.map((day) => {
              const barPct = day.mins > 0 ? Math.max(18, Math.round((day.mins / maxMinutes) * 100)) : day.active ? 16 : 6;
              return (
                <div
                  key={day.iso}
                  className="flex flex-1 flex-col items-center gap-2"
                  title={`${day.label}: ${day.mins > 0 ? `${day.mins} menit fokus` : day.active ? 'Aktif belajar' : 'Tidak ada aktivitas'}`}
                >
                  <div className="flex h-28 w-full items-end">
                    <div
                      className={`w-full rounded-t transition-all ${
                        day.mins > 0
                          ? 'bg-[#107C41]'
                          : day.active
                            ? 'bg-[#8AC9A6]'
                            : 'bg-[#EFF3F0]'
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <span className="hidden text-[10px] text-[#66756D] sm:block">
                    {day.label.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#DFE5E1] bg-white p-6 lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFF3F0] pb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6760]">
                <Flame className="h-4 w-4 text-[#C27112]" />
                Streak Berjalan
              </span>
              <span className="font-mono text-xl font-semibold text-[#17211C] tabular-nums">
                {streak.current} hari
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#EFF3F0] pb-3">
              <span className="text-xs font-medium text-[#5B6760]">Rekor Terbaik</span>
              <span className="font-mono text-base font-semibold text-[#17211C] tabular-nums">
                {streak.longest} hari
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6760]">
                <Timer className="h-4 w-4 text-[#107C41]" />
                Riwayat Sesi Fokus
              </span>
              <span className="font-mono text-base font-semibold text-[#17211C] tabular-nums">
                {state.timerLogs.length} sesi
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#EFF3F0] pt-4">
            <p className="text-[11px] font-medium text-[#66756D]">Cadangan Data Lokal (JSON)</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportBackupJSON}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#17211C] hover:bg-[#EFF3F0]"
              >
                <Download className="h-3.5 w-3.5" />
                Ekspor
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#17211C] hover:bg-[#EFF3F0]"
              >
                <Upload className="h-3.5 w-3.5" />
                Impor
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportFile}
              />

              {confirmResetAll ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      resetAllProgress();
                      setConfirmResetAll(false);
                    }}
                    className="rounded-lg bg-[#B42318] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#912018]"
                  >
                    Yakin Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="rounded-lg px-2 py-1.5 text-xs font-medium text-[#5B6760] hover:bg-[#EFF3F0]"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#B42318] hover:bg-[#FEF2F2]"
                >
                  Reset Semua
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Notes Workspace */}
      <section className="grid min-h-[460px] overflow-hidden rounded-xl border border-[#DFE5E1] bg-white lg:grid-cols-12">
        {/* Note list sidebar */}
        <div className="flex flex-col border-b border-[#DFE5E1] lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="space-y-3 border-b border-[#EFF3F0] p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#66756D]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari catatan..."
                className="w-full rounded-lg border border-[#DFE5E1] bg-[#F6F8F7] py-1.5 pl-8 pr-3 text-xs text-[#17211C] focus:border-[#107C41] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(['all', ...NOTE_TAGS] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTagFilter(t)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    tagFilter === t
                      ? 'bg-[#E6F4EC] text-[#0B5E31]'
                      : 'text-[#5B6760] hover:bg-[#EFF3F0]'
                  }`}
                >
                  {t === 'all' ? 'Semua' : t}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[380px] flex-1 divide-y divide-[#EFF3F0] overflow-y-auto lg:max-h-[520px]">
            {filteredNotes.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-xs text-[#66756D]">Tidak ada catatan ditemukan.</p>
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isSelected = activeNote?.id === note.id;
                const weekLbl =
                  note.weekIndex !== undefined ? CURRICULUM[note.weekIndex]?.label : null;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => {
                      setSelectedNoteId(note.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      isSelected ? 'bg-[#E6F4EC]/70' : 'hover:bg-[#F8FAF9]'
                    }`}
                  >
                    <p className="text-[11px] text-[#66756D]">
                      {note.tag}
                      {weekLbl ? ` · ${weekLbl}` : ''}
                      {' · '}
                      {formatIndonesianDate(note.updatedAt)}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#17211C]">
                      {note.title || 'Catatan Tanpa Judul'}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#5B6760]">
                      {note.content || 'Belum ada isi catatan...'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active note editor */}
        <div className="flex flex-col p-6 lg:col-span-8">
          {!activeNote ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <p className="text-sm font-medium text-[#17211C]">Pilih atau buat catatan belajar</p>
              <p className="mt-1 text-xs text-[#66756D]">
                Semua perubahan disimpan otomatis di penyimpanan lokal browser Anda.
              </p>
              <button
                type="button"
                onClick={handleCreateNote}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#107C41] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5E31]"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Catatan Pertama
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFF3F0] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Kategori catatan"
                    value={activeNote.tag}
                    onChange={(e) =>
                      updateNote(activeNote.id, { tag: e.target.value as NoteTag })
                    }
                    className="rounded-lg border border-[#DFE5E1] bg-[#F6F8F7] px-2.5 py-1.5 text-xs font-medium text-[#17211C] focus:border-[#107C41] focus:outline-none"
                  >
                    {NOTE_TAGS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>

                  <span className="text-xs text-[#66756D]">
                    Diperbarui {formatIndonesianDate(activeNote.updatedAt)}
                  </span>
                </div>

                {confirmDeleteId === activeNote.id ? (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#B42318]">Hapus catatan ini?</span>
                    <button
                      type="button"
                      onClick={() => {
                        deleteNote(activeNote.id);
                        setConfirmDeleteId(null);
                      }}
                      className="rounded bg-[#B42318] px-2.5 py-1 font-medium text-white hover:bg-[#912018]"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded px-2 py-1 text-[#5B6760] hover:bg-[#EFF3F0]"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeNote.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#5B6760] transition-colors hover:bg-[#FEF2F2] hover:text-[#B42318]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                )}
              </div>

              <input
                type="text"
                value={activeNote.title}
                onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                placeholder="Judul catatan"
                className="w-full bg-transparent text-xl font-bold text-[#17211C] placeholder:text-[#8D9992] focus:outline-none"
              />

              <textarea
                value={activeNote.content}
                onChange={(e) => updateNote(activeNote.id, { content: e.target.value })}
                placeholder="Tulis ringkasan rumus, contoh kasus kerja, pertanyaan, atau rencana proyek Excel Anda..."
                className="min-h-[280px] flex-1 resize-y bg-transparent text-sm leading-relaxed text-[#3E4C44] placeholder:text-[#8D9992] focus:outline-none"
              />
            </div>
          )}
        </div>
      </section>

      {/* Timer Log History */}
      {state.timerLogs.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-[#DFE5E1] bg-white">
          <div className="border-b border-[#DFE5E1] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#17211C]">Riwayat Sesi Timer Fokus</h2>
          </div>
          <div className="divide-y divide-[#EFF3F0]">
            {state.timerLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#17211C]">{log.label}</p>
                  <p className="text-xs text-[#66756D]">{formatIndonesianDate(log.completedAt)}</p>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold text-[#107C41] tabular-nums">
                  +{log.minutes} mnt
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
