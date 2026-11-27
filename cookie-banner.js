/*!
 * Glassio consent manager — vanilla JS, no dependencies, no network requests.
 *
 * Rule: nothing optional loads until the visitor clicks "Accept".
 *
 * How to add an optional script later (analytics, pixel, embed…):
 *   <script type="text/plain" data-consent="analytics" data-src="https://example.com/script.js"></script>
 *   <script type="text/plain" data-consent="marketing">/* inline code *\/</script>
 * The browser will not run type="text/plain" scripts. This file swaps them for real
 * scripts only after consent for that category is given.
 *
 * Or from code:  window.GlassioConsent.onAccept('analytics', function () { ... });
 *
 * Only the visitor's choice is stored (localStorage key "glassio_consent_v2"),
 * which is strictly necessary to remember it. Nothing is sent anywhere.
 */
(function () {
  'use strict';

  var KEY = 'glassio_consent_v2';
  var VERSION = 2;
  var CATEGORIES = {
    analytics: { name: 'Analytics', desc: 'Would help us understand how the site is used. We don’t use any today.' },
    marketing: { name: 'Marketing', desc: 'Would measure ads or show relevant content. We don’t use any today.' }
  };
  var listeners = {};

  // Remove keys left behind by the old site (admin CMS, local analytics, contact drafts).
  try {
    ['glassio_ck_consent', 'glassio_ck_cfg', 'glassio_analytics_v1', 'glassio_analytics_cfg',
     'glassio_users_v1', 'glassio_submissions_v1', 'glassio_cms_v1', 'glassio_cms_v2', 'glassio_draft_v2', 'glassio_email_cfg']
      .forEach(function (k) { localStorage.removeItem(k); });
  } catch (e) {}

  function read() {
    try {
      var c = JSON.parse(localStorage.getItem(KEY) || 'null');
      return c && c.v === VERSION ? c : null;
    } catch (e) { return null; }
  }
  function write(prefs) {
    var c = { v: VERSION, ts: new Date().toISOString(), necessary: true };
    Object.keys(CATEGORIES).forEach(function (k) { c[k] = !!prefs[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    apply(c);
    return c;
  }

  function apply(c) {
    if (!c) return;
    Object.keys(CATEGORIES).forEach(function (cat) {
      if (!c[cat]) return;
      document.querySelectorAll('script[type="text/plain"][data-consent="' + cat + '"]').forEach(function (old) {
        var s = document.createElement('script');
        for (var i = 0; i < old.attributes.length; i++) {
          var a = old.attributes[i];
          if (a.name !== 'type' && a.name !== 'data-src' && a.name !== 'data-consent') s.setAttribute(a.name, a.value);
        }
        if (old.getAttribute('data-src')) s.src = old.getAttribute('data-src');
        else s.textContent = old.textContent;
        old.parentNode.replaceChild(s, old);
      });
      (listeners[cat] || []).splice(0).forEach(function (fn) { try { fn(); } catch (e) {} });
    });
  }

  // ── UI ────────────────────────────────────────────────────────────────────
  var css = [
    '#gc-banner{position:fixed;left:16px;right:16px;bottom:16px;z-index:9990;max-width:760px;margin:0 auto;background:rgba(255,255,255,.92);backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px);border:1px solid rgba(0,0,0,.08);border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.16);padding:20px 22px;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif;color:#0b0b0f;transform:translateY(20px);opacity:0;transition:transform .45s cubic-bezier(.2,.7,.2,1),opacity .35s}',
    '#gc-banner.gc-show{transform:none;opacity:1}',
    '#gc-banner h2{font-size:.98rem;font-weight:650;margin:0 0 6px;letter-spacing:-.01em}',
    '#gc-banner p{font-size:.85rem;line-height:1.55;color:#3a3a42;margin:0 0 14px}',
    '#gc-banner a{color:#0b0b0f;text-decoration:underline;text-underline-offset:2px}',
    '.gc-row{display:flex;flex-wrap:wrap;gap:10px}',
    '.gc-btn{appearance:none;border:1px solid rgba(0,0,0,.14);background:#fff;color:#0b0b0f;font:600 .86rem/1 inherit;font-family:inherit;padding:11px 18px;border-radius:999px;cursor:pointer;min-width:120px}',
    '.gc-btn:hover{background:#f5f5f7}',
    '.gc-btn.gc-dark{background:#0b0b0f;border-color:#0b0b0f;color:#fff}',
    '.gc-btn.gc-dark:hover{background:#2a2a30}',
    '.gc-btn:focus-visible,.gc-sw:focus-visible{outline:3px solid #2f7cf6;outline-offset:2px}',
    '#gc-overlay{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif}',
    '#gc-overlay.gc-show{display:flex}',
    '#gc-modal{background:#fff;color:#0b0b0f;border-radius:20px;max-width:460px;width:100%;padding:28px;box-shadow:0 30px 80px rgba(0,0,0,.25);max-height:90vh;overflow:auto}',
    '#gc-modal h2{font-size:1.2rem;margin:0 0 6px;letter-spacing:-.02em}',
    '#gc-modal>p{font-size:.86rem;color:#3a3a42;margin:0 0 18px;line-height:1.55}',
    '.gc-cat{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;padding:14px 0;border-top:1px solid rgba(0,0,0,.08)}',
    '.gc-cat b{display:block;font-size:.92rem;margin-bottom:3px}',
    '.gc-cat span{font-size:.8rem;color:#6e6e78;line-height:1.5}',
    '.gc-sw{position:relative;flex-shrink:0;width:44px;height:26px;border-radius:13px;background:#d6d6db;border:0;cursor:pointer;transition:background .2s}',
    '.gc-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}',
    '.gc-sw[aria-checked="true"]{background:#17924c}',
    '.gc-sw[aria-checked="true"]::after{transform:translateX(18px)}',
    '.gc-sw[disabled]{opacity:.6;cursor:not-allowed}',
    '#gc-modal .gc-row{margin-top:18px}',
    '@media (max-width:520px){.gc-btn{flex:1}}'
  ].join('');

  var banner, overlay, lastFocus;

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html) e.innerHTML = html;
    return e;
  }

  function build() {
    if (banner) return;
    var st = el('style', { id: 'gc-style' }); st.textContent = css; document.head.appendChild(st);

    banner = el('section', { id: 'gc-banner', role: 'region', 'aria-label': 'Cookie consent' },
      '<h2>Your privacy, your choice</h2>' +
      '<p>This site works without any cookies or trackers, and we don’t run analytics today. If we ever add optional analytics or marketing tools, they will only load after you click Accept. <a href="./privacy.html#cookies">Privacy policy</a></p>' +
      '<div class="gc-row">' +
        '<button type="button" class="gc-btn gc-dark" data-gc="accept">Accept</button>' +
        '<button type="button" class="gc-btn gc-dark" data-gc="reject">Reject</button>' +
        '<button type="button" class="gc-btn" data-gc="customize">Customize</button>' +
      '</div>');
    document.body.appendChild(banner);

    var cats = '<div class="gc-cat"><div><b>Strictly necessary</b><span>Remembers your cookie choice on this device. Always on.</span></div><button class="gc-sw" role="switch" aria-checked="true" aria-label="Strictly necessary" disabled></button></div>';
    Object.keys(CATEGORIES).forEach(function (k) {
      cats += '<div class="gc-cat"><div><b>' + CATEGORIES[k].name + '</b><span>' + CATEGORIES[k].desc + '</span></div>' +
        '<button type="button" class="gc-sw" role="switch" aria-checked="false" aria-label="' + CATEGORIES[k].name + '" data-cat="' + k + '"></button></div>';
    });
    overlay = el('div', { id: 'gc-overlay' },
      '<div id="gc-modal" role="dialog" aria-modal="true" aria-labelledby="gc-title">' +
        '<h2 id="gc-title">Cookie settings</h2>' +
        '<p>Choose what you allow. You can change this any time from “Cookie settings” in the footer.</p>' +
        cats +
        '<div class="gc-row">' +
          '<button type="button" class="gc-btn gc-dark" data-gc="save">Save choices</button>' +
          '<button type="button" class="gc-btn" data-gc="reject">Reject all</button>' +
          '<button type="button" class="gc-btn" data-gc="accept">Accept all</button>' +
        '</div>' +
      '</div>');
    document.body.appendChild(overlay);

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-gc],[data-cat],[data-cookie-settings]');
      if (!t) { if (e.target === overlay) closeModal(); return; }
      if (t.hasAttribute('data-cookie-settings')) { e.preventDefault(); openModal(); return; }
      if (t.hasAttribute('data-cat')) { t.setAttribute('aria-checked', t.getAttribute('aria-checked') === 'true' ? 'false' : 'true'); return; }
      var a = t.getAttribute('data-gc');
      if (a === 'accept') finish({ analytics: true, marketing: true });
      else if (a === 'reject') finish({});
      else if (a === 'customize') openModal();
      else if (a === 'save') {
        var p = {};
        overlay.querySelectorAll('[data-cat]').forEach(function (s) { p[s.getAttribute('data-cat')] = s.getAttribute('aria-checked') === 'true'; });
        finish(p);
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay.classList.contains('gc-show')) closeModal(); });
  }

  function showBanner() { build(); void banner.offsetHeight; banner.classList.add('gc-show'); }
  function hideBanner() { if (banner) banner.classList.remove('gc-show'); }
  function openModal() {
    build();
    var c = read() || {};
    overlay.querySelectorAll('[data-cat]').forEach(function (s) { s.setAttribute('aria-checked', c[s.getAttribute('data-cat')] ? 'true' : 'false'); });
    lastFocus = document.activeElement;
    overlay.classList.add('gc-show');
    var first = overlay.querySelector('[data-cat]'); if (first) first.focus();
  }
  function closeModal() {
    if (!overlay) return;
    overlay.classList.remove('gc-show');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function finish(prefs) {
    var before = read();
    write(prefs);
    hideBanner(); closeModal();
    // If something was previously allowed and is now withdrawn, reload so it stops running.
    if (before && Object.keys(CATEGORIES).some(function (k) { return before[k] && !prefs[k]; })) location.reload();
  }

  window.GlassioConsent = {
    open: function () { openModal(); },
    get: read,
    onAccept: function (cat, fn) {
      var c = read();
      if (c && c[cat]) { try { fn(); } catch (e) {} }
      else (listeners[cat] = listeners[cat] || []).push(fn);
    }
  };

  function init() {
    build();
    var c = read();
    if (c) apply(c); else showBanner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
