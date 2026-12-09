import type { Metadata } from "next";
import type { ReactNode } from "react";
import { dk } from "@/lib/lab/catalog";
import { getStore, isIssueOn } from "@/lib/lab/state";
import "./lab.css";

// Root layout for the lab shop only: it owns its own <html>, separate from the app's root layout,
// so lab-only settings (e.g. issue 5, no page language) never affect the app screens.
// Rendered on every request so issue settings apply immediately in `next start`.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { template: "%s | 모래알 상점 (시험용)", default: "모래알 상점 (시험용)" },
  robots: { index: false, follow: false },
};

export default function LabRootLayout({ children }: { children: ReactNode }) {
  const store = getStore();
  const cartCount = store.cart.reduce((n, l) => n + l.qty, 0);
  const noLang = isIssueOn(store, 5); // issue 5: page language missing (lab only)
  const noCartName = isIssueOn(store, 4); // issue 4: cart icon link has no name
  const noFocusRing = isIssueOn(store, 10); // issue 10: focus indicator removed site-wide
  return (
    <html lang={noLang ? undefined : "ko"}>
      <body className={noFocusRing ? "lab lab-no-focus" : "lab"}>
        <header className="lab-header" {...dk("layout.header")}>
          <p className="lab-badge" {...dk("layout.badge")}>
            시험용 가상 사이트 · 실제로 판매하지 않습니다
          </p>
          <nav aria-label="주 메뉴" className="lab-nav" {...dk("layout.nav")}>
            <a href="/lab" className="lab-logo" {...dk("nav.home")}>
              모래알 상점
            </a>
            <a href="/lab/search" {...dk("nav.search")}>
              상품 검색
            </a>
            <a href="/lab/signup" {...dk("nav.signup")}>
              회원가입
            </a>
            <a href="/lab/cart" className="lab-cart-link" aria-label={noCartName ? undefined : `장바구니, 상품 ${cartCount}개`} {...dk("nav.cart")}>
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <circle cx="9" cy="19" r="1.6" fill="currentColor" />
                <circle cx="17" cy="19" r="1.6" fill="currentColor" />
              </svg>
              {/* Visible text "N개" is contained in the accessible name (axe label-content-name-mismatch). */}
              <span className="lab-cart-count" aria-hidden="true">
                {cartCount}개
              </span>
            </a>
          </nav>
        </header>
        <main className="lab-main" {...dk("layout.main")}>
          {children}
        </main>
        <footer className="lab-footer" {...dk("layout.footer")}>
          <p>모래알 상점은 웹 접근성 점검 연습을 위해 만든 가상 쇼핑몰입니다.</p>
        </footer>
      </body>
    </html>
  );
}
