import { SaveSlotData, SettingsState } from '../types';
import { DEFAULT_SETTINGS } from '../../data/worldData';

const DB_NAME = 'eclipse_last_frequency_db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_META = 'meta';
const FALLBACK_KEY_SAVES = 'eclipse_fallback_saves_v1';
const FALLBACK_KEY_SETTINGS = 'eclipse_settings_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SAVES)) {
        db.createObjectStore(STORE_SAVES, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function isValidSave(data: unknown): data is SaveSlotData {
  if (!data || typeof data !== 'object') return false;
  const s = data as Partial<SaveSlotData>;
  return (
    typeof s.slotId === 'string' &&
    typeof s.savedAt === 'string' &&
    !!s.progress &&
    typeof s.progress.playerPos?.x === 'number' &&
    typeof s.progress.health === 'number'
  );
}

export async function saveGameSlot(slot: SaveSlotData): Promise<boolean> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).put(slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    // Graceful localStorage fallback if IndexedDB is blocked in private mode
    try {
      const raw = localStorage.getItem(FALLBACK_KEY_SAVES);
      const map: Record<string, SaveSlotData> = raw ? JSON.parse(raw) : {};
      map[slot.slotId] = slot;
      localStorage.setItem(FALLBACK_KEY_SAVES, JSON.stringify(map));
      return true;
    } catch {
      return false;
    }
  }
}

export async function listSaveSlots(): Promise<SaveSlotData[]> {
  try {
    const db = await openDB();
    const rows = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.filter(isValidSave).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY_SAVES);
      if (!raw) return [];
      const map = JSON.parse(raw) as Record<string, unknown>;
      return Object.values(map)
        .filter(isValidSave)
        .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    } catch {
      return [];
    }
  }
}

export async function loadSaveSlot(slotId: string): Promise<SaveSlotData | null> {
  const all = await listSaveSlots();
  return all.find((s) => s.slotId === slotId) ?? null;
}

export async function deleteSaveSlot(slotId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY_SAVES);
      if (raw) {
        const map = JSON.parse(raw) as Record<string, SaveSlotData>;
        delete map[slotId];
        localStorage.setItem(FALLBACK_KEY_SAVES, JSON.stringify(map));
      }
    } catch {
      // ignore
    }
  }
}

export async function saveSettings(settings: SettingsState): Promise<void> {
  try {
    localStorage.setItem(FALLBACK_KEY_SETTINGS, JSON.stringify(settings));
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'settings', value: settings });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // localStorage copy already written
  }
}

export async function loadSettings(): Promise<SettingsState> {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SettingsState>;
      return {
        audio: { ...DEFAULT_SETTINGS.audio, ...(parsed.audio ?? {}) },
        graphics: { ...DEFAULT_SETTINGS.graphics, ...(parsed.graphics ?? {}) },
        accessibility: { ...DEFAULT_SETTINGS.accessibility, ...(parsed.accessibility ?? {}) },
        keyBindings: { ...DEFAULT_SETTINGS.keyBindings, ...(parsed.keyBindings ?? {}) },
      };
    }
  } catch {
    // corrupted settings fallback cleanly to default
  }
  return structuredClone(DEFAULT_SETTINGS);
}
