(() => {
  "use strict";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  const loader = document.querySelector("#intro-loader");
  if (loader) {
    const dismissLoader = () => loader.classList.add("is-done");
    if (prefersReducedMotion) {
      dismissLoader();
    } else {
      window.addEventListener("load", () => {
        window.setTimeout(dismissLoader, 580);
      }, { once: true });
      window.setTimeout(dismissLoader, 1300);
    }
  }

  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#primary-nav");

  if (menuButton && nav) {
    const closeMenu = () => {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open navigation");
      nav.classList.remove("open");
    };
    menuButton.addEventListener("click", () => {
      const expanded = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!expanded));
      menuButton.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
      nav.classList.toggle("open", !expanded);
    });
    nav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && nav.classList.contains("open")) closeMenu();
    });
    const desktopMq = window.matchMedia("(min-width: 901px)");
    if (desktopMq.addEventListener) {
      desktopMq.addEventListener("change", event => {
        if (event.matches) closeMenu();
      });
    }
  }

  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -24px 0px" });
    revealItems.forEach(item => observer.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add("is-visible"));
  }

  const year = document.querySelector("#year");
  if (year) year.textContent = new Date().getFullYear();

  const allowedPackages = new Set([
    "Essential Identity",
    "Studio & Business Flagship",
    "Bespoke 3D Experience"
  ]);

  document.querySelectorAll("[data-package]").forEach(link => {
    const packageName = link.getAttribute("data-package");
    if (!packageName || !allowedPackages.has(packageName)) return;
    const message = `Hi Jelvinth, I'm interested in the ${packageName} website package. Could you share more details?`;
    const whatsapp = `https://wa.me/917012456529?text=${encodeURIComponent(message)}`;
    link.setAttribute("href", whatsapp);
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
  });

  const heroStage = document.querySelector(".hero-stage");
  const finishButtons = document.querySelectorAll("[data-finish-mode]");
  const allowedFinishes = new Set(["obsidian", "graphite", "slate"]);

  if (heroStage && finishButtons.length) {
    finishButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        const finish = btn.getAttribute("data-finish-mode");
        if (!finish || !allowedFinishes.has(finish)) return;
        heroStage.setAttribute("data-finish", finish);
        finishButtons.forEach(item => item.classList.toggle("is-active", item === btn));
      });
    });
  }

  if (!prefersReducedMotion && heroStage) {
    let scrollRaf = 0;
    const updateScrollRotation = () => {
      scrollRaf = 0;
      const progress = Math.min(window.scrollY / Math.max(window.innerHeight * 0.9, 1), 1.4);
      heroStage.style.setProperty("--scroll-rot", `${(progress * 32).toFixed(2)}deg`);
    };
    window.addEventListener("scroll", () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollRotation);
    }, { passive: true });
    updateScrollRotation();

    const monolithScene = heroStage.querySelector(".monolith-scene");
    if (monolithScene) {
      let dragging = false;
      let startX = 0;
      let baseDrag = 0;
      let currentDrag = 0;
      monolithScene.addEventListener("pointerdown", event => {
        dragging = true;
        startX = event.clientX;
        baseDrag = currentDrag;
        monolithScene.classList.add("is-dragging");
        if (monolithScene.setPointerCapture) monolithScene.setPointerCapture(event.pointerId);
      });
      monolithScene.addEventListener("pointermove", event => {
        if (!dragging) return;
        currentDrag = baseDrag + (event.clientX - startX) * 0.55;
        heroStage.style.setProperty("--drag-ry", `${currentDrag.toFixed(2)}deg`);
      });
      const stopDrag = () => {
        if (!dragging) return;
        dragging = false;
        monolithScene.classList.remove("is-dragging");
      };
      monolithScene.addEventListener("pointerup", stopDrag);
      monolithScene.addEventListener("pointercancel", stopDrag);
    }
  }

  if (!prefersReducedMotion && finePointer) {
    const tiltConfigs = [
      { selector: ".hero-stage", maxDeg: 5 },
      { selector: ".project-stage", maxDeg: 5 },
      { selector: ".price-card", maxDeg: 3.5 }
    ];
    tiltConfigs.forEach(({ selector, maxDeg }) => {
      document.querySelectorAll(selector).forEach(card => {
        let rafId = 0;
        card.addEventListener("pointerenter", () => {
          card.classList.add("is-tilting");
        });
        card.addEventListener("pointermove", event => {
          if (rafId) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(() => {
            const rect = card.getBoundingClientRect();
            const relX = (event.clientX - rect.left) / rect.width;
            const relY = (event.clientY - rect.top) / rect.height;
            const px = relX - 0.5;
            const py = relY - 0.5;
            card.style.setProperty("--tilt-rx", `${(-py * maxDeg * 2).toFixed(2)}deg`);
            card.style.setProperty("--tilt-ry", `${(px * maxDeg * 2).toFixed(2)}deg`);
            card.style.setProperty("--mx", `${(relX * 100).toFixed(1)}%`);
            card.style.setProperty("--my", `${(relY * 100).toFixed(1)}%`);
          });
        });
        card.addEventListener("pointerleave", () => {
          if (rafId) cancelAnimationFrame(rafId);
          card.classList.remove("is-tilting");
          card.style.setProperty("--tilt-rx", "0deg");
          card.style.setProperty("--tilt-ry", "0deg");
        });
      });
    });
  }
})();
