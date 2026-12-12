(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var rawTarget = params.get('target') || '';
  var CORE = window.TryFirstGuardCore;
  var targetUrl = CORE ? CORE.normalizeNavigationUrl(rawTarget) : rawTarget;
  var API_BASE =
    (window.TRYFIRST_CONFIG && window.TRYFIRST_CONFIG.apiBase) || '';

  var headingEl = document.getElementById('gate-heading');
  var subtitleEl = document.getElementById('gate-subtitle');
  var bannerEl = document.getElementById('verdict-banner');
  var pillEl = document.getElementById('verdict-pill');
  var hostEl = document.getElementById('verdict-host');
  var detailEl = document.getElementById('verdict-detail');
  var checksEl = document.getElementById('checks-list');
  var compareEl = document.getElementById('compare-grid');
  var tappedBoxEl = document.getElementById('tapped-box');
  var tappedUrlEl = document.getElementById('tapped-url');
  var realLabelEl = document.getElementById('real-label');
  var realUrlEl = document.getElementById('real-url');
  var officialNoteEl = document.getElementById('official-note');
  var companyCardEl = document.getElementById('company-card');
  var companyTitleEl = document.getElementById('company-title');
  var companyStatusEl = document.getElementById('company-status');
  var companySummaryEl = document.getElementById('company-summary');
  var companyContactsEl = document.getElementById('company-contacts');
  var companySourcesEl = document.getElementById('company-sources');
  var goBackBtn = document.getElementById('btn-go-back');
  var openRealBtn = document.getElementById('btn-open-real');
  var proceedBtn = document.getElementById('btn-proceed');
  var safeHomeBtn = document.getElementById('btn-safe-home');

  function configureSafeHome() {
    if (!safeHomeBtn) return;
    if (API_BASE && /^https?:\/\//i.test(API_BASE)) {
      safeHomeBtn.href = API_BASE.replace(/\/+$/, '') + '/check';
      safeHomeBtn.classList.remove('hidden');
    } else {
      safeHomeBtn.classList.add('hidden');
    }
  }

  function goBackSafely() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'GO_BACK_SAFELY' }, function () {
        void chrome.runtime.lastError;
      });
      return;
    }
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.replace('about:blank');
    }
  }

  if (!targetUrl || !window.TryFirstLinkGuard) {
    headingEl.textContent = 'This link could not be checked';
    subtitleEl.textContent =
      'The destination was missing or malformed. Close this page and open the original link again.';
    bannerEl.className = 'verdict-banner warn';
    pillEl.textContent = 'NO VALID LINK';
    hostEl.textContent = '';
    detailEl.textContent = 'TryFirst did not open any website.';
    checksEl.innerHTML = '';
    compareEl.classList.add('hidden');
    companyCardEl.classList.add('hidden');
    proceedBtn.classList.add('hidden');
    openRealBtn.classList.add('hidden');
    configureSafeHome();
    goBackBtn.addEventListener('click', goBackSafely);
    return;
  }

  var result = window.TryFirstLinkGuard.inspectUrl(targetUrl);
  var officialNavigateTarget = result.matchedOfficial
    ? result.matchedOfficial.careersUrl || result.matchedOfficial.officialUrl
    : result.suggestedRealLink;
  var buttonsWired = false;
  var currentVerdict = result.verdict;

  function approveAndNavigate(urlToOpen, verdict) {
    var normalized = CORE ? CORE.normalizeNavigationUrl(urlToOpen) : urlToOpen;
    if (!normalized) return;
    var navigateNow = function () {
      window.location.replace(normalized);
    };

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage(
        {
          type: 'APPROVE_NAVIGATION',
          url: normalized,
          verdict: verdict,
        },
        function (response) {
          if (chrome.runtime.lastError || !response || !response.ok) return;
          navigateNow();
        }
      );
    } else {
      navigateNow();
    }
  }

  // Real/safe links should open without a warning screen.
  if (result.verdict === 'safe') {
    var safeTarget = CORE ? CORE.normalizeNavigationUrl(targetUrl) : targetUrl;
    if (safeTarget) {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage(
          { type: 'APPROVE_NAVIGATION', url: safeTarget, verdict: 'safe' },
          function () { void chrome.runtime.lastError; window.location.replace(safeTarget); }
        );
      } else {
        window.location.replace(safeTarget);
      }
    }
    return;
  }

  function appendContactRow(label, items, prefix) {
    if (!items || !items.length) return;
    var row = document.createElement('div');
    row.className = 'contact-row';
    var lbl = document.createElement('span');
    lbl.className = 'contact-label';
    lbl.textContent = label + ':';
    row.appendChild(lbl);

    items.forEach(function (val) {
      var a = document.createElement('a');
      a.className = 'contact-link';
      a.textContent = val;
      if (prefix === 'tel:') {
        a.href = 'tel:' + val.replace(/\s+/g, '');
      } else if (prefix === 'mailto:') {
        a.href = 'mailto:' + val;
      } else {
        a.href = val;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      row.appendChild(a);
    });
    companyContactsEl.appendChild(row);
  }

  function renderCompanyContacts(remote) {
    var companyName =
      (remote && remote.companyName) ||
      (result.matchedOfficial && result.matchedOfficial.organization) ||
      result.detectedCompanyHint;
    var website =
      (remote && (remote.careersUrl || remote.officialWebsite)) ||
      (result.matchedOfficial &&
        (result.matchedOfficial.careersUrl || result.matchedOfficial.officialUrl)) ||
      '';
    var phones =
      remote && Array.isArray(remote.phones) && remote.phones.length
        ? remote.phones
        : result.matchedOfficial && result.matchedOfficial.contacts
          ? result.matchedOfficial.contacts.phones
          : [];
    var emails =
      remote && Array.isArray(remote.emails) && remote.emails.length
        ? remote.emails
        : result.matchedOfficial && result.matchedOfficial.contacts
          ? result.matchedOfficial.contacts.emails
          : [];

    if (!companyName && !website && phones.length === 0 && emails.length === 0) {
      companyCardEl.classList.add('hidden');
      return;
    }

    companyCardEl.classList.remove('hidden');
    companyTitleEl.textContent = companyName
      ? companyName + ' · Official Contacts'
      : 'Verified Official Contacts';
    companyStatusEl.textContent =
      remote && remote.liveStatus === 'verified'
        ? 'Live Website Checked'
        : remote && remote.liveStatus === 'checking'
          ? 'Checking Live Site...'
          : 'Registry Match';
    companySummaryEl.textContent =
      (remote && remote.liveMessage) ||
      (result.matchedOfficial && result.matchedOfficial.notes) ||
      'Contact the official company directly using their verified phone number or email before sharing documents.';

    companyContactsEl.innerHTML = '';
    if (website) appendContactRow('Official Site', [website], 'url');
    appendContactRow('Official Phone', phones, 'tel:');
    appendContactRow('Official Email', emails, 'mailto:');

    if (phones.length === 0 && emails.length === 0) {
      var fallback = document.createElement('p');
      fallback.className = 'company-summary';
      fallback.textContent = 'No public phone or email returned yet — verify directly via the official website above.';
      companyContactsEl.appendChild(fallback);
    }

    companySourcesEl.innerHTML = '';
    var sources = (remote && remote.sources) || [];
    if (sources.length > 0) {
      companySourcesEl.classList.remove('hidden');
      sources.forEach(function (src) {
        var link = document.createElement('a');
        link.className = 'source-link';
        link.href = src.uri;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Source: ' + (src.title || src.uri);
        companySourcesEl.appendChild(link);
      });
    } else {
      companySourcesEl.classList.add('hidden');
    }
  }

  function renderResult(remote) {
    var effectiveVerdict = (remote && remote.localVerdict) || result.verdict;
    currentVerdict = effectiveVerdict;
    var isSafe = effectiveVerdict === 'safe';
    var isDanger = effectiveVerdict === 'danger';

    bannerEl.className = 'verdict-banner ' + (isSafe ? 'safe' : isDanger ? 'danger' : 'warn');
    hostEl.textContent = result.anatomy.tapped.scheme + result.anatomy.tapped.host;

    if (isSafe) {
      headingEl.textContent = 'Safe to proceed';
      subtitleEl.textContent =
        'This address matches the reviewed directory. TryFirst checked the address text only; page contents were not inspected.';
      pillEl.textContent = 'SAFE TO PROCEED';
      detailEl.textContent = result.proceedMessage + ' ' + result.summary;
    } else if (isDanger) {
      headingEl.textContent = 'Not safe to proceed';
      subtitleEl.textContent =
        'This address does not match the expected destination. Do not pay or enter your password.';
      pillEl.textContent = 'BLOCKED · NOT SAFE';
      detailEl.textContent = result.proceedMessage + ' ' + result.summary;

      if (!buttonsWired && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({
          type: 'LINK_BLOCKED',
          url: targetUrl,
          verdict: effectiveVerdict,
          headline: result.headline,
          realLink: officialNavigateTarget,
        });
      }
    } else {
      headingEl.textContent = 'We could not confirm this link';
      subtitleEl.textContent =
        'The address is not in the reviewed directory. Ask your teacher for a new link before sharing any details.';
      pillEl.textContent = 'CAUTION · VERIFY';
      detailEl.textContent = result.proceedMessage;
    }

    checksEl.innerHTML = '';
    (result.checks || []).forEach(function (chk) {
      var li = document.createElement('li');
      li.className = 'check-item ' + chk.status;

      var pill = document.createElement('span');
      pill.className = 'check-pill';
      pill.textContent = chk.status === 'pass' ? 'PASS' : chk.status === 'warn' ? 'WARN' : 'FAIL';

      var body = document.createElement('div');
      var title = document.createElement('p');
      title.className = 'check-title';
      title.textContent = chk.label;
      var desc = document.createElement('p');
      desc.className = 'check-desc';
      desc.textContent = chk.detail;

      body.appendChild(title);
      body.appendChild(desc);
      li.appendChild(pill);
      li.appendChild(body);
      checksEl.appendChild(li);
    });

    compareEl.classList.remove('hidden');
    if (!isSafe) {
      tappedBoxEl.classList.remove('hidden');
      tappedUrlEl.textContent = targetUrl;
      realLabelEl.textContent = 'How the Real Official Link Should Look';
    } else {
      tappedBoxEl.classList.add('hidden');
      realLabelEl.textContent = 'Verified Destination URL';
    }

    var bestRealUrl =
      (remote && (remote.careersUrl || remote.officialWebsite)) ||
      (isSafe ? result.normalizedUrl : result.suggestedRealLink);
    officialNavigateTarget = bestRealUrl;
    realUrlEl.textContent = bestRealUrl;

    if (result.matchedOfficial && result.matchedOfficial.notes) {
      officialNoteEl.textContent = result.matchedOfficial.notes;
      officialNoteEl.classList.remove('hidden');
    }

    renderCompanyContacts(remote);

    if (isSafe) {
      proceedBtn.className = 'btn btn-safe';
      proceedBtn.textContent = 'Safe — Proceed to Site';
      proceedBtn.classList.remove('hidden');
    } else if (isDanger) {
      proceedBtn.classList.add('hidden');
    } else {
      proceedBtn.className = 'btn btn-muted';
      proceedBtn.textContent = 'Continue anyway (not recommended)';
      proceedBtn.classList.remove('hidden');
    }

    if (!isSafe && !isDanger && (result.matchedOfficial || (remote && remote.officialWebsite))) {
      openRealBtn.classList.remove('hidden');
    } else {
      openRealBtn.classList.add('hidden');
    }

    if (!buttonsWired) {
      buttonsWired = true;
      openRealBtn.addEventListener('click', function () {
        approveAndNavigate(officialNavigateTarget, 'safe');
      });
      proceedBtn.addEventListener('click', function () {
        approveAndNavigate(targetUrl, currentVerdict);
      });
      headingEl.setAttribute('tabindex', '-1');
      headingEl.focus();
    }
  }

  configureSafeHome();
  goBackBtn.addEventListener('click', goBackSafely);

  setTimeout(function () {
    renderResult(
      result.detectedCompanyHint
        ? { liveStatus: 'checking', liveMessage: 'Checking official company website and contacts...' }
        : null
    );

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage(
        {
          type: 'VERIFY_COMPANY_REMOTE',
          url: targetUrl,
          companyHint: result.detectedCompanyHint || '',
        },
        function (resp) {
          if (chrome.runtime.lastError || !resp || !resp.data) {
            renderResult(null);
            return;
          }
          renderResult(resp.data);
        }
      );
    }
  }, 200);
})();
