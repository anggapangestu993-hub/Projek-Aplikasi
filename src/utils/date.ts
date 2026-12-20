export function getTodayISO(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateStreak(activityDates: string[]): { current: number; longest: number } {
  if (!activityDates.length) return { current: 0, longest: 0 };

  const unique = Array.from(new Set(activityDates)).sort();
  const dateSet = new Set(unique);

  // Current streak: check today or yesterday as start
  let current = 0;
  const today = getTodayISO();
  const yesterday = getOffsetDateISO(1);
  let cursor = dateSet.has(today) ? 0 : dateSet.has(yesterday) ? 1 : -1;

  if (cursor !== -1) {
    while (dateSet.has(getOffsetDateISO(cursor))) {
      current++;
      cursor++;
    }
  }

  // Longest streak
  let longest = 0;
  let running = 0;
  let prevTime: number | null = null;
  for (const iso of unique) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d);
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      running++;
    } else {
      running = 1;
    }
    if (running > longest) longest = running;
    prevTime = t;
  }

  return { current, longest };
}

export function formatIndonesianDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
