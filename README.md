# Shool Robotics Website

Static marketing site for Shool Robotics / Shool-ZERO. Plain HTML/CSS/JS, no
build step. Deployed via Cloudflare Workers (static assets, `wrangler.jsonc`)
connected to this repo — pushes to `main` auto-build and deploy.

Live at: https://shoolrobotics.com

## Pages
- `index.html` (/): landing page (since 2026-12-15; hero film and shorter page since 2026-12-16). The hero plays an
  11-second loop of both land drones, `images/landing_reel.mp4` (Shool Auto-Zero, then Shool-ZERO; cut from the
  Auto-Zero page's hero clip and `footer-brand-video.mp4`, no location metadata; its poster is a tiny picture inside
  index.html), beside a short headline, over a contour map drawn on a canvas (it rises under the pointer). The names
  under the film show which land drone is on screen and jump to it when clicked; the film can be paused, stops when
  scrolled away, and reduced motion shows a still. Below it: a short text block on each land drone linking to /zero
  and /autozero, the origin statement, and Request a demo. The island (/puzzle) is linked from the footer. Fonts are
  self-hosted in `fonts/` (Big Shoulders Display, Public Sans); light logo `images/logo_web.webp`. `landing_reel.mp4`
  and `footer-brand-video.mp4` (also in the /zero footer) go through the Worker (wrangler.jsonc) for byte ranges.
- `pathways.html` (/pathways): Shool Auto-Zero for pathways (since 2026-12-28), reached from the Pathways section of /autozero. A real sidewalk
  seen from above to drag or play, every joint with its height, a tape check, and a form with its own subject ("Pathways page: new message").
  One picture, `images/pathways_walk.webp`, holds the walk in 10 rows and 26 photos below it (the /autozero section carries its own small piece of row 5 inside the page).
  The sample report is `shool-sidewalk-record-sample.pdf`. Made by `page_src.html` + `build_page.py` (kept with the measuring code, not here).
- `puzzle.html` (/puzzle): the 3D island entry page (the home page until 2026-12-15, unchanged): both land
  drones driving, Day/Night and the hidden rescue easter egg. Scripts `js/three.min.js`, `js/island.js`, `js/entry.js`.
- `zero.html` (/zero): the Shool-ZERO site (the former home page, unchanged apart from the logo linking to /).
- `autozero.html` (/autozero): Shool Auto Zero landing page. Media in `images/autozero/`, video loading in `js/autozero.js`.
  All Auto Zero clips were cropped / blurred for privacy and have their location metadata removed; never add
  original phone videos here (they carry GPS tags).

## Temporarily Hidden / Pending Content

These elements are hidden with the `.wip-hidden` CSS class (see
`css/style.css`) because they link to content that doesn't exist yet. Remove
the `wip-hidden` class from the element once its real content is ready:

- **Hero "Watch Video" button** (`zero.html`, hero section) — needs an
  actual product/demo video before re-enabling.
- **Footer "Privacy" link** (`zero.html`, footer nav) — needs a real
  Privacy Policy page before re-enabling.
- **Footer "Terms" link** (`zero.html`, footer nav) — needs a real Terms
  of Service page before re-enabling.

## Contact form

The footer contact form posts to FormSubmit.co (`contact@shoolrobotics.com`),
which forwards via Cloudflare Email Routing to a personal inbox — no separate
mail hosting involved.
