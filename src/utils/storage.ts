import { CURRICULUM } from '../data/curriculum';
import { SIMULATOR_SCENARIOS, cloneGrid } from '../data/scenarios';
import { DayProgress, PersistedAppState } from '../types/app';

export const STORAGE_KEY = 'kelasexcel_state_v1';

export function createInitialProgress(): Record<number, Record<number, DayProgress>> {
  const progress: Record<number, Record<number, DayProgress>> = {};
  CURRICULUM.forEach((week) => {
    progress[week.index] = {};
    week.days.forEach((day, dayIdx) => {
      progress[week.index][dayIdx] = {
        done: false,
        tasks: day.tasks.map(() => false),
      };
    });
  });
  return progress;
}

export function createInitialState(): PersistedAppState {
  const sheets: PersistedAppState['simulator']['sheets'] = {};
  SIMULATOR_SCENARIOS.forEach((s) => {
    sheets[s.id] = cloneGrid(s.initialCells);
  });

  return {
    version: 1,
    progress: createInitialProgress(),
    activityDates: [],
    quizResults: {},
    notes: [
      {
        id: 'note-welcome',
        title: 'Panduan Memulai Pelatihan 90 Hari',
        content:
          'Mulai dari Minggu 1 secara berurutan. Setiap kali menyelesaikan sesi teori, praktikkan rumusnya di tab Simulator lalu uji pemahaman Anda lewat tab Kuis. Gunakan tombol Timer Fokus di kanan atas untuk menjaga ritme belajar harian.',
        tag: 'Tips',
        weekIndex: 0,
        dayIndex: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    timerLogs: [],
    simulator: {
      activeScenarioId: SIMULATOR_SCENARIOS[0].id,
      sheets,
      solvedChallenges: {},
    },
  };
}

export function loadState(): PersistedAppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    if (!parsed || parsed.version !== 1) return createInitialState();

    const base = createInitialState();

    // Ensure every week & day exists safely
    const mergedProgress = createInitialProgress();
    if (parsed.progress && typeof parsed.progress === 'object') {
      CURRICULUM.forEach((week) => {
        const savedWeek = parsed.progress?.[week.index];
        if (!savedWeek) return;
        week.days.forEach((day, dayIdx) => {
          const savedDay = savedWeek[dayIdx];
          if (!savedDay) return;
          mergedProgress[week.index][dayIdx] = {
            done: Boolean(savedDay.done),
            tasks: day.tasks.map((_, ti) => Boolean(savedDay.tasks?.[ti])),
            completedAt: savedDay.completedAt,
          };
        });
      });
    }

    const mergedSheets = { ...base.simulator.sheets };
    if (parsed.simulator?.sheets && typeof parsed.simulator.sheets === 'object') {
      for (const [id, sheet] of Object.entries(parsed.simulator.sheets)) {
        if (sheet && typeof sheet === 'object') {
          mergedSheets[id] = sheet;
        }
      }
    }

    return {
      version: 1,
      progress: mergedProgress,
      activityDates: Array.isArray(parsed.activityDates) ? parsed.activityDates : [],
      quizResults: parsed.quizResults && typeof parsed.quizResults === 'object' ? parsed.quizResults : {},
      notes: Array.isArray(parsed.notes) ? parsed.notes : base.notes,
      timerLogs: Array.isArray(parsed.timerLogs) ? parsed.timerLogs : [],
      simulator: {
        activeScenarioId: parsed.simulator?.activeScenarioId || base.simulator.activeScenarioId,
        sheets: mergedSheets,
        solvedChallenges:
          parsed.simulator?.solvedChallenges && typeof parsed.simulator.solvedChallenges === 'object'
            ? parsed.simulator.solvedChallenges
            : {},
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: PersistedAppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}
