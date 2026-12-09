import { seeOther } from "@/lib/lab/redirect";
import { addToCart, getStore } from "@/lib/lab/state";

export const dynamic = "force-dynamic";

// Native form POST from the product page, then a full page load of the cart (303).
export async function POST(request: Request) {
  const form = await request.formData();
  const productId = String(form.get("productId") ?? "");
  addToCart(getStore(), productId);
  return seeOther(request.headers.get("host"), "/lab/cart");
}
