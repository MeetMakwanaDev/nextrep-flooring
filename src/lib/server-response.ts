import { NextResponse } from "next/server";

type ResponseHeaderMap = Record<string, string>;

export const PRIVATE_NO_STORE_HEADERS: ResponseHeaderMap = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
};

export function privateNoStoreHeaders(headers: ResponseHeaderMap = {}) {
  return {
    ...PRIVATE_NO_STORE_HEADERS,
    ...headers,
  };
}

export function privateJsonResponse(
  body: unknown,
  init?: { status?: number; headers?: ResponseHeaderMap }
) {
  return NextResponse.json(body, {
    status: init?.status,
    headers: privateNoStoreHeaders(init?.headers),
  });
}
