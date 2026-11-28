// Use partitioned localStorage when available, otherwise keep the session in this iframe only.
const memory = new Map<string, string>();
const fallback = new Set<string>();
export const embedSession = {
  getItem(key: string) {
    if (!fallback.has(key)) {
      try { return window.localStorage.getItem(key); } catch {}
    }
    return memory.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    memory.set(key, value);
    try { window.localStorage.setItem(key, value); fallback.delete(key); } catch { fallback.add(key); }
  },
  removeItem(key: string) {
    memory.delete(key);
    try { window.localStorage.removeItem(key); fallback.delete(key); } catch { fallback.add(key); }
  },
};
