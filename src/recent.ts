const RECENT_KEY = "culinary-recent-ids";
const MAX_RECENT = 5;

export function loadRecentIds(): string[] {
  const raw = localStorage.getItem(RECENT_KEY);
  if (raw === null) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((value): value is string => typeof value === "string")
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function saveRecentIds(ids: string[]): void {
  localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
}

export function addRecentId(id: string): string[] {
  const next = [id, ...loadRecentIds().filter((value) => value !== id)].slice(0, MAX_RECENT);
  saveRecentIds(next);
  return next;
}
