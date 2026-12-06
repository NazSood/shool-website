// Shool Auto Zero pages: the banner video plays straight away; every other clip
// loads and plays only while it is on screen, so the page stays light on phones.
(function () {
  function play(v) {
    v.muted = true;
    v.defaultMuted = true;
    v.loop = true;
    v.playsInline = true;
    var p = v.play && v.play();
    if (p && p.catch) p.catch(function () {});
  }

  var hero = document.querySelector('video[data-hero]');
  if (hero) play(hero);

  var lazy = Array.prototype.slice.call(document.querySelectorAll('video[data-lazy-video]'));
  if (!lazy.length) return;

  function load(v) {
    if (!v.getAttribute('src') && v.dataset.src) {
      v.setAttribute('src', v.dataset.src);
      v.setAttribute('preload', 'auto');
    }
  }

  if (!('IntersectionObserver' in window)) {
    lazy.forEach(function (v) { load(v); play(v); });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) {
        load(v);
        play(v);
      } else if (!v.paused) {
        v.pause();
      }
    });
  }, { rootMargin: '200px 0px', threshold: 0.15 });

  lazy.forEach(function (v) { io.observe(v); });
})();
