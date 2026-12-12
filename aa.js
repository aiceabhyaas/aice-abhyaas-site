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

  var avatarColors = { plum: '#70436f', blue: '#285287', teal: '#176763', orange: '#944721' };

  function profileKey(account) { return 'aa.profile.' + account.id; }
  function readProfile(account) {
    try { return JSON.parse(localStorage.getItem(profileKey(account))) || {}; }
    catch (e) { return {}; }
  }
  function loadProfileAccount() {
    return fetch('/__api/me').then(function (r) { return r.ok ? r.json() : null; });
  }
  function addProfileEditor() {
    var back = document.querySelector('a.go[href="/"]');
    if (!back) return;
    loadProfileAccount().then(function (account) {
      if (!account || !back.isConnected) return;
      var saved = readProfile(account);
      var form = document.createElement('form');
      form.innerHTML = '<h2>Profile appearance</h2><p class="sub">Your nickname and avatar are saved in this browser.</p>' +
        '<label for="aaNickname">Nickname</label><input id="aaNickname" maxlength="30" autocomplete="off">' +
        '<label for="aaAvatarColor">Avatar style</label><select id="aaAvatarColor">' +
        '<option value="">Outline icon</option><option value="plum">Plum initials</option><option value="blue">Blue initials</option>' +
        '<option value="teal">Teal initials</option><option value="orange">Orange initials</option></select>' +
        '<button type="submit">Save profile</button><p role="status"></p>';
      var nickname = form.querySelector('input'), color = form.querySelector('select');
      var status = form.querySelector('[role="status"]');
      nickname.placeholder = account.name;
      nickname.value = saved.nickname || '';
      color.value = saved.color || '';
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        try {
          localStorage.setItem(profileKey(account), JSON.stringify({ nickname: nickname.value.trim(), color: color.value }));
          status.textContent = 'Profile saved.';
        } catch (e) { status.textContent = 'This browser could not save your profile.'; }
      });
      back.before(form);
    }).catch(function () {});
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
    if (path === '/__account') addProfileEditor();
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

  function connectStudyShortcuts(saved, daily) {
    var root = document.getElementById('game');
    if (!root) return;
    var dailyStatus = daily.querySelector('[data-daily-status]');
    function moveDaily() {
      var challenge = root.querySelector('#aaQ');
      if (!challenge) return;
      var old = daily.querySelector('#aaQ');
      if (old) old.remove();
      daily.appendChild(challenge);
      dailyStatus.hidden = true;
    }
    new MutationObserver(moveDaily).observe(root, { childList: true });
    moveDaily();

    loadProfileAccount().then(function (account) {
      if (!account) return;
      var key = 'aa.savedQuestions.' + account.id;
      var questions;
      try { questions = JSON.parse(localStorage.getItem(key)) || {}; }
      catch (e) { questions = {}; }
      var list = saved.querySelector('[data-saved-list]');
      var status = saved.querySelector('[data-saved-status]');
      var bankRequest;
      function persist() {
        try { localStorage.setItem(key, JSON.stringify(questions)); return true; }
        catch (e) { return false; }
      }
      function paintSaved() {
        list.replaceChildren();
        var ids = Object.keys(questions).reverse();
        status.textContent = ids.length ? 'Saved in this browser.' : 'Answer a quiz question to save it here.';
        ids.forEach(function (id) {
          var row = questions[id], entry = document.createElement('details');
          var prompt = document.createElement('summary'), answer = document.createElement('p');
          var remove = document.createElement('button');
          prompt.textContent = row.prompt;
          answer.textContent = 'Answer: ' + row.answer + (row.explanation ? ' — ' + row.explanation : '');
          remove.type = 'button';
          remove.textContent = 'Remove';
          remove.addEventListener('click', function () {
            delete questions[id];
            if (persist()) paintSaved();
            else { questions[id] = row; status.textContent = 'Could not remove this question.'; }
          });
          entry.append(prompt, answer, remove);
          list.appendChild(entry);
        });
      }
      function offerSave() {
        var power = window.QuizVoltPower, info = power && power.info();
        var feedback = root.querySelector('.arena.answered .feedback');
        if (!info || !info.feedback || !feedback || feedback.querySelector('.aaSaveQuestion')) return;
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'aaSaveQuestion';
        button.textContent = 'Save question';
        (feedback.querySelector('.explain') || feedback).appendChild(button);
        button.addEventListener('click', function () {
          button.disabled = true;
          if (!bankRequest) bankRequest = fetch(url('/bank.json')).then(function (r) {
            if (!r.ok) throw Error('Question bank unavailable');
            return r.json();
          }).catch(function (error) { bankRequest = null; throw error; });
          bankRequest.then(function (bank) {
            var chapter = bank.chapters[info.ch];
            var index = chapter.v[info.n % chapter.v.length][info.i];
            var row = chapter.q[index], id = info.ch + ':' + index;
            var previous = questions[id];
            questions[id] = { prompt: row[1], answer: row[2][0], explanation: row[3] };
            if (!persist()) {
              if (previous) questions[id] = previous;
              else delete questions[id];
              throw Error('Browser could not save');
            }
            button.textContent = 'Question saved';
            paintSaved();
          }).catch(function () { button.textContent = 'Could not save. Try again'; button.disabled = false; });
        });
      }
      paintSaved();
      new MutationObserver(offerSave).observe(root, { childList: true });
      offerSave();
    }).catch(function () {});
  }

  function addShortcutPanels(bar) {
    var active = null;
    function closePanel(restoreFocus) {
      if (!active) return;
      active.panel.hidden = true;
      active.button.setAttribute('aria-expanded', 'false');
      if (restoreFocus) active.button.focus();
      active = null;
    }
    function addPanel(id, label, glyph, html) {
      var button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', id);
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + glyph + '</svg><span class="aaRailLabel">' + label + '</span>';
      var panel = document.createElement('section');
      panel.id = id;
      panel.className = 'aaRailPanel';
      panel.setAttribute('aria-label', label);
      panel.innerHTML = html;
      panel.hidden = true;
      var profile = bar.querySelector('.aaRailProfile');
      bar.insertBefore(button, profile);
      bar.insertBefore(panel, profile);
      button.addEventListener('click', function () {
        if (active && active.button === button) { closePanel(false); return; }
        closePanel(false);
        active = { button: button, panel: panel };
        panel.style.top = (button.offsetTop + button.offsetHeight / 2) + 'px';
        panel.hidden = false;
        panel.style.top = Math.max(panel.offsetHeight / 2 + 6, Math.min(
          button.offsetTop + button.offsetHeight / 2, bar.clientHeight - panel.offsetHeight / 2 - 6
        )) + 'px';
        button.setAttribute('aria-expanded', 'true');
        var first = panel.querySelector('button');
        if (first) first.focus();
      });
      return panel;
    }
    var more = addPanel('aaMorePanel', 'More', '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
      '<button type="button" data-shortcut="#aaSuggest">Suggestion</button>' +
      '<button type="button" data-shortcut="#game header [data-do=history]">History</button>' +
      '<button type="button" data-shortcut="#themeBtn">Theme</button>' +
      '<button type="button" data-shortcut="#volume">Sound</button>');
    more.addEventListener('click', function (event) {
      var item = event.target.closest('[data-shortcut]');
      if (!item) return;
      var original = document.querySelector(item.dataset.shortcut);
      closePanel(true);
      if (original) original.click();
    });
    var help = addPanel('aaHelpPanel', 'Help', '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2l-1 1c-.4.4-.5.7-.5 1.5m0 2.5h.01"/>',
      '<h2>Quiz help</h2><p>Pick a subject and chapter, then choose a test to start. Use My progress to find your scores and review mistakes.</p>' +
      '<p>In class mode, Team-wise alternates between teams and Roll No. wise gives each roll number a turn.</p><button type="button">Close</button>');
    help.querySelector('button').addEventListener('click', function () { closePanel(true); });
    var saved = addPanel('aaSavedPanel', 'Saved Questions', '<path d="M6 4h12v16l-6-4-6 4z"/>',
      '<h2>Saved Questions</h2><p data-saved-status>Answer a quiz question to save it here.</p><div data-saved-list></div>');
    var daily = addPanel('aaDailyPanel', 'Daily Challenges', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
      '<h2>Daily Challenges</h2><p>Earn 1 extra point per correct answer, up to 4 a day.</p><p data-daily-status>Daily Challenges are currently turned off.</p>');
    var board = document.createElement('a');
    board.href = url('/me/#board');
    board.setAttribute('aria-label', 'Leaderboard');
    board.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 1h8"/></svg><span class="aaRailLabel">Leaderboard</span>';
    bar.insertBefore(board, bar.querySelector('.aaRailProfile'));
    connectStudyShortcuts(saved, daily);
    orderRail(bar);
    document.addEventListener('click', function (event) {
      if (active && !active.panel.contains(event.target) && !active.button.contains(event.target)) closePanel(false);
    });
    document.addEventListener('keydown', function (event) {
      if (active && event.key === 'Escape') { event.preventDefault(); closePanel(true); }
    });
  }

  // Sidebar order: study things first, then playing, then admin/help/more; the profile stays at the bottom.
  function orderRail(bar) {
    var profile = bar.querySelector('.aaRailProfile');
    var groups = [['My progress', 'Leaderboard', 'Saved Questions', 'Daily Challenges'], ['Live Quiz', 'Coins'], ['Admin', 'Help', 'More']];
    var items = [].slice.call(bar.children).filter(function (el) { return /^(A|BUTTON)$/.test(el.tagName) && el !== profile && el.getAttribute('aria-label'); });
    function find(name) { return items.filter(function (el) { var l = el.getAttribute('aria-label'); return l === name || l.indexOf(name) >= 0 || (name === 'Coins' && el.id === 'aaCoins'); })[0]; }
    groups.forEach(function (names, g) {
      var placed = 0;
      names.forEach(function (name) {
        var el = find(name); if (!el) return;
        if (!placed && g) { var sep = document.createElement('span'); sep.className = 'aaRailSep'; sep.setAttribute('aria-hidden', 'true'); bar.insertBefore(sep, profile); }
        bar.insertBefore(el, profile);
        var panel = el.getAttribute('aria-controls') && document.getElementById(el.getAttribute('aria-controls'));
        if (panel) bar.insertBefore(panel, profile);
        placed++;
      });
    });
  }

  function styleQuizShortcuts(bar) {
    if (!bar) return;
    var items = [
      ['a[href="/__account"]', '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>'],
      ['a[href="/me/"]', '<path d="M4 19h16M7 15v-4m5 4V5m5 10V8"/>'],
      ['#aaCoins', '<circle cx="12" cy="12" r="8"/><path d="M12 8v8"/>'],
      ['a[href^="/live.html"]', '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="m10 9 5 3-5 3z"/>'],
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
      if (item[0] === 'a[href="/__account"]') {
        control.classList.add('aaRailProfile');
        bar.appendChild(control);
        loadProfileAccount().then(function (account) {
          if (!account) return;
          var saved = readProfile(account);
          var name = saved.nickname || account.name;
          label.textContent = name;
          control.setAttribute('aria-label', 'Profile for ' + name);
          if (!Object.prototype.hasOwnProperty.call(avatarColors, saved.color)) return;
          var avatar = document.createElement('span');
          avatar.className = 'aaRailAvatar';
          avatar.setAttribute('aria-hidden', 'true');
          avatar.style.backgroundColor = avatarColors[saved.color];
          avatar.textContent = name.trim().split(/\s+/).slice(0, 2).map(function (word) {
            return Array.from(word)[0] || '';
          }).join('').toUpperCase();
          icon.replaceWith(avatar);
        }).catch(function () {});
      }
      if (isCoins) {
        new MutationObserver(function () {
          if (!control.contains(label)) renderLabel();
        }).observe(control, { childList: true });
      }
    });
    var style = document.createElement('style');
    style.textContent = "body.lobby #aaBar.aaRail{position:fixed;top:0;left:0;bottom:0;box-sizing:border-box;width:var(--aa-rail-width);display:flex;flex-direction:column;align-items:center;gap:6px;margin:0;padding:12px 0;border:0;border-right:1px solid #ffffff30;border-radius:0;background:#320d2d;color:#fff}\nbody.lobby #aaBar.aaRail > :is(a,button){position:relative;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:5px;background:transparent;color:inherit;overflow:visible}\nbody.lobby #aaBar.aaRail > :is(a,button):hover,body.lobby #aaBar.aaRail > :is(a,button):focus{background:#ffffff22}\n.aaRail svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}\n.aaRailLabel{position:absolute;top:50%;left:calc(100% + 5px);transform:translateY(-50%);padding:6px 9px;border-radius:5px;background:#320d2d;color:#fff;font:500 .83rem Rubik,system-ui,sans-serif;white-space:nowrap;visibility:hidden;pointer-events:none}\n.aaRail > :hover > .aaRailLabel,.aaRail > :focus > .aaRailLabel{visibility:visible}\nhtml.light body.lobby #aaBar.aaRail{background:#fff;color:#320d2d;border-color:#e3c6d8}\nhtml.light body.lobby #aaBar.aaRail > :is(a,button):hover,html.light body.lobby #aaBar.aaRail > :is(a,button):focus{background:#f2e7ee}\nhtml.aaRailReady body.lobby{--aa-rail-width:64px;padding-bottom:0}\nhtml.aaRailReady body.lobby #game > main{box-sizing:border-box;margin-left:var(--aa-rail-width);width:auto}\n@media(max-width:750px){html.aaRailReady body.lobby{--aa-rail-width:52px}}\n@media(max-height:400px){body.lobby #aaBar.aaRail{gap:2px;padding:5px 0}body.lobby #aaBar.aaRail > :is(a,button){height:36px}}\nhtml.aaRailReady body.lobby #game > header{margin-left:var(--aa-rail-width)}\nbody.lobby #aaBar.aaRail > .aaRailProfile{margin-top:auto}\n.aaRailSep{display:block;width:28px;height:1px;margin:4px 0;background:#ffffff33;flex-shrink:0}\nhtml.light .aaRailSep{background:#e3c6d8}\n.aaRailAvatar{display:grid;place-items:center;width:29px;height:29px;border-radius:50%;color:#fff;font:600 13px Rubik,system-ui,sans-serif;pointer-events:none}\n@media(max-width:500px){html.aaRailReady body.lobby .headin{padding:0 8px}html.aaRailReady body.lobby .brand{font-size:1rem;white-space:nowrap}html.aaRailReady body.lobby .brand svg{width:20px;height:20px}html.aaRailReady body.lobby .tool{width:27px;height:32px;margin-left:4px}}\nhtml.aaRailReady body.lobby #game header :is([data-do=history],#themeBtn,#volume),body.lobby #aaBar.aaRail > #aaSuggest{display:none}\n.aaRailPanel:not([hidden]){position:absolute;left:calc(100% + 8px);transform:translateY(-50%);box-sizing:border-box;width:max-content;max-width:min(290px,calc(100vw - 76px));max-height:calc(100vh - 12px);overflow:auto;padding:8px;border:1px solid #ffffff30;border-radius:8px;background:#320d2d;color:#fff;font:400 .9rem Rubik,system-ui,sans-serif;box-shadow:0 8px 20px #0004}\n#aaBar .aaRailPanel > button{display:block;width:100%;padding:8px 10px;border:0;border-radius:4px;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}\n#aaBar .aaRailPanel > button:hover,#aaBar .aaRailPanel > button:focus-visible{background:#ffffff22}\n.aaRailPanel h2,.aaRailPanel p{margin:5px 8px 10px}\n.aaRailPanel h2{font-size:1rem}\nhtml.light .aaRailPanel{background:#fff;color:#320d2d;border-color:#e3c6d8}\nhtml.light #aaBar .aaRailPanel > button:hover,html.light #aaBar .aaRailPanel > button:focus-visible{background:#f2e7ee}\n.aaRail > button[aria-expanded=true] > .aaRailLabel{visibility:hidden}\n#aaTop #aaQ{display:none}\n.aaRailPanel #aaQ{margin:0;padding:8px;background:transparent;border:0;color:inherit}\n.aaRailPanel #aaQ .aaTabs{flex-wrap:wrap}\n#aaSavedPanel details{margin:7px 8px;padding:7px 0;border-top:1px solid #8886}\n#aaSavedPanel summary{cursor:pointer}\n.aaSaveQuestion{margin:6px 10px;padding:5px 8px}\n@media(max-height:560px){body.lobby #aaBar.aaRail{gap:2px;padding:5px 0}body.lobby #aaBar.aaRail > :is(a,button){height:32px;flex-shrink:1;min-height:20px}}";
    document.head.appendChild(style);
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', 'Quiz shortcuts');
    addShortcutPanels(bar);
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
