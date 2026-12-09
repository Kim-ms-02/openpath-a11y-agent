"use client";

import { dk } from "@/lib/lab/catalog";

// Issue 6: looks like a button (pointer cursor, same style) but has no role, no tabindex and
// no key handling, so it can only be pressed with a mouse.
export function FakeCheckoutButton() {
  return (
    <div
      className="lab-button"
      onClick={() => {
        window.location.href = "/lab/checkout";
      }}
      {...dk("cart.checkout")}
    >
      결제하기
    </div>
  );
}
