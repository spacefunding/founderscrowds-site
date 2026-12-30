/* Founderscrowds tracking — loaded in <head> of every page.
   1. Remembers where a visitor came from (UTM tags or the referring site) and the first page they landed on.
   2. Adds that, plus an anti-bot token, to every POST /api/subscribe automatically (no form changes needed).
   3. Loads Vercel Web Analytics (page views, referrers, countries) and logs a "Subscribe" event. */
(function () {
  var KEY = 'fc_attr_v1';
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

  var q; try { q = new URLSearchParams(location.search); } catch (e) { q = { get: function () { return null; } }; }
  var ref = '';
  try {
    if (document.referrer) {
      var r = new URL(document.referrer);
      if (r.hostname.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '')) ref = r.hostname.replace(/^www\./, '');
    }
  } catch (e) {}

  var visit = {
    utm_source: q.get('utm_source') || q.get('src') || '',
    utm_medium: q.get('utm_medium') || '',
    utm_campaign: q.get('utm_campaign') || '',
    utm_content: q.get('utm_content') || '',
    utm_term: q.get('utm_term') || '',
    fbclid: q.get('fbclid') || '',
    referrer: ref,
    landing: location.pathname,
    ts: Date.now()
  };
  // Meta ad clicks always carry fbclid, even when the in-app browser drops our UTM tags: count them as paid Meta.
  if (!visit.utm_source && visit.fbclid) { visit.utm_source = 'meta'; visit.utm_medium = 'paid'; visit.utm_campaign = visit.utm_campaign || 'fbclid'; }
  if (!visit.utm_source && /(^|\.)(facebook|instagram|fb)\.com$/.test(ref) && /^(l|lm|m)\./.test(document.referrer.replace(/^https?:\/\//,''))) { visit.utm_source = 'meta'; visit.utm_medium = 'paid_or_social'; }
  // Also keep Meta's click id in the _fbc cookie so the Pixel can match the visit to the ad.
  if (visit.fbclid) { try { document.cookie = '_fbc=fb.1.' + Date.now() + '.' + visit.fbclid + ';path=/;max-age=7776000;SameSite=Lax'; } catch (e) {} }
  // Keep the last visit that came from somewhere (a campaign link or another site); plain direct visits don't overwrite it.
  var saved = read();
  var attr = (!saved || visit.utm_source || visit.referrer) ? visit : saved;
  if (attr === visit) write(visit);
  window.fcAttribution = function () { return read() || attr; };

  // Anti-bot token: fetched once per page view, sent back with the signup.
  var tokenP = null, tokenAt = 0;
  function getToken(force) {
    if (!tokenP || force || Date.now() - tokenAt > 20 * 3600 * 1000) {
      tokenAt = Date.now();
      tokenP = fetch('/api/token', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    }
    return tokenP;
  }
  getToken();

  // Vercel Web Analytics
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  var s = document.createElement('script'); s.defer = true; s.src = '/_vercel/insights/script.js';
  (document.head || document.documentElement).appendChild(s);

  // Enrich every signup sent to /api/subscribe
  var origFetch = window.fetch;
  window.fetch = function (url, opts) {
    try {
      var u = typeof url === 'string' ? url : (url && url.url) || '';
      if (u.indexOf('/api/subscribe') !== -1 && opts && String(opts.method).toUpperCase() === 'POST' && typeof opts.body === 'string') {
        var args = arguments;
        return getToken().then(function (tok) { return tok || getToken(true); }).then(function (tok) {
          var body = {}; try { body = JSON.parse(opts.body) || {}; } catch (e) {}
          body.attribution = window.fcAttribution();
          body.page = location.pathname;
          if (tok) body.token = tok;
          try { window.va('event', { name: 'Subscribe', data: { form: body.source || 'website', source: body.attribution.utm_source || body.attribution.referrer || 'direct' } }); } catch (e) {}
          var o2 = {}; for (var k in opts) o2[k] = opts[k];
          o2.body = JSON.stringify(body);
          return origFetch.call(window, url, o2);
        });
      }
    } catch (e) {}
    return origFetch.apply(window, arguments);
  };
})();
