import { cgDataGetItem, cgDataRemoveItem, cgDataSetItem } from '../sdk/crazygames';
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

function parseSaveString(raw: string | null): GameSaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GameSaveData;
    if (parsed && parsed.player && parsed.world) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveGameSync(data: GameSaveData): void {
  const payload = JSON.stringify({ ...data, savedAt: Date.now() });
  cgDataSetItem(SAVE_KEY, payload);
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
  const cloud = parseSaveString(cgDataGetItem(SAVE_KEY));
  let local: GameSaveData | null = null;
  try {
    local = parseSaveString(localStorage.getItem(SAVE_KEY));
  } catch {
    local = null;
  }
  if (cloud && local) {
    return (cloud.savedAt || 0) >= (local.savedAt || 0) ? cloud : local;
  }
  return cloud || local;
}

export async function loadGameAsync(): Promise<GameSaveData | null> {
  const syncSave = loadGameSync();
  if (syncSave) return syncSave;
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SAVE_KEY);
      req.onsuccess = () => {
        if (typeof req.result === 'string') {
          resolve(parseSaveString(req.result));
          return;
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
  cgDataRemoveItem(SAVE_KEY);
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
