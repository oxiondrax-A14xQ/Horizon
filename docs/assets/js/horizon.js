(function () {
  'use strict';

  var deferredInstallPrompt = null;

  function metaContent(name) {
    var el = document.querySelector('meta[name="' + name + '"]');
    return el ? el.getAttribute('content') : '';
  }

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  /** Replace ⭐️ N/10 with a colored badge in h2, h3, and li elements */
  function processScoreBadges() {
    var scoreRe = /⭐️\s*(\d+(?:\.\d+)?)\/10/;
    var targets = document.querySelectorAll('.main-content h2, .main-content h3, .main-content li');
    targets.forEach(function (el) {
      var m = el.innerHTML.match(scoreRe);
      if (!m) return;
      var score = parseFloat(m[1]);
      var tier;
      if (score >= 9) tier = 'high';
      else if (score >= 7) tier = 'good';
      else if (score >= 5) tier = 'mid';
      else tier = 'low';
      el.innerHTML = el.innerHTML.replace(
        scoreRe,
        '<span class="score-badge" data-tier="' + tier + '">' + m[1] + '</span>'
      );
    });
  }

  /** Add semantic classes to tag lines and source lines */
  function markSemanticElements() {
    var paragraphs = document.querySelectorAll('.main-content p');
    paragraphs.forEach(function (p) {
      var text = p.textContent.trim();

      if (/^(Tags|标签|Теги|الوسوم|Étiquettes)\s*:/.test(text)) {
        p.classList.add('tag-line');
        return;
      }

      if (/^(rss|reddit|github|hackernews|hn|telegram|twitter|bluesky|mastodon|openbb|ossinsight|gdelt|google_news)\s*·/i.test(text)) {
        p.classList.add('source-line');
        return;
      }
    });
  }

  /** Home sections already list the available languages. Only digests need an index. */
  function setupLanguageSwitcher() {
    var sections = document.querySelectorAll('.lang-section');
    if (sections.length) {
      var languages = Array.from(sections, function (section) {
        return { code: section.lang, name: section.dataset.name, switcher: section.dataset.switcher };
      });
      var saved = null;
      try { saved = localStorage.getItem('horizon-lang'); } catch (e) { /* noop */ }
      buildLanguageSwitcher(languages, saved, sections);
      return;
    }

    var pageLang = document.querySelector('meta[name="horizon-page-lang"]');
    var indexMeta = document.querySelector('meta[name="horizon-lang-index"]');
    if (!indexMeta || !pageLang) return;

    fetch(indexMeta.getAttribute('content'))
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (index) {
        if (!index) return;
        var day = pageLang.dataset.day;
        var versions = new Map();
        index.posts.forEach(function (row) {
          if (row[0] === day) versions.set(row[1], row[2]);
        });
        var choices = index.languages.filter(function (lang) { return versions.has(lang.code); });
        choices.forEach(function (lang) { lang.url = versions.get(lang.code); });
        buildLanguageSwitcher(choices, pageLang.content, sections);
      })
      .catch(function () { /* leave the page as it is */ });
  }

  function showSection(sections, code) {
    sections.forEach(function (section) {
      section.classList.toggle('hidden', section.id !== 'lang-' + code);
    });
  }

  function buildLanguageSwitcher(choices, current, sections) {
    if (choices.length < 2) return;
    if (!choices.some(function (choice) { return choice.code === current; })) current = choices[0].code;
    if (sections.length) showSection(sections, current);

    function find(code) {
      return choices.filter(function (choice) { return choice.code === code; })[0];
    }

    var box = document.createElement('label');
    box.className = 'lang-toggle';
    box.innerHTML =
      '<svg class="lang-globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/>' +
        '<path d="M12 3c2.4 2.5 3.7 5.5 3.7 9s-1.3 6.5-3.7 9c-2.4-2.5-3.7-5.5-3.7-9s1.3-6.5 3.7-9z"/>' +
      '</svg>';

    var select = document.createElement('select');
    select.className = 'lang-select';
    choices.forEach(function (choice) {
      var option = document.createElement('option');
      option.value = choice.code;
      option.textContent = choice.name;
      select.appendChild(option);
    });
    box.appendChild(select);
    box.insertAdjacentHTML('beforeend',
      '<svg class="lang-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M6 9l6 6 6-6"/></svg>');
    document.body.insertBefore(box, document.body.firstChild);

    function apply(code) {
      var choice = find(code) || choices[0];
      select.value = choice.code;
      select.setAttribute('lang', choice.code);
      select.setAttribute('aria-label', choice.switcher || 'Language');
    }

    select.addEventListener('change', function () {
      var choice = find(select.value);
      if (!choice) return;
      try { localStorage.setItem('horizon-lang', choice.code); } catch (e) { /* noop */ }
      apply(choice.code);
      if (sections.length) {
        showSection(sections, choice.code);
      } else if (choice.url && choice.url !== window.location.pathname) {
        window.location.href = choice.url;
      }
    });

    apply(current);
  }

  /** Theme toggle (respects system default, persists manual override) */
  function currentTheme() {
    var attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function toggleTheme() {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('horizon-theme', next); } catch (e) { /* noop */ }
    updateThemeButtons();
  }

  function updateThemeButtons() {
    var dark = currentTheme() === 'dark';
    document.querySelectorAll('[data-hz-theme]').forEach(function (btn) {
      btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      var label = btn.querySelector('.hz-theme-label');
      if (label) label.textContent = dark ? 'Light' : 'Dark';
    });
  }

  /** Reading progress bar */
  function setupProgressBar() {
    var bar = document.createElement('div');
    bar.className = 'hz-progress';
    document.body.appendChild(bar);

    function update() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
      bar.style.width = pct + '%';
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /** Install App helper modal (for iOS Safari or when native prompt is unavailable) */
  function ensureInstallModal() {
    var existing = document.getElementById('hz-install-modal');
    if (existing) return existing;

    var backdrop = document.createElement('div');
    backdrop.id = 'hz-install-modal';
    backdrop.className = 'hz-modal-backdrop';
    backdrop.hidden = true;

    var stepsHtml;
    if (isIOS()) {
      stepsHtml =
        '<p>Install Horizon Daily right on your iPhone or iPad Home Screen:</p>' +
        '<ol>' +
          '<li>Open this page in <strong>Safari</strong>.</li>' +
          '<li>Tap the <strong>Share</strong> icon at the bottom of the screen.</li>' +
          '<li>Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>' +
        '</ol>';
    } else if (/Android/i.test(navigator.userAgent)) {
      stepsHtml =
        '<p>Install Horizon Daily as an app on your Android phone:</p>' +
        '<ol>' +
          '<li>Tap the browser menu (<strong>⋮</strong>) in the top right.</li>' +
          '<li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>' +
        '</ol>';
    } else {
      stepsHtml =
        '<p>Install Horizon Daily as a standalone desktop app:</p>' +
        '<ol>' +
          '<li>In <strong>Chrome</strong> or <strong>Edge</strong>, click the <strong>Install</strong> icon in the address bar (or open menu → <em>Apps / Cast, save, and share → Install page as app</em>).</li>' +
          '<li>Pin it to your Desktop, Taskbar, or Start Menu for one-click daily reading.</li>' +
        '</ol>';
    }

    backdrop.innerHTML =
      '<div class="hz-modal" role="dialog" aria-modal="true" aria-labelledby="hz-install-title">' +
        '<h3 id="hz-install-title">Install Horizon Daily</h3>' +
        stepsHtml +
        '<button type="button" class="hz-btn hz-btn-primary hz-modal-close">Got it</button>' +
      '</div>';

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop || e.target.classList.contains('hz-modal-close')) {
        backdrop.hidden = true;
      }
    });

    document.body.appendChild(backdrop);
    return backdrop;
  }

  function triggerInstall() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          hideInstallButtons();
        }
        deferredInstallPrompt = null;
      });
      return;
    }
    var modal = ensureInstallModal();
    modal.hidden = false;
  }

  function hideInstallButtons() {
    document.querySelectorAll('[data-hz-install]').forEach(function (el) {
      el.classList.add('hz-hidden');
    });
  }

  /** Desktop floating toolbar & Mobile bottom navigation bar */
  function setupNavigation() {
    var homeUrl = metaContent('horizon-home') || '/';
    var latestUrl = metaContent('horizon-latest');
    var onHome = document.querySelectorAll('.lang-section').length > 0;

    // Desktop floating toolbar (top-left)
    var toolbar = document.createElement('div');
    toolbar.className = 'hz-toolbar';
    toolbar.innerHTML =
      '<a class="hz-tool-btn" href="' + homeUrl + '" title="Home">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>' +
        '<span>Home</span>' +
      '</a>' +
      (latestUrl && onHome ? '' : (latestUrl ?
        '<a class="hz-tool-btn" href="' + latestUrl + '" title="Latest Briefing">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>' +
          '<span>Latest</span>' +
        '</a>' : '')) +
      '<button type="button" class="hz-tool-btn" data-hz-theme title="Toggle theme">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>' +
        '<span class="hz-theme-label">Theme</span>' +
      '</button>' +
      '<button type="button" class="hz-tool-btn" data-hz-install title="Install App">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>' +
        '<span>Install</span>' +
      '</button>';
    document.body.appendChild(toolbar);

    // Mobile sticky bottom bar
    var nav = document.createElement('nav');
    nav.className = 'hz-bottom-nav';
    nav.setAttribute('aria-label', 'Quick navigation');
    nav.innerHTML =
      '<a class="hz-nav-item' + (onHome ? ' is-active' : '') + '" href="' + homeUrl + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>' +
        '<span>Home</span>' +
      '</a>' +
      (latestUrl ?
        '<a class="hz-nav-item' + (!onHome ? ' is-active' : '') + '" href="' + latestUrl + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>' +
          '<span>Latest</span>' +
        '</a>' : '') +
      '<button type="button" class="hz-nav-item" data-hz-theme>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>' +
        '<span class="hz-theme-label">Theme</span>' +
      '</button>' +
      '<button type="button" class="hz-nav-item" data-hz-install>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>' +
        '<span>Install</span>' +
      '</button>' +
      '<button type="button" class="hz-nav-item" data-hz-top>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>' +
        '<span>Top</span>' +
      '</button>';
    document.body.appendChild(nav);

    document.querySelectorAll('[data-hz-theme]').forEach(function (btn) {
      btn.addEventListener('click', toggleTheme);
    });
    document.querySelectorAll('[data-hz-install]').forEach(function (btn) {
      btn.addEventListener('click', triggerInstall);
    });
    document.querySelectorAll('[data-hz-top]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    if (isStandalone()) {
      hideInstallButtons();
    }
    updateThemeButtons();
  }

  /** Register Service Worker for PWA installability & offline reading */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    var swUrl = metaContent('horizon-sw');
    var scope = metaContent('horizon-home') || '/';
    if (!swUrl) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(swUrl, { scope: scope }).catch(function () {
        /* ignore registration errors on local file previews */
      });
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  window.addEventListener('appinstalled', function () {
    deferredInstallPrompt = null;
    hideInstallButtons();
  });

  document.addEventListener('DOMContentLoaded', function () {
    processScoreBadges();
    markSemanticElements();
    setupLanguageSwitcher();
    setupNavigation();
    setupProgressBar();
    registerServiceWorker();
  });
})();
