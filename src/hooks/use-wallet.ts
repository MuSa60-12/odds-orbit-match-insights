import { useSyncExternalStore } from "react";
import {
  addBalance,
  deleteCoupon,
  EMPTY_WALLET,
  parseWallet,
  resetBalance,
  saveCoupon,
  setCouponStatus,
  setCurrentOdd,
  simulateCurrentOdds,
  type CouponStatus,
  type SavedCoupon,
  type WalletState,
} from "@/lib/wallet";

const KEY = "oranradar:sanal-kasa";
const EVENT = "oranradar:sanal-kasa";

let lastRaw: string | null | undefined;
let lastState: WalletState = EMPTY_WALLET;
let memoryOnly = false;

function snapshot(): WalletState {
  if (memoryOnly) return lastState;
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return lastState;
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastState = parseWallet(raw);
  }
  return lastState;
}

function commit(state: WalletState) {
  const raw = JSON.stringify(state);
  lastRaw = raw;
  lastState = state;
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

/** Sanal bakiye ve kayıtlı kuponlar: tarayıcı hafızasında tutulur, iki araç sayfası da aynı kaydı kullanır. */
export function useWallet() {
  const state = useSyncExternalStore(subscribe, snapshot, () => EMPTY_WALLET);
  return {
    balance: state.balance,
    coupons: state.coupons,
    add: (amount: number) => commit(addBalance(snapshot(), amount)),
    reset: () => commit(resetBalance(snapshot())),
    /** Bakiye yetmediği için kaydedilemezse false döner. */
    save: (coupon: SavedCoupon) => {
      const next = saveCoupon(snapshot(), coupon);
      if (!next) return false;
      commit(next);
      return true;
    },
    setStatus: (id: string, status: CouponStatus) => commit(setCouponStatus(snapshot(), id, status)),
    remove: (id: string) => commit(deleteCoupon(snapshot(), id)),
    setCurrent: (id: string, row: number, odd: number) => commit(setCurrentOdd(snapshot(), id, row, odd)),
    simulateCurrent: (id: string) => commit(simulateCurrentOdds(snapshot(), id, Math.random)),
  };
}
