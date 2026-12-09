import { describe, expect, it } from "vitest";
import { K, KEY_NAMES, PRODUCTS, keyFor } from "../../src/lib/lab/catalog.ts";

describe("lab element keys (data-k)", () => {
  it("are short and do not reveal meaning", () => {
    for (const name of KEY_NAMES) {
      expect(K[name]).toMatch(/^k[0-9a-z]{4}$/);
    }
  });

  it("are unique across every registered element", () => {
    const values = KEY_NAMES.map((n) => K[n]);
    expect(new Set(values).size).toBe(values.length);
  });

  it("are stable: the same name always gives the same key", () => {
    expect(keyFor("results.image.shoe")).toBe(keyFor("results.image.shoe"));
    expect(K["results.image.shoe"]).toBe(keyFor("results.image.shoe"));
  });

  it("rejects names that are not registered", () => {
    expect(() => keyFor("no.such.element")).toThrow();
  });
});

describe("lab catalog", () => {
  it("every product has its own picture", () => {
    const images = PRODUCTS.map((p) => p.image);
    expect(new Set(images).size).toBe(PRODUCTS.length);
  });

  it("searching the task word returns at least two products, the running shoe first", () => {
    const results = PRODUCTS.filter((p) => p.searchWords.includes("운동화"));
    expect(results.length).toBeGreaterThanOrEqual(2);
    expect(results[0].id).toBe("shoe");
  });
});
