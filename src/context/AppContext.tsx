import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CURRICULUM, TOTAL_SESSIONS } from '../data/curriculum';
import { SIMULATOR_SCENARIOS, cloneGrid } from '../data/scenarios';
import {
  CellFormat,
  NavTab,
  NoteTag,
  PersistedAppState,
  QuizAttempt,
  StudyNote,
  TimerLogEntry,
} from '../types/app';
import { calculateStreak, getTodayISO } from '../utils/date';
import { createInitialState, loadState, saveState } from '../utils/storage';

interface TimerContextMeta {
  label: string;
  weekIndex?: number;
  dayIndex?: number;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface AppContextValue {
  state: PersistedAppState;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedWeek: number;
  setSelectedWeek: (weekIdx: number) => void;

  // Derived stats
  completedSessionsCount: number;
  overallProgressPct: number;
  streak: { current: number; longest: number };
  totalFocusMinutes: number;
  todayFocusMinutes: number;
  passedQuizzesCount: number;

  // Progress actions
  toggleDayDone: (weekIdx: number, dayIdx: number) => void;
  toggleTaskDone: (weekIdx: number, dayIdx: number, taskIdx: number) => void;
  resetAllProgress: () => void;

  // Simulator actions
  openSimulatorScenario: (scenarioId: string) => void;
  updateSimulatorCell: (scenarioId: string, cellKey: string, raw: string) => void;
  updateSimulatorCellFormat: (scenarioId: string, cellKey: string, format: CellFormat) => void;
  resetSimulatorScenario: (scenarioId: string) => void;
  markChallengeSolved: (challengeId: string, solved: boolean) => void;

  // Quiz actions
  saveQuizAttempt: (weekIdx: number, correctCount: number, totalQuestions: number) => void;
  openWeekQuiz: (weekIdx: number) => void;
  quizSelectedWeek: number;
  setQuizSelectedWeek: (weekIdx: number) => void;

  // Notes actions
  addNote: (note: {
    title: string;
    content: string;
    tag: NoteTag;
    weekIndex?: number;
    dayIndex?: number;
  }) => StudyNote;
  updateNote: (id: string, patch: Partial<Pick<StudyNote, 'title' | 'content' | 'tag'>>) => void;
  deleteNote: (id: string) => void;

  // Timer state (global across tabs)
  timerOpen: boolean;
  setTimerOpen: (open: boolean) => void;
  timerRunning: boolean;
  timerPresetMinutes: number;
  timerRemainingSec: number;
  timerMeta: TimerContextMeta;
  startTimerForSession: (minutes: number, meta: TimerContextMeta) => void;
  setTimerPreset: (minutes: number) => void;
  toggleTimerRunning: () => void;
  resetTimer: () => void;
  logTimerNow: () => void;

  // Backup
  exportBackupJSON: () => void;
  importBackupJSON: (jsonText: string) => { ok: boolean; error?: string };

  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedAppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<NavTab>('jadwal');
  const [selectedWeek, setSelectedWeek] = useState<number>(0);
  const [quizSelectedWeek, setQuizSelectedWeek] = useState<number>(0);

  // Global focus timer
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerPresetMinutes, setTimerPresetMinutes] = useState(25);
  const [timerRemainingSec, setTimerRemainingSec] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMeta, setTimerMeta] = useState<TimerContextMeta>({ label: 'Sesi Fokus Excel' });

  // Toast notification
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'info' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  // Persist to localStorage on state changes
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Add today to activityDates helper
  const withTodayActivity = useCallback((dates: string[]): string[] => {
    const today = getTodayISO();
    return dates.includes(today) ? dates : [...dates, today];
  }, []);

  const recordTimerCompletion = useCallback(
    (minutesCompleted: number, meta: TimerContextMeta) => {
      if (minutesCompleted <= 0) return;
      const entry: TimerLogEntry = {
        id: `tlog-${Date.now()}`,
        date: getTodayISO(),
        minutes: minutesCompleted,
        label: meta.label,
        weekIndex: meta.weekIndex,
        dayIndex: meta.dayIndex,
        completedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        activityDates: withTodayActivity(prev.activityDates),
        timerLogs: [entry, ...prev.timerLogs].slice(0, 100),
      }));
      showToast(`Sesi fokus ${minutesCompleted} menit tercatat!`, 'success');
    },
    [showToast, withTodayActivity],
  );

  // Timer interval
  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          recordTimerCompletion(timerPresetMinutes, timerMeta);
          return timerPresetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, timerPresetMinutes, timerMeta, recordTimerCompletion]);

  const startTimerForSession = useCallback((minutes: number, meta: TimerContextMeta) => {
    const safeMinutes = Math.max(5, Math.min(180, minutes));
    setTimerPresetMinutes(safeMinutes);
    setTimerRemainingSec(safeMinutes * 60);
    setTimerMeta(meta);
    setTimerOpen(true);
    setTimerRunning(true);
  }, []);

  const setTimerPreset = useCallback((minutes: number) => {
    setTimerRunning(false);
    setTimerPresetMinutes(minutes);
    setTimerRemainingSec(minutes * 60);
  }, []);

  const toggleTimerRunning = useCallback(() => {
    setTimerRunning((prev) => !prev);
  }, []);

  const resetTimer = useCallback(() => {
    setTimerRunning(false);
    setTimerRemainingSec(timerPresetMinutes * 60);
  }, [timerPresetMinutes]);

  const logTimerNow = useCallback(() => {
    const elapsedSec = timerPresetMinutes * 60 - timerRemainingSec;
    const elapsedMin = Math.max(1, Math.round(elapsedSec / 60));
    setTimerRunning(false);
    setTimerRemainingSec(timerPresetMinutes * 60);
    recordTimerCompletion(elapsedMin, timerMeta);
  }, [recordTimerCompletion, timerMeta, timerPresetMinutes, timerRemainingSec]);

  // Derived metrics
  const completedSessionsCount = useMemo(() => {
    let count = 0;
    CURRICULUM.forEach((w) => {
      w.days.forEach((_, di) => {
        if (state.progress[w.index]?.[di]?.done) count++;
      });
    });
    return count;
  }, [state.progress]);

  const overallProgressPct = useMemo(
    () => Math.round((completedSessionsCount / TOTAL_SESSIONS) * 100),
    [completedSessionsCount],
  );

  const streak = useMemo(() => calculateStreak(state.activityDates), [state.activityDates]);

  const totalFocusMinutes = useMemo(
    () => state.timerLogs.reduce((acc, l) => acc + l.minutes, 0),
    [state.timerLogs],
  );

  const todayFocusMinutes = useMemo(() => {
    const today = getTodayISO();
    return state.timerLogs.filter((l) => l.date === today).reduce((acc, l) => acc + l.minutes, 0);
  }, [state.timerLogs]);

  const passedQuizzesCount = useMemo(
    () => Object.values(state.quizResults).filter((q) => q.passed).length,
    [state.quizResults],
  );

  // Progress actions
  const toggleDayDone = useCallback(
    (weekIdx: number, dayIdx: number) => {
      const today = getTodayISO();
      setState((prev) => {
        const cur = prev.progress[weekIdx]?.[dayIdx];
        if (!cur) return prev;
        const nextDone = !cur.done;
        const nextTasks = nextDone ? cur.tasks.map(() => true) : cur.tasks.map(() => false);
        return {
          ...prev,
          activityDates: nextDone ? withTodayActivity(prev.activityDates) : prev.activityDates,
          progress: {
            ...prev.progress,
            [weekIdx]: {
              ...prev.progress[weekIdx],
              [dayIdx]: {
                done: nextDone,
                tasks: nextTasks,
                completedAt: nextDone ? today : undefined,
              },
            },
          },
        };
      });
    },
    [withTodayActivity],
  );

  const toggleTaskDone = useCallback(
    (weekIdx: number, dayIdx: number, taskIdx: number) => {
      const today = getTodayISO();
      setState((prev) => {
        const cur = prev.progress[weekIdx]?.[dayIdx];
        if (!cur) return prev;
        const nextTasks = [...cur.tasks];
        nextTasks[taskIdx] = !nextTasks[taskIdx];
        const allDone = nextTasks.every(Boolean);
        return {
          ...prev,
          activityDates: nextTasks[taskIdx] ? withTodayActivity(prev.activityDates) : prev.activityDates,
          progress: {
            ...prev.progress,
            [weekIdx]: {
              ...prev.progress[weekIdx],
              [dayIdx]: {
                done: allDone,
                tasks: nextTasks,
                completedAt: allDone ? today : undefined,
              },
            },
          },
        };
      });
    },
    [withTodayActivity],
  );

  const resetAllProgress = useCallback(() => {
    setState(createInitialState());
    showToast('Seluruh data progres telah diatur ulang.', 'info');
  }, [showToast]);

  // Simulator actions
  const openSimulatorScenario = useCallback((scenarioId: string) => {
    setState((prev) => ({
      ...prev,
      simulator: {
        ...prev.simulator,
        activeScenarioId: scenarioId,
      },
    }));
    setActiveTab('simulator');
  }, []);

  const updateSimulatorCell = useCallback((scenarioId: string, cellKey: string, raw: string) => {
    setState((prev) => {
      const sheet = prev.simulator.sheets[scenarioId] || {};
      const existing = sheet[cellKey] || { raw: '' };
      return {
        ...prev,
        simulator: {
          ...prev.simulator,
          sheets: {
            ...prev.simulator.sheets,
            [scenarioId]: {
              ...sheet,
              [cellKey]: {
                ...existing,
                raw,
              },
            },
          },
        },
      };
    });
  }, []);

  const updateSimulatorCellFormat = useCallback(
    (scenarioId: string, cellKey: string, format: CellFormat) => {
      setState((prev) => {
        const sheet = prev.simulator.sheets[scenarioId] || {};
        const existing = sheet[cellKey] || { raw: '' };
        return {
          ...prev,
          simulator: {
            ...prev.simulator,
            sheets: {
              ...prev.simulator.sheets,
              [scenarioId]: {
                ...sheet,
                [cellKey]: {
                  ...existing,
                  format,
                },
              },
            },
          },
        };
      });
    },
    [],
  );

  const resetSimulatorScenario = useCallback(
    (scenarioId: string) => {
      const scenario = SIMULATOR_SCENARIOS.find((s) => s.id === scenarioId);
      if (!scenario) return;
      setState((prev) => {
        const nextSolved = { ...prev.simulator.solvedChallenges };
        scenario.challenges.forEach((c) => {
          delete nextSolved[c.id];
        });
        return {
          ...prev,
          simulator: {
            ...prev.simulator,
            sheets: {
              ...prev.simulator.sheets,
              [scenarioId]: cloneGrid(scenario.initialCells),
            },
            solvedChallenges: nextSolved,
          },
        };
      });
      showToast('Lembar kerja skenario telah dikembalikan ke awal.', 'info');
    },
    [showToast],
  );

  const markChallengeSolved = useCallback(
    (challengeId: string, solved: boolean) => {
      setState((prev) => {
        if (Boolean(prev.simulator.solvedChallenges[challengeId]) === solved) return prev;
        return {
          ...prev,
          activityDates: solved ? withTodayActivity(prev.activityDates) : prev.activityDates,
          simulator: {
            ...prev.simulator,
            solvedChallenges: {
              ...prev.simulator.solvedChallenges,
              [challengeId]: solved,
            },
          },
        };
      });
    },
    [withTodayActivity],
  );

  // Quiz actions
  const saveQuizAttempt = useCallback(
    (weekIdx: number, correctCount: number, totalQuestions: number) => {
      const pct = Math.round((correctCount / totalQuestions) * 100);
      setState((prev) => {
        const existing = prev.quizResults[weekIdx];
        const nextAttempt: QuizAttempt = {
          bestScore: Math.max(existing?.bestScore ?? 0, pct),
          lastScore: pct,
          correctCount,
          totalQuestions,
          attempts: (existing?.attempts ?? 0) + 1,
          passed: (existing?.passed ?? false) || pct >= 80,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          activityDates: withTodayActivity(prev.activityDates),
          quizResults: {
            ...prev.quizResults,
            [weekIdx]: nextAttempt,
          },
        };
      });
    },
    [withTodayActivity],
  );

  const openWeekQuiz = useCallback((weekIdx: number) => {
    setQuizSelectedWeek(weekIdx);
    setActiveTab('kuis');
  }, []);

  // Notes actions
  const addNote = useCallback(
    (note: { title: string; content: string; tag: NoteTag; weekIndex?: number; dayIndex?: number }): StudyNote => {
      const now = new Date().toISOString();
      const created: StudyNote = {
        id: `note-${Date.now()}`,
        title: note.title.trim() || 'Catatan Tanpa Judul',
        content: note.content,
        tag: note.tag,
        weekIndex: note.weekIndex,
        dayIndex: note.dayIndex,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        activityDates: withTodayActivity(prev.activityDates),
        notes: [created, ...prev.notes],
      }));
      showToast('Catatan tersimpan di perangkat.', 'success');
      return created;
    },
    [showToast, withTodayActivity],
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<Pick<StudyNote, 'title' | 'content' | 'tag'>>) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n,
        ),
      }));
    },
    [],
  );

  const deleteNote = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      showToast('Catatan dihapus.', 'info');
    },
    [showToast],
  );

  // Backup export/import
  const exportBackupJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kelasexcel-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File cadangan JSON berhasil diunduh.', 'success');
  }, [showToast, state]);

  const importBackupJSON = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<PersistedAppState>;
        if (!parsed || parsed.version !== 1 || !parsed.progress) {
          return { ok: false, error: 'Format file cadangan tidak dikenali atau bukan versi 1.' };
        }
        window.localStorage.setItem('kelasexcel_state_v1', JSON.stringify(parsed));
        setState(loadState());
        showToast('Cadangan data berhasil dipulihkan!', 'success');
        return { ok: true };
      } catch {
        return { ok: false, error: 'File JSON rusak atau tidak dapat dibaca.' };
      }
    },
    [showToast],
  );

  const value: AppContextValue = {
    state,
    activeTab,
    setActiveTab,
    selectedWeek,
    setSelectedWeek,
    completedSessionsCount,
    overallProgressPct,
    streak,
    totalFocusMinutes,
    todayFocusMinutes,
    passedQuizzesCount,
    toggleDayDone,
    toggleTaskDone,
    resetAllProgress,
    openSimulatorScenario,
    updateSimulatorCell,
    updateSimulatorCellFormat,
    resetSimulatorScenario,
    markChallengeSolved,
    saveQuizAttempt,
    openWeekQuiz,
    quizSelectedWeek,
    setQuizSelectedWeek,
    addNote,
    updateNote,
    deleteNote,
    timerOpen,
    setTimerOpen,
    timerRunning,
    timerPresetMinutes,
    timerRemainingSec,
    timerMeta,
    startTimerForSession,
    setTimerPreset,
    toggleTimerRunning,
    resetTimer,
    logTimerNow,
    exportBackupJSON,
    importBackupJSON,
    toast,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus digunakan di dalam AppProvider');
  return ctx;
}
