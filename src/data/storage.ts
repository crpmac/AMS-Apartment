import type { AppData } from "./types";

/**
 * The only place that knows where data is kept. To move to a local database
 * (SQLite in Electron or Tauri), write another adapter with these two methods
 * and pass it to <DataProvider adapter={...} />. Nothing else changes.
 */
export interface StorageAdapter {
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
}

const KEY = "ams-apartment-data-v1";

export const localAdapter: StorageAdapter = {
  async load() {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AppData;
    } catch {
      return null;
    }
  },
  async save(data) {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  },
};

export const sqliteAdapter: StorageAdapter = {
  async load() {
    const stored = await window.ams!.db.load();
    if (stored) return stored;

    const legacy = await localAdapter.load();
    if (legacy) {
      await window.ams!.db.save(legacy);
      return legacy;
    }
    return null;
  },
  async save(data) {
    await window.ams!.db.save(data);
  },
};

export function getAdapter(): StorageAdapter {
  if (window.ams?.db) return sqliteAdapter;
  if (navigator.userAgent.includes("Electron/")) {
    throw new Error("The AMS Apartment database bridge is unavailable.");
  }
  return localAdapter;
}
