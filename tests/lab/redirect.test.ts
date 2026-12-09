import { describe, expect, it } from "vitest";
import { seeOther } from "../../src/lib/lab/redirect.ts";

describe("seeOther", () => {
  it("redirects with 303 on the same local host the request came to", () => {
    const r = seeOther("127.0.0.1:3000", "/lab/cart");
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("http://127.0.0.1:3000/lab/cart");
  });

  it("never sends the browser to a host that is not this computer", () => {
    expect(seeOther("evil.test", "/lab/cart").headers.get("location")).toBe("/lab/cart");
    expect(seeOther(null, "/lab/cart").headers.get("location")).toBe("/lab/cart");
  });
});
