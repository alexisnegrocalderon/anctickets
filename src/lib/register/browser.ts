"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createStore, type Store } from "./store";

let store: Store | null = null;

/** La caja de este navegador. Solo se llama en el navegador. */
export const browserStore = (): Store =>
  (store ??= createStore({
    storage: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
    fetch: (path, init) => fetch(path, init),
    now: () => Date.now(),
    newId: () => crypto.randomUUID(),
  }));

const shared: Pick<Store, "subscribe" | "get" | "start"> | null = typeof window === "undefined" ? null : browserStore();
const server = createStore({ storage: { getItem: () => null, setItem: () => undefined }, fetch: () => Promise.reject(), now: () => 0, newId: () => "" });

/** Lo que hay guardado en este equipo. `ready` es falso hasta leerlo. */
export function useRegister() {
  const source = shared ?? server;
  const state = useSyncExternalStore(source.subscribe, source.get, source.start);
  useEffect(() => {
    const store = browserStore();
    store.load();
    const other = (e: StorageEvent) => { if (e.key === null || e.key.startsWith("tido-caja")) store.load(); };
    addEventListener("storage", other);
    return () => removeEventListener("storage", other);
  }, []);
  return state;
}
