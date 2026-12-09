import { seeOther } from "@/lib/lab/redirect";
import { getStore, recordSignup } from "@/lib/lab/state";

export const dynamic = "force-dynamic";

// Native form POST from the signup page. Missing fields send the user back with an error message.
export async function POST(request: Request) {
  const form = await request.formData();
  const ok = recordSignup(getStore(), {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  const target = ok ? "/lab/signup/done" : "/lab/signup?error=1";
  return seeOther(request.headers.get("host"), target);
}
