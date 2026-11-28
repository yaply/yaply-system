// Keep embed auth scoped to this browser context using sessionStorage, with in-memory fallback.
const memory = new Map<string, string>();
const fallback = new Set<string>();
export const embedSession = {
  getItem(key: string) {
    if (!fallback.has(key)) {
      try { return window.sessionStorage.getItem(key); } catch {}
    }
    return memory.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    memory.set(key, value);
    try { window.sessionStorage.setItem(key, value); fallback.delete(key); } catch { fallback.add(key); }
  },
  removeItem(key: string) {
    memory.delete(key);
    try { window.sessionStorage.removeItem(key); fallback.delete(key); } catch { fallback.add(key); }
  },
};
