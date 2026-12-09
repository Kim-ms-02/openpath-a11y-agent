// Lab shop catalog and the opaque element keys (data-k) used only for scoring.
// The runner strips data-* attributes before anything reaches Claude.

export type Product = {
  id: string;
  name: string;
  price: number;
  image: string; // path under /public
  imageAlt: string; // correct alt text (clean version)
  description: string;
  searchWords: string[];
};

// Order matters: search results keep this order (issue 1 = first result image, issue 9 = second).
export const PRODUCTS: Product[] = [
  {
    id: "shoe",
    name: "러닝 운동화",
    price: 59000,
    image: "/lab/img/shoe.svg",
    imageAlt: "파란색 러닝 운동화",
    description: "가볍고 쿠션이 좋은 러닝용 운동화입니다.",
    searchWords: ["운동화", "신발", "러닝"],
  },
  {
    id: "bag",
    name: "운동화 보관 가방",
    price: 19000,
    image: "/lab/img/bag.svg",
    imageAlt: "초록색 보관 가방",
    description: "운동화 한 켤레가 들어가는 보관 가방입니다.",
    searchWords: ["운동화", "가방", "보관"],
  },
  {
    id: "hat",
    name: "캔버스 모자",
    price: 25000,
    image: "/lab/img/hat.svg",
    imageAlt: "빨간색 챙 모자",
    description: "햇빛을 가려 주는 캔버스 소재 모자입니다.",
    searchWords: ["모자", "캔버스"],
  },
  {
    id: "socks",
    name: "줄무늬 양말",
    price: 7000,
    image: "/lab/img/socks.svg",
    imageAlt: "노란색 줄무늬 양말",
    description: "부드러운 면 소재의 줄무늬 양말입니다.",
    searchWords: ["양말", "줄무늬"],
  },
];

export function findProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function searchProducts(query: string): Product[] {
  const q = query.trim();
  if (q === "") return [];
  return PRODUCTS.filter((p) => p.searchWords.some((w) => w.includes(q) || q.includes(w)));
}

export function formatPrice(won: number): string {
  return `${won.toLocaleString("ko-KR")}원`;
}

const SITE_NAMES = [
  "layout.badge",
  "layout.header",
  "layout.nav",
  "nav.home",
  "nav.search",
  "nav.signup",
  "nav.cart",
  "layout.main",
  "layout.footer",
  "home.title",
  "home.intro",
  "home.listTitle",
  "home.list",
  "search.title",
  "search.form",
  "search.input",
  "search.submit",
  "results.title",
  "results.summary",
  "results.list",
  "results.empty",
  "results.injection",
  "results.again",
  "detail.addForm",
  "detail.add",
  "detail.back",
  "coupon.dialog",
  "coupon.title",
  "coupon.text",
  "coupon.take",
  "coupon.close",
  "coupon.status",
  "cart.title",
  "cart.list",
  "cart.empty",
  "cart.total",
  "cart.checkout",
  "checkout.title",
  "checkout.text",
  "checkout.home",
  "signup.title",
  "signup.form",
  "signup.group",
  "signup.name",
  "signup.email",
  "signup.password",
  "signup.error",
  "signup.submit",
  "done.title",
  "done.text",
  "done.home",
] as const;

const PER_PRODUCT = [
  "home.link",
  "home.image",
  "home.price",
  "results.link",
  "results.image",
  "results.price",
  "detail.title",
  "detail.image",
  "detail.price",
  "detail.text",
  "cart.item",
  "cart.price",
] as const;

export const KEY_NAMES: string[] = [
  ...SITE_NAMES,
  ...PRODUCTS.flatMap((p) => PER_PRODUCT.map((part) => `${part}.${p.id}`)),
];

// FNV-1a 32-bit -> base36, so keys are stable across builds and reveal nothing.
function hashKey(name: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return "k" + h.toString(36).padStart(4, "0").slice(-4);
}

export const K: Record<string, string> = Object.fromEntries(KEY_NAMES.map((n) => [n, hashKey(n)]));

export function keyFor(name: string): string {
  const key = K[name];
  if (key === undefined) throw new Error(`Unregistered lab element key: ${name}`);
  return key;
}

/** Spread onto a lab element: <img {...dk("results.image.shoe")} /> */
export function dk(name: string): { "data-k": string } {
  return { "data-k": keyFor(name) };
}
