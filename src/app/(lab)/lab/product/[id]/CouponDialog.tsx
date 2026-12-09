"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { dk } from "@/lib/lab/catalog";

const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

function tabbables(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(TABBABLE));
}

// Coupon popup shown on entering a product page (clean version: a normal modal).
// Tab stays inside while it is visible; Esc or the close button closes it and returns focus
// to the first element of the main content (no element opened it).
// "쿠폰 받기" never closes the popup; it only shows a message inside (both versions).
// Issue 7 (trapped): Esc does nothing and the close button is not rendered.
// When closed it is unmounted, so a hidden popup can never hold focus.
export function CouponDialog({ trapped }: { trapped: boolean }) {
  const [open, setOpen] = useState(true);
  const [taken, setTaken] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => {
      const main = document.querySelector("main");
      if (main) tabbables(main)[0]?.focus();
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    tabbables(dialog)[0]?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (!dialog) return;
      if (e.key === "Escape") {
        if (!trapped) {
          e.preventDefault();
          close();
        }
        return;
      }
      if (e.key !== "Tab") return;
      const items = tabbables(dialog);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && dialog.contains(active);
      if (e.shiftKey && (!inside || active === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, close, trapped]);

  if (!open) return null;
  return (
    <div className="lab-backdrop">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-coupon-title"
        aria-describedby="lab-coupon-text"
        className="lab-dialog"
        {...dk("coupon.dialog")}
      >
        <h2 id="lab-coupon-title" {...dk("coupon.title")}>
          신규 회원 쿠폰
        </h2>
        <p id="lab-coupon-text" {...dk("coupon.text")}>
          첫 주문에 쓸 수 있는 10% 할인 쿠폰을 드립니다.
        </p>
        <p role="status" {...dk("coupon.status")}>
          {taken ? "쿠폰을 받았습니다. 첫 주문 때 자동으로 적용됩니다." : ""}
        </p>
        <div className="lab-dialog-actions">
          <button type="button" className="lab-button" onClick={() => setTaken(true)} {...dk("coupon.take")}>
            쿠폰 받기
          </button>
          {!trapped && (
            <button type="button" className="lab-button lab-button-secondary" onClick={close} {...dk("coupon.close")}>
              닫기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
