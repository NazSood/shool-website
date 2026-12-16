# Shool Robotics Website

Static marketing site for Shool Robotics / Shool-ZERO. Plain HTML/CSS/JS, no
build step. Deployed via Cloudflare Workers (static assets, `wrangler.jsonc`)
connected to this repo — pushes to `main` auto-build and deploy.

Live at: https://shoolrobotics.com

## Pages
- `index.html` (/): landing page (since 2026-12-15). A contour-map hero drawn on a canvas (it rises under the
  pointer; static for reduced motion), the two land drones shown as video in contour-shaped frames
  (`images/footer-brand-video.mp4`, `images/autozero/lt_dusk_left.mp4`; they play only on screen and can be paused),
  the floating island teaser and Request a demo. Video posters and the island cut-out share one picture,
  `images/landing_media.webp`. Fonts are self-hosted in `fonts/` (Big Shoulders Display, Public Sans); light logo
  `images/logo_web.webp`. `footer-brand-video.mp4` goes through the Worker (wrangler.jsonc) for byte ranges.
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
