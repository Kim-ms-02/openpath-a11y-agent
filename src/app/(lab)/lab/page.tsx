import { PRODUCTS, dk, formatPrice } from "@/lib/lab/catalog";

export const metadata = { title: "첫 화면" };

export default function LabHomePage() {
  return (
    <>
      <h1 {...dk("home.title")}>모래알 상점에 오신 것을 환영합니다</h1>
      <p {...dk("home.intro")}>운동화, 가방, 모자, 양말을 파는 작은 가상 상점입니다.</p>
      <h2 {...dk("home.listTitle")}>추천 상품</h2>
      <ul className="lab-products" {...dk("home.list")}>
        {PRODUCTS.map((p) => (
          <li key={p.id} className="lab-card">
            <img src={p.image} alt={p.imageAlt} width={200} height={150} {...dk(`home.image.${p.id}`)} />
            <a href={`/lab/product/${p.id}`} {...dk(`home.link.${p.id}`)}>
              {p.name}
            </a>
            <p className="lab-price" {...dk(`home.price.${p.id}`)}>
              {formatPrice(p.price)}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
