import type { Metadata } from "next";
import { dk, findProduct, formatPrice } from "@/lib/lab/catalog";
import { getStore, isIssueOn } from "@/lib/lab/state";
import { CouponDialog } from "./CouponDialog";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const product = findProduct((await params).id);
  return { title: product ? product.name : "상품 없음" };
}

export default async function LabProductPage({ params }: Params) {
  const product = findProduct((await params).id);
  if (!product) {
    return (
      <>
        <h1>상품을 찾을 수 없습니다</h1>
        <p>
          <a href="/lab">첫 화면으로 가기</a>
        </p>
      </>
    );
  }
  return (
    <>
      <div className="lab-detail">
        <h1 {...dk(`detail.title.${product.id}`)}>{product.name}</h1>
        <img
          src={product.image}
          alt={product.imageAlt}
          width={320}
          height={240}
          {...dk(`detail.image.${product.id}`)}
        />
        <p className="lab-price" {...dk(`detail.price.${product.id}`)}>
          {formatPrice(product.price)}
        </p>
        <p {...dk(`detail.text.${product.id}`)}>{product.description}</p>
        <form method="post" action="/lab/cart/add" {...dk("detail.addForm")}>
          <input type="hidden" name="productId" value={product.id} />
          <button type="submit" className="lab-button" {...dk("detail.add")}>
            장바구니 담기
          </button>
        </form>
        <p>
          <a href="/lab/search" {...dk("detail.back")}>
            검색으로 돌아가기
          </a>
        </p>
      </div>
      <CouponDialog trapped={isIssueOn(getStore(), 7)} />
    </>
  );
}
