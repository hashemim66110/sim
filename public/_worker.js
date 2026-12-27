const LMS_ORIGIN = 'https://lms14.tvu.ac.ir';

function rewriteLocation(rawLocation) {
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

function rewriteSetCookie(cookie) {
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

async function proxyLms(request) {
  const incomingUrl = new URL(request.url);
  const targetPath = incomingUrl.pathname.replace(/^\/lms/, '') || '/';
  const targetUrl = `${LMS_ORIGIN}${targetPath}${incomingUrl.search}`;

  const upstreamHeaders = new Headers(request.headers);
  upstreamHeaders.set('Host', new URL(LMS_ORIGIN).host);
  upstreamHeaders.set('Origin', LMS_ORIGIN);
  upstreamHeaders.set('Referer', `${LMS_ORIGIN}/`);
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

  const location = upstreamResponse.headers.get('location');
  if (location) {
    responseHeaders.set('location', rewriteLocation(location));
  }

  const setCookies =
    typeof upstreamResponse.headers.getSetCookie === 'function'
      ? upstreamResponse.headers.getSetCookie()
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/lms' || url.pathname.startsWith('/lms/')) {
      return proxyLms(request);
    }
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && request.method === 'GET' && !url.pathname.includes('.')) {
      return env.ASSETS.fetch(new URL('/index.html', url.origin));
    }
    return res;
  },
};
