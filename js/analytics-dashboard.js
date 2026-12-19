(() => {
  "use strict";

  const authGate = document.querySelector("#auth-gate");
  const dashContent = document.querySelector("#dash-content");
  const loginForm = document.querySelector("#login-form");
  const emailInput = document.querySelector("#admin-email");
  const passwordInput = document.querySelector("#admin-password");
  const userEmailEl = document.querySelector("#user-email");
  const authError = document.querySelector("#auth-error");
  const logoutBtn = document.querySelector("#logout-btn");
  const dashError = document.querySelector("#dash-error");
  const emptyState = document.querySelector("#empty-state");
  const chartPanel = document.querySelector("#chart-panel");
  const reachChart = document.querySelector("#reach-chart");
  const chartTooltip = document.querySelector("#chart-tooltip");
  const rangeButtons = document.querySelectorAll("[data-range]");
  const techButtons = document.querySelectorAll("[data-tech]");

  let currentRange = "30d";
  let currentTech = "devices";
  let lastData = null;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  const formatNum = n => Number(n || 0).toLocaleString("en-US");

  const setDelta = (id, current, previous, rangeKey) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("is-pos", "is-neg");
    if (rangeKey === "all" || previous === null || previous === undefined) {
      el.textContent = "All-time cumulative";
      return;
    }
    if (previous === 0) {
      el.textContent = current > 0 ? "New traffic in period" : "No prior period data";
      return;
    }
    const pct = ((current - previous) / previous) * 100;
    const rounded = `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}% vs prior period`;
    el.textContent = rounded;
    el.classList.add(pct >= 0 ? "is-pos" : "is-neg");
  };

  const showGate = message => {
    authGate.hidden = false;
    dashContent.hidden = true;
    logoutBtn.hidden = true;
    if (userEmailEl) {
      userEmailEl.textContent = "";
      userEmailEl.hidden = true;
    }
    if (message) {
      authError.textContent = message;
      authError.hidden = false;
    }
  };

  const showDashboard = email => {
    authGate.hidden = true;
    dashContent.hidden = false;
    logoutBtn.hidden = false;
    if (userEmailEl && email) {
      userEmailEl.textContent = email;
      userEmailEl.hidden = false;
    }
  };

  const renderBarList = (containerId, rows, showUniques) => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.textContent = "";

    if (!Array.isArray(rows) || rows.length === 0) {
      const empty = document.createElement("div");
      empty.className = "bar-empty";
      empty.textContent = "No data yet for this period.";
      container.appendChild(empty);
      return;
    }

    const maxViews = Math.max(...rows.map(r => Number(r.views || 0)), 1);

    rows.forEach(item => {
      const row = document.createElement("div");
      row.className = "bar-row";

      const fill = document.createElement("span");
      fill.className = "bar-fill";
      const pct = Math.max(4, Math.round((Number(item.views || 0) / maxViews) * 100));
      fill.style.setProperty("--bar-w", `${pct}%`);

      const label = document.createElement("span");
      label.className = "bar-label";
      label.textContent = item.label || "Unknown";

      const value = document.createElement("span");
      value.className = "bar-value";
      value.textContent = showUniques && item.uniques !== undefined
        ? `${formatNum(item.views)} / ${formatNum(item.uniques)}`
        : formatNum(item.views);

      row.appendChild(fill);
      row.appendChild(label);
      row.appendChild(value);
      container.appendChild(row);
    });
  };

  const renderChart = series => {
    const svgNS = "http://www.w3.org/2000/svg";
    while (reachChart.firstChild) reachChart.removeChild(reachChart.firstChild);
    chartTooltip.hidden = true;

    const W = 800;
    const H = 260;
    const padL = 42;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const points = Array.isArray(series) ? series : [];
    if (points.length === 0) return;

    const maxVal = Math.max(...points.map(p => Math.max(Number(p.views || 0), Number(p.uniques || 0))), 1);
    const niceMax = Math.max(4, Math.ceil(maxVal / 4) * 4);

    const makeEl = (tag, attrs) => {
      const el = document.createElementNS(svgNS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      return el;
    };

    // Gridlines
    for (let i = 0; i <= 4; i += 1) {
      const y = padT + (innerH / 4) * i;
      const val = Math.round(niceMax - (niceMax / 4) * i);
      reachChart.appendChild(makeEl("line", {
        x1: padL, y1: y, x2: W - padR, y2: y,
        stroke: "rgba(245,242,235,0.08)", "stroke-width": 1
      }));
      const txt = makeEl("text", {
        x: padL - 8, y: y + 4,
        fill: "#8E96A0", "font-size": 10, "text-anchor": "end"
      });
      txt.textContent = String(val);
      reachChart.appendChild(txt);
    }

    const xAt = idx => points.length === 1
      ? padL + innerW / 2
      : padL + (idx / (points.length - 1)) * innerW;

    const yAt = val => padT + innerH - (Number(val || 0) / niceMax) * innerH;

    const buildLine = key => points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(p[key]).toFixed(1)}`).join(" ");
    const buildArea = key => {
      const line = buildLine(key);
      const lastX = xAt(points.length - 1).toFixed(1);
      const firstX = xAt(0).toFixed(1);
      const baseY = (padT + innerH).toFixed(1);
      return `${line} L${lastX},${baseY} L${firstX},${baseY} Z`;
    };

    reachChart.appendChild(makeEl("path", {
      d: buildArea("views"),
      fill: "rgba(194,165,126,0.16)"
    }));
    reachChart.appendChild(makeEl("path", {
      d: buildArea("uniques"),
      fill: "rgba(110,210,204,0.12)"
    }));
    reachChart.appendChild(makeEl("path", {
      d: buildLine("views"),
      fill: "none", stroke: "#C2A57E", "stroke-width": 2.2, "stroke-linejoin": "round"
    }));
    reachChart.appendChild(makeEl("path", {
      d: buildLine("uniques"),
      fill: "none", stroke: "#6ED2CC", "stroke-width": 2, "stroke-linejoin": "round"
    }));

    const labelStep = Math.max(1, Math.ceil(points.length / 7));
    points.forEach((p, i) => {
      const cx = xAt(i);
      if (i % labelStep === 0 || i === points.length - 1) {
        const lbl = makeEl("text", {
          x: cx, y: H - 10, fill: "#8E96A0", "font-size": 10, "text-anchor": "middle"
        });
        lbl.textContent = String(p.day || "").slice(5);
        reachChart.appendChild(lbl);
      }

      const dotV = makeEl("circle", { cx, cy: yAt(p.views), r: 3.5, fill: "#C2A57E" });
      const dotU = makeEl("circle", { cx, cy: yAt(p.uniques), r: 3, fill: "#6ED2CC" });
      reachChart.appendChild(dotV);
      reachChart.appendChild(dotU);

      const hit = makeEl("rect", {
        x: cx - 16, y: padT, width: 32, height: innerH,
        fill: "transparent", tabindex: 0
      });
      const showTip = () => {
        chartTooltip.hidden = false;
        chartTooltip.textContent = `${p.day} · ${formatNum(p.views)} views · ${formatNum(p.uniques)} unique`;
        const leftPct = (cx / W) * 100;
        const topPct = (Math.min(yAt(p.views), yAt(p.uniques)) / H) * 100;
        chartTooltip.style.left = `${Math.max(14, Math.min(86, leftPct))}%`;
        chartTooltip.style.top = `${Math.max(18, topPct)}%`;
      };
      hit.addEventListener("mouseenter", showTip);
      hit.addEventListener("focus", showTip);
      hit.addEventListener("mouseleave", () => { chartTooltip.hidden = true; });
      hit.addEventListener("blur", () => { chartTooltip.hidden = true; });
      reachChart.appendChild(hit);
    });
  };

  const renderData = data => {
    lastData = data;
    const totals = data.totals || {};
    const views = Number(totals.views || 0);
    const uniques = Number(totals.uniques || 0);

    setText("kpi-views", formatNum(views));
    setText("kpi-uniques", formatNum(uniques));
    setText("kpi-source", totals.top_source || "Direct");
    setText("kpi-today", formatNum(totals.today_views || 0));
    setDelta("kpi-views-delta", views, totals.prev_views, data.range);
    setDelta("kpi-uniques-delta", uniques, totals.prev_uniques, data.range);

    const isEmpty = views === 0;
    emptyState.hidden = !isEmpty;
    chartPanel.hidden = isEmpty;

    if (!isEmpty) renderChart(data.series || []);
    renderBarList("list-pages", data.pages || [], true);
    renderBarList("list-referrers", data.referrers || [], true);
    renderBarList("list-campaigns", data.campaigns || [], true);
    renderBarList("list-tech", data[currentTech] || [], false);
    renderBarList("list-countries", data.countries || [], false);
    renderBarList("list-cities", data.cities || [], false);
  };

  const loadStats = async range => {
    currentRange = range;
    rangeButtons.forEach(b => b.classList.toggle("is-active", b.getAttribute("data-range") === range));
    dashContent.classList.add("is-loading");
    dashError.hidden = true;

    try {
      const res = await fetch(`/api/analytics/stats?range=${encodeURIComponent(range)}`, {
        credentials: "same-origin",
        cache: "no-store"
      });
      if (res.status === 401 || res.status === 403) {
        const err = await res.json().catch(() => ({}));
        showGate(res.status === 403 ? (err.error || "Not authorized as studio admin.") : "");
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        dashError.textContent = err.error || "Unable to load analytics data right now.";
        dashError.hidden = false;
        return;
      }
      const data = await res.json();
      showDashboard();
      renderData(data);
    } catch (_) {
      dashError.textContent = "Network error while loading analytics.";
      dashError.hidden = false;
    } finally {
      dashContent.classList.remove("is-loading");
    }
  };

  rangeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-range");
      if (next) loadStats(next);
    });
  });

  techButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      currentTech = btn.getAttribute("data-tech") || "devices";
      techButtons.forEach(b => b.classList.toggle("is-active", b === btn));
      if (lastData) renderBarList("list-tech", lastData[currentTech] || [], false);
    });
  });

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    authError.hidden = true;
    const email = emailInput ? emailInput.value.trim() : "";
    const password = passwordInput.value;

    try {
      const res = await fetch("/api/analytics/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        authError.textContent = err.error || "Invalid email or password.";
        authError.hidden = false;
        return;
      }
      const data = await res.json().catch(() => ({}));
      passwordInput.value = "";
      showDashboard((data.user && data.user.email) || email);
      loadStats(currentRange);
    } catch (_) {
      authError.textContent = "Unable to connect to authentication endpoint.";
      authError.hidden = false;
    }
  });

  logoutBtn.addEventListener("click", async () => {
    await fetch("/api/analytics/auth", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
    lastData = null;
    showGate("");
  });

  const boot = async () => {
    try {
      const res = await fetch("/api/analytics/auth", { credentials: "same-origin", cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated) {
          showDashboard((data.user && data.user.email) || "");
          loadStats(currentRange);
          return;
        }
        if (data.error) {
          showGate(data.error);
          return;
        }
      }
    } catch (_) {
      // Show login gate
    }
    showGate("");
  };

  boot();
})();
