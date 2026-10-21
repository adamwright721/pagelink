/** Fresh window: sheet edits show up on the next load after this, at most 10 minutes. */
export const FRESH_MS = 10 * 60 * 1000;

/** If a later fetch fails, keep showing the last good copy until this age. */
export const LAST_GOOD_MS = 24 * 60 * 60 * 1000;

export function withCacheBust(url, now) {
  const bucket = Math.floor(now / FRESH_MS);
  const join = url.includes("?") ? "&" : "?";
  return `${url}${join}pagelink_t=${bucket}`;
}

export function memoryStore(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    async get(key) {
      return map.has(key) ? map.get(key) : null;
    },
    async set(key, value) {
      map.set(key, value);
    },
  };
}

export function browserStore() {
  return {
    async get(key) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    async set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* private mode and full storage still load the sheet */
      }
    },
  };
}

export async function loadWithCache({ key, now, store, fetcher }) {
  const entry = await store.get(key);
  if (entry && now - entry.fetchedAt <= FRESH_MS) {
    return { data: entry.data, stale: false, fromCache: true };
  }
  try {
    const data = await fetcher();
    await store.set(key, { data, fetchedAt: now });
    return { data, stale: false, fromCache: false };
  } catch (error) {
    if (entry && now - entry.fetchedAt <= LAST_GOOD_MS) {
      return { data: entry.data, stale: true, fromCache: true };
    }
    return { error, stale: false, fromCache: false };
  }
}
