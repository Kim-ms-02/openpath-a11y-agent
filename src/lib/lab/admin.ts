// The lab admin address (issue settings, reset, state) answers only to this computer.
// The server already listens on 127.0.0.1; these checks also block requests that a web page
// in the browser could send to 127.0.0.1 (foreign Origin, non-JSON simple POSTs).
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

function hostName(hostHeader: string): string {
  if (hostHeader.startsWith("[")) return hostHeader.slice(0, hostHeader.indexOf("]") + 1);
  return hostHeader.split(":")[0];
}

export function isAllowedAdminRequest(req: {
  host: string | null;
  origin: string | null;
  contentType: string | null;
  method?: string;
}): boolean {
  if (!req.host || !LOCAL_HOSTS.has(hostName(req.host))) return false;
  if (req.origin !== null) {
    try {
      if (!LOCAL_HOSTS.has(hostName(new URL(req.origin).host))) return false;
    } catch {
      return false;
    }
  }
  if ((req.method ?? "POST") === "GET") return true;
  return (req.contentType ?? "").split(";")[0].trim() === "application/json";
}

export function adminRequestFrom(request: Request): Parameters<typeof isAllowedAdminRequest>[0] {
  return {
    host: request.headers.get("host"),
    origin: request.headers.get("origin"),
    contentType: request.headers.get("content-type"),
    method: request.method,
  };
}
