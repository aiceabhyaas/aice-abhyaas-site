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

  function styleQuizShortcuts(bar) {
    if (!bar) return;
    var items = [
      ['a[href="/__account"]', '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>'],
      ['a[href="/me/"]', '<path d="M4 19h16M7 15v-4m5 4V5m5 10V8"/>'],
      ['#aaCoins', '<circle cx="12" cy="12" r="8"/><path d="M12 8v8"/>'],
      ['a[href^="/live.html"]', '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="m10 9 5 3-5 3z"/>'],
      ['#aaSuggest', '<path d="M7 17H4V5h16v12h-8l-5 4zM8 9h8m-8 4h5"/>'],
      ['a[href="/__admin"]', '<path d="M12 3 4 6v5c0 5 5 8 8 10 3-2 8-5 8-10V6z"/><path d="m8 12 3 3 5-6"/>']
    ];
    items.forEach(function (item) {
      var control = bar.querySelector(item[0]);
      if (!control) return;
      var isCoins = control.id === 'aaCoins';
      var label = document.createElement('span');
      label.className = 'aaRailLabel';
      var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = item[1];
      function renderLabel() {
        var text = control.textContent.trim().replace(/^\S+\s+/, '');
        if (isCoins) text = 'Coins: ' + text.replace('✖️2 on', 'Double points on');
        label.textContent = text;
        control.removeAttribute('title');
        control.setAttribute('aria-label', text);
        control.replaceChildren(icon, label);
      }
      renderLabel();
      if (isCoins) {
        new MutationObserver(function () {
          if (!control.contains(label)) renderLabel();
        }).observe(control, { childList: true });
      }
    });
    var style = document.createElement('style');
    style.textContent = "body.lobby #aaBar.aaRail{position:fixed;top:var(--aa-rail-top);left:0;bottom:0;box-sizing:border-box;width:var(--aa-rail-width);display:flex;flex-direction:column;align-items:center;gap:6px;margin:0;padding:12px 0;border:0;border-right:1px solid #ffffff30;border-radius:0;background:#320d2d;color:#fff}\nbody.lobby #aaBar.aaRail > *{position:relative;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:5px;background:transparent;color:inherit;overflow:visible}\nbody.lobby #aaBar.aaRail > *:hover,body.lobby #aaBar.aaRail > *:focus{background:#ffffff22}\n.aaRail svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}\n.aaRailLabel{position:absolute;top:50%;left:calc(100% + 5px);transform:translateY(-50%);padding:6px 9px;border-radius:5px;background:#320d2d;color:#fff;font:500 .83rem Rubik,system-ui,sans-serif;white-space:nowrap;visibility:hidden;pointer-events:none}\n.aaRail > :hover > .aaRailLabel,.aaRail > :focus > .aaRailLabel{visibility:visible}\nhtml.light body.lobby #aaBar.aaRail{background:#fff;color:#320d2d;border-color:#e3c6d8}\nhtml.light body.lobby #aaBar.aaRail > *:hover,html.light body.lobby #aaBar.aaRail > *:focus{background:#f2e7ee}\nhtml.aaRailReady body.lobby{--aa-rail-width:64px;--aa-rail-top:76px;padding-bottom:0}\nhtml.aaRailReady body.lobby #game > main{box-sizing:border-box;margin-left:var(--aa-rail-width);width:auto}\n@media(max-height:760px) and (min-width:751px){html.aaRailReady body.lobby{--aa-rail-top:64px}}\n@media(max-width:750px){html.aaRailReady body.lobby{--aa-rail-width:52px;--aa-rail-top:62px}}\n@media(max-height:400px){body.lobby #aaBar.aaRail{gap:2px;padding:5px 0}body.lobby #aaBar.aaRail > *{height:36px}}";
    document.head.appendChild(style);
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', 'Quiz shortcuts');
    bar.classList.add('aaRail');
    document.documentElement.classList.add('aaRailReady');
  }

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
      styleQuizShortcuts(document.getElementById('aaBar'));
      document.documentElement.classList.remove('aaWait');
    }).catch(function () { document.documentElement.classList.remove('aaWait'); });
  }
})();
