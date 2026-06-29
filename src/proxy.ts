import { NextResponse, type NextRequest } from "next/server";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export function proxy(request: NextRequest) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const host = request.nextUrl.hostname;
  const observedProtocol = forwardedProto?.split(",")[0]?.trim() ?? request.nextUrl.protocol.replace(":", "");

  if (
    process.env.NODE_ENV === "production" &&
    observedProtocol === "http" &&
    !LOCAL_HOSTS.has(host)
  ) {
    const secureUrl = request.nextUrl.clone();
    secureUrl.protocol = "https:";
    return NextResponse.redirect(secureUrl, 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
