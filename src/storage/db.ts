/** Минимальная обёртка над IndexedDB: настройки и файлы хранятся раздельно. */
const DB = 'new-year-gift';
let opening: Promise<IDBDatabase> | null = null;

function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('content');
      req.result.createObjectStore('assets');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

async function run<T>(store: 'content' | 'assets', mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = op(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? req.error);
  });
}

export const loadSaved = () => run<unknown>('content', 'readonly', (s) => s.get('site'));
export const saveContent = (c: unknown) => run('content', 'readwrite', (s) => s.put(c, 'site'));
export const loadProgress = () => run<unknown>('content', 'readonly', (s) => s.get('progress'));
export const saveProgress = (p: unknown) => run('content', 'readwrite', (s) => s.put(p, 'progress'));
export const getAsset = (id: string) => run<Blob | undefined>('assets', 'readonly', (s) => s.get(id));
export const putAsset = (id: string, blob: Blob) => run('assets', 'readwrite', (s) => s.put(blob, id));
export const deleteAsset = (id: string) => run('assets', 'readwrite', (s) => s.delete(id));
export const listAssetIds = () => run<IDBValidKey[]>('assets', 'readonly', (s) => s.getAllKeys());
export const loadAvatar = () => run<unknown>('content', 'readonly', (s) => s.get('avatar'));
export const saveAvatar = (v: unknown) => run('content', 'readwrite', (s) => s.put(v, 'avatar'));
export const loadCompanion = () => run<unknown>('content', 'readonly', (s) => s.get('companion'));
export const saveCompanion = (v: unknown) => run('content', 'readwrite', (s) => s.put(v, 'companion'));
