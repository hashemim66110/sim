const LMS_ORIGIN = 'https://lms14.tvu.ac.ir';

interface PagesContext {
  request: Request;
  params: { path?: string | string[] };
}

function rewriteLocation(rawLocation: string): string {
  try {
    const parsed = new URL(rawLocation, LMS_ORIGIN);
    if (parsed.origin === LMS_ORIGIN) {
      const normalizedPath = parsed.pathname.replace(/\/\.\//g, '/');
      return `/lms${normalizedPath}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Keep original if unparseable
  }
  return rawLocation;
}

function rewriteSetCookie(cookie: string): string {
  // Strip any Domain attribute and normalize Path so cookies stay scoped to this origin
  let cleaned = cookie
    .replace(/;\s*Domain=[^;]*/gi, '')
    .replace(/;\s*Path=[^;]*/gi, '');
  cleaned += '; Path=/';
  if (!/;\s*SameSite=/i.test(cleaned)) {
    cleaned += '; SameSite=Lax';
  }
  if (!/;\s*Secure\b/i.test(cleaned)) {
    cleaned += '; Secure';
  }
  return cleaned;
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request } = context;
  const incomingUrl = new URL(request.url);
  const targetPath = incomingUrl.pathname.replace(/^\/lms/, '') || '/';
  const targetUrl = `${LMS_ORIGIN}${targetPath}${incomingUrl.search}`;

  const upstreamHeaders = new Headers(request.headers);
  upstreamHeaders.set('Host', new URL(LMS_ORIGIN).host);
  upstreamHeaders.set('Origin', LMS_ORIGIN);
  upstreamHeaders.set('Referer', `${LMS_ORIGIN}/`);
  // Remove headers that shouldn't be forwarded to origin
  upstreamHeaders.delete('cf-connecting-ip');
  upstreamHeaders.delete('cf-ray');
  upstreamHeaders.delete('cf-visitor');
  upstreamHeaders.delete('cf-ipcountry');

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  const upstreamResponse = await fetch(targetUrl, {
    method,
    headers: upstreamHeaders,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
  });

  const responseHeaders = new Headers(upstreamResponse.headers);

  // Rewrite redirects so the browser stays on /lms/*
  const location = upstreamResponse.headers.get('location');
  if (location) {
    responseHeaders.set('location', rewriteLocation(location));
  }

  // Properly rewrite all Set-Cookie headers
  const setCookies =
    typeof (upstreamResponse.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie ===
    'function'
      ? (upstreamResponse.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : [];

  if (setCookies.length > 0) {
    responseHeaders.delete('set-cookie');
    for (const cookie of setCookies) {
      responseHeaders.append('set-cookie', rewriteSetCookie(cookie));
    }
  } else {
    const singleCookie = upstreamResponse.headers.get('set-cookie');
    if (singleCookie) {
      responseHeaders.set('set-cookie', rewriteSetCookie(singleCookie));
    }
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
