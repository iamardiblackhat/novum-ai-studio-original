import { NextRequest, NextResponse } from "next/server";

// Private local use works without a password. Hosted deployments fail closed.
export function proxy(req: NextRequest) {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    if (origin && origin !== `${req.nextUrl.protocol}//${req.headers.get("host") || req.nextUrl.host}`) return NextResponse.json({ error: "Cross-site request rejected." }, { status: 403 });
  }
  const password = process.env.STUDIO_ACCESS_TOKEN;
  const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(req.nextUrl.hostname);
  if (!password && process.env.NODE_ENV === "development" && !process.env.VERCEL && localHost) return NextResponse.next();
  if (!password) return NextResponse.json({ error: "Set STUDIO_ACCESS_TOKEN before allowing remote access." }, { status: 503 });
  const auth = req.headers.get("authorization") || "";
  let valid = false;
  try { valid = auth.startsWith("Basic ") && atob(auth.slice(6)) === `studio:${password}`; } catch {}
  if (!valid) return new NextResponse("Sign in to your private studio.", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Novum Studio", charset="UTF-8"', "Cache-Control": "no-store" } });
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
