// shoolrobotics.com Worker.
// Everything is served from the static assets as before, EXCEPT the paths in ROUTES, which are forwarded to
// servers on the VPS through the Cloudflare Tunnel (MISSION_ORIGIN):
//   /ZeroMission/*      -> /shoolZero/*      (Shool Zero mission page, port 8800)
//   /zeroCEMA/*         -> /zeroCEMA/*       (Shool CEMA node page, port 8803; same password as the mission page)
//   /AutoZeroMission/*  -> /shoolAutoZero/*  (Shool Auto Zero mission page, port 8800; same password)
//   /fleet/*            -> /fleet/*          (Shool fleet registry API for the drivers, port 8805; console token)
// Pages, API calls and the live WebSocket all go through here.
// 2026-12-14: the mission pages moved here from /shoolZeroMission/ and /shoolAutoZeroMission/. Opening a page at
// an old address forwards to the new one and carries the login over; API calls and the WebSocket on the old paths
// keep working. Any capitalisation of an address forwards to the right one (for example /autozeromission/).

const ROUTES = [
  { pub: '/ZeroMission', origin: '/shoolZero', name: 'Shool Zero mission server' },
  { pub: '/zeroCEMA', origin: '/zeroCEMA', name: 'Shool CEMA node page' },
  { pub: '/AutoZeroMission', origin: '/shoolAutoZero', name: 'Shool Auto Zero mission server' },
  { pub: '/fleet', origin: '/fleet', name: 'Shool fleet registry' },
  // old addresses (until 2026-12-14)
  { pub: '/shoolZeroMission', origin: '/shoolZero', name: 'Shool Zero mission server', movedTo: '/ZeroMission', cookie: 'sz_session' },
  { pub: '/shoolAutoZeroMission', origin: '/shoolAutoZero', name: 'Shool Auto Zero mission server', movedTo: '/AutoZeroMission', cookie: 'saz_session' },
];

// a person opening a page, not a script's API call or the live WebSocket
function isPageVisit(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const mode = request.headers.get('Sec-Fetch-Mode');
  if (mode) return mode === 'navigate';
  return (request.headers.get('Accept') || '').includes('text/html');
}

function readCookie(request, name) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

// Video files: the static assets answer a request for PART of a file with the WHOLE file, which makes phones
// restart a clip before it ends. For .mp4 files this Worker cuts the asked-for part out itself (2026-12-15).
async function serveMedia(request, env) {
  const range = request.headers.get('Range');
  if (!range || request.method !== 'GET') {
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 200) return res;
    const h0 = new Headers(res.headers);
    h0.set('Accept-Ranges', 'bytes');
    return new Response(res.body, { status: 200, headers: h0 });
  }
  const full = await env.ASSETS.fetch(new Request(request.url, { method: 'GET' }));
  if (full.status !== 200) return full;
  const h = new Headers(full.headers);
  h.set('Accept-Ranges', 'bytes');
  const ifRange = request.headers.get('If-Range');
  if (ifRange && /^(W\/)?"/.test(ifRange) && ifRange !== full.headers.get('ETag')) {
    return new Response(full.body, { status: 200, headers: h });      // the file changed: send it whole
  }
  const buf = await full.arrayBuffer();
  const size = buf.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start = 0, end = size - 1, ok = !!m && (m[1] !== '' || m[2] !== '');
  if (ok) {
    if (m[1] === '') { start = Math.max(0, size - parseInt(m[2], 10)); }
    else { start = parseInt(m[1], 10); if (m[2] !== '') end = Math.min(parseInt(m[2], 10), size - 1); }
    ok = start <= end && start < size;
  }
  if (!ok) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size, 'Accept-Ranges': 'bytes' } });
  }
  h.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  h.set('Content-Length', String(end - start + 1));
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers: h });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const low = url.pathname.toLowerCase();
    const route = ROUTES.find((r) => { const p = r.pub.toLowerCase(); return low === p || low.startsWith(p + '/'); });
    if (!route) {
      if (low.endsWith('.mp4')) {
        try { return await serveMedia(request, env); } catch (e) { return env.ASSETS.fetch(request); }
      }
      return env.ASSETS.fetch(request);
    }
    const { pub: PUBLIC, origin: ORIGIN_BASE } = route;
    const rest = url.pathname.slice(PUBLIC.length);   // '' or '/...'

    // old address, or the address typed in other capitals: send the visitor to the right address
    if ((route.movedTo || !url.pathname.startsWith(PUBLIC)) && isPageVisit(request)) {
      const home = route.movedTo || PUBLIC;
      const headers = new Headers({ Location: url.origin + home + (rest || '/') + url.search, 'Cache-Control': 'no-store' });
      const tok = route.cookie ? readCookie(request, route.cookie) : null;
      if (tok) {
        // carry the login over: the old cookie only belongs to the old address
        headers.append('Set-Cookie', route.cookie + '=' + tok + '; Path=' + home + '/; Max-Age=1209600; HttpOnly; Secure; SameSite=Strict');
      }
      return new Response(null, { status: 301, headers });
    }
    if (rest === '') {
      // the pages use relative links, so they must be opened with the trailing slash
      return Response.redirect(url.origin + PUBLIC + '/' + url.search, 301);
    }

    const target = new URL(ORIGIN_BASE + rest + url.search, env.MISSION_ORIGIN);
    const upstream = new Request(target, request);

    // WebSocket: hand the upgrade straight through
    if ((request.headers.get('Upgrade') || '').toLowerCase() === 'websocket') {
      return fetch(upstream);
    }

    let resp;
    try {
      resp = await fetch(upstream, { redirect: 'manual' });
    } catch (e) {
      return new Response(route.name + ' is not reachable right now.', { status: 502 });
    }

    const headers = new Headers(resp.headers);
    // The server sets its cookie for ORIGIN_BASE/; the browser sees PUBLIC/
    const cookies = resp.headers.getSetCookie ? resp.headers.getSetCookie() : [];
    if (cookies.length) {
      headers.delete('Set-Cookie');
      const re = new RegExp('Path=' + ORIGIN_BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/?(?=;|$)', 'i');
      for (let c of cookies) {
        c = c.replace(re, 'Path=' + PUBLIC + '/');
        if (!/;\s*Secure/i.test(c)) c += '; Secure';
        headers.append('Set-Cookie', c);
      }
    }
    const loc = headers.get('Location');
    if (loc) {
      const l = new URL(loc, target);
      if (l.pathname === ORIGIN_BASE || l.pathname.startsWith(ORIGIN_BASE + '/')) {
        headers.set('Location', url.origin + PUBLIC + l.pathname.slice(ORIGIN_BASE.length) + l.search);
      }
    }
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
  },
};
