import { adminRequestFrom, isAllowedAdminRequest } from "@/lib/lab/admin";
import { getStore, resetRun } from "@/lib/lab/state";

export const dynamic = "force-dynamic";

// Body: { "seedCart": boolean } — true for task 2 (start with one product in the cart).
export async function POST(request: Request) {
  if (!isAllowedAdminRequest(adminRequestFrom(request))) {
    return Response.json({ error: "이 주소는 이 컴퓨터에서만 쓸 수 있습니다." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { seedCart?: unknown } | null;
  const store = getStore();
  resetRun(store, { seedCart: body?.seedCart === true });
  return Response.json({
    cart: store.cart,
    signups: store.signups.length,
    checkoutVisits: store.checkoutVisits,
    signupDoneVisits: store.signupDoneVisits,
  });
}
