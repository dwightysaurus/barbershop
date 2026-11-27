import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { DEFAULT_CONTENT } from "../config";
import { fetchContent } from "./api";

/*
  Live shop content (shop info, services, barbers) loaded from the data layer.
  Kept in one place so every part of the site shows the same thing, and cached
  so returning visitors see the site instantly while fresh content loads.
*/

const CACHE = "barbershop-content-v1";
let current = normalize(DEFAULT_CONTENT);

function normalize(c) {
  const bySort = (a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.name).localeCompare(b.name);
  return {
    shop: { ...DEFAULT_CONTENT.shop, ...(c?.shop || {}) },
    services: [...(c?.services || [])].sort(bySort),
    barbers: [...(c?.barbers || [])].sort(bySort),
  };
}

// For plain helper functions (formatting, QR text, time slots)
export const getContent = () => current;

const Ctx = createContext({ content: current, ready: true, reload: () => {} });
export const useContent = () => useContext(Ctx);

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function ContentProvider({ children }) {
  const cached = readCache();
  const [state, setState] = useState(() => {
    if (cached) current = cached;
    return { content: current, ready: !!cached, error: null };
  });

  const reload = useCallback(async () => {
    try {
      const c = normalize(await fetchContent());
      current = c;
      try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* ignore */ }
      setState({ content: c, ready: true, error: null });
    } catch (error) {
      setState((s) => ({ ...s, ready: true, error }));
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return <Ctx.Provider value={{ ...state, reload }}>{children}</Ctx.Provider>;
}
