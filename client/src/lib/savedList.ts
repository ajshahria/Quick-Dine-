// Keeps the last restaurant list so a returning visitor sees it while the API responds.
const KEY = "quickdine:featured";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function readSavedList<T>(now = Date.now()): T[] | null {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || "null");
        return saved && now - saved.savedAt < MAX_AGE_MS && Array.isArray(saved.items) ? saved.items : null;
    } catch { return null; }
}

export function saveList<T>(items: T[], now = Date.now()) {
    try { localStorage.setItem(KEY, JSON.stringify({ savedAt: now, items })); }
    catch { /* Storage can be full or blocked; the list still loads from the API. */ }
}

export function clearSavedList() {
    try { localStorage.removeItem(KEY); } catch { /* Nothing was saved if storage is blocked. */ }
}
