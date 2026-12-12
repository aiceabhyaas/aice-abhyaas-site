/* AICE Abhyaas: connects the pages on GitHub Pages to the Supabase API (sign-in, scores, admin). */
(function () {
  if (window.AA) return;
  var API = 'https://btvnhucnmezexzcwawri.supabase.co/functions/v1/api';
  var RPC = 'https://btvnhucnmezexzcwawri.supabase.co/rest/v1/rpc/live_get', PUBKEY = 'sb_publishable_RdI-L0quKgux44WRjCLLog_T5VE0i_C';
  var me = document.currentScript, BASE = new URL('.', me.src).pathname;          // site folder, e.g. "/" or "/aice-abhyaas-site/"
  var MODE = me.getAttribute('data-mode') || 'page';                               // quiz | me | app
  var KEY = 'aa.token';
  function token() { try { var t = localStorage.getItem(KEY) || ''; var exp = +t.split('.')[1]; if (t && exp && exp < Date.now()) { localStorage.removeItem(KEY); return ''; } return t; } catch (e) { return ''; } }
  function setToken(t) { try { if (!t || t === 'clear') localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch (e) {} }
  // where a site path like "/", "/me/" or "/__admin?x=1" lives on GitHub Pages
  function url(p) {
    p = String(p || '/');
    if (p.indexOf('/__') === 0) return BASE + 'app.html?p=' + encodeURIComponent(p);
    if (p.charAt(0) === '/') return BASE + p.slice(1);
    return p;
  }
  function go(p) { if (p === '/__logout') { setToken(''); p = '/__login'; } location.href = url(p); }
  window.AA = { API: API, BASE: BASE, url: url, go: go, token: token,
    // Live Quiz: read a game's public screen straight from the database (free, no server call)
    livePub: function (code) { return realFetch(RPC, { method: 'POST', headers: { apikey: PUBKEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_code: code }) }).then(function (r) { return r.ok ? r.json() : null; }); } };
  // Back/forward can show an old copy of a page (e.g. the sign-in form with its button still disabled). Always load it fresh.
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  // Every fetch('/__api/...') etc. goes to Supabase with the sign-in token; other "/x" paths are made relative to the site folder.
  var realFetch = window.fetch.bind(window);
  window.fetch = function (u, o) {
    if (typeof u === 'string' && u.charAt(0) === '/' && u.charAt(1) !== '/') {
      if (u.indexOf('/__') === 0) {
        o = Object.assign({}, o || {});
        var h = new Headers(o.headers || {}), t = token();
        if (t) h.set('x-aa-token', t);
        o.headers = h; delete o.credentials; delete o.keepalive; o.mode = 'cors';
        return realFetch(API + u, o).then(function (r) {
          var nt = r.headers.get('x-aa-token'); if (nt) setToken(nt);
          if (r.status === 401 && MODE !== 'app') go('/__login?next=' + encodeURIComponent(here()));
          return r;
        });
      }
      u = BASE + u.slice(1);
    }
    return realFetch(u, o);
  };
  function here() { var p = location.pathname; if (p.indexOf(BASE) === 0) p = '/' + p.slice(BASE.length); return p + location.hash; }

  // Links to "/..." pages and downloads
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button) return;
    var href = a.getAttribute('href'); if (!href || href.charAt(0) !== '/' || href.charAt(1) === '/') return;
    e.preventDefault();
    if (/^\/__admin\/(scores\.csv|backup\.json)/.test(href)) return download(href);
    if (e.metaKey || e.ctrlKey || a.target === '_blank') { window.open(url(href), '_blank'); return; }
    go(href);
  }, true);
  function download(href) {
    fetch(href).then(function (r) {
      var cd = r.headers.get('content-disposition') || '', m = cd.match(/filename="?([^";]+)/);
      return r.blob().then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = m ? m[1] : 'download'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); });
    }).catch(function () { alert('Download failed. Please try again.'); });
  }

  // ---- app.html: shows the pages made by the API (sign-in, account, admin, report card) ----
  function render(html, path) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    document.title = doc.title || 'AICE Abhyaas';
    document.head.querySelectorAll('style,link[rel="icon"]').forEach(function (n) { n.remove(); });
    doc.head.querySelectorAll('style,link[rel="icon"]').forEach(function (n) { document.head.appendChild(document.importNode(n, true)); });
    document.body.innerHTML = doc.body.innerHTML;
    document.body.className = doc.body.className;
    document.body.querySelectorAll('script').forEach(function (old) { var s = document.createElement('script'); s.textContent = old.textContent; old.replaceWith(s); });
    var af = document.querySelector('[autofocus]'); if (af) af.focus();
    if (path) history.replaceState(null, '', BASE + 'app.html?p=' + encodeURIComponent(path) + (location.hash || ''));
    if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); } else window.scrollTo(0, 0);
  }
  function answer(r, path) {
    var to = r.headers.get('x-aa-redirect');
    if (to) { go(to); return; }
    return r.text().then(function (t) { render(t, path); });
  }
  function loadApp() {
    var p = new URLSearchParams(location.search).get('p') || '/__hub';
    if (p.indexOf('/__') !== 0) p = '/__hub';
    if (p === '/__logout') { setToken(''); p = '/__login'; }
    if (p.indexOf('/__login') === 0 && token()) {   // already signed in (e.g. came back with the Back button): go straight on
      var nx = new URLSearchParams(p.split('?')[1] || '').get('next') || '/';
      go(nx.charAt(0) === '/' && nx.indexOf('/__login') !== 0 ? nx : '/'); return;
    }
    fetch(p).then(function (r) { return answer(r, p); }).catch(function () { document.body.innerHTML = '<p style="font:16px system-ui;padding:30px;color:#fff">Could not reach the server. Check the internet and refresh.</p>'; });
  }
  if (MODE === 'app') {
    document.addEventListener('submit', function (e) {
      if (e.defaultPrevented) return;
      var f = e.target, action = f.getAttribute('action') || '';
      if (action.charAt(0) !== '/') return;
      e.preventDefault();
      if ((f.method || 'get').toLowerCase() === 'get') { go(action + '?' + new URLSearchParams(new FormData(f)).toString()); return; }
      var b = f.querySelectorAll('button[type=submit],button:not([type])'); b.forEach(function (x) { x.disabled = true; });
      fetch(action, { method: 'POST', body: new FormData(f) }).then(function (r) { return answer(r, action); })
        .catch(function () { b.forEach(function (x) { x.disabled = false; }); alert('Could not reach the server. Please try again.'); });
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadApp); else loadApp();
    return;
  }

  if (MODE === 'live') return;   // the Live Quiz page lets guests in; it checks sign-in itself

  // ---- quiz page and My progress: must be signed in ----
  if (!token()) { document.documentElement.style.visibility = 'hidden'; go('/__login?next=' + encodeURIComponent(here())); return; }
  if (MODE === 'quiz') {
    document.documentElement.classList.add('aaWait');
    var st = document.createElement('style'); st.textContent = 'html.aaWait body{visibility:hidden}'; document.head.appendChild(st);
    var extras = fetch('/__extras').then(function (r) { if (!r.ok) throw r; return r.text(); });
    var ready = new Promise(function (res) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', res); else res(); });
    Promise.all([extras, ready]).then(function (x) {
      var box = document.createElement('div'); box.innerHTML = x[0];
      Array.prototype.slice.call(box.childNodes).forEach(function (n) {
        if (n.tagName === 'SCRIPT') { var s = document.createElement('script'); s.textContent = n.textContent; document.body.appendChild(s); }
        else document.body.appendChild(n);
      });
      document.documentElement.classList.remove('aaWait');
    }).catch(function () { document.documentElement.classList.remove('aaWait'); });
  }
})();
