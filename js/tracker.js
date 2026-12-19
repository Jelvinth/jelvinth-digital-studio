(() => {
  "use strict";

  const ENDPOINT = "/api/analytics/track";
  const host = (window.location.hostname || "").toLowerCase();
  const params = new URLSearchParams(window.location.search || "");
  const debugLocal = params.get("analytics_debug") === "1";

  if ((host === "localhost" || host === "127.0.0.1" || host === "[::1]") && !debugLocal) {
    return;
  }

  let lastTracked = "";

  const sendPageview = () => {
    const path = (window.location.pathname || "/") + (window.location.hash || "");
    if (path.startsWith("/admin") || path === lastTracked) return;
    lastTracked = path;

    const search = new URLSearchParams(window.location.search || "");
    const payload = JSON.stringify({
      path: window.location.pathname || "/",
      referrer: document.referrer || "",
      utm_source: search.get("utm_source") || "",
      utm_medium: search.get("utm_medium") || "",
      utm_campaign: search.get("utm_campaign") || ""
    });

    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        if (navigator.sendBeacon(ENDPOINT, blob)) return;
      }
      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
        credentials: "omit"
      }).catch(() => {});
    } catch (_) {
      // Never block rendering or throw errors for analytics
    }
  };

  const origPushState = window.history && window.history.pushState;
  if (typeof origPushState === "function") {
    window.history.pushState = function () {
      const result = origPushState.apply(this, arguments);
      window.setTimeout(sendPageview, 0);
      return result;
    };
  }

  window.addEventListener("popstate", () => window.setTimeout(sendPageview, 0));

  if (document.readyState === "complete") {
    window.setTimeout(sendPageview, 0);
  } else {
    window.addEventListener("load", () => window.setTimeout(sendPageview, 0), { once: true });
  }
})();
