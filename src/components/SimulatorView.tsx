import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SIMULATOR_SCENARIOS } from '../data/scenarios';
import { CellFormat, ScenarioChallenge } from '../types/app';
import {
  COLUMNS,
  ROW_COUNT,
  evaluateSheet,
  exportSheetToCSV,
  formatCellValue,
  isExcelError,
} from '../utils/formulaEngine';

function checkChallengePass(
  challenge: ScenarioChallenge,
  raw: string,
  computed: unknown,
): boolean {
  if (!raw.trim()) return false;
  if (isExcelError(computed)) return false;

  if (challenge.mustContainFormula && challenge.mustContainFormula.length > 0) {
    if (!raw.trim().startsWith('=')) return false;
    const upperRaw = raw.toUpperCase();
    for (const kw of challenge.mustContainFormula) {
      if (!upperRaw.includes(kw.toUpperCase())) return false;
    }
  }

  if (challenge.expectedNumeric !== undefined) {
    if (typeof computed !== 'number') return false;
    const tol = challenge.tolerance ?? 0.01;
    return Math.abs(computed - challenge.expectedNumeric) <= tol;
  }

  if (challenge.expectedText !== undefined) {
    return String(computed ?? '').trim().toLowerCase() === challenge.expectedText.trim().toLowerCase();
  }

  return true;
}

export const SimulatorView: React.FC = () => {
  const {
    state,
    openSimulatorScenario,
    updateSimulatorCell,
    updateSimulatorCellFormat,
    resetSimulatorScenario,
    markChallengeSolved,
    showToast,
  } = useApp();

  const activeScenario = useMemo(
    () =>
      SIMULATOR_SCENARIOS.find((s) => s.id === state.simulator.activeScenarioId) ||
      SIMULATOR_SCENARIOS[0],
    [state.simulator.activeScenarioId],
  );

  const sheet = state.simulator.sheets[activeScenario.id] || activeScenario.initialCells;
  const evaluated = useMemo(() => evaluateSheet(sheet), [sheet]);

  const [selectedCell, setSelectedCell] = useState<string>(
    activeScenario.challenges[0]?.cell || 'A1',
  );
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const formulaInputRef = useRef<HTMLInputElement>(null);

  // Sync selected cell when scenario changes
  useEffect(() => {
    const target = activeScenario.challenges[0]?.cell || 'A1';
    setSelectedCell(target);
    setEditingCell(null);
    setDraftValue(sheet[target]?.raw ?? '');
    setConfirmReset(false);
  }, [activeScenario.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync draft when selected cell changes
  useEffect(() => {
    if (!editingCell) {
      setDraftValue(sheet[selectedCell]?.raw ?? '');
    }
  }, [selectedCell, sheet, editingCell]);

  // Evaluate challenge statuses and persist newly solved ones
  const challengeStatuses = useMemo(() => {
    return activeScenario.challenges.map((ch) => {
      const cellRaw = sheet[ch.cell]?.raw ?? '';
      const computed = evaluated[ch.cell];
      const passed = checkChallengePass(ch, cellRaw, computed);
      return { challenge: ch, passed };
    });
  }, [activeScenario.challenges, evaluated, sheet]);

  useEffect(() => {
    challengeStatuses.forEach(({ challenge, passed }) => {
      if (passed && !state.simulator.solvedChallenges[challenge.id]) {
        markChallengeSolved(challenge.id, true);
      }
    });
  }, [challengeStatuses, markChallengeSolved, state.simulator.solvedChallenges]);

  const commitValue = (cellKey: string, value: string) => {
    if (sheet[cellKey]?.readOnly) return;
    updateSimulatorCell(activeScenario.id, cellKey, value);
    setEditingCell(null);
  };

  const moveSelection = (colDelta: number, rowDelta: number) => {
    const colChar = selectedCell.replace(/\d+/g, '');
    const rowNum = parseInt(selectedCell.replace(/\D+/g, ''), 10);
    const colIdx = COLUMNS.indexOf(colChar);
    const nextCol = Math.max(0, Math.min(COLUMNS.length - 1, colIdx + colDelta));
    const nextRow = Math.max(1, Math.min(ROW_COUNT, rowNum + rowDelta));
    setSelectedCell(`${COLUMNS[nextCol]}${nextRow}`);
  };

  const handleGridKeyDown = (e: React.KeyboardEvent, cellKey: string) => {
    if (editingCell === cellKey) {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitValue(cellKey, draftValue);
        moveSelection(0, 1);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        commitValue(cellKey, draftValue);
        moveSelection(e.shiftKey ? -1 : 1, 0);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setDraftValue(sheet[cellKey]?.raw ?? '');
        setEditingCell(null);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveSelection(0, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveSelection(0, 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveSelection(-1, 0);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveSelection(1, 0);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      moveSelection(e.shiftKey ? -1 : 1, 0);
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      if (!sheet[cellKey]?.readOnly) {
        setEditingCell(cellKey);
        setDraftValue(sheet[cellKey]?.raw ?? '');
      }
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (!sheet[cellKey]?.readOnly) {
        e.preventDefault();
        updateSimulatorCell(activeScenario.id, cellKey, '');
      }
    }
  };

  const handleExportCSV = () => {
    const csv = exportSheetToCSV(sheet, evaluated);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kelasexcel-${activeScenario.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Spreadsheet diekspor ke format CSV.', 'success');
  };

  const activeCellData = sheet[selectedCell];
  const activeFormat: CellFormat = activeCellData?.format || 'general';
  const passedCount = challengeStatuses.filter((c) => c.passed).length;

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#DFE5E1] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-[#5B6760]">
            Laboratorium Praktik · Mendukung SUM, AVERAGE, IF, SUMIFS, VLOOKUP, INDEX+MATCH, Teks &amp; Tanggal
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#17211C]">
            Simulator Rumus Excel
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 rounded-lg border border-[#DFE5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#17211C] transition-colors hover:bg-[#EFF3F0]"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>

          {confirmReset ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#EDD4B0] bg-[#FCF3E6] px-2.5 py-1.5 text-xs">
              <span className="font-medium text-[#8C4F08]">Reset sheet?</span>
              <button
                type="button"
                onClick={() => {
                  resetSimulatorScenario(activeScenario.id);
                  setConfirmReset(false);
                }}
                className="rounded bg-[#C27112] px-2 py-0.5 font-medium text-white hover:bg-[#9C5A0E]"
              >
                Ya
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded px-2 py-0.5 font-medium text-[#5B6760] hover:bg-black/5"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DFE5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#4D5B53] transition-colors hover:bg-[#EFF3F0] hover:text-[#17211C]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </button>
          )}
        </div>
      </section>

      {/* Scenario Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SIMULATOR_SCENARIOS.map((sc) => {
          const isActive = sc.id === activeScenario.id;
          const scSolved = sc.challenges.filter((c) => state.simulator.solvedChallenges[c.id]).length;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => openSimulatorScenario(sc.id)}
              className={`whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-[#107C41] bg-[#107C41] text-white'
                  : 'border-[#DFE5E1] bg-white text-[#4D5B53] hover:bg-[#EFF3F0] hover:text-[#17211C]'
              }`}
            >
              <span>{sc.title}</span>
              {sc.challenges.length > 0 && (
                <span
                  className={`ml-2 font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-white/85' : 'text-[#66756D]'
                  }`}
                >
                  {scSolved}/{sc.challenges.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Two-zone layout: Spreadsheet (Left 68%) + Challenge Deck (Right 32%) */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Zone: Mini Spreadsheet */}
        <section className="overflow-hidden rounded-xl border border-[#DFE5E1] bg-white lg:col-span-8">
          {/* Toolbar + Format Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE5E1] bg-[#F8FAF9] px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs text-[#5B6760]">
              <span className="font-semibold text-[#17211C]">{activeScenario.title}</span>
              <span aria-hidden="true">·</span>
              <span>{activeScenario.weekRef}</span>
              <span aria-hidden="true">·</span>
              <span>{activeScenario.level}</span>
            </div>

            <div className="flex items-center gap-1" role="group" aria-label="Format tampilan sel">
              {(
                [
                  { id: 'general', label: 'Umum' },
                  { id: 'number', label: '1.234' },
                  { id: 'currency', label: 'Rp' },
                  { id: 'percent', label: '%' },
                ] as { id: CellFormat; label: string }[]
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  disabled={activeCellData?.readOnly}
                  onClick={() => updateSimulatorCellFormat(activeScenario.id, selectedCell, fmt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
                    activeFormat === fmt.id
                      ? 'bg-[#E6F4EC] text-[#0B5E31]'
                      : 'text-[#4D5B53] hover:bg-[#EFF3F0]'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Formula Bar */}
          <div className="flex items-center border-b border-[#DFE5E1] bg-white">
            <div className="flex h-10 w-16 shrink-0 items-center justify-center border-r border-[#DFE5E1] bg-[#F6F8F7] font-mono text-xs font-semibold text-[#17211C]">
              {selectedCell}
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center border-r border-[#EFF3F0] font-mono text-xs italic text-[#107C41]">
              fx
            </div>
            <input
              ref={formulaInputRef}
              type="text"
              value={editingCell === selectedCell ? draftValue : (activeCellData?.raw ?? '')}
              disabled={activeCellData?.readOnly}
              onFocus={() => {
                if (!activeCellData?.readOnly) {
                  setEditingCell(selectedCell);
                  setDraftValue(activeCellData?.raw ?? '');
                }
              }}
              onChange={(e) => setDraftValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitValue(selectedCell, draftValue);
                  moveSelection(0, 1);
                  formulaInputRef.current?.blur();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setDraftValue(activeCellData?.raw ?? '');
                  setEditingCell(null);
                  formulaInputRef.current?.blur();
                }
              }}
              onBlur={() => {
                if (editingCell === selectedCell) {
                  commitValue(selectedCell, draftValue);
                }
              }}
              placeholder={
                activeCellData?.readOnly
                  ? 'Sel data terkunci (gunakan sel kosong target)'
                  : 'Ketik angka, teks, atau rumus diawali = ...'
              }
              className="h-10 flex-1 bg-white px-3 font-mono text-sm text-[#17211C] placeholder:font-sans placeholder:text-xs placeholder:text-[#84928A] focus:outline-none disabled:bg-[#F8FAF9] disabled:text-[#5B6760]"
            />
          </div>

          {/* Grid */}
          <div className="grid-scroll overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse table-fixed">
              <thead>
                <tr>
                  <th className="w-10 border-b border-r border-[#DFE5E1] bg-[#F1F4F2] py-1.5 text-center font-mono text-[11px] font-medium text-[#66756D]" />
                  {COLUMNS.map((col) => {
                    const isActiveCol = selectedCell.replace(/\d+/g, '') === col;
                    return (
                      <th
                        key={col}
                        className={`w-[115px] border-b border-r border-[#DFE5E1] py-1.5 text-center font-mono text-[11px] font-semibold last:border-r-0 ${
                          isActiveCol
                            ? 'bg-[#E6F4EC] text-[#0B5E31]'
                            : 'bg-[#F1F4F2] text-[#4D5B53]'
                        }`}
                      >
                        {col}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: ROW_COUNT }, (_, rIdx) => {
                  const rowNum = rIdx + 1;
                  const isActiveRow = parseInt(selectedCell.replace(/\D+/g, ''), 10) === rowNum;
                  return (
                    <tr key={rowNum}>
                      <td
                        className={`border-b border-r border-[#DFE5E1] py-1 text-center font-mono text-[11px] font-medium tabular-nums ${
                          isActiveRow
                            ? 'bg-[#E6F4EC] text-[#0B5E31]'
                            : 'bg-[#F1F4F2] text-[#66756D]'
                        }`}
                      >
                        {rowNum}
                      </td>
                      {COLUMNS.map((col) => {
                        const key = `${col}${rowNum}`;
                        const cell = sheet[key];
                        const isSelected = selectedCell === key;
                        const isEditing = editingCell === key;
                        const val = evaluated[key];
                        const isErr = isExcelError(val);
                        const isChallengeTarget = activeScenario.challenges.some(
                          (c) => c.cell === key,
                        );
                        const isSolvedTarget = challengeStatuses.some(
                          (cs) => cs.challenge.cell === key && cs.passed,
                        );

                        const formatted = formatCellValue(val, cell?.format);
                        const shouldAlignRight =
                          cell?.align === 'right' ||
                          (typeof val === 'number' && cell?.align !== 'center' && cell?.align !== 'left');

                        return (
                          <td
                            key={key}
                            tabIndex={0}
                            onClick={() => {
                              if (editingCell && editingCell !== key) {
                                commitValue(editingCell, draftValue);
                              }
                              setSelectedCell(key);
                            }}
                            onDoubleClick={() => {
                              if (!cell?.readOnly) {
                                setSelectedCell(key);
                                setEditingCell(key);
                                setDraftValue(cell?.raw ?? '');
                              }
                            }}
                            onKeyDown={(e) => handleGridKeyDown(e, key)}
                            className={`relative h-9 border-b border-r border-[#E6ECE8] px-2 text-xs last:border-r-0 focus:outline-none ${
                              cell?.header
                                ? 'bg-[#F4F7F5] font-semibold text-[#17211C]'
                                : isSolvedTarget
                                  ? 'bg-[#EDF8F1] text-[#0B5E31]'
                                  : isChallengeTarget
                                    ? 'bg-[#FFFDF5]'
                                    : cell?.readOnly
                                      ? 'bg-[#FAFBF9] text-[#3E4C44]'
                                      : 'bg-white text-[#17211C]'
                            } ${
                              isSelected ? 'z-10 ring-2 ring-inset ring-[#107C41]' : ''
                            }`}
                          >
                            {isEditing ? (
                              <input
                                autoFocus
                                type="text"
                                value={draftValue}
                                onChange={(e) => setDraftValue(e.target.value)}
                                onBlur={() => commitValue(key, draftValue)}
                                onKeyDown={(e) => {
                                  e.stopPropagation();
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitValue(key, draftValue);
                                    moveSelection(0, 1);
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    commitValue(key, draftValue);
                                    moveSelection(e.shiftKey ? -1 : 1, 0);
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setDraftValue(cell?.raw ?? '');
                                    setEditingCell(null);
                                  }
                                }}
                                className="absolute inset-0 h-full w-full bg-white px-2 font-mono text-xs text-[#17211C] outline-none"
                              />
                            ) : (
                              <div
                                className={`truncate tabular-nums ${
                                  isErr
                                    ? 'font-mono font-semibold text-[#B42318]'
                                    : typeof val === 'number'
                                      ? 'font-mono'
                                      : ''
                                } ${
                                  cell?.align === 'center'
                                    ? 'text-center'
                                    : shouldAlignRight
                                      ? 'text-right'
                                      : 'text-left'
                                }`}
                                title={cell?.raw || undefined}
                              >
                                {formatted}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE5E1] bg-[#F8FAF9] px-4 py-2 text-[11px] text-[#66756D]">
            <span>Klik 2x sel atau tekan Enter/F2 untuk mengedit · Gunakan , atau ; sebagai pemisah argumen</span>
            <span className="font-mono">
              Sel aktif: {selectedCell} {activeCellData?.readOnly ? '(Terkunci)' : '(Dapat diedit)'}
            </span>
          </div>
        </section>

        {/* Right Zone: Guided Challenges */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-[#DFE5E1] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#17211C]">
                  {activeScenario.challenges.length > 0 ? 'Tantangan Praktik' : 'Panduan Sandbox'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#4D5B53]">
                  {activeScenario.description}
                </p>
              </div>
              {activeScenario.challenges.length > 0 && (
                <span className="shrink-0 font-mono text-sm font-semibold text-[#107C41] tabular-nums">
                  {passedCount}/{activeScenario.challenges.length}
                </span>
              )}
            </div>

            {activeScenario.recommendedFormulas.length > 0 && (
              <div className="mt-4 border-t border-[#EFF3F0] pt-3">
                <p className="text-[11px] font-medium text-[#66756D]">Rumus yang relevan</p>
                <p className="mt-1 font-mono text-xs text-[#0B5E31]">
                  {activeScenario.recommendedFormulas.join('  ·  ')}
                </p>
              </div>
            )}

            {activeScenario.challenges.length === 0 ? (
              <div className="mt-4 space-y-2 border-t border-[#EFF3F0] pt-4 text-xs leading-relaxed text-[#4D5B53]">
                <p className="font-medium text-[#17211C]">Coba ketik rumus berikut di sel kosong:</p>
                <p className="font-mono text-[#0B5E31]">=SUM(D2:D3)</p>
                <p className="font-mono text-[#0B5E31]">=IF(D4&gt;100000,&quot;Besar&quot;,&quot;Kecil&quot;)</p>
                <p className="font-mono text-[#0B5E31]">=UPPER(&quot;excel mudah&quot;)</p>
                <p className="font-mono text-[#0B5E31]">=TODAY()</p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 border-t border-[#EFF3F0] pt-4">
                {passedCount === activeScenario.challenges.length && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#B8DEC8] bg-[#E6F4EC] px-3 py-2.5 text-xs font-medium text-[#0B5E31]">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    Semua tantangan di skenario ini berhasil diselesaikan!
                  </div>
                )}

                {challengeStatuses.map(({ challenge, passed }, idx) => {
                  const isHintOpen = Boolean(revealedHints[challenge.id]);
                  return (
                    <div
                      key={challenge.id}
                      className={`rounded-lg border p-3.5 transition-colors ${
                        passed
                          ? 'border-[#B8DEC8] bg-[#F2FBF6]'
                          : selectedCell === challenge.cell
                            ? 'border-[#107C41] bg-white'
                            : 'border-[#DFE5E1] bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCell(challenge.cell);
                            formulaInputRef.current?.focus();
                          }}
                          className="text-left"
                        >
                          <p className="text-[11px] font-medium text-[#66756D]">
                            Tugas {idx + 1} · Sel{' '}
                            <span className="font-mono font-semibold text-[#17211C]">
                              {challenge.cell}
                            </span>
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#17211C]">
                            {challenge.prompt}
                          </p>
                        </button>

                        {passed && (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#107C41] text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCell(challenge.cell);
                            setEditingCell(challenge.cell);
                            setDraftValue(sheet[challenge.cell]?.raw ?? '');
                          }}
                          className="text-xs font-medium text-[#107C41] hover:underline"
                        >
                          Pilih sel {challenge.cell}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedHints((prev) => ({
                              ...prev,
                              [challenge.id]: !prev[challenge.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs text-[#5B6760] hover:text-[#17211C]"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          {isHintOpen ? 'Sembunyikan petunjuk' : 'Petunjuk'}
                        </button>
                      </div>

                      {isHintOpen && (
                        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md bg-[#F6F8F7] px-3 py-2">
                          <code className="font-mono text-[11px] text-[#0B5E31]">
                            {challenge.hint}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              const match = challenge.hint.match(/=.*$/);
                              if (match) {
                                updateSimulatorCell(activeScenario.id, challenge.cell, match[0]);
                                setSelectedCell(challenge.cell);
                              }
                            }}
                            className="shrink-0 text-[11px] font-medium text-[#107C41] hover:underline"
                          >
                            Terapkan
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
