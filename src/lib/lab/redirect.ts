// 303 redirect that keeps the browser on the exact host it used (e.g. 127.0.0.1:3000).
// Next.js rewrites relative Location headers to its own base URL (localhost), which would
// make the lab look like a different, non-allowed address to the runner.
const SAFE_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?$/;

export function seeOther(requestHost: string | null, path: string): Response {
  const location = requestHost && SAFE_HOST.test(requestHost) ? `http://${requestHost}${path}` : path;
  return new Response(null, { status: 303, headers: { Location: location } });
}
