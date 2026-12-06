// shoolrobotics.com entry page: starts the 3D island, the name tags and the day/night toggle.
(function () {
  var canvas = document.getElementById('island');
  var poster = document.getElementById('islandPoster');
  var tagZero = document.getElementById('tagZero');
  var tagAuto = document.getElementById('tagAuto');
  var sky = document.getElementById('nightSky');
  var toggle = document.getElementById('lightToggle');
  var bDay = document.getElementById('btnDay');
  var bNight = document.getElementById('btnNight');
  var fallback = document.getElementById('fallbackLinks');
  var scene = null, night = false;
  // if the 3D island can't run, show plain links to both pages over the picture
  function showFallback() { if (fallback) fallback.hidden = false; }

  function paint() {
    bDay.setAttribute('aria-pressed', String(!night));
    bNight.setAttribute('aria-pressed', String(night));
    sky.style.opacity = night ? '1' : '0';
  }
  function setNight(n) { night = n; paint(); if (scene && scene.setNight) scene.setNight(n); }
  bDay.addEventListener('click', function () { setNight(false); });
  bNight.addEventListener('click', function () { setNight(true); });
  paint();

  function webglOK() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { return false; }
  }
  if (!window.THREE || typeof window.shoolRealScene !== 'function' || !webglOK()) { showFallback(); return; }

  function start() {
    try {
      scene = window.shoolRealScene(window.THREE, canvas, {
        labels: { zero: tagZero, auto: tagAuto },
        night: night,
        onPick: function (name) { (name === 'zero' ? tagZero : tagAuto).click(); },
        onReady: function () { if (poster) poster.style.opacity = '0'; toggle.hidden = false; },
        onFail: function () { scene = null; showFallback(); }
      });
    } catch (e) { scene = null; showFallback(); }
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 1200 }); else setTimeout(start, 60);
})();
