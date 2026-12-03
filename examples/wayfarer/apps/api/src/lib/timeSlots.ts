export function parseTimeToMinutes(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function validateTimeRange(
  startTime: string,
  endTime: string,
):
  | { ok: true; start: string; end: string; startMin: number; endMin: number }
  | { ok: false; message: string } {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  if (startMin === null || endMin === null) {
    return { ok: false, message: "Times must be in HH:MM format (e.g. 09:30)." };
  }
  if (endMin <= startMin) {
    return { ok: false, message: "End time must be after start time." };
  }
  return {
    ok: true,
    start: formatMinutesToHHMM(startMin),
    end: formatMinutesToHHMM(endMin),
    startMin,
    endMin,
  };
}

export function findOverlappingActivity<
  T extends { id?: string; title: string; startTime: string; endTime: string },
>(
  startMin: number,
  endMin: number,
  existing: T[],
  ignoreId?: string,
): T | null {
  for (const item of existing) {
    if (ignoreId !== undefined && item.id === ignoreId) continue;
    const exStart = parseTimeToMinutes(item.startTime);
    const exEnd = parseTimeToMinutes(item.endTime);
    if (exStart === null || exEnd === null) continue;
    if (startMin < exEnd && endMin > exStart) {
      return item;
    }
  }
  return null;
}
