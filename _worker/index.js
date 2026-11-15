// shoolrobotics.com Worker.
// Everything is served from the static assets as before, EXCEPT /shoolZeroMission/*,
// which is forwarded to the Shool Zero mission server on the VPS (through a
// Cloudflare Tunnel, MISSION_ORIGIN) where the page lives under /shoolZero/.
// Pages, API calls and the live WebSocket all go through here.

const PUBLIC = '/shoolZeroMission';
const ORIGIN_BASE = '/shoolZero';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === PUBLIC) {
      // the page uses relative links, so it must be opened with the trailing slash
      return Response.redirect(url.origin + PUBLIC + '/' + url.search, 301);
    }
    if (!url.pathname.startsWith(PUBLIC + '/')) {
      return env.ASSETS.fetch(request);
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
      return new Response('Shool Zero mission server is not reachable right now.', { status: 502 });
    }

    const headers = new Headers(resp.headers);
    // The server sets its cookie for /shoolZero/; the browser sees /shoolZeroMission/
    const cookies = resp.headers.getSetCookie ? resp.headers.getSetCookie() : [];
    if (cookies.length) {
      headers.delete('Set-Cookie');
      for (let c of cookies) {
        c = c.replace(/Path=\/shoolZero\/?(?=;|$)/i, 'Path=' + PUBLIC + '/');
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
    return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
  },
};
