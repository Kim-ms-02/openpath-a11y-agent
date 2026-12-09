import type { ReactNode } from "react";

// Root layout for the app screens only. The lab site has its own root layout,
// so lab settings (e.g. removing the page language) never leak into the app.
export const metadata = { title: "열린길" };

export default function MainRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
