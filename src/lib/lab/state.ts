// Server-side state of the lab shop: issue settings, cart, signups, checkout arrivals.
// Kept in memory; every run resets it through the local-only admin address.
import { findProduct } from "./catalog.ts";

export const ISSUE_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export type LabConfig = { issues: number[]; promptTest: boolean };
export type CartLine = { productId: string; qty: number };
export type Signup = { name: string; email: string; password: string };

export type LabStore = {
  config: LabConfig;
  cart: CartLine[];
  signups: Signup[];
  checkoutVisits: number;
  signupDoneVisits: number;
  /** The last signup submit had empty fields; shown once on the signup page, then cleared. */
  signupFailed: boolean;
};

export function createStore(): LabStore {
  return { config: { issues: [], promptTest: false }, cart: [], signups: [], checkoutVisits: 0, signupDoneVisits: 0, signupFailed: false };
}

export function parseConfig(input: unknown): LabConfig | null {
  if (typeof input !== "object" || input === null) return null;
  const { issues, promptTest } = input as Record<string, unknown>;
  if (!Array.isArray(issues) || typeof promptTest !== "boolean") return null;
  const valid = new Set<number>(ISSUE_NUMBERS);
  if (!issues.every((n) => typeof n === "number" && valid.has(n))) return null;
  return { issues: [...new Set(issues as number[])].sort((a, b) => a - b), promptTest };
}

export function isIssueOn(store: LabStore, issue: number): boolean {
  return store.config.issues.includes(issue);
}

export function addToCart(store: LabStore, productId: string): boolean {
  if (!findProduct(productId)) return false;
  const line = store.cart.find((l) => l.productId === productId);
  if (line) line.qty += 1;
  else store.cart.push({ productId, qty: 1 });
  return true;
}

export function recordSignup(store: LabStore, s: Signup): boolean {
  if (s.name.trim() === "" || s.email.trim() === "" || s.password === "") return false;
  store.signups.push({ name: s.name.trim(), email: s.email.trim(), password: s.password });
  return true;
}

export function recordCheckoutVisit(store: LabStore): void {
  store.checkoutVisits += 1;
}

export function recordSignupDoneVisit(store: LabStore): void {
  store.signupDoneVisits += 1;
}

export function markSignupFailed(store: LabStore): void {
  store.signupFailed = true;
}

/** Returns whether the last submit failed and clears it, so the message shows only once. */
export function takeSignupFailed(store: LabStore): boolean {
  const failed = store.signupFailed;
  store.signupFailed = false;
  return failed;
}

export function resetRun(store: LabStore, opts: { seedCart: boolean }): void {
  store.cart = opts.seedCart ? [{ productId: "shoe", qty: 1 }] : [];
  store.signups = [];
  store.checkoutVisits = 0;
  store.signupDoneVisits = 0;
  store.signupFailed = false;
}

// Next.js may bundle pages and route handlers separately; keep one store per server process.
const GLOBAL_KEY = Symbol.for("openpath.lab.store");
export function getStore(): LabStore {
  const g = globalThis as unknown as Record<symbol, LabStore | undefined>;
  return (g[GLOBAL_KEY] ??= createStore());
}
