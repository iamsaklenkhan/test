/* Najma Agent API — landing page interactions.
   No dependencies, no build step, no tracking. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- theme ---------- */
  var root = document.documentElement;
  var stored = null;
  try { stored = localStorage.getItem("najma-theme"); } catch (e) { /* private mode */ }
  var prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
  root.setAttribute("data-theme", stored || (prefersLight ? "light" : "dark"));

  var themeBtn = $("themeToggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("najma-theme", next); } catch (e) {}
    });
  }

  /* ---------- header state + scrollspy ---------- */
  var header = $("siteHeader");
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".site-nav a"));
  var sections = navLinks
    .map(function (a) { return document.querySelector(a.getAttribute("href")); })
    .filter(Boolean);

  function onScroll() {
    if (header) header.classList.toggle("scrolled", window.scrollY > 8);
    var y = window.scrollY + 120;
    var current = null;
    sections.forEach(function (s) { if (s.offsetTop <= y) current = s; });
    navLinks.forEach(function (a) {
      a.classList.toggle("active", !!current && a.getAttribute("href") === "#" + current.id);
    });
    var top = $("toTop");
    if (top) top.hidden = window.scrollY < 600;
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var toTop = $("toTop");
  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  var year = $("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- copy buttons on code blocks ---------- */
  document.querySelectorAll("pre.code[data-copy]").forEach(function (pre) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.textContent = "copy";
    btn.setAttribute("aria-label", "Copy code to clipboard");
    btn.addEventListener("click", function () {
      var code = pre.querySelector("code");
      var text = code ? code.innerText : pre.innerText;
      var done = function () {
        btn.textContent = "copied";
        setTimeout(function () { btn.textContent = "copy"; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
      } else {
        fallbackCopy(text, done);
      }
    });
    pre.appendChild(btn);
  });

  function fallbackCopy(text, cb) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); cb(); } catch (e) { /* noop */ }
    document.body.removeChild(ta);
  }

  /* ---------- playground ---------- */
  var form = $("pgForm");
  var out = $("pgOut");
  var meta = $("pgMeta");
  var log = $("pgLog");
  var badge = $("healthBadge");
  if (!form || !out) return;

  var urlInput = $("pgUrl");
  var keyInput = $("pgKey");
  var convInput = $("pgConv");
  var langSelect = $("pgLang");
  var msgInput = $("pgMsg");

  try {
    var savedUrl = localStorage.getItem("najma-pg-url");
    var savedKey = localStorage.getItem("najma-pg-key");
    if (savedUrl) urlInput.value = savedUrl;
    if (savedKey) keyInput.value = savedKey;
  } catch (e) {}

  function randomId(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 10);
  }
  function newConversation() {
    return randomId("conv");
  }
  if (!convInput.value) convInput.value = newConversation();

  function baseUrl() {
    return urlInput.value.trim().replace(/\/+$/, "");
  }
  function storeCreds() {
    try {
      localStorage.setItem("najma-pg-url", urlInput.value.trim());
      localStorage.setItem("najma-pg-key", keyInput.value);
    } catch (e) {}
  }

  function headers() {
    var h = { "Content-Type": "application/json" };
    var key = keyInput.value.trim();
    if (key) h["Authorization"] = "Bearer " + key;
    return h;
  }

  function logLine(kind, text, ms) {
    var li = document.createElement("li");
    var st = document.createElement("span");
    st.className = kind === "ok" ? "st-ok" : "st-err";
    st.textContent = kind === "ok" ? "200" : "ERR";
    var t = document.createElement("span");
    t.className = "t";
    t.textContent = text + (ms != null ? "  " + ms + "ms" : "");
    li.appendChild(st);
    li.appendChild(t);
    log.appendChild(li);
    log.scrollTop = log.scrollHeight;
  }

  function setBadge(cls, text) {
    if (!badge) return;
    badge.className = "badge" + (cls ? " " + cls : "");
    badge.textContent = text;
  }

  function renderResult(data, ms) {
    out.innerHTML = "";
    var reply = document.createElement("p");
    reply.className = "reply";
    reply.textContent = (data && data.reply) || JSON.stringify(data);
    out.appendChild(reply);

    var m = document.createElement("div");
    m.className = "res-meta";
    var action = (data && data.action) || "unknown";
    var chip = document.createElement("span");
    chip.className = "chip c-" + (
      action === "answered" ? "answered" :
      action === "request_created" ? "request" :
      action === "escalated" ? "escalated" :
      action === "info_requested" ? "info" : "declined"
    );
    chip.textContent = "action: " + action;
    m.appendChild(chip);
    if (data && data.request_ref) {
      var ref = document.createElement("code");
      ref.textContent = "request_ref: " + data.request_ref;
      m.appendChild(ref);
    }
    if (data && data.steps && data.steps.length) {
      var steps = document.createElement("code");
      steps.textContent = "steps: " + data.steps.join(" → ");
      m.appendChild(steps);
    }
    out.appendChild(m);

    if (meta) meta.textContent = ms + "ms";
  }

  function renderError(message, ms) {
    out.innerHTML = "";
    var p = document.createElement("p");
    p.className = "placeholder";
    p.textContent = message;
    out.appendChild(p);
    if (meta) meta.textContent = ms != null ? ms + "ms" : "";
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    storeCreds();
    var payload = {
      request_id: randomId("req"),
      conversation_id: convInput.value.trim() || newConversation(),
      turn: 1,
      channel: "landing",
      language: langSelect.value,
      message: msgInput.value.trim(),
      history: []
    };

    setBadge("busy", "sending");
    if (meta) meta.textContent = "";
    var t0 = performance.now();
    fetch(baseUrl() + "/respond", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        var ms = Math.round(performance.now() - t0);
        return res.text().then(function (text) {
          if (!res.ok) throw new Error("HTTP " + res.status + " — " + text.slice(0, 200));
          var data;
          try { data = JSON.parse(text); } catch (e) { throw new Error("Response was not JSON: " + text.slice(0, 200)); }
          setBadge("ok", res.status + " " + ms + "ms");
          renderResult(data, ms);
          logLine("ok", "POST /respond", ms);
        });
      })
      .catch(function (err) {
        var ms = Math.round(performance.now() - t0);
        setBadge("err", "failed");
        var msg = err && err.message ? err.message : String(err);
        if (err instanceof TypeError) {
          msg = "Could not reach " + baseUrl() + ". Is the agent running, and does it send CORS headers?";
        }
        renderError(msg, ms);
        logLine("err", "POST /respond — " + msg.slice(0, 80), ms);
      });
  });

  var healthBtn = $("pgHealth");
  if (healthBtn) {
    healthBtn.addEventListener("click", function () {
      storeCreds();
      setBadge("busy", "checking");
      var t0 = performance.now();
      fetch(baseUrl() + "/health", { headers: headers() })
        .then(function (res) { return res.text().then(function (t) { return { res: res, text: t }; }); })
        .then(function (r) {
          var ms = Math.round(performance.now() - t0);
          if (r.res.ok) {
            setBadge("ok", "healthy");
            logLine("ok", "GET /health", ms);
          } else {
            setBadge("err", "HTTP " + r.res.status);
            logLine("err", "GET /health — HTTP " + r.res.status, ms);
          }
        })
        .catch(function (err) {
          var ms = Math.round(performance.now() - t0);
          setBadge("err", "unreachable");
          logLine("err", "GET /health — " + (err && err.message ? err.message : err), ms);
        });
    });
  }

  var clearBtn = $("pgClear");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      msgInput.value = "";
      convInput.value = newConversation();
      out.innerHTML = '<p class="placeholder">Cleared. A new conversation_id was issued.</p>';
      if (meta) meta.textContent = "";
      setBadge("", "idle");
    });
  }

  var logClear = $("pgLogClear");
  if (logClear) {
    logClear.addEventListener("click", function () { log.innerHTML = ""; });
  }

  document.querySelectorAll(".preset").forEach(function (btn) {
    btn.addEventListener("click", function () {
      msgInput.value = btn.getAttribute("data-msg") || "";
      langSelect.value = btn.getAttribute("data-lang") || "en";
      msgInput.focus();
    });
  });
})();
