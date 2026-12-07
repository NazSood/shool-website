// shoolrobotics.com Worker.
// Everything is served from the static assets as before, EXCEPT the paths in ROUTES, which are forwarded to
// servers on the VPS through the Cloudflare Tunnel (MISSION_ORIGIN):
//   /shoolZeroMission/*  -> /shoolZero/*  (Shool Zero mission page, port 8800)
//   /zeroCEMA/*          -> /zeroCEMA/*   (Shool CEMA node page, port 8803; same password as the mission page)
//   /shoolAutoZeroMission/* -> /shoolAutoZero/* (Shool Auto Zero mission page, port 8800; same password)
//   /fleet/*             -> /fleet/*      (Shool fleet registry API for the drivers, port 8805; console token)
// Pages, API calls and the live WebSocket all go through here.

const ROUTES = [
  { pub: '/shoolZeroMission', origin: '/shoolZero', name: 'Shool Zero mission server' },
  { pub: '/zeroCEMA', origin: '/zeroCEMA', name: 'Shool CEMA node page' },
  { pub: '/shoolAutoZeroMission', origin: '/shoolAutoZero', name: 'Shool Auto Zero mission server' },
  { pub: '/fleet', origin: '/fleet', name: 'Shool fleet registry' },
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const route = ROUTES.find((r) => url.pathname === r.pub || url.pathname.startsWith(r.pub + '/'));
    if (!route) {
      return env.ASSETS.fetch(request);
    }
    const { pub: PUBLIC, origin: ORIGIN_BASE } = route;
    if (url.pathname === PUBLIC) {
      // the pages use relative links, so they must be opened with the trailing slash
      return Response.redirect(url.origin + PUBLIC + '/' + url.search, 301);
    }

    const target = new URL(ORIGIN_BASE + url.pathname.slice(PUBLIC.length) + url.search, env.MISSION_ORIGIN);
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
