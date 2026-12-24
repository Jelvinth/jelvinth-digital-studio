(() => {
  "use strict";

  // Auto-hides cleanly after Dec 27, 2026 (midnight IST)
  const EXPIRES_AT = new Date("2026-12-28T00:00:00+05:30").getTime();
  const banner = document.querySelector("#xmas-banner");
  const closeBtn = document.querySelector("#xmas-close");
  const canvas = document.querySelector("#xmas-snow");

  if (Date.now() >= EXPIRES_AT) {
    document.documentElement.classList.add("is-xmas-expired");
    if (banner) banner.hidden = true;
    if (canvas) canvas.hidden = true;
    return;
  }

  // Dismissible greeting banner
  if (banner) {
    let dismissed = false;
    try {
      dismissed = window.sessionStorage.getItem("jds_xmas_dismissed") === "1";
    } catch (_) {
      dismissed = false;
    }
    banner.hidden = dismissed;

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        banner.hidden = true;
        try {
          window.sessionStorage.setItem("jds_xmas_dismissed", "1");
        } catch (_) {
          // Ignore storage errors
        }
      });
    }
  }

  // Lightweight gentle snowfall canvas (respects Motion: Calm & prefers-reduced-motion)
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let flakes = [];
  let rafId = 0;

  const isCalm = () => document.documentElement.getAttribute("data-motion") === "calm";

  const makeFlake = randomY => ({
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -10,
    r: 1.0 + Math.random() * 2.1,
    speedY: 0.35 + Math.random() * 0.75,
    swayAmp: 0.3 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.25 + Math.random() * 0.45,
    gold: Math.random() < 0.16
  });

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = width < 700 ? 22 : 42;
    if (flakes.length === 0) {
      flakes = Array.from({ length: targetCount }, () => makeFlake(true));
    } else if (flakes.length > targetCount) {
      flakes.length = targetCount;
    } else {
      while (flakes.length < targetCount) flakes.push(makeFlake(true));
    }
  };

  const tick = () => {
    rafId = window.requestAnimationFrame(tick);
    if (isCalm()) {
      ctx.clearRect(0, 0, width, height);
      return;
    }
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i];
      f.phase += 0.012;
      f.y += f.speedY;
      f.x += Math.sin(f.phase) * f.swayAmp;

      if (f.y > height + 8) {
        flakes[i] = makeFlake(false);
        continue;
      }
      if (f.x < -8) f.x = width + 8;
      if (f.x > width + 8) f.x = -8;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.gold
        ? `rgba(221, 182, 111, ${f.alpha})`
        : `rgba(244, 240, 231, ${f.alpha})`;
      ctx.fill();
    }
  };

  resize();
  window.addEventListener("resize", resize, { passive: true });
  rafId = window.requestAnimationFrame(tick);

  window.addEventListener("beforeunload", () => {
    if (rafId) window.cancelAnimationFrame(rafId);
  });
})();
