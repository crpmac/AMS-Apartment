import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { sampleData } from "./sample";
import { localAdapter } from "./storage";
import type { StorageAdapter } from "./storage";
import type { AppData } from "./types";

interface Store {
  data: AppData;
  /** Apply one of the pure functions from actions.ts; the result is saved. */
  mutate: (change: (data: AppData) => AppData) => void;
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

  useEffect(() => {
    let cancelled = false;
    void adapter.load().then((stored) => {
      if (cancelled) return;
      setData(stored ?? sampleData());
      loaded.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, [adapter]);

  useEffect(() => {
    if (data && loaded.current) void adapter.save(data);
  }, [adapter, data]);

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
    () => (data ? { data, mutate, locked, unlock, lock } : null),
    [data, mutate, locked, unlock, lock],
  );

  if (!store) return <>{fallback}</>;
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside DataProvider");
  return store;
}
