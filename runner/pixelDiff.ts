// Share of pixels that differ between two same-size PNG screenshots, decoded with a canvas in a
// separate blank page (no image library, and the page being measured is never touched).
import type { Page } from "playwright";

/** A pixel counts as changed when any RGB channel differs by more than this (ignores anti-aliasing noise). */
export const CHANNEL_TOLERANCE = 16;

export async function changedPixelRatio(page: Page, a: Buffer, b: Buffer): Promise<number> {
  const scratch = await page.context().newPage();
  try {
    return await scratch.evaluate(
      async ({ a, b, tol }) => {
        const decode = async (b64: string) => {
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
          const canvas = new OffscreenCanvas(bmp.width, bmp.height);
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(bmp, 0, 0);
          return ctx.getImageData(0, 0, bmp.width, bmp.height);
        };
        const [x, y] = await Promise.all([decode(a), decode(b)]);
        if (x.width !== y.width || x.height !== y.height) throw new Error("이미지 크기가 다릅니다");
        let changed = 0;
        for (let i = 0; i < x.data.length; i += 4) {
          if (
            Math.abs(x.data[i] - y.data[i]) > tol ||
            Math.abs(x.data[i + 1] - y.data[i + 1]) > tol ||
            Math.abs(x.data[i + 2] - y.data[i + 2]) > tol
          ) {
            changed++;
          }
        }
        return changed / (x.width * x.height);
      },
      { a: a.toString("base64"), b: b.toString("base64"), tol: CHANNEL_TOLERANCE },
    );
  } finally {
    await scratch.close();
  }
}
