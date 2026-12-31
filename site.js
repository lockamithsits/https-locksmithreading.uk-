/* Locksmith Reading: progressive enhancement (no framework). Menus, form, map facade, lead tracking. */
(function () {
  "use strict";
  var d = document, w = window;
  var dl = (w.dataLayer = w.dataLayer || []);
  var path = location.pathname.replace(/index\.html$/, "");

  /* ---------- aria-current on nav links ---------- */
  d.querySelectorAll("header a[href^='/'], #mobile-menu a[href^='/']").forEach(function (a) {
    var h = a.getAttribute("href");
    var hit = a.hasAttribute("data-nav-prefix") ? path.indexOf(h) === 0 : path === h;
    if (hit) a.setAttribute("aria-current", "page");
  });

  /* ---------- Desktop mega menus (disclosure pattern) ---------- */
  var megas = [].slice.call(d.querySelectorAll("[data-mega]"));
  function setMega(li, open) {
    var btn = li.querySelector("[data-mega-btn]");
    var panel = d.getElementById(btn.getAttribute("aria-controls"));
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    panel.hidden = !open;
  }
  function closeAll(except) {
    megas.forEach(function (li) { if (li !== except) setMega(li, false); });
  }
  megas.forEach(function (li) {
    var btn = li.querySelector("[data-mega-btn]");
    var t, hoverAt = 0;
    btn.addEventListener("click", function () {
      var isOpen = btn.getAttribute("aria-expanded") === "true";
      // A mouse click right after hover-open should keep it open, not toggle it shut.
      if (isOpen && Date.now() - hoverAt < 600) return;
      closeAll(li);
      setMega(li, !isOpen);
    });
    li.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse") return;
      clearTimeout(t);
      if (btn.getAttribute("aria-expanded") !== "true") hoverAt = Date.now();
      closeAll(li); setMega(li, true);
    });
    li.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse") return;
      t = setTimeout(function () { setMega(li, false); }, 140);
    });
    li.addEventListener("focusout", function (e) {
      if (!li.contains(e.relatedTarget)) setMega(li, false);
    });
  });
  d.addEventListener("pointerdown", function (e) {
    megas.forEach(function (li) { if (!li.contains(e.target)) setMega(li, false); });
  });

  /* ---------- Mobile drawer ---------- */
  var mBtn = d.getElementById("menu-btn");
  var mPanel = d.getElementById("mobile-menu");
  function setMobile(open) {
    if (!mBtn) return;
    mBtn.setAttribute("aria-expanded", open ? "true" : "false");
    mBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    mPanel.hidden = !open;
    d.body.style.overflow = open ? "hidden" : "";
  }
  if (mBtn) {
    mBtn.setAttribute("aria-label", "Open menu");
    mBtn.addEventListener("click", function () { setMobile(mBtn.getAttribute("aria-expanded") !== "true"); });
    mPanel.addEventListener("click", function (e) { if (e.target.closest("a")) setMobile(false); });
    mPanel.querySelectorAll("details[data-section]").forEach(function (det) {
      if (path.indexOf(det.getAttribute("data-section")) === 0) det.open = true;
    });
  }

  d.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    megas.forEach(function (li) {
      var btn = li.querySelector("[data-mega-btn]");
      if (btn.getAttribute("aria-expanded") === "true") { setMega(li, false); btn.focus(); }
    });
    if (mBtn && mBtn.getAttribute("aria-expanded") === "true") { setMobile(false); mBtn.focus(); }
  });
  /* Close menus when the page is restored from bfcache. */
  w.addEventListener("pageshow", function () { closeAll(); setMobile(false); });

  /* ---------- Lead tracking (GTM dataLayer) ---------- */
  d.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href^='tel:'], a[href*='wa.me/']");
    if (!a) return;
    dl.push({
      event: "lead_click",
      lead_type: a.href.indexOf("tel:") === 0 ? "phone" : "whatsapp",
      lead_location: a.getAttribute("data-cta") || "inline",
      page_path: location.pathname,
    });
  });

  /* ---------- Quote forms ---------- */
  d.querySelectorAll("form[data-quote]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = String(v); });
      dl.push({ event: "lead_form_submit", job: data.job, page_path: location.pathname });
      var wrap = form.parentNode;
      var sent = wrap.querySelector("[data-sent]");
      var err = form.querySelector("[data-error]");
      var btn = form.querySelector("button[type=submit]");
      var done = function () { form.hidden = true; sent.hidden = false; };
      var endpoint = form.getAttribute("data-endpoint");
      if (!endpoint) {
        var msg = "Hi, I need a locksmith.\nJob: " + data.job + "\nArea/postcode: " + data.area +
          "\nName: " + data.name + "\nPhone: " + data.phone + (data.details ? "\n" + data.details : "");
        w.open("https://wa.me/" + form.getAttribute("data-wa") + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
        return done();
      }
      btn.disabled = true; btn.textContent = "Sending…"; err.hidden = true;
      data.page = location.pathname;
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      }).then(function (r) {
        if (!r.ok) throw 0;
        done();
      }).catch(function () {
        err.hidden = false; btn.disabled = false; btn.textContent = "Get my fixed quote";
      });
    });
  });

  /* ---------- Map facades ---------- */
  var maps = [].slice.call(d.querySelectorAll("[data-map]"));
  function loadMap(el) {
    if (el.getAttribute("data-loaded")) return;
    el.setAttribute("data-loaded", "1");
    var f = d.createElement("iframe");
    f.src = el.getAttribute("data-map");
    f.title = el.getAttribute("data-map-title");
    f.className = "size-full";
    f.loading = "lazy";
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.allowFullscreen = true;
    el.replaceChildren(f);
  }
  maps.forEach(function (el) {
    el.querySelector("button").addEventListener("click", function () { loadMap(el); });
  });
  if (maps.length && "IntersectionObserver" in w) {
    var interacted = false, visible = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) visible.add(en.target); else visible.delete(en.target);
      });
      if (interacted) visible.forEach(loadMap);
    }, { rootMargin: "300px" });
    maps.forEach(function (el) { io.observe(el); });
    ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (ev) {
      w.addEventListener(ev, function () { interacted = true; visible.forEach(loadMap); }, { passive: true, once: true });
    });
  }
})();
