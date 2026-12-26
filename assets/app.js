(() => {
  const dataEl = document.getElementById("track-data");
  if (!dataEl) return;
  const tracks = JSON.parse(dataEl.textContent);
  const audio = new Audio();
  audio.preload = "metadata";

  const dock = document.getElementById("dock");
  const barLine = dock.querySelector(".bar-line");
  const btnPlay = dock.querySelector(".play");
  const btnPrev = dock.querySelector(".prev");
  const btnNext = dock.querySelector(".next");
  const nowTitle = dock.querySelector(".now .t");
  const nowTime = dock.querySelector(".now .d");

  let current = -1;
  let autoChain = false;

  const fmt = (s) => {
    if (!isFinite(s) || s < 0) return "0:00";
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return m + ":" + String(r).padStart(2, "0");
  };

  const fmtDur = (s) => fmt(Math.round(s));

  const setIcons = (playing) => {
    btnPlay.innerHTML = playing
      ? '<span class="ico-pause"></span>'
      : '<span class="ico-play"></span>';
    btnPlay.setAttribute("aria-label", playing ? "Pause" : "Play");
    document.querySelectorAll("[data-track]").forEach((b) => {
      const on = playing && Number(b.dataset.track) === current;
      b.classList.toggle("playing", on);
      if (b.dataset.role === "sec") {
        const lbl = b.querySelector(".lbl");
        if (lbl) lbl.textContent = on ? "Playing now" : "Play narration";
      }
    });
    document.querySelectorAll(".section").forEach((s) => {
      s.classList.toggle("is-playing", playing && Number(s.dataset.track) === current);
    });
  };

  // Setting a new src and calling play() in the same tick can be rejected as
  // an interrupted load request. Wait until the track can play, then start it.
  const playWhenReady = () => {
    const go = () => { audio.play().catch(() => {}); };
    if (audio.readyState >= 3) go();
    else audio.addEventListener("canplay", go, { once: true });
  };

  const load = (i, autoplay) => {
    if (i < 0 || i >= tracks.length) return;
    current = i;
    audio.src = tracks[i].src;
    dock.classList.add("up");
    nowTitle.textContent = tracks[i].n + " · " + tracks[i].en;
    nowTime.textContent = "0:00 / 0:00";
    barLine.style.width = "0%";
    if (autoplay) playWhenReady();
  };

  const toggle = () => {
    if (current === -1) { autoChain = true; load(0, true); return; }
    if (audio.paused) playWhenReady();
    else audio.pause();
  };

  btnPlay.addEventListener("click", toggle);
  btnPrev.addEventListener("click", () => {
    if (current === -1) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    autoChain = true; load(Math.max(0, current - 1), true);
  });
  btnNext.addEventListener("click", () => {
    if (current === -1) return;
    autoChain = true; load(Math.min(tracks.length - 1, current + 1), true);
  });

  // Only buttons start playback: the section wrapper also carries data-track,
  // so a click on its button bubbles up and would toggle the track straight off.
  let lastClickAt = 0;
  document.querySelectorAll("button[data-track]").forEach((b) => {
    b.addEventListener("click", () => {
      // A single tap can arrive as two click events on some drivers and touch
      // stacks; the second one would toggle the track straight back off.
      const now = Date.now();
      if (now - lastClickAt < 400) return;
      lastClickAt = now;
      const t = b.dataset.track;
      if (t === "all") { autoChain = true; load(0, true); return; }
      autoChain = true;
      const i = Number(t);
      if (i === current) { toggle(); return; }
      load(i, true);
    });
  });

  audio.addEventListener("play", () => setIcons(true));
  audio.addEventListener("pause", () => setIcons(false));
  audio.addEventListener("timeupdate", () => {
    const d = audio.duration || 0;
    const p = d ? (audio.currentTime / d) * 100 : 0;
    barLine.style.width = p.toFixed(2) + "%";
    nowTime.textContent = fmt(audio.currentTime) + " / " + fmtDur(d);
  });
  audio.addEventListener("loadedmetadata", () => {
    const d = audio.duration || 0;
    const el = document.querySelector('.section[data-track="' + current + '"] .len');
    if (el && d) el.textContent = fmtDur(d) + " · English narration";
  });
  audio.addEventListener("ended", () => {
    if (autoChain && current < tracks.length - 1) load(current + 1, true);
    else setIcons(false);
  });

  // seek on the dock progress line
  dock.addEventListener("click", (e) => {
    if (!audio.duration) return;
    const r = dock.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (e.target.closest("button")) return;
    audio.currentTime = ratio * audio.duration;
  });
})();

/* follow playback: when the next segment starts on its own, bring its section into view */
(function () {
  var lastSrc = null, userAt = 0;
  function markUser() { userAt = Date.now(); }
  ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'].forEach(function (t) {
    document.addEventListener(t, markUser, { passive: true, capture: true });
  });
  function goTo(target) {
    var sc = null, p = target.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      var cs = window.getComputedStyle(p);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && p.scrollHeight > p.clientHeight + 4) { sc = p; break; }
      p = p.parentElement;
    }
    if (sc) {
      var top = target.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
      try { sc.scrollTo({ top: top, behavior: 'smooth' }); } catch (e) { sc.scrollTop = top; }
      setTimeout(function () { if (Math.abs(sc.scrollTop - top) > 6) sc.scrollTop = top; }, 500);
    } else {
      var y = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0);
      try { window.scrollTo({ top: y, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, y); }
      setTimeout(function () {
        if (Math.abs((window.pageYOffset || document.documentElement.scrollTop || 0) - y) > 6) window.scrollTo(0, y);
      }, 500);
    }
  }
  function hook(a) {
    if (!a || a.__follow) return;
    a.__follow = true;
    a.addEventListener('play', function () {
      var src = a.src || a.currentSrc || '';
      if (!src || src === lastSrc) return;
      lastSrc = src;
      var f;
      try { f = decodeURIComponent(src.split('/').pop()); } catch (err) { f = src.split('/').pop(); }
      var el = null;
      var all = document.querySelectorAll('[data-src],[data-file]');
      for (var i = 0; i < all.length; i++) {
        var v = all[i].getAttribute('data-src') || all[i].getAttribute('data-file') || '';
        if (v === f || v.slice(-(f.length + 1)) === '/' + f) { el = all[i]; break; }
      }
      if (!el) {
        var td = document.getElementById('track-data');
        if (td) {
          try {
            var list = JSON.parse(td.textContent);
            for (var k = 0; k < list.length; k++) {
              if (list[k].src.split('/').pop() === f) {
                el = document.querySelector('.section[data-track="' + k + '"]');
                break;
              }
            }
          } catch (e2) {}
        }
      }
      if (!el) return;
      if (Date.now() - userAt < 8000) return;
      var target = el.closest('article, section') || el;
      setTimeout(function () { goTo(target); }, 120);
    });
  }
  var op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { try { hook(this); } catch (e) {} return op.apply(this, arguments); };
  Array.prototype.forEach.call(document.querySelectorAll('audio,video'), hook);
})();
