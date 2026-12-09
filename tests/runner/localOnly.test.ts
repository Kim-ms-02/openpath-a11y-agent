import { describe, expect, it } from "vitest";
import { isLocalAddress } from "../../runner/localOnly.ts";

describe("isLocalAddress", () => {
  it("accepts IPv4 and IPv6 loopback addresses", () => {
    expect(isLocalAddress("127.0.0.1")).toBe(true);
    expect(isLocalAddress("::1")).toBe(true);
    expect(isLocalAddress("::ffff:127.0.0.1")).toBe(true);
  });

  it("rejects other addresses and missing values", () => {
    expect(isLocalAddress("192.168.0.10")).toBe(false);
    expect(isLocalAddress("10.0.0.1")).toBe(false);
    expect(isLocalAddress("::ffff:192.168.0.10")).toBe(false);
    expect(isLocalAddress("")).toBe(false);
    expect(isLocalAddress(undefined)).toBe(false);
  });

  it("does not accept the whole 127.0.0.0/8 range, only 127.0.0.1", () => {
    expect(isLocalAddress("127.0.0.2")).toBe(false);
  });
});
