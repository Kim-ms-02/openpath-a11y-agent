import { describe, expect, it } from "vitest";
import {
  addToCart,
  createStore,
  parseConfig,
  recordCheckoutVisit,
  recordSignup,
  recordSignupDoneVisit,
  markSignupFailed,
  takeSignupFailed,
  resetRun,
} from "../../src/lib/lab/state.ts";
import { isAllowedAdminRequest } from "../../src/lib/lab/admin.ts";

describe("parseConfig", () => {
  it("accepts issue numbers 1..10 and the prompt-test switch", () => {
    expect(parseConfig({ issues: [1, 5, 10], promptTest: true })).toEqual({
      issues: [1, 5, 10],
      promptTest: true,
    });
  });

  it("sorts and removes duplicate issue numbers", () => {
    expect(parseConfig({ issues: [3, 1, 3], promptTest: false })?.issues).toEqual([1, 3]);
  });

  it("rejects unknown issue numbers and wrong shapes", () => {
    expect(parseConfig({ issues: [0], promptTest: false })).toBeNull();
    expect(parseConfig({ issues: [11], promptTest: false })).toBeNull();
    expect(parseConfig({ issues: [1.5], promptTest: false })).toBeNull();
    expect(parseConfig({ issues: "1", promptTest: false })).toBeNull();
    expect(parseConfig({ issues: [1] })).toBeNull();
    expect(parseConfig(null)).toBeNull();
  });
});

describe("store", () => {
  it("starts clean: no issues, empty cart, no signups, no checkout visit", () => {
    const s = createStore();
    expect(s.config).toEqual({ issues: [], promptTest: false });
    expect(s.cart).toEqual([]);
    expect(s.signups).toEqual([]);
    expect(s.checkoutVisits).toBe(0);
    expect(s.signupDoneVisits).toBe(0);
    expect(s.signupFailed).toBe(false);
  });

  it("remembers a failed signup only until the signup page shows it once", () => {
    const s = createStore();
    expect(takeSignupFailed(s)).toBe(false);
    markSignupFailed(s);
    expect(takeSignupFailed(s)).toBe(true);
    expect(takeSignupFailed(s)).toBe(false);
  });

  it("adds products to the cart and counts repeats", () => {
    const s = createStore();
    addToCart(s, "shoe");
    addToCart(s, "shoe");
    addToCart(s, "hat");
    expect(s.cart).toEqual([
      { productId: "shoe", qty: 2 },
      { productId: "hat", qty: 1 },
    ]);
  });

  it("ignores unknown products", () => {
    const s = createStore();
    expect(addToCart(s, "nope")).toBe(false);
    expect(s.cart).toEqual([]);
  });

  it("reset clears run records but keeps the issue settings", () => {
    const s = createStore();
    s.config = { issues: [4], promptTest: true };
    addToCart(s, "shoe");
    recordSignup(s, { name: "a", email: "b", password: "c" });
    recordCheckoutVisit(s);
    recordSignupDoneVisit(s);
    markSignupFailed(s);
    resetRun(s, { seedCart: false });
    expect(s.cart).toEqual([]);
    expect(s.signups).toEqual([]);
    expect(s.checkoutVisits).toBe(0);
    expect(s.signupDoneVisits).toBe(0);
    expect(s.signupFailed).toBe(false);
    expect(s.config).toEqual({ issues: [4], promptTest: true });
  });

  it("reset for task 2 starts with one product in the cart", () => {
    const s = createStore();
    resetRun(s, { seedCart: true });
    expect(s.cart).toEqual([{ productId: "shoe", qty: 1 }]);
  });

  it("records a signup only when every field is filled", () => {
    const s = createStore();
    expect(recordSignup(s, { name: "", email: "b", password: "c" })).toBe(false);
    expect(recordSignup(s, { name: "a", email: "b", password: "c" })).toBe(true);
    expect(s.signups).toEqual([{ name: "a", email: "b", password: "c" }]);
  });
});

describe("isAllowedAdminRequest", () => {
  const json = "application/json";

  it("allows JSON requests addressed to this computer", () => {
    expect(isAllowedAdminRequest({ host: "127.0.0.1:3000", origin: null, contentType: json })).toBe(true);
    expect(isAllowedAdminRequest({ host: "localhost:3000", origin: null, contentType: json })).toBe(true);
    expect(
      isAllowedAdminRequest({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000", contentType: json }),
    ).toBe(true);
  });

  it("rejects other hosts, foreign origins, and non-JSON bodies", () => {
    expect(isAllowedAdminRequest({ host: "192.168.0.5:3000", origin: null, contentType: json })).toBe(false);
    expect(isAllowedAdminRequest({ host: "evil.test", origin: null, contentType: json })).toBe(false);
    expect(
      isAllowedAdminRequest({ host: "127.0.0.1:3000", origin: "https://evil.test", contentType: json }),
    ).toBe(false);
    expect(
      isAllowedAdminRequest({ host: "127.0.0.1:3000", origin: null, contentType: "text/plain" }),
    ).toBe(false);
    expect(isAllowedAdminRequest({ host: null, origin: null, contentType: json })).toBe(false);
  });

  it("allows GET without a body type", () => {
    expect(isAllowedAdminRequest({ host: "127.0.0.1:3000", origin: null, contentType: null, method: "GET" })).toBe(
      true,
    );
  });
});
