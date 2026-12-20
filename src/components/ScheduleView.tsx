import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  ChevronRight,
  ClipboardCheck,
  Flame,
  Search,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRICULUM, MONTHS_META, SESSION_TYPES, TOTAL_SESSIONS } from '../data/curriculum';
import { SessionType } from '../types/app';
import { SessionDetailModal } from './SessionDetailModal';

const TYPE_FILTERS: { id: SessionType | 'all'; label: string }[] = [
  { id: 'all', label: 'Semua Tipe' },
  { id: 'teori', label: 'Teori' },
  { id: 'latihan', label: 'Latihan' },
  { id: 'praktik', label: 'Praktik' },
  { id: 'proyek', label: 'Proyek' },
  { id: 'review', label: 'Review' },
  { id: 'istirahat', label: 'Istirahat' },
];

export const ScheduleView: React.FC = () => {
  const {
    state,
    selectedWeek,
    setSelectedWeek,
    completedSessionsCount,
    overallProgressPct,
    streak,
    todayFocusMinutes,
    passedQuizzesCount,
    toggleDayDone,
    toggleTaskDone,
    openWeekQuiz,
    openSimulatorScenario,
    startTimerForSession,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState<SessionType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailTarget, setDetailTarget] = useState<{ weekIndex: number; dayIndex: number } | null>(
    null,
  );

  const currentWeek = CURRICULUM[selectedWeek];
  const currentMonth = MONTHS_META[currentWeek.monthIndex];

  const weekDoneCount = useMemo(
    () => currentWeek.days.filter((_, di) => state.progress[selectedWeek]?.[di]?.done).length,
    [currentWeek.days, selectedWeek, state.progress],
  );
  const weekPct = Math.round((weekDoneCount / currentWeek.days.length) * 100);

  // Determine next unfinished session for quick resume CTA
  const nextSession = useMemo(() => {
    for (const w of CURRICULUM) {
      for (let di = 0; di < w.days.length; di++) {
        if (!state.progress[w.index]?.[di]?.done && w.days[di].type !== 'istirahat') {
          return { weekIndex: w.index, dayIndex: di, week: w, day: w.days[di] };
        }
      }
    }
    return null;
  }, [state.progress]);

  // Monthly progress summaries
  const monthProgress = useMemo(() => {
    return MONTHS_META.map((m) => {
      const weeks = CURRICULUM.filter((w) => w.monthIndex === m.index);
      const total = weeks.reduce((acc, w) => acc + w.days.length, 0);
      const done = weeks.reduce(
        (acc, w) => acc + w.days.filter((_, di) => state.progress[w.index]?.[di]?.done).length,
        0,
      );
      return { ...m, total, done, pct: Math.round((done / total) * 100) };
    });
  }, [state.progress]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  // When searching across curriculum, display matching results from all 12 weeks
  const searchResults = useMemo(() => {
    if (!normalizedSearch) return [];
    const results: { weekIndex: number; dayIndex: number; weekLabel: string; monthShort: string }[] = [];
    CURRICULUM.forEach((w) => {
      w.days.forEach((d, di) => {
        if (typeFilter !== 'all' && d.type !== typeFilter) return;
        const hay = `${d.title} ${d.dayName} ${w.focus} ${d.tasks.join(' ')}`.toLowerCase();
        if (hay.includes(normalizedSearch)) {
          results.push({
            weekIndex: w.index,
            dayIndex: di,
            weekLabel: w.label,
            monthShort: MONTHS_META[w.monthIndex].shortLabel,
          });
        }
      });
    });
    return results;
  }, [normalizedSearch, typeFilter]);

  const filteredDays = useMemo(() => {
    return currentWeek.days
      .map((day, dayIndex) => ({ day, dayIndex }))
      .filter(({ day }) => typeFilter === 'all' || day.type === typeFilter);
  }, [currentWeek.days, typeFilter]);

  const quizStatus = state.quizResults[selectedWeek];

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Summary Row */}
      <section className="flex flex-col justify-between gap-6 border-b border-[#DFE5E1] pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#5B6760]">
            Program 3 Bulan · 12 Minggu · {TOTAL_SESSIONS} Sesi Terstruktur
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#17211C] sm:text-4xl [text-wrap:balance]">
            Pelatihan Harian Microsoft Excel &amp; Google Sheets
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#4D5B53]">
            Tandai tugas harian Anda satu per satu, praktikkan rumus langsung di Simulator, lalu evaluasi pemahaman setiap akhir minggu.
          </p>
        </div>

        {/* Single primary resume CTA */}
        {nextSession && (
          <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
            <p className="text-xs text-[#5B6760]">
              Lanjutkan berikutnya · {nextSession.week.label}, {nextSession.day.dayName}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedWeek(nextSession.weekIndex);
                setDetailTarget({
                  weekIndex: nextSession.weekIndex,
                  dayIndex: nextSession.dayIndex,
                });
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#107C41] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B5E31]"
            >
              <span className="max-w-[240px] truncate">{nextSession.day.title}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        )}
      </section>

      {/* Clean KPI Strip (Single elevation, hairline border, tabular numerals) */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#DFE5E1] bg-white p-5">
          <p className="text-xs font-medium text-[#5B6760]">Progres Program</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#17211C] tabular-nums">
              {overallProgressPct}%
            </span>
            <span className="text-xs text-[#5B6760] tabular-nums">
              {completedSessionsCount}/{TOTAL_SESSIONS} sesi
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFF3F0]">
            <div
              className="h-full rounded-full bg-[#107C41] transition-all duration-300"
              style={{ width: `${overallProgressPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#DFE5E1] bg-white p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[#5B6760]">
            <Flame className="h-3.5 w-3.5 text-[#C27112]" />
            Streak Harian
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#17211C] tabular-nums">
              {streak.current} hari
            </span>
          </div>
          <p className="mt-2 text-xs text-[#66756D] tabular-nums">
            Rekor terbaik: {streak.longest} hari beruntun
          </p>
        </div>

        <div className="rounded-xl border border-[#DFE5E1] bg-white p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[#5B6760]">
            <Timer className="h-3.5 w-3.5 text-[#107C41]" />
            Fokus Hari Ini
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#17211C] tabular-nums">
              {todayFocusMinutes} mnt
            </span>
          </div>
          <p className="mt-2 text-xs text-[#66756D] tabular-nums">
            Total: {state.timerLogs.reduce((a, b) => a + b.minutes, 0)} menit tercatat
          </p>
        </div>

        <div className="rounded-xl border border-[#DFE5E1] bg-white p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[#5B6760]">
            <ClipboardCheck className="h-3.5 w-3.5 text-[#4B409B]" />
            Evaluasi Kuis
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#17211C] tabular-nums">
              {passedQuizzesCount}/12
            </span>
            <span className="text-xs text-[#5B6760]">lulus</span>
          </div>
          <p className="mt-2 text-xs text-[#66756D]">Ambang kelulusan 80% per minggu</p>
        </div>
      </section>

      {/* 3-Month / 12-Week Selector */}
      <section className="rounded-xl border border-[#DFE5E1] bg-white p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-3">
          {monthProgress.map((month) => {
            const weeks = CURRICULUM.filter((w) => w.monthIndex === month.index);
            return (
              <div key={month.index} className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#17211C]">{month.label}</h2>
                    <p className="text-xs text-[#66756D]">
                      {month.level} · {month.done}/{month.total} sesi
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium text-[#4D5B53] tabular-nums">
                    {month.pct}%
                  </span>
                </div>

                <div className="h-1 w-full overflow-hidden rounded-full bg-[#EFF3F0]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${month.pct}%`, backgroundColor: month.accent }}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {weeks.map((week) => {
                    const isSelected = week.index === selectedWeek && !normalizedSearch;
                    const doneCnt = week.days.filter(
                      (_, di) => state.progress[week.index]?.[di]?.done,
                    ).length;
                    const isAllDone = doneCnt === week.days.length;

                    return (
                      <button
                        key={week.index}
                        type="button"
                        onClick={() => {
                          setSelectedWeek(week.index);
                          setSearchQuery('');
                        }}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          isSelected
                            ? 'border-transparent text-white'
                            : isAllDone
                              ? 'border-[#B8DEC8] bg-[#E6F4EC] text-[#0B5E31] hover:bg-[#D5ECDF]'
                              : 'border-[#DFE5E1] bg-white text-[#4D5B53] hover:bg-[#F6F8F7] hover:text-[#17211C]'
                        }`}
                        style={
                          isSelected
                            ? { backgroundColor: month.accent, borderColor: month.accent }
                            : undefined
                        }
                      >
                        {isAllDone && !isSelected && <Check className="h-3 w-3" />}
                        <span>{week.label}</span>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            isSelected ? 'text-white/85' : 'text-[#66756D]'
                          }`}
                        >
                          {doneCnt}/7
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#66756D]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari topik di seluruh 12 minggu..."
            className="w-full rounded-lg border border-[#DFE5E1] bg-white py-2 pl-9 pr-3 text-sm text-[#17211C] placeholder:text-[#66756D] focus:border-[#107C41] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {TYPE_FILTERS.map((f) => {
            const active = typeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#17211C] text-white'
                    : 'text-[#4D5B53] hover:bg-[#EFF3F0] hover:text-[#17211C]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Search Results Mode */}
      {normalizedSearch ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#17211C]">
              Hasil pencarian untuk &ldquo;{searchQuery}&rdquo;
            </h2>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-medium text-[#107C41] hover:underline"
            >
              Kembali ke {currentWeek.label}
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="rounded-xl border border-[#DFE5E1] bg-white px-6 py-12 text-center">
              <p className="text-sm font-medium text-[#17211C]">
                Tidak ada sesi yang cocok dengan kata kunci tersebut.
              </p>
              <p className="mt-1 text-xs text-[#66756D]">
                Coba gunakan istilah seperti VLOOKUP, PivotTable, VBA, atau SUMIFS.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#DFE5E1] rounded-xl border border-[#DFE5E1] bg-white">
              {searchResults.map(({ weekIndex, dayIndex, weekLabel, monthShort }) => {
                const d = CURRICULUM[weekIndex].days[dayIndex];
                const t = SESSION_TYPES[d.type];
                const isDone = state.progress[weekIndex]?.[dayIndex]?.done;
                return (
                  <button
                    key={`${weekIndex}-${dayIndex}`}
                    type="button"
                    onClick={() => {
                      setSelectedWeek(weekIndex);
                      setDetailTarget({ weekIndex, dayIndex });
                    }}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#F6F8F7]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-[#66756D]">
                        {monthShort} · {weekLabel} · {d.dayName} · {t.label} · {d.duration}
                      </p>
                      <p
                        className={`mt-0.5 truncate text-sm font-semibold ${
                          isDone ? 'text-[#66756D] line-through' : 'text-[#17211C]'
                        }`}
                      >
                        {d.title}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#66756D]" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* Active Week Hero & Daily Cards */
        <section className="space-y-5">
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-[#DFE5E1] bg-white p-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#5B6760]">
                {currentMonth.level} · {currentMonth.shortLabel} · {currentWeek.label}
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[#17211C]">
                {currentWeek.focus}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4D5B53]">
                {currentWeek.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 md:flex-col md:items-end md:gap-2">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-2xl font-semibold text-[#17211C] tabular-nums">
                  {weekPct}%
                </span>
                <span className="text-xs text-[#66756D] tabular-nums">
                  {weekDoneCount}/7 sesi selesai
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openWeekQuiz(selectedWeek)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE5E1] bg-[#F6F8F7] px-3.5 py-1.5 text-xs font-medium text-[#17211C] transition-colors hover:bg-[#E6F4EC] hover:text-[#0B5E31]"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>
                    Kuis {currentWeek.label}
                    {quizStatus ? ` (${quizStatus.bestScore}%)` : ''}
                  </span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={selectedWeek === 0}
                    onClick={() => setSelectedWeek(selectedWeek - 1)}
                    aria-label="Minggu sebelumnya"
                    className="rounded-lg border border-[#DFE5E1] p-1.5 text-[#4D5B53] transition-colors hover:bg-[#F6F8F7] disabled:opacity-35"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedWeek === CURRICULUM.length - 1}
                    onClick={() => setSelectedWeek(selectedWeek + 1)}
                    aria-label="Minggu berikutnya"
                    className="rounded-lg border border-[#DFE5E1] p-1.5 text-[#4D5B53] transition-colors hover:bg-[#F6F8F7] disabled:opacity-35"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 7-Day Grid */}
          {filteredDays.length === 0 ? (
            <div className="rounded-xl border border-[#DFE5E1] bg-white px-6 py-10 text-center">
              <p className="text-sm text-[#5B6760]">
                Tidak ada sesi bertipe tersebut di {currentWeek.label}.
              </p>
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className="mt-2 text-xs font-medium text-[#107C41] hover:underline"
              >
                Tampilkan semua tipe
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredDays.map(({ day, dayIndex }) => {
                const progress = state.progress[selectedWeek]?.[dayIndex] || {
                  done: false,
                  tasks: day.tasks.map(() => false),
                };
                const typeMeta = SESSION_TYPES[day.type];
                const isRest = day.type === 'istirahat';
                const doneTasks = progress.tasks.filter(Boolean).length;

                return (
                  <article
                    key={dayIndex}
                    className={`flex flex-col justify-between rounded-xl border border-[#DFE5E1] bg-white transition-colors ${
                      progress.done ? 'bg-[#FAFBF9]' : ''
                    } ${isRest ? 'bg-[#F8FAF9]' : ''}`}
                  >
                    {/* Card Header */}
                    <div>
                      <div className="flex items-start justify-between gap-3 border-b border-[#EFF3F0] px-5 py-4">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => toggleDayDone(selectedWeek, dayIndex)}
                            aria-label={`Tandai ${day.dayName} selesai`}
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              progress.done
                                ? 'border-transparent text-white'
                                : 'border-[#C5D0C9] bg-white text-transparent hover:border-[#107C41]'
                            }`}
                            style={
                              progress.done ? { backgroundColor: typeMeta.dot } : undefined
                            }
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </button>

                          <div className="min-w-0">
                            <p className="text-xs font-medium" style={{ color: typeMeta.color }}>
                              {day.dayName} · {typeMeta.label} · {day.duration}
                            </p>
                            <h3
                              className={`mt-0.5 text-sm font-semibold leading-snug ${
                                progress.done ? 'text-[#66756D] line-through' : 'text-[#17211C]'
                              }`}
                            >
                              {day.title}
                            </h3>
                          </div>
                        </div>

                        <span className="shrink-0 font-mono text-xs text-[#66756D] tabular-nums">
                          {doneTasks}/{day.tasks.length}
                        </span>
                      </div>

                      {/* Tasks */}
                      <ul className="space-y-1 px-3 py-3">
                        {day.tasks.map((task, ti) => {
                          const taskDone = progress.tasks[ti];
                          return (
                            <li key={ti}>
                              <button
                                type="button"
                                onClick={() => toggleTaskDone(selectedWeek, dayIndex, ti)}
                                className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs leading-relaxed transition-colors hover:bg-[#F6F8F7]"
                              >
                                <span
                                  className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-[4px] border flex items-center justify-center transition-colors ${
                                    taskDone
                                      ? 'border-[#107C41] bg-[#107C41] text-white'
                                      : 'border-[#C5D0C9] bg-white text-transparent'
                                  }`}
                                >
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                </span>
                                <span
                                  className={
                                    taskDone ? 'text-[#66756D] line-through' : 'text-[#4D5B53]'
                                  }
                                >
                                  {task}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="flex items-center justify-between gap-2 border-t border-[#EFF3F0] px-5 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            startTimerForSession(Math.min(60, day.durationMinutes), {
                              label: `${currentWeek.label} · ${day.dayName}: ${day.title}`,
                              weekIndex: selectedWeek,
                              dayIndex,
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#4D5B53] transition-colors hover:text-[#107C41]"
                        >
                          <Timer className="h-3.5 w-3.5" />
                          Timer
                        </button>

                        {day.simulatorScenarioId && (
                          <button
                            type="button"
                            onClick={() => openSimulatorScenario(day.simulatorScenarioId!)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#107C41] transition-colors hover:text-[#0B5E31]"
                          >
                            <Calculator className="h-3.5 w-3.5" />
                            Latih
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setDetailTarget({ weekIndex: selectedWeek, dayIndex })}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#17211C] transition-colors hover:text-[#107C41]"
                      >
                        Detail
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {detailTarget && (
        <SessionDetailModal
          weekIndex={detailTarget.weekIndex}
          dayIndex={detailTarget.dayIndex}
          onClose={() => setDetailTarget(null)}
        />
      )}
    </div>
  );
};
