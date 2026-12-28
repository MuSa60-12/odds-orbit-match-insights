import { useSyncExternalStore } from "react";
import { currentOdds, marketProb, oddFor, type BulletinMatch } from "@/lib/bulletin-picks";

/** Henüz kaydedilmemiş kupon seçimleri: bültende eklenir, simülatörde kaydedilir. */
export type Selection = { match: BulletinMatch; key: string; odd: number; prob: number };

const KEY = "oranradar:kupon-secimleri";
const EVENT = "oranradar:kupon-secimleri";
const EMPTY: Selection[] = [];
export const MAX_SELECTIONS = 20;

let lastRaw: string | null = null;
let lastList: Selection[] = EMPTY;

function snapshot(): Selection[] {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return lastList;
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    try {
      const data: unknown = JSON.parse(raw ?? "[]");
      lastList = Array.isArray(data)
        ? (data as Selection[]).filter((x) => x?.match?.id && x.key && x.odd > 1)
        : EMPTY;
    } catch {
      lastList = EMPTY;
    }
  }
  return lastList;
}

function commit(list: Selection[]) {
  lastList = list;
  lastRaw = JSON.stringify(list);
  try {
    localStorage.setItem(KEY, lastRaw);
  } catch {
    /* depolama kapalı: seçimler yalnız bu oturumda kalır */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Aynı maçtan tek seçim: aynı oran kaldırır, başka oran değiştirir. */
export function toggleSelection(list: Selection[], match: BulletinMatch, key: string): Selection[] {
  const rest = list.filter((x) => x.match.id !== match.id);
  if (list.some((x) => x.match.id === match.id && x.key === key)) return rest;
  const odd = oddFor(match, key);
  if (odd === null || rest.length >= MAX_SELECTIONS) return list;
  return [...rest, { match, key, odd, prob: marketProb(currentOdds(match), key) ?? 100 / odd }];
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function useSlip() {
  const selections = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  return {
    selections,
    toggle: (match: BulletinMatch, key: string) => commit(toggleSelection(snapshot(), match, key)),
    clear: () => commit(EMPTY),
  };
}
