import { adminRequestFrom, isAllowedAdminRequest } from "@/lib/lab/admin";
import { getStore } from "@/lib/lab/state";

export const dynamic = "force-dynamic";

// Read-only snapshot for task judgment (cart, signups, checkout arrivals).
export function GET(request: Request) {
  if (!isAllowedAdminRequest(adminRequestFrom(request))) {
    return Response.json({ error: "이 주소는 이 컴퓨터에서만 쓸 수 있습니다." }, { status: 403 });
  }
  return Response.json(getStore());
}
