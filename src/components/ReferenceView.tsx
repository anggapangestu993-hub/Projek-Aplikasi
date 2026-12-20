import React, { useMemo, useState } from 'react';
import { Calculator, Check, Copy, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  FORMULAS_REF,
  FORMULA_CATEGORIES,
  SHORTCUTS_REF,
  SHORTCUT_CATEGORIES,
} from '../data/reference';
import { FormulaCategory, ShortcutCategory } from '../types/app';

export const ReferenceView: React.FC = () => {
  const { openSimulatorScenario, showToast } = useApp();

  const [mode, setMode] = useState<'rumus' | 'shortcut'>('rumus');
  const [formulaCat, setFormulaCat] = useState<FormulaCategory | 'all'>('all');
  const [shortcutCat, setShortcutCat] = useState<ShortcutCategory | 'all'>('all');
  const [osMode, setOsMode] = useState<'windows' | 'mac'>('windows');
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const normalized = search.trim().toLowerCase();

  const filteredFormulas = useMemo(() => {
    return FORMULAS_REF.filter((f) => {
      if (formulaCat !== 'all' && f.category !== formulaCat) return false;
      if (!normalized) return true;
      return `${f.name} ${f.syntax} ${f.summary} ${f.example}`.toLowerCase().includes(normalized);
    });
  }, [formulaCat, normalized]);

  const filteredShortcuts = useMemo(() => {
    return SHORTCUTS_REF.filter((s) => {
      if (shortcutCat !== 'all' && s.category !== shortcutCat) return false;
      if (!normalized) return true;
      return `${s.action} ${s.windows} ${s.mac} ${s.note || ''}`.toLowerCase().includes(normalized);
    });
  }, [shortcutCat, normalized]);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      showToast('Rumus disalin ke clipboard.', 'success');
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      showToast('Tidak dapat menyalin otomatis. Silakan salin manual.', 'info');
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#DFE5E1] pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-[#5B6760]">
            Buku Saku Cepat · {FORMULAS_REF.length} Rumus &amp; {SHORTCUTS_REF.length} Pintasan Keyboard
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#17211C]">
            Referensi Rumus &amp; Shortcut
          </h1>
        </div>

        {/* Interactive Mode Switcher */}
        <div className="inline-flex shrink-0 items-center rounded-lg border border-[#DFE5E1] bg-white p-1">
          <button
            type="button"
            onClick={() => setMode('rumus')}
            className={`whitespace-nowrap rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              mode === 'rumus'
                ? 'bg-[#107C41] text-white'
                : 'text-[#4D5B53] hover:text-[#17211C]'
            }`}
          >
            Rumus Excel
          </button>
          <button
            type="button"
            onClick={() => setMode('shortcut')}
            className={`whitespace-nowrap rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              mode === 'shortcut'
                ? 'bg-[#107C41] text-white'
                : 'text-[#4D5B53] hover:text-[#17211C]'
            }`}
          >
            Shortcut Keyboard
          </button>
        </div>
      </section>

      {/* Search & Category Controls */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#66756D]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              mode === 'rumus'
                ? 'Cari rumus (mis. VLOOKUP, SUMIFS, TRIM)...'
                : 'Cari shortcut (mis. filter, AutoSum, VBA)...'
            }
            className="w-full rounded-lg border border-[#DFE5E1] bg-white py-2 pl-9 pr-3 text-sm text-[#17211C] placeholder:text-[#66756D] focus:border-[#107C41] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'shortcut' && (
            <div className="mr-1 inline-flex items-center rounded-lg border border-[#DFE5E1] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setOsMode('windows')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  osMode === 'windows'
                    ? 'bg-[#17211C] text-white'
                    : 'text-[#4D5B53] hover:text-[#17211C]'
                }`}
              >
                Windows
              </button>
              <button
                type="button"
                onClick={() => setOsMode('mac')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  osMode === 'mac'
                    ? 'bg-[#17211C] text-white'
                    : 'text-[#4D5B53] hover:text-[#17211C]'
                }`}
              >
                Mac
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
            {(mode === 'rumus' ? FORMULA_CATEGORIES : SHORTCUT_CATEGORIES).map((cat) => {
              const active = (mode === 'rumus' ? formulaCat : shortcutCat) === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    if (mode === 'rumus') {
                      setFormulaCat(cat.id as FormulaCategory | 'all');
                    } else {
                      setShortcutCat(cat.id as ShortcutCategory | 'all');
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#E6F4EC] text-[#0B5E31]'
                      : 'text-[#4D5B53] hover:bg-[#EFF3F0] hover:text-[#17211C]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Formula Grid */}
      {mode === 'rumus' ? (
        filteredFormulas.length === 0 ? (
          <div className="rounded-xl border border-[#DFE5E1] bg-white px-6 py-12 text-center">
            <p className="text-sm text-[#5B6760]">Tidak ada rumus yang cocok dengan pencarian Anda.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredFormulas.map((f) => {
              const isCopied = copiedKey === f.name;
              return (
                <article
                  key={f.name}
                  className="flex flex-col justify-between rounded-xl border border-[#DFE5E1] bg-white p-5"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h2 className="font-mono text-base font-semibold text-[#107C41]">{f.name}</h2>
                      <span className="text-[11px] text-[#66756D]">{f.compatibility}</span>
                    </div>

                    <p className="mt-2 font-mono text-xs text-[#17211C]">{f.syntax}</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#4D5B53]">{f.summary}</p>

                    <div className="mt-4 rounded-lg bg-[#F6F8F7] px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <code className="overflow-x-auto font-mono text-xs text-[#17211C]">
                          {f.example}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(f.example, f.name)}
                          className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#4D5B53] transition-colors hover:bg-white hover:text-[#107C41]"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3 w-3 text-[#107C41]" /> Disalin
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Salin
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-[#66756D]">
                        Contoh hasil: <span className="font-mono text-[#4D5B53]">{f.exampleResult}</span>
                      </p>
                    </div>
                  </div>

                  {f.simulatorScenarioId && (
                    <div className="mt-4 flex justify-end border-t border-[#EFF3F0] pt-3">
                      <button
                        type="button"
                        onClick={() => openSimulatorScenario(f.simulatorScenarioId!)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#107C41] hover:text-[#0B5E31]"
                      >
                        <Calculator className="h-3.5 w-3.5" />
                        Coba di Simulator
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Shortcut Table */
        <section className="overflow-hidden rounded-xl border border-[#DFE5E1] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#DFE5E1] bg-[#F8FAF9]">
                  <th className="px-5 py-3 text-xs font-semibold text-[#4D5B53]">Aksi</th>
                  <th className="px-5 py-3 text-xs font-semibold text-[#4D5B53]">Kategori</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold text-[#4D5B53]">
                    Tombol ({osMode === 'windows' ? 'Windows' : 'Mac'})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3F0]">
                {filteredShortcuts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-10 text-center text-sm text-[#5B6760]">
                      Tidak ada shortcut yang cocok dengan pencarian Anda.
                    </td>
                  </tr>
                ) : (
                  filteredShortcuts.map((s) => {
                    const catLabel =
                      SHORTCUT_CATEGORIES.find((c) => c.id === s.category)?.label || s.category;
                    const keyCombo = osMode === 'windows' ? s.windows : s.mac;
                    return (
                      <tr key={s.action} className="transition-colors hover:bg-[#F8FAF9]">
                        <td className="px-5 py-3">
                          <p className="text-sm font-medium text-[#17211C]">{s.action}</p>
                          {s.note && <p className="text-xs text-[#66756D]">{s.note}</p>}
                        </td>
                        <td className="px-5 py-3 text-xs text-[#5B6760]">{catLabel}</td>
                        <td className="px-5 py-3 text-right">
                          <kbd className="inline-block whitespace-nowrap rounded-md border border-[#DFE5E1] bg-[#F6F8F7] px-2.5 py-1 font-mono text-xs font-medium text-[#17211C]">
                            {keyCombo}
                          </kbd>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
