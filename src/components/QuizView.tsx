import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRICULUM, MONTHS_META } from '../data/curriculum';
import { WEEKLY_QUIZZES } from '../data/quizzes';

export const QuizView: React.FC = () => {
  const {
    state,
    quizSelectedWeek,
    setQuizSelectedWeek,
    saveQuizAttempt,
    passedQuizzesCount,
  } = useApp();

  const quiz = useMemo(
    () => WEEKLY_QUIZZES.find((q) => q.weekIndex === quizSelectedWeek) || WEEKLY_QUIZZES[0],
    [quizSelectedWeek],
  );
  const week = CURRICULUM[quiz.weekIndex];
  const month = MONTHS_META[week.monthIndex];

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const handleSelectWeek = (wi: number) => {
    setQuizSelectedWeek(wi);
    setAnswers({});
    setSubmitted(false);
  };

  const handlePickOption = (qId: string, optionIdx: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  const allAnswered = quiz.questions.every((q) => answers[q.id] !== undefined);
  const correctCount = quiz.questions.filter((q) => answers[q.id] === q.correctIndex).length;
  const scorePct = Math.round((correctCount / quiz.questions.length) * 100);

  const handleSubmit = () => {
    if (!allAnswered) return;
    setSubmitted(true);
    saveQuizAttempt(quiz.weekIndex, correctCount, quiz.questions.length);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
  };

  const savedResult = state.quizResults[quiz.weekIndex];

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#DFE5E1] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-[#5B6760]">
            Evaluasi Mingguan · 12 Modul · 60 Soal Pilihan Ganda
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#17211C]">
            Kuis Latihan &amp; Evaluasi
          </h1>
        </div>

        <div className="text-left sm:text-right">
          <p className="font-mono text-2xl font-semibold text-[#107C41] tabular-nums">
            {passedQuizzesCount}/12
          </p>
          <p className="text-xs text-[#66756D]">minggu lulus (skor ≥ 80%)</p>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Week List */}
        <aside className="rounded-xl border border-[#DFE5E1] bg-white p-3 lg:col-span-4">
          <p className="px-3 py-2 text-xs font-semibold text-[#5B6760]">Pilih Modul Mingguan</p>
          <div className="divide-y divide-[#EFF3F0]">
            {CURRICULUM.map((w) => {
              const res = state.quizResults[w.index];
              const isActive = w.index === quizSelectedWeek;
              return (
                <button
                  key={w.index}
                  type="button"
                  onClick={() => handleSelectWeek(w.index)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                    isActive ? 'bg-[#E6F4EC] text-[#0B5E31]' : 'hover:bg-[#F6F8F7]'
                  }`}
                >
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        isActive ? 'text-[#0B5E31]' : 'text-[#17211C]'
                      }`}
                    >
                      {w.label}
                    </p>
                    <p className="truncate text-[11px] text-[#5B6760]">{w.focus}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                    {res ? (
                      <span className={res.passed ? 'font-semibold text-[#107C41]' : 'text-[#C27112]'}>
                        {res.bestScore}% {res.passed ? '✓' : ''}
                      </span>
                    ) : (
                      <span className="text-[#8D9992]">—</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Quiz Panel */}
        <section className="space-y-5 lg:col-span-8">
          {/* Quiz Header Card */}
          <div className="rounded-xl border border-[#DFE5E1] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#5B6760]">
                  {month.shortLabel} · {month.level} · {quiz.questions.length} Soal · Lulus ≥ {quiz.passingScore}%
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#17211C]">{quiz.title}</h2>
              </div>
              {savedResult && !submitted && (
                <div className="text-right">
                  <p className="font-mono text-sm font-semibold text-[#17211C] tabular-nums">
                    Terbaik: {savedResult.bestScore}%
                  </p>
                  <p className="text-xs text-[#66756D]">
                    {savedResult.passed ? 'Status: Lulus' : 'Status: Belum lulus'} · {savedResult.attempts}× percobaan
                  </p>
                </div>
              )}
            </div>

            {submitted && (
              <div
                className={`mt-5 flex flex-col items-start justify-between gap-4 rounded-lg border p-4 sm:flex-row sm:items-center ${
                  scorePct >= quiz.passingScore
                    ? 'border-[#B8DEC8] bg-[#E6F4EC] text-[#0B5E31]'
                    : 'border-[#EDD4B0] bg-[#FCF3E6] text-[#8C4F08]'
                }`}
              >
                <div>
                  <p className="text-base font-bold tabular-nums">
                    Skor Anda: {scorePct}% ({correctCount}/{quiz.questions.length} benar)
                  </p>
                  <p className="mt-0.5 text-xs">
                    {scorePct >= quiz.passingScore
                      ? 'Selamat! Anda sudah menguasai materi minggu ini. Lanjut ke minggu berikutnya.'
                      : 'Tinjau penjelasan di bawah ini lalu ulangi kuis untuk mencapai skor minimal 80%.'}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 bg-white/80 px-3.5 py-2 text-xs font-semibold transition-colors hover:bg-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Ulangi
                  </button>
                  {quizSelectedWeek < WEEKLY_QUIZZES.length - 1 && (
                    <button
                      type="button"
                      onClick={() => handleSelectWeek(quizSelectedWeek + 1)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#107C41] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B5E31]"
                    >
                      Minggu {quizSelectedWeek + 2}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Questions */}
          <div className="space-y-4">
            {quiz.questions.map((q, qIdx) => {
              const chosen = answers[q.id];
              const isCorrect = chosen === q.correctIndex;
              return (
                <article
                  key={q.id}
                  className="rounded-xl border border-[#DFE5E1] bg-white p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold leading-relaxed text-[#17211C] sm:text-[15px]">
                      <span className="mr-2 font-mono text-[#66756D]">{qIdx + 1}.</span>
                      {q.question}
                    </h3>
                    {submitted && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${
                          isCorrect ? 'text-[#107C41]' : 'text-[#B42318]'
                        }`}
                      >
                        {isCorrect ? (
                          <>
                            <Check className="h-4 w-4" /> Benar
                          </>
                        ) : (
                          <>
                            <X className="h-4 w-4" /> Kurang tepat
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = chosen === optIdx;
                      const isAnswer = optIdx === q.correctIndex;

                      let cls =
                        'border-[#DFE5E1] bg-white text-[#3E4C44] hover:border-[#C5D0C9] hover:bg-[#F6F8F7]';
                      if (!submitted && isPicked) {
                        cls = 'border-[#107C41] bg-[#E6F4EC] text-[#0B5E31] font-medium';
                      } else if (submitted && isAnswer) {
                        cls = 'border-[#107C41] bg-[#E6F4EC] text-[#0B5E31] font-medium';
                      } else if (submitted && isPicked && !isAnswer) {
                        cls = 'border-[#DC2626]/40 bg-[#FEF2F2] text-[#B42318]';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={submitted}
                          onClick={() => handlePickOption(q.id, optIdx)}
                          className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors disabled:cursor-default ${cls}`}
                        >
                          <span className="mt-0.5 font-mono text-xs font-semibold opacity-75">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span className="leading-snug">{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {submitted && (
                    <div className="mt-4 rounded-lg bg-[#F6F8F7] px-4 py-3 text-xs leading-relaxed text-[#4D5B53]">
                      <span className="font-semibold text-[#17211C]">Pembahasan: </span>
                      {q.explanation}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {!submitted && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#DFE5E1] bg-white px-6 py-4">
              <p className="text-xs text-[#5B6760] tabular-nums">
                Terjawab: {Object.keys(answers).length}/{quiz.questions.length} soal
              </p>
              <button
                type="button"
                disabled={!allAnswered}
                onClick={handleSubmit}
                className="rounded-lg bg-[#107C41] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B5E31] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Periksa Jawaban
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
