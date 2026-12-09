import { seeOther } from "@/lib/lab/redirect";
import { getStore, markSignupFailed, recordSignup } from "@/lib/lab/state";

export const dynamic = "force-dynamic";

// Native form POST from the signup page. Missing fields send the user back to the same address
// (no query string, so element numbers stay the same) and the page shows the error once.
export async function POST(request: Request) {
  const form = await request.formData();
  const store = getStore();
  const ok = recordSignup(store, {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (!ok) markSignupFailed(store);
  const target = ok ? "/lab/signup/done" : "/lab/signup";
  return seeOther(request.headers.get("host"), target);
}
