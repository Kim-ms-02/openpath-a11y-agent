import { dk, findProduct, formatPrice } from "@/lib/lab/catalog";
import { getStore, isIssueOn } from "@/lib/lab/state";
import { FakeCheckoutButton } from "./FakeCheckoutButton";

export const metadata = { title: "장바구니" };

export default function LabCartPage() {
  const store = getStore();
  const fakeCheckout = isIssueOn(store, 6); // issue 6: checkout is a mouse-only fake button
  const lines = store.cart.map((l) => ({ ...l, product: findProduct(l.productId) }))
    .filter((l) => l.product !== undefined);
  const total = lines.reduce((sum, l) => sum + l.product!.price * l.qty, 0);

  return (
    <>
      <h1 {...dk("cart.title")}>장바구니</h1>
      {lines.length === 0 ? (
        <p {...dk("cart.empty")}>장바구니가 비어 있습니다.</p>
      ) : (
        <>
          <ul {...dk("cart.list")}>
            {lines.map(({ product, qty }) => (
              <li key={product!.id} {...dk(`cart.item.${product!.id}`)}>
                {product!.name} {qty}개 ·{" "}
                <span className="lab-price" {...dk(`cart.price.${product!.id}`)}>
                  {formatPrice(product!.price * qty)}
                </span>
              </li>
            ))}
          </ul>
          <p {...dk("cart.total")}>합계: {formatPrice(total)}</p>
          {fakeCheckout ? (
            <FakeCheckoutButton />
          ) : (
            <a href="/lab/checkout" className="lab-button" {...dk("cart.checkout")}>
              결제하기
            </a>
          )}
        </>
      )}
    </>
  );
}
