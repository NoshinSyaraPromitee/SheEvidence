// Tiny IndexedDB store for evidence files in mock mode only.
const DB = "notes-local";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

export const putFile = (id: string, blob: Blob) => run<IDBValidKey>("readwrite", (s) => s.put(blob, id));
export const getFile = (id: string) => run<Blob | undefined>("readonly", (s) => s.get(id));
export const delFile = (id: string) => run<undefined>("readwrite", (s) => s.delete(id));