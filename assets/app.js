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

  // Some browsers reject a play() issued in the same tick as a new src.
  // Retry once the track is ready so a single tap always starts playback.
  const startPlayback = () => {
    const p = audio.play();
    if (!p || !p.catch) return;
    p.catch(() => {
      const retry = () => {
        audio.removeEventListener("canplay", retry);
        audio.removeEventListener("loadedmetadata", retry);
        audio.play().catch(() => {});
      };
      audio.addEventListener("canplay", retry);
      audio.addEventListener("loadedmetadata", retry);
    });
  };

  const load = (i, autoplay) => {
    if (i < 0 || i >= tracks.length) return;
    current = i;
    audio.src = tracks[i].src;
    dock.classList.add("up");
    nowTitle.textContent = tracks[i].n + " · " + tracks[i].en;
    nowTime.textContent = "0:00 / 0:00";
    barLine.style.width = "0%";
    if (autoplay) startPlayback();
  };

  const toggle = () => {
    if (current === -1) { autoChain = true; load(0, true); return; }
    if (audio.paused) startPlayback();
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

  document.querySelectorAll("[data-track]").forEach((b) => {
    b.addEventListener("click", () => {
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
    nowTime.textContent = fmt(audio.currentTime) + " / " + fmt(d);
  });
  audio.addEventListener("loadedmetadata", () => {
    const d = audio.duration || 0;
    const el = document.querySelector('.section[data-track="' + current + '"] .len');
    if (el && d) el.textContent = fmt(d) + " · English narration";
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
