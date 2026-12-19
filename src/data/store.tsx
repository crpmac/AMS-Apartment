import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { sampleData } from "./sample";
import { localAdapter } from "./storage";
import type { StorageAdapter } from "./storage";
import type { AppData } from "./types";

interface Store {
  data: AppData;
  /** Apply one of the pure functions from actions.ts; the result is saved. */
  mutate: (change: (data: AppData) => AppData) => void;
  replaceData: (change: (data: AppData) => AppData) => Promise<void>;
  persistNow: () => Promise<void>;
  locked: boolean;
  unlock: (password: string) => boolean;
  lock: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function DataProvider({
  children,
  fallback,
  adapter = localAdapter,
}: {
  children: ReactNode;
  fallback: ReactNode;
  adapter?: StorageAdapter;
}) {
  const [data, setData] = useState<AppData | null>(null);
  const [locked, setLocked] = useState(true);
  const loaded = useRef(false);
  const pendingSave = useRef<AppData | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const lastSaveError = useRef<unknown>(null);
  const latestData = useRef(data);
  latestData.current = data;

  useEffect(() => {
    let cancelled = false;
    void adapter.load().then((stored) => {
      if (cancelled) return;
      setData(stored ?? sampleData());
      loaded.current = true;
    }).catch((error: unknown) => {
      if (cancelled) return;
      console.error("Could not load AMS Apartment data.", error);
      toast.error("Data could not be loaded. The saved database could not be read.");
    });
    return () => {
      cancelled = true;
    };
  }, [adapter]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimer.current !== null) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const snapshot = pendingSave.current;
    const savedPending = Boolean(snapshot);
    if (snapshot) {
      pendingSave.current = null;
      const saving = saveQueue.current.then(async () => {
        await adapter.save(snapshot);
        lastSaveError.current = null;
      });
      saveQueue.current = saving.catch(() => {
        pendingSave.current = pendingSave.current ?? snapshot;
        lastSaveError.current = new Error("The data save failed.");
        toast.error("Data could not be saved. Your changes are still in memory.");
      });
      await saving;
    }
    await saveQueue.current;
    if (lastSaveError.current) throw lastSaveError.current;
    return savedPending;
  }, [adapter]);

  const persistNow = useCallback(async () => {
    if (latestData.current) pendingSave.current = latestData.current;
    await flushPendingSave();
  }, [flushPendingSave]);

  const replaceData = useCallback(
    async (change: (current: AppData) => AppData) => {
      const current = latestData.current;
      if (!current) throw new Error("App data has not loaded yet.");
      const next = change(current);
      pendingSave.current = next;
      try {
        await flushPendingSave();
      } catch (error) {
        pendingSave.current = null;
        lastSaveError.current = null;
        throw error;
      }
      latestData.current = next;
      setData(next);
    },
    [flushPendingSave],
  );

  useEffect(() => {
    if (!data || !loaded.current) return;
    pendingSave.current = data;
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      void flushPendingSave().catch(() => {});
    }, 200);
    return () => {
      if (saveTimer.current !== null) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
    };
  }, [data, flushPendingSave]);

  useEffect(() => {
    const flushOnHide = () => {
      if (document.visibilityState === "hidden") {
        void flushPendingSave().catch(() => {});
      }
    };
    const flushOnPageHide = () => {
      void flushPendingSave().catch(() => {});
    };
    const flushBeforeClose = () => {
      void flushPendingSave()
        .then(async (savedPending) => {
          if (!savedPending && latestData.current) {
            await adapter.save(latestData.current);
          } else if (!savedPending && window.ams?.db) {
            await window.ams.db.getPath();
          }
        })
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", flushOnHide);
    window.addEventListener("pagehide", flushOnPageHide);
    window.addEventListener("ams:flush-before-close", flushBeforeClose);
    return () => {
      document.removeEventListener("visibilitychange", flushOnHide);
      window.removeEventListener("pagehide", flushOnPageHide);
      window.removeEventListener("ams:flush-before-close", flushBeforeClose);
    };
  }, [adapter, flushPendingSave]);

  const mutate = useCallback((change: (d: AppData) => AppData) => {
    setData((prev) => (prev ? change(prev) : prev));
  }, []);

  const password = data?.settings.password;
  const unlock = useCallback(
    (attempt: string) => {
      if (attempt !== password) return false;
      setLocked(false);
      return true;
    },
    [password],
  );
  const lock = useCallback(() => setLocked(true), []);

  const store = useMemo<Store | null>(
    () => (data ? { data, mutate, replaceData, persistNow, locked, unlock, lock } : null),
    [data, mutate, replaceData, persistNow, locked, unlock, lock],
  );

  if (!store) return <>{fallback}</>;
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside DataProvider");
  return store;
}
