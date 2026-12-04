import { getMedia } from "../../../lib/database";

export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return params.then(async ({ id }) => {
    const media = await getMedia(id);
    if (!media) return new Response(null, { status: 404 });

    const { mime, content } = media;
    const headers = new Headers({
      "Content-Type": mime,
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; media-src 'self'; sandbox",
    });

    const range = request.headers.get("range");
    if (!range) {
      headers.set("Content-Length", String(content.length));
      return new Response(Uint8Array.from(content), { headers });
    }

    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match?.[1] ? Number(match[1]) : Math.max(0, content.length - Number(match?.[2]));
    const end = match?.[1] && match[2] ? Math.min(Number(match[2]), content.length - 1) : content.length - 1;
    if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start > end || start >= content.length) {
      headers.set("Content-Range", `bytes */${content.length}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${content.length}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(Uint8Array.from(content.subarray(start, end + 1)), { status: 206, headers });
  });
}
