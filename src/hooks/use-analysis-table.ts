import { useSyncExternalStore } from "react";
import { hasItem, parseStored, removeItem, toggleItem, type TableItem } from "@/lib/analysis-table";

const KEY = "oranradar:analiz-masam";
const EVENT = "oranradar:analiz-masam";
const EMPTY: TableItem[] = [];

let lastRaw: string | null | undefined;
let lastItems: TableItem[] = EMPTY;
let memoryOnly = false;

function snapshot(): TableItem[] {
  if (memoryOnly) return lastItems;
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return lastItems;
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastItems = parseStored(raw);
  }
  return lastItems;
}

function commit(items: TableItem[]) {
  const raw = JSON.stringify(items);
  lastRaw = raw;
  lastItems = items;
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    memoryOnly = true;
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** Analiz Masam: seçimler tarayıcı hafızasında tutulur; sunucuda ve ilk çizimde boş görünür. */
export function useAnalysisTable() {
  const items = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  return {
    items,
    has: (id: string) => hasItem(items, id),
    toggle: (item: TableItem) => commit(toggleItem(snapshot(), item)),
    remove: (id: string) => commit(removeItem(snapshot(), id)),
    clear: () => commit([]),
  };
}
