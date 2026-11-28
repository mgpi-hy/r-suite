import type { HistoryEntry } from '../engine/types';

const DB_NAME = 'register';
const STORE_NAME = 'history';
const DB_VERSION = 1;
const MAX_ENTRIES = 100;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Resolve only after commit; a request succeeding is not a durable transaction.
async function transact<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore, result: (value: T) => void) => void,
): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    let value: T;
    tx.oncomplete = () => { db.close(); resolve(value); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error('History transaction aborted')); };
    try {
      work(tx.objectStore(STORE_NAME), result => { value = result; });
    } catch (error) {
      try { tx.abort(); } catch { /* Already aborted. */ }
      db.close();
      reject(error);
    }
  });
}

export function saveEntry(entry: HistoryEntry): Promise<void> {
  return transact('readwrite', store => {
    store.put(entry);
    // Prune in the same transaction, so concurrent saves cannot race pruning.
    const request = store.getAll();
    request.onsuccess = () => {
      const all = request.result as HistoryEntry[];
      all.sort((a, b) => b.timestamp - a.timestamp);
      for (const old of all.slice(MAX_ENTRIES)) store.delete(old.id);
    };
  });
}

export function loadEntries(): Promise<HistoryEntry[]> {
  return transact('readonly', (store, result) => {
    const request = store.getAll();
    request.onsuccess = () => result((request.result as HistoryEntry[]).sort((a, b) => b.timestamp - a.timestamp));
  });
}

export function deleteEntry(id: string): Promise<void> {
  return transact('readwrite', store => { store.delete(id); });
}

export function clearHistory(): Promise<void> {
  return transact('readwrite', store => { store.clear(); });
}
