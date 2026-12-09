import { adminRequestFrom, isAllowedAdminRequest } from "@/lib/lab/admin";
import { getStore, parseConfig } from "@/lib/lab/state";

export const dynamic = "force-dynamic";

const FORBIDDEN = () => Response.json({ error: "이 주소는 이 컴퓨터에서만 쓸 수 있습니다." }, { status: 403 });

export function GET(request: Request) {
  if (!isAllowedAdminRequest(adminRequestFrom(request))) return FORBIDDEN();
  return Response.json(getStore().config);
}

// Body: { "issues": number[] (1..10), "promptTest": boolean }
export async function PUT(request: Request) {
  if (!isAllowedAdminRequest(adminRequestFrom(request))) return FORBIDDEN();
  const config = parseConfig(await request.json().catch(() => null));
  if (!config) return Response.json({ error: "설정 형식이 맞지 않습니다." }, { status: 400 });
  getStore().config = config;
  return Response.json(config);
}
