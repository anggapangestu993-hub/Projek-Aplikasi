export type SessionType =
  | 'teori'
  | 'latihan'
  | 'praktik'
  | 'proyek'
  | 'review'
  | 'istirahat';

export type NavTab = 'jadwal' | 'simulator' | 'kuis' | 'referensi' | 'catatan';

export type CellFormat = 'general' | 'number' | 'currency' | 'percent';

export interface SessionTypeMeta {
  label: string;
  color: string;
  softBg: string;
  border: string;
  dot: string;
}

export interface MonthMeta {
  index: number;
  label: string;
  shortLabel: string;
  level: string;
  accent: string;
  softBg: string;
  border: string;
  summary: string;
}

export interface DaySession {
  dayName: string;
  type: SessionType;
  duration: string;
  durationMinutes: number;
  title: string;
  tasks: string[];
  simulatorScenarioId?: string;
  formulaKeywords?: string[];
}

export interface WeekCurriculum {
  index: number;
  monthIndex: number;
  label: string;
  focus: string;
  description: string;
  days: DaySession[];
}

export interface DayProgress {
  done: boolean;
  tasks: boolean[];
  completedAt?: string; // ISO date YYYY-MM-DD
}

export interface QuizQuestion {
  id: string;
  question: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface WeekQuiz {
  weekIndex: number;
  title: string;
  passingScore: number; // percentage
  questions: QuizQuestion[];
}

export interface QuizAttempt {
  bestScore: number; // percentage 0..100
  lastScore: number; // percentage 0..100
  correctCount: number;
  totalQuestions: number;
  attempts: number;
  passed: boolean;
  updatedAt: string;
}

export type FormulaCategory =
  | 'dasar'
  | 'logika'
  | 'lookup'
  | 'teks'
  | 'tanggal'
  | 'dinamis'
  | 'vba_pq';

export interface FormulaRef {
  name: string;
  category: FormulaCategory;
  syntax: string;
  summary: string;
  params: string[];
  example: string;
  exampleResult: string;
  compatibility: 'Excel & Sheets' | 'Excel 365 & Sheets' | 'Google Sheets' | 'Excel (Power Query / VBA)';
  simulatorScenarioId?: string;
}

export type ShortcutCategory = 'navigasi' | 'edit' | 'format' | 'rumus_data' | 'pivot_vba';

export interface ShortcutRef {
  action: string;
  category: ShortcutCategory;
  windows: string;
  mac: string;
  note?: string;
}

export type NoteTag = 'Rumus' | 'Proyek' | 'Pertanyaan' | 'Ringkasan' | 'Tips';

export interface StudyNote {
  id: string;
  title: string;
  content: string;
  tag: NoteTag;
  weekIndex?: number;
  dayIndex?: number;
  updatedAt: string;
  createdAt: string;
}

export interface TimerLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  label: string;
  weekIndex?: number;
  dayIndex?: number;
  completedAt: string; // ISO string
}

export interface CellData {
  raw: string;
  format?: CellFormat;
  header?: boolean;
  readOnly?: boolean;
  align?: 'left' | 'right' | 'center';
}

export type SheetGrid = Record<string, CellData>;

export interface ScenarioChallenge {
  id: string;
  cell: string;
  prompt: string;
  hint: string;
  expectedNumeric?: number;
  tolerance?: number;
  expectedText?: string;
  mustContainFormula?: string[]; // case-insensitive substrings e.g. ['SUM']
}

export interface SimulatorScenario {
  id: string;
  title: string;
  weekRef: string;
  level: string;
  description: string;
  recommendedFormulas: string[];
  initialCells: SheetGrid;
  challenges: ScenarioChallenge[];
}

export interface PersistedAppState {
  version: 1;
  progress: Record<number, Record<number, DayProgress>>;
  activityDates: string[]; // unique YYYY-MM-DD dates with activity
  quizResults: Record<number, QuizAttempt>;
  notes: StudyNote[];
  timerLogs: TimerLogEntry[];
  simulator: {
    activeScenarioId: string;
    sheets: Record<string, SheetGrid>;
    solvedChallenges: Record<string, boolean>;
  };
}
