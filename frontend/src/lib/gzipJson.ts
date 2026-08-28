// Gzip-aware JSON response helper for API proxy routes.
//
// Why this exists (measured in Phase 4 of docs/PERFORMANCE.md):
// The proxy route handlers fetch from the Express backend (undici
// transparently decompresses the gzip response) and re-serialize with
// NextResponse.json(). Next.js does NOT compress route-handler
// responses, so the browser received the full uncompressed payload —
// e.g. the 3000-row students list measured at 528 KB on the wire vs
// 22 KB when served compressed. This helper restores compression at
// the proxy boundary for clients that accept gzip, for payloads above
// 1 KB (same threshold as the backend's compression middleware).

import { gzipSync } from "zlib";
import { NextResponse } from "next/server";

const MIN_COMPRESS_BYTES = 1024;

export function gzipJson(
  request: Request,
  data: unknown,
  status: number = 200
): NextResponse {
  const body = JSON.stringify(data ?? null);
  const acceptsGzip = (request.headers.get("accept-encoding") || "")
    .toLowerCase()
    .includes("gzip");

  if (acceptsGzip && Buffer.byteLength(body) > MIN_COMPRESS_BYTES) {
    const compressed = gzipSync(body, { level: 6 });
    return new NextResponse(new Uint8Array(compressed), {
      status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-encoding": "gzip",
        "content-length": String(compressed.length),
        vary: "Accept-Encoding",
      },
    });
  }

  return new NextResponse(body, {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}
