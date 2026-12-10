import { GameSaveData } from '../types/game';

const SAVE_KEY = 'aethervale_offline_save_v1';
const DB_NAME = 'aethervale_rpg_db';
const STORE_NAME = 'saves';

function openDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function saveGameSync(data: GameSaveData): void {
  const payload = JSON.stringify({ ...data, savedAt: Date.now() });
  try {
    localStorage.setItem(SAVE_KEY, payload);
  } catch {
    // Ignore quota edge cases
  }
  openDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, SAVE_KEY);
    } catch {
      // Ignore IDB failure
    }
  });
}

export function loadGameSync(): GameSaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameSaveData;
    if (parsed && parsed.player && parsed.world) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export async function loadGameAsync(): Promise<GameSaveData | null> {
  const local = loadGameSync();
  if (local) return local;
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SAVE_KEY);
      req.onsuccess = () => {
        if (typeof req.result === 'string') {
          try {
            const parsed = JSON.parse(req.result) as GameSaveData;
            resolve(parsed);
            return;
          } catch {
            resolve(null);
            return;
          }
        }
        resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function clearGameSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  openDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SAVE_KEY);
    } catch {
      // ignore
    }
  });
}
