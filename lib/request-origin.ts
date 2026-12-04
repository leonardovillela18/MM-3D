export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const url = new URL(request.url);
  return Boolean(origin && host && (origin === url.origin || origin === `${url.protocol}//${host}`));
}
