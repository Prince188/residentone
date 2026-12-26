/**
 * Lightweight IndexedDB (with localStorage fallback) query cache persister
 * so non-sensitive React Query caches survive page reloads and flaky networks.
 */
const DB_NAME = "residentone-cache";
const STORE_NAME = "rq-store";
const CACHE_KEY = "query-snapshot-v1";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("No IndexedDB"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readSnapshot() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(CACHE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }
}

async function writeSnapshot(payload) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(payload, CACHE_KEY);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch (_) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }
}

export async function clearOfflineQueryCache() {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(CACHE_KEY);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch (_) {}
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch (_) {}
}

export function attachOfflineQueryPersistence(queryClient) {
  if (typeof window === "undefined") return () => {};

  // Hydrate cached queries on boot
  readSnapshot().then((snapshot) => {
    if (!snapshot || !Array.isArray(snapshot.entries)) return;
    if (Date.now() - (snapshot.savedAt || 0) > MAX_AGE_MS) return;

    for (const entry of snapshot.entries) {
      if (!entry?.queryKey || entry.data === undefined) continue;
      // Do not overwrite fresher data already fetched in this session
      const existing = queryClient.getQueryData(entry.queryKey);
      if (existing === undefined) {
        queryClient.setQueryData(entry.queryKey, entry.data);
      }
    }
  });

  let saveTimer = null;
  const unsubscribe = queryClient.getQueryCache().subscribe(() => {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      const queries = queryClient.getQueryCache().getAll();
      const entries = queries
        .filter((q) => q.state.status === "success" && q.state.data !== undefined)
        .slice(0, 40)
        .map((q) => ({
          queryKey: q.queryKey,
          data: q.state.data,
        }));
      writeSnapshot({ savedAt: Date.now(), entries });
    }, 1500);
  });

  return unsubscribe;
}
