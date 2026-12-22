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
      window.requestAnimationFrame(() => {
        window.setTimeout(dismissLoader, 150);
      });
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

  const currencyTable = {
    INR: {
      code: "INR",
      symbol: "₹",
      label: "India (INR)",
      prices: { starter: "₹10,000", flagship: "₹20,000", bespoke: "₹30,000" },
      note: "Indicative starting prices in INR. Final quotation depends on scope, content, integrations and timeline. Domain registration and paid third-party services, if required, are billed separately."
    },
    USD: {
      code: "USD",
      symbol: "$",
      label: "Americas / Global (USD)",
      prices: { starter: "$120", flagship: "$240", bespoke: "$360" },
      note: "Indicative starting prices in USD (approx. converted from INR). Final quotation depends on scope, content, integrations and timeline. Domain registration and paid third-party services, if required, are billed separately."
    },
    EUR: {
      code: "EUR",
      symbol: "€",
      label: "Europe (EUR)",
      prices: { starter: "€110", flagship: "€220", bespoke: "€330" },
      note: "Indicative starting prices in EUR (approx. converted from INR). Final quotation depends on scope, content, integrations and timeline. Domain registration and paid third-party services, if required, are billed separately."
    },
    GBP: {
      code: "GBP",
      symbol: "£",
      label: "United Kingdom (GBP)",
      prices: { starter: "£95", flagship: "£190", bespoke: "£285" },
      note: "Indicative starting prices in GBP (approx. converted from INR). Final quotation depends on scope, content, integrations and timeline. Domain registration and paid third-party services, if required, are billed separately."
    }
  };

  const euCountries = new Set([
    "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR",
    "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
    "PL", "PT", "RO", "SK", "SI", "ES", "SE"
  ]);

  const detectRegionCurrency = () => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return "INR";
      if (tz === "Europe/London" || tz === "Europe/Belfast" || tz === "Europe/Guernsey" || tz === "Europe/Jersey" || tz === "Europe/Isle_of_Man") {
        return "GBP";
      }
      if (tz.startsWith("Europe/")) return "EUR";
      if (tz.startsWith("America/")) return "USD";
    } catch (_) {
      // Fallback to browser locale below
    }

    const locales = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ""];
    for (const loc of locales) {
      const parts = loc.toUpperCase().split(/[-_]/);
      const region = parts[1];
      if (!region) continue;
      if (region === "IN") return "INR";
      if (region === "GB" || region === "UK") return "GBP";
      if (euCountries.has(region)) return "EUR";
      if (region === "US" || region === "CA" || region === "MX" || region === "BR") return "USD";
    }
    return "USD";
  };

  const currencyButtons = document.querySelectorAll("[data-currency]");
  const currencyRegionLabel = document.querySelector("#currency-region");
  const pricingNote = document.querySelector("#pricing-note");
  const packageLinks = document.querySelectorAll("[data-package]");
  const priceNodes = document.querySelectorAll("[data-price-tier]");

  const updatePackageLinks = currencyCode => {
    const entry = currencyTable[currencyCode] || currencyTable.USD;
    packageLinks.forEach(link => {
      const packageName = link.getAttribute("data-package");
      if (!packageName || !allowedPackages.has(packageName)) return;
      const card = link.closest(".price-card");
      const priceNode = card ? card.querySelector("[data-price-tier]") : null;
      const tier = priceNode ? priceNode.getAttribute("data-price-tier") : null;
      const formattedPrice = (tier && entry.prices[tier]) ? ` (${entry.prices[tier]} ${entry.code})` : "";
      const message = `Hi Jelvinth, I'm interested in the ${packageName}${formattedPrice} website package. Could you share more details?`;
      const whatsapp = `https://wa.me/917012456529?text=${encodeURIComponent(message)}`;
      link.setAttribute("href", whatsapp);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
    });
  };

  const applyCurrency = (currencyCode, isAuto) => {
    const code = Object.prototype.hasOwnProperty.call(currencyTable, currencyCode) ? currencyCode : "USD";
    const entry = currencyTable[code];

    priceNodes.forEach(node => {
      const tier = node.getAttribute("data-price-tier");
      const suffix = node.getAttribute("data-price-suffix") || "";
      if (!tier || !entry.prices[tier]) return;
      node.textContent = entry.prices[tier];
      if (suffix) {
        const span = document.createElement("span");
        span.textContent = suffix;
        node.appendChild(span);
      }
    });

    if (currencyRegionLabel) {
      currencyRegionLabel.textContent = `${isAuto ? "Auto-detected" : "Selected currency"} · ${entry.label}`;
    }
    if (pricingNote) {
      pricingNote.textContent = entry.note;
    }

    currencyButtons.forEach(btn => {
      btn.classList.toggle("is-active", btn.getAttribute("data-currency") === code);
    });

    updatePackageLinks(code);
  };

  let savedCurrency = "";
  try {
    savedCurrency = window.localStorage.getItem("jds_currency") || "";
  } catch (_) {
    savedCurrency = "";
  }

  const initialCurrency = Object.prototype.hasOwnProperty.call(currencyTable, savedCurrency)
    ? savedCurrency
    : detectRegionCurrency();

  applyCurrency(initialCurrency, !savedCurrency);

  currencyButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const chosen = btn.getAttribute("data-currency");
      if (!chosen || !Object.prototype.hasOwnProperty.call(currencyTable, chosen)) return;
      try {
        window.localStorage.setItem("jds_currency", chosen);
      } catch (_) {
        // Ignore storage errors in restricted contexts
      }
      applyCurrency(chosen, false);
    });
  });

  const heroStage = document.querySelector(".hero-stage");
  const moodButtons = document.querySelectorAll("[data-mood-mode]");
  const activeThemeLabel = document.querySelector("#active-theme-label");
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  const themeMetaMap = {
    champagne: { label: "CHAMPAGNE", color: "#080B0D" },
    aurora: { label: "AURORA", color: "#0c1418" },
    amber: { label: "AMBER", color: "#14100e" },
    cobalt: { label: "COBALT", color: "#0e1119" }
  };

  const applyTheme = mood => {
    const key = Object.prototype.hasOwnProperty.call(themeMetaMap, mood) ? mood : "champagne";
    document.documentElement.setAttribute("data-theme", key);
    if (heroStage) heroStage.setAttribute("data-mood", key);
    if (activeThemeLabel) activeThemeLabel.textContent = themeMetaMap[key].label;
    if (themeColorMeta) themeColorMeta.setAttribute("content", themeMetaMap[key].color);
    moodButtons.forEach(item => item.classList.toggle("is-active", item.getAttribute("data-mood-mode") === key));
  };

  let savedTheme = "";
  try {
    savedTheme = window.localStorage.getItem("jds_theme") || "";
  } catch (_) {
    savedTheme = "";
  }
  applyTheme(savedTheme || "champagne");

  if (moodButtons.length) {
    moodButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        const mood = btn.getAttribute("data-mood-mode");
        if (!mood || !Object.prototype.hasOwnProperty.call(themeMetaMap, mood)) return;
        applyTheme(mood);
        try {
          window.localStorage.setItem("jds_theme", mood);
        } catch (_) {
          // Ignore storage errors in restricted contexts
        }
      });
    });
  }

  const cornersBtn = document.querySelector("#toggle-corners");
  const applyCorners = mode => {
    const value = mode === "crisp" ? "crisp" : "soft";
    document.documentElement.setAttribute("data-corners", value);
    if (cornersBtn) {
      cornersBtn.setAttribute("data-state", value);
      cornersBtn.setAttribute("aria-pressed", String(value === "crisp"));
      cornersBtn.textContent = value === "crisp" ? "Corners: Crisp" : "Corners: Soft";
    }
  };
  let savedCorners = "soft";
  try {
    savedCorners = window.localStorage.getItem("jds_corners") || "soft";
  } catch (_) {
    savedCorners = "soft";
  }
  applyCorners(savedCorners);
  if (cornersBtn) {
    cornersBtn.addEventListener("click", () => {
      const next = cornersBtn.getAttribute("data-state") === "crisp" ? "soft" : "crisp";
      applyCorners(next);
      try {
        window.localStorage.setItem("jds_corners", next);
      } catch (_) {
        // Ignore storage errors
      }
    });
  }

  const motionBtn = document.querySelector("#toggle-motion");
  const applyMotion = mode => {
    const value = mode === "calm" ? "calm" : "live";
    document.documentElement.setAttribute("data-motion", value);
    if (motionBtn) {
      motionBtn.setAttribute("data-state", value);
      motionBtn.setAttribute("aria-pressed", String(value === "calm"));
      motionBtn.textContent = value === "calm" ? "Motion: Calm" : "Motion: Live";
    }
  };
  let savedMotion = "live";
  try {
    savedMotion = window.localStorage.getItem("jds_motion") || "live";
  } catch (_) {
    savedMotion = "live";
  }
  applyMotion(savedMotion);
  if (motionBtn) {
    motionBtn.addEventListener("click", () => {
      const next = motionBtn.getAttribute("data-state") === "calm" ? "live" : "calm";
      applyMotion(next);
      try {
        window.localStorage.setItem("jds_motion", next);
      } catch (_) {
        // Ignore storage errors
      }
    });
  }

  if (heroStage) {
    let scrollRaf = 0;
    const updateScrollRotation = () => {
      scrollRaf = 0;
      if (document.documentElement.getAttribute("data-motion") === "calm") {
        heroStage.style.setProperty("--scroll-rot", "0deg");
        return;
      }
      const progress = Math.min(window.scrollY / Math.max(window.innerHeight * 0.9, 1), 1.4);
      heroStage.style.setProperty("--scroll-rot", `${(progress * 28).toFixed(2)}deg`);
    };
    window.addEventListener("scroll", () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollRotation);
    }, { passive: true });
    updateScrollRotation();
  }

  const gameBoard = document.querySelector("#game-board");
  const gameStartBtn = document.querySelector("#game-start");
  const gameTarget = document.querySelector("#game-target");
  const gameOverlay = document.querySelector("#game-overlay");
  const gameMessage = document.querySelector("#game-message");
  const gameSub = document.querySelector("#game-sub");
  const gameScoreEl = document.querySelector("#game-score");
  const gameBestEl = document.querySelector("#game-best");
  const gameAvgEl = document.querySelector("#game-avg");
  const gameTimeEl = document.querySelector("#game-time");
  const gameRipple = document.querySelector("#game-ripple");

  if (gameBoard && gameStartBtn && gameTarget && gameOverlay) {
    const ROUND_SECONDS = 15;
    let gameActive = false;
    let timerId = 0;
    let remaining = ROUND_SECONDS;
    let score = 0;
    let streak = 0;
    let spawnedAt = 0;
    let reactionSum = 0;
    let hits = 0;
    let bestScore = 0;

    try {
      bestScore = parseInt(window.localStorage.getItem("jds_best_score") || "0", 10) || 0;
    } catch (_) {
      bestScore = 0;
    }
    if (gameBestEl) gameBestEl.textContent = String(bestScore);

    const placeTarget = () => {
      const rect = gameBoard.getBoundingClientRect();
      const pad = 42;
      const xPct = rect.width > pad * 2
        ? ((pad + Math.random() * (rect.width - pad * 2)) / rect.width) * 100
        : 50;
      const yPct = rect.height > pad * 2
        ? ((pad + Math.random() * (rect.height - pad * 2)) / rect.height) * 100
        : 50;
      gameTarget.style.setProperty("--gx", `${xPct.toFixed(1)}%`);
      gameTarget.style.setProperty("--gy", `${yPct.toFixed(1)}%`);
      spawnedAt = performance.now();
    };

    const endGame = () => {
      gameActive = false;
      window.clearInterval(timerId);
      gameTarget.hidden = true;
      gameOverlay.classList.remove("is-hidden");
      if (score > bestScore) {
        bestScore = score;
        if (gameBestEl) gameBestEl.textContent = String(bestScore);
        try {
          window.localStorage.setItem("jds_best_score", String(bestScore));
        } catch (_) {
          // Ignore storage errors
        }
      }
      const avgText = hits > 0 ? `${Math.round(reactionSum / hits)} ms` : "—";
      if (gameMessage) {
        gameMessage.textContent = score > 0 ? `Round complete — ${score} pts!` : "Time's up!";
      }
      if (gameSub) {
        gameSub.textContent = hits > 0
          ? `${hits} sparks caught · Average reaction ${avgText}. Play again to beat ${bestScore}.`
          : "Tap Start game and catch the glowing sparks before time runs out.";
      }
      gameStartBtn.textContent = "Play again";
      const arrow = document.createElement("span");
      arrow.textContent = "↗";
      gameStartBtn.appendChild(arrow);
    };

    const startGame = () => {
      window.clearInterval(timerId);
      gameActive = true;
      remaining = ROUND_SECONDS;
      score = 0;
      streak = 0;
      hits = 0;
      reactionSum = 0;

      if (gameScoreEl) gameScoreEl.textContent = "0";
      if (gameAvgEl) gameAvgEl.textContent = "—";
      if (gameTimeEl) gameTimeEl.textContent = `${ROUND_SECONDS}s`;
      gameOverlay.classList.add("is-hidden");
      gameTarget.hidden = false;
      gameStartBtn.textContent = "Restart";
      placeTarget();

      timerId = window.setInterval(() => {
        remaining -= 1;
        if (gameTimeEl) gameTimeEl.textContent = `${Math.max(remaining, 0)}s`;
        if (remaining <= 0) endGame();
      }, 1000);
    };

    gameStartBtn.addEventListener("click", startGame);

    gameTarget.addEventListener("click", () => {
      if (!gameActive) return;
      const elapsed = Math.max(0, performance.now() - spawnedAt);
      hits += 1;
      reactionSum += elapsed;
      if (elapsed < 750) {
        streak += 1;
      } else {
        streak = 0;
      }
      score += streak >= 3 ? 2 : 1;

      if (gameRipple) {
        gameRipple.style.setProperty("--rx", gameTarget.style.getPropertyValue("--gx") || "50%");
        gameRipple.style.setProperty("--ry", gameTarget.style.getPropertyValue("--gy") || "50%");
        gameRipple.classList.remove("is-burst");
        void gameRipple.offsetWidth;
        gameRipple.classList.add("is-burst");
      }

      if (gameScoreEl) gameScoreEl.textContent = String(score);
      if (gameAvgEl) gameAvgEl.textContent = `${Math.round(reactionSum / hits)}ms`;
      placeTarget();
    });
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
  // GA4 safe event helper (deduplicates form_start)
  const trackEvent = (name, params) => {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", name, params || {});
      }
    } catch (_) {
      // Never break UI if analytics is blocked
    }
  };

  document.querySelectorAll("[data-track-event]").forEach(el => {
    el.addEventListener("click", () => {
      const eventName = el.getAttribute("data-track-event");
      const label = el.getAttribute("data-track-label") || "";
      if (eventName) trackEvent(eventName, { label });
    });
  });

  // Prefill enquiry form from capability or package CTAs
  const enquiryForm = document.querySelector("#enquiry-form");
  const projectTypeSelect = document.querySelector("#project_type");
  const budgetSelect = document.querySelector("#budget");

  document.querySelectorAll("[data-prefill-type], [data-prefill-budget]").forEach(link => {
    link.addEventListener("click", () => {
      const pType = link.getAttribute("data-prefill-type");
      const pBudget = link.getAttribute("data-prefill-budget");
      if (pType && projectTypeSelect) projectTypeSelect.value = pType;
      if (pBudget && budgetSelect) {
        const match = Array.from(budgetSelect.options).find(opt => opt.value.startsWith(pBudget));
        if (match) budgetSelect.value = match.value;
      }
    });
  });

  // Project Enquiry Form submission (/api/enquiry -> Supabase studio_enquiries)
  // + live tailored WhatsApp message button
  if (enquiryForm) {
    const statusEl = document.querySelector("#form-status");
    const submitBtn = document.querySelector("#enquiry-submit");
    const whatsappBtn = document.querySelector("#enquiry-whatsapp");
    let formStarted = false;

    const readPayload = () => {
      const fd = new FormData(enquiryForm);
      return {
        website_url: String(fd.get("website_url") || ""),
        full_name: String(fd.get("full_name") || "").trim(),
        email: String(fd.get("email") || "").trim(),
        company: String(fd.get("company") || "").trim(),
        country: String(fd.get("country") || "").trim(),
        project_type: String(fd.get("project_type") || ""),
        budget: String(fd.get("budget") || ""),
        timeline: String(fd.get("timeline") || ""),
        description: String(fd.get("description") || "").trim(),
        consent: fd.get("consent") === "on"
      };
    };

    const buildWhatsAppMessage = p => {
      const lines = ["Hi Jelvinth Digital Studio, I would like to discuss a project."];
      const details = [];
      if (p.full_name) details.push(`Name: ${p.full_name}`);
      if (p.email) details.push(`Email: ${p.email}`);
      if (p.company) details.push(`Company/Brand: ${p.company}`);
      if (p.country) details.push(`Country: ${p.country}`);
      if (p.project_type) details.push(`Project Type: ${p.project_type}`);
      if (p.budget) details.push(`Estimated Budget: ${p.budget}`);
      if (p.timeline) details.push(`Timeline: ${p.timeline}`);
      if (details.length) {
        lines.push("", ...details);
      }
      if (p.description) {
        lines.push("", `Project Details: ${p.description}`);
      }
      return lines.join("\n");
    };

    const syncWhatsAppLink = () => {
      if (!whatsappBtn) return;
      const msg = buildWhatsAppMessage(readPayload());
      whatsappBtn.setAttribute("href", `https://wa.me/917012456529?text=${encodeURIComponent(msg)}`);
    };

    enquiryForm.addEventListener("input", syncWhatsAppLink);
    enquiryForm.addEventListener("change", syncWhatsAppLink);
    document.querySelectorAll("[data-prefill-type], [data-prefill-budget]").forEach(link => {
      link.addEventListener("click", () => window.setTimeout(syncWhatsAppLink, 0));
    });
    syncWhatsAppLink();

    const showStatus = (message, kind) => {
      if (!statusEl) return;
      statusEl.textContent = message;
      statusEl.className = `form-status ${kind === "success" ? "is-success" : "is-error"}`;
      statusEl.hidden = false;
    };

    enquiryForm.addEventListener("focusin", () => {
      if (!formStarted) {
        formStarted = true;
        trackEvent("form_start", { form_id: "enquiry_form" });
      }
    }, { once: false });

    enquiryForm.addEventListener("submit", async event => {
      event.preventDefault();
      if (statusEl) statusEl.hidden = true;

      const payload = readPayload();

      if (!payload.consent) {
        showStatus("Please agree to the Privacy Policy before submitting.", "error");
        return;
      }
      if (payload.full_name.length < 2) {
        showStatus("Please enter your full name.", "error");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
        showStatus("Please enter a valid business email address.", "error");
        return;
      }
      if (!payload.country || !payload.project_type || !payload.budget || !payload.timeline) {
        showStatus("Please complete all required fields marked with *.", "error");
        return;
      }
      if (payload.description.length < 15) {
        showStatus("Please share a brief description of your project (at least 15 characters).", "error");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending enquiry…";
      }

      try {
        const res = await fetch("/api/enquiry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showStatus(data.error || "Could not submit your enquiry. Please email jelvinthlakshmanan99@gmail.com directly.", "error");
          return;
        }
        trackEvent("form_submit", {
          form_id: "enquiry_form",
          project_type: payload.project_type,
          budget: payload.budget
        });
        enquiryForm.reset();
        formStarted = false;
        showStatus(data.message || "Thank you. Your project enquiry has been received—we'll respond within 1–2 business days.", "success");
      } catch (_) {
        showStatus("Network error while sending enquiry. Please email jelvinthlakshmanan99@gmail.com or message us on WhatsApp.", "error");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Send Project Enquiry ";
          const arrow = document.createElement("span");
          arrow.textContent = "↗";
          submitBtn.appendChild(arrow);
        }
      }
    });
  }

})();
