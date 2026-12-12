(function () {
  'use strict';

  var HOST_ID = 'tryfirst-link-guard-overlay-host';
  var guardEnabled = true;
  var CORE = typeof window !== 'undefined' ? window.TryFirstGuardCore : null;
  var API_BASE =
    (typeof window !== 'undefined' && window.TRYFIRST_CONFIG && window.TRYFIRST_CONFIG.apiBase) || '';

  // The guard must not prompt on TryFirst's own warning, protected-link or
  // checker pages. Those pages perform their own check and would otherwise
  // create duplicate prompts.
  if (CORE && CORE.isTryFirstAppUrl(window.location.href, API_BASE)) {
    return;
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['tryfirstGuardEnabled'], function (data) {
      if (typeof data.tryfirstGuardEnabled === 'boolean') {
        guardEnabled = data.tryfirstGuardEnabled;
      }
    });
    chrome.storage.onChanged.addListener(function (changes) {
      if (changes.tryfirstGuardEnabled) {
        guardEnabled = Boolean(changes.tryfirstGuardEnabled.newValue);
      }
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function recordBlockedEvent(url, result) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({
          type: 'LINK_BLOCKED',
          url: url,
          verdict: result.verdict,
          headline: result.headline,
          realLink: result.suggestedRealLink,
        });
      }
    } catch (err) {
      // Ignore if extension context invalidated
    }
  }

  function approveAndGo(url, verdict, anchorEl) {
    var go = function () {
      removeOverlay();
      if (anchorEl) {
        anchorEl.setAttribute('data-tryfirst-bypass', '1');
      }
      window.location.href = url;
    };

    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage(
          { type: 'APPROVE_NAVIGATION', url: url, verdict: verdict },
          function (response) {
            if (chrome.runtime.lastError || !response || !response.ok) {
              removeOverlay();
              return;
            }
            go();
          }
        );
        return;
      }
    } catch (err) {
      // fallback
    }
    go();
  }

  function openVerifyTab(url) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'OPEN_VERIFY_TAB', url: url }, function () {
          void chrome.runtime.lastError;
        });
        return true;
      }
    } catch (err) {
      // fall through to no-op
    }
    return false;
  }

  function removeOverlay() {
    var existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();
  }

  function buildContactsMarkup(result, remote) {
    var companyName =
      (remote && remote.companyName) ||
      (result.matchedOfficial && result.matchedOfficial.organization) ||
      result.detectedCompanyHint;
    var officialUrl =
      (remote && (remote.careersUrl || remote.officialWebsite)) ||
      (result.matchedOfficial &&
        (result.matchedOfficial.careersUrl || result.matchedOfficial.officialUrl)) ||
      '';
    var phones =
      remote && Array.isArray(remote.phones) && remote.phones.length
        ? remote.phones
        : result.matchedOfficial && result.matchedOfficial.contacts
          ? result.matchedOfficial.contacts.phones || []
          : [];
    var emails =
      remote && Array.isArray(remote.emails) && remote.emails.length
        ? remote.emails
        : result.matchedOfficial && result.matchedOfficial.contacts
          ? result.matchedOfficial.contacts.emails || []
          : [];

    if (!companyName && !officialUrl && phones.length === 0 && emails.length === 0) {
      return '';
    }

    var statusText =
      remote && remote.liveStatus === 'verified'
        ? 'Live Website Checked'
        : remote && remote.liveStatus === 'checking'
          ? 'Checking Official Website...'
          : 'Registry Match';

    var phonesHtml = phones.length
      ? '<p class="tf-contact-row"><strong>Official Phone:</strong> ' +
        phones
          .map(function (p) {
            return (
              '<a class="tf-contact-link" href="tel:' +
              escapeHtml(p.replace(/\s+/g, '')) +
              '">' +
              escapeHtml(p) +
              '</a>'
            );
          })
          .join(' · ') +
        '</p>'
      : '';

    var emailsHtml = emails.length
      ? '<p class="tf-contact-row"><strong>Official Email:</strong> ' +
        emails
          .map(function (m) {
            return (
              '<a class="tf-contact-link" href="mailto:' +
              escapeHtml(m) +
              '">' +
              escapeHtml(m) +
              '</a>'
            );
          })
          .join(' · ') +
        '</p>'
      : '';

    var siteHtml = officialUrl
      ? '<p class="tf-contact-row"><strong>Official Site:</strong> <a class="tf-contact-link" href="' +
        escapeHtml(officialUrl) +
        '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(officialUrl) +
        '</a></p>'
      : '';

    var summaryLine =
      (remote && remote.liveMessage) ||
      (result.matchedOfficial && result.matchedOfficial.notes) ||
      'Verify directly with the company via their real website, phone, or email before applying.';

    return (
      '<div class="tf-company-box" id="tf-company-box">' +
      '  <div class="tf-company-head">' +
      '    <strong>' + escapeHtml(companyName ? companyName + ' · Verified Contacts' : 'Official Contacts') + '</strong>' +
      '    <span class="tf-company-status">' + escapeHtml(statusText) + '</span>' +
      '  </div>' +
      '  <p class="tf-company-msg">' + escapeHtml(summaryLine) + '</p>' +
      siteHtml +
      phonesHtml +
      emailsHtml +
      '</div>'
    );
  }

  function showPreSiteVerificationModal(tappedUrl, result, anchorEl) {
    removeOverlay();
    var host = document.createElement('div');
    host.id = HOST_ID;
    var shadow = host.attachShadow({ mode: 'open' });

    var isDanger = result.verdict === 'danger';
    var isSafe = result.verdict === 'safe';

    var checksHtml = (result.checks || [])
      .map(function (chk) {
        var badge = chk.status === 'pass' ? 'PASS' : chk.status === 'warn' ? 'WARN' : 'FAIL';
        var cls = chk.status === 'pass' ? 'pass' : chk.status === 'warn' ? 'warn' : 'fail';
        return (
          '<li class="tf-check ' + cls + '">' +
          '<span class="tf-badge">' + badge + '</span>' +
          '<div><strong>' + escapeHtml(chk.label) + '</strong><span>' + escapeHtml(chk.detail) + '</span></div>' +
          '</li>'
        );
      })
      .join('');

    var flagsHtml = (result.flags || [])
      .map(function (flag) {
        return (
          '<li class="tf-flag">' +
          '<strong>' + escapeHtml(flag.title) + '</strong>' +
          '<span>' + escapeHtml(flag.detail) + '</span>' +
          '</li>'
        );
      })
      .join('');

    var logoUrl =
      typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL
        ? chrome.runtime.getURL('icons/icon48.png')
        : '';

    var logoMarkup = logoUrl
      ? '<img src="' + escapeHtml(logoUrl) + '" alt="TryFirst" class="tf-brand-logo" />'
      : '';

    var officialNote = result.matchedOfficial
      ? '<p class="tf-note">' + escapeHtml(result.matchedOfficial.notes) + '</p>'
      : '<p class="tf-note">TryFirst inspected the address text only. It did not open the page or inspect forms, fees, scripts or trackers.</p>';

    var statusKickerClass = isSafe ? 'tf-kicker safe' : isDanger ? 'tf-kicker danger' : 'tf-kicker warn';
    var proceedVerdictBoxClass = isSafe ? 'tf-verdict safe' : isDanger ? 'tf-verdict danger' : 'tf-verdict warn';
    var proceedBadgeText = isSafe
      ? 'SAFE TO PROCEED'
      : isDanger
        ? 'NOT SAFE — DO NOT PROCEED'
        : 'CAUTION — VERIFY DOMAIN';

    var realTargetUrl =
      (result.matchedOfficial && (result.matchedOfficial.careersUrl || result.matchedOfficial.officialUrl)) ||
      result.suggestedRealLink;

    // A blocked (danger) result has no onward action. A caution result keeps a
    // deliberately secondary, explicitly labelled continuation for desktop
    // users who typed an unknown address themselves.
    var actionButtonsHtml = isSafe
      ? '<button type="button" class="tf-btn tf-btn-safe" id="tf-proceed-safe">Proceed to Site</button>' +
        '<button type="button" class="tf-btn tf-btn-ghost" id="tf-stay-safe">Stay Here</button>'
      : '<button type="button" class="tf-btn tf-btn-primary" id="tf-stay-safe">Go Back Safely</button>' +
        (!isDanger && result.matchedOfficial
          ? '<button type="button" class="tf-btn tf-btn-secondary" id="tf-open-real">Open Real Official Site</button>'
          : '') +
        (!isDanger
          ? '<button type="button" class="tf-btn tf-btn-ghost" id="tf-proceed-risk">Continue anyway (not recommended)</button>'
          : '');

    var initialContactsHtml = buildContactsMarkup(
      result,
      result.detectedCompanyHint
        ? { liveStatus: 'checking', liveMessage: 'Checking official company website and contacts...' }
        : null
    );

    shadow.innerHTML =
      '<style>' +
      ':host { all: initial; position: fixed; inset: 0; z-index: 2147483647; font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif; }' +
      '.tf-backdrop { position: fixed; inset: 0; background: rgba(8, 17, 38, 0.82); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; padding: 16px; }' +
      '.tf-card { background: #FFFFFF; color: #0D1B3E; border: 1px solid #DCE4F2; border-radius: 20px; max-width: 620px; width: 100%; max-height: 92vh; overflow-y: auto; padding: 24px; box-shadow: 0 24px 48px rgba(8,17,38,0.38); }' +
      '.tf-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }' +
      '.tf-brand-logo { width: 38px; height: 38px; object-fit: contain; flex-shrink: 0; margin-top: 2px; }' +
      '.tf-kicker { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 800; margin: 0 0 4px; text-transform: uppercase; letter-spacing: 0.04em; }' +
      '.tf-kicker.safe { color: #065F46; }' +
      '.tf-kicker.danger { color: #9E0B4E; }' +
      '.tf-kicker.warn { color: #00687C; }' +
      '.tf-title { font-size: 20px; font-weight: 800; margin: 0 0 6px; line-height: 1.25; }' +
      '.tf-summary { font-size: 13px; color: #42527A; margin: 0 0 14px; line-height: 1.5; }' +
      '.tf-verdict { border-radius: 12px; padding: 12px 14px; margin-bottom: 14px; border: 1px solid #DCE4F2; }' +
      '.tf-verdict.safe { background: #ECFDF5; border-color: rgba(6,95,70,0.35); color: #065F46; }' +
      '.tf-verdict.danger { background: #FDECF4; border-color: rgba(230,30,120,0.4); color: #9E0B4E; }' +
      '.tf-verdict.warn { background: #FFFBEB; border-color: rgba(180,83,9,0.35); color: #92400E; }' +
      '.tf-verdict strong { display: block; font-size: 13px; font-weight: 800; margin-bottom: 2px; }' +
      '.tf-verdict span { font-size: 12px; line-height: 1.4; }' +
      '.tf-checks { list-style: none; padding: 0; margin: 0 0 14px; display: grid; gap: 6px; }' +
      '.tf-check { display: flex; align-items: flex-start; gap: 10px; background: #F6F8FC; border: 1px solid #DCE4F2; border-radius: 10px; padding: 8px 10px; font-size: 12px; }' +
      '.tf-check strong { display: block; color: #0D1B3E; font-size: 12px; }' +
      '.tf-check span { color: #42527A; font-size: 11px; }' +
      '.tf-badge { flex-shrink: 0; font-size: 10px; font-weight: 800; padding: 3px 7px; border-radius: 6px; margin-top: 2px; }' +
      '.tf-check.pass .tf-badge { background: #ECFDF5; color: #065F46; border: 1px solid rgba(6,95,70,0.3); }' +
      '.tf-check.warn .tf-badge { background: #FFFBEB; color: #92400E; border: 1px solid rgba(180,83,9,0.3); }' +
      '.tf-check.fail .tf-badge { background: #FDECF4; color: #9E0B4E; border: 1px solid rgba(230,30,120,0.35); }' +
      '.tf-compare { display: grid; gap: 8px; margin-bottom: 12px; }' +
      '.tf-box { border-radius: 12px; padding: 10px 12px; font-size: 12px; border: 1px solid #DCE4F2; }' +
      '.tf-box.danger { background: #FDECF4; border-color: rgba(230,30,120,0.4); }' +
      '.tf-box.safe { background: #ECFDF5; border-color: rgba(6,95,70,0.35); }' +
      '.tf-box-label { font-weight: 800; margin: 0 0 4px; }' +
      '.tf-box.danger .tf-box-label { color: #9E0B4E; }' +
      '.tf-box.safe .tf-box-label { color: #065F46; }' +
      '.tf-url { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; word-break: break-all; margin: 0; line-height: 1.45; }' +
      '.tf-scheme-bad { color: #9E0B4E; font-weight: 800; text-decoration: underline; }' +
      '.tf-host-bad { background: rgba(230,30,120,0.16); color: #9E0B4E; font-weight: 800; padding: 1px 4px; border-radius: 4px; }' +
      '.tf-scheme-good { color: #065F46; font-weight: 800; }' +
      '.tf-host-good { background: rgba(6,95,70,0.14); color: #065F46; font-weight: 800; padding: 1px 4px; border-radius: 4px; }' +
      '.tf-company-box { background: #F6F8FC; border: 1px solid #DCE4F2; border-radius: 12px; padding: 10px 12px; margin-bottom: 12px; font-size: 12px; display: grid; gap: 5px; }' +
      '.tf-company-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }' +
      '.tf-company-status { font-size: 10px; font-weight: 800; color: #00687C; background: #E6F9FC; padding: 2px 7px; border-radius: 6px; text-transform: uppercase; }' +
      '.tf-company-msg { margin: 0; color: #42527A; line-height: 1.4; }' +
      '.tf-contact-row { margin: 0; color: #0D1B3E; line-height: 1.4; word-break: break-all; }' +
      '.tf-contact-link { color: #065F46; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; text-decoration: none; }' +
      '.tf-contact-link:hover { text-decoration: underline; }' +
      '.tf-flags { list-style: none; padding: 0; margin: 0 0 12px; display: grid; gap: 6px; }' +
      '.tf-flag { background: #F6F8FC; border: 1px solid #DCE4F2; border-radius: 10px; padding: 8px 10px; font-size: 12px; }' +
      '.tf-flag strong { display: block; color: #0D1B3E; margin-bottom: 2px; }' +
      '.tf-flag span { color: #42527A; line-height: 1.4; }' +
      '.tf-note { font-size: 12px; color: #00687C; background: #E6F9FC; border-radius: 10px; padding: 10px 12px; margin: 0 0 14px; line-height: 1.45; }' +
      '.tf-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }' +
      '.tf-btn { border: none; border-radius: 12px; min-height: 44px; padding: 10px 16px; font-size: 13px; font-weight: 700; cursor: pointer; font-family: inherit; }' +
      '.tf-btn-primary { background: #1652F0; color: #FFFFFF; }' +
      '.tf-btn-safe { background: #065F46; color: #FFFFFF; }' +
      '.tf-btn-secondary { background: #ECFDF5; color: #065F46; border: 1px solid rgba(6,95,70,0.35); }' +
      '.tf-btn-ghost { background: transparent; color: #42527A; border: 1px solid #DCE4F2; margin-left: auto; font-weight: 600; }' +
      '</style>' +
      '<div class="tf-backdrop" role="dialog" aria-modal="true" aria-labelledby="tf-guard-title">' +
      '  <div class="tf-card">' +
      '    <div class="tf-head">' +
      logoMarkup +
      '      <div>' +
      '        <p class="' + statusKickerClass + '">TryFirst Link Guard · Address Check</p>' +
      '        <h2 id="tf-guard-title" class="tf-title">' + escapeHtml(result.headline) + '</h2>' +
      '      </div>' +
      '    </div>' +
      '    <div class="' + proceedVerdictBoxClass + '">' +
      '      <strong>' + proceedBadgeText + '</strong>' +
      '      <span>' + escapeHtml(result.proceedMessage) + '</span>' +
      '    </div>' +
      '    <p class="tf-summary">' + escapeHtml(result.summary) + '</p>' +
      '    <ul class="tf-checks">' + checksHtml + '</ul>' +
      '    <div class="tf-compare">' +
      (!isSafe
        ? '<div class="tf-box danger">' +
          '  <p class="tf-box-label">Tapped Link (Flagged Before 3rd Parties Load)</p>' +
          '  <p class="tf-url"><span class="tf-scheme-bad">' + escapeHtml(result.anatomy.tapped.scheme) + '</span><span class="tf-host-bad">' + escapeHtml(result.anatomy.tapped.host) + '</span><span>' + escapeHtml(result.anatomy.tapped.path) + '</span></p>' +
          '</div>'
        : '') +
      '      <div class="tf-box safe">' +
      '        <p class="tf-box-label">' + (isSafe ? 'Verified Destination URL' : 'How the Real Official Link Should Look') + '</p>' +
      '        <p class="tf-url" id="tf-real-url-line"><span class="tf-scheme-good">' + escapeHtml(result.anatomy.real.scheme) + '</span><span class="tf-host-good">' + escapeHtml(result.anatomy.real.host) + '</span><span>' + escapeHtml(result.anatomy.real.path) + '</span></p>' +
      '      </div>' +
      '    </div>' +
      '    <div id="tf-contacts-mount">' + initialContactsHtml + '</div>' +
      (flagsHtml ? '<ul class="tf-flags">' + flagsHtml + '</ul>' : '') +
      officialNote +
      '    <div class="tf-actions">' +
      actionButtonsHtml +
      '    </div>' +
      '  </div>' +
      '</div>';

    (document.body || document.documentElement).appendChild(host);

    var stayBtn = shadow.getElementById('tf-stay-safe');
    if (stayBtn) stayBtn.addEventListener('click', removeOverlay);

    var safeProceedBtn = shadow.getElementById('tf-proceed-safe');
    if (safeProceedBtn) {
      safeProceedBtn.addEventListener('click', function () {
        approveAndGo(tappedUrl, 'safe', anchorEl);
      });
    }

    var previousFocus = document.activeElement;
    var onKeyDown = function (event) {
      if (event.key === 'Escape') {
        removeOverlay();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    var hostObserver = new MutationObserver(function () {
      if (!document.getElementById(HOST_ID)) {
        document.removeEventListener('keydown', onKeyDown, true);
        hostObserver.disconnect();
        if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
      }
    });
    hostObserver.observe(document.documentElement, { childList: true });

    var realBtn = shadow.getElementById('tf-open-real');
    if (realBtn) {
      realBtn.addEventListener('click', function () {
        approveAndGo(realTargetUrl, 'safe', null);
      });
    }

    var riskProceedBtn = shadow.getElementById('tf-proceed-risk');
    if (riskProceedBtn) {
      riskProceedBtn.addEventListener('click', function () {
        approveAndGo(tappedUrl, result.verdict, anchorEl);
      });
    }

    var focusTarget = safeProceedBtn || shadow.getElementById('tf-open-real') || stayBtn;
    if (focusTarget && typeof focusTarget.focus === 'function') {
      window.setTimeout(function () {
        focusTarget.focus();
      }, 0);
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage(
        {
          type: 'VERIFY_COMPANY_REMOTE',
          url: tappedUrl,
          companyHint: result.detectedCompanyHint || '',
        },
        function (resp) {
          if (chrome.runtime.lastError || !resp || !resp.data) return;
          var mount = shadow.getElementById('tf-contacts-mount');
          if (mount) {
            mount.innerHTML = buildContactsMarkup(result, resp.data);
          }
          if (resp.data.careersUrl || resp.data.officialWebsite) {
            realTargetUrl = resp.data.careersUrl || resp.data.officialWebsite;
            var realLine = shadow.getElementById('tf-real-url-line');
            if (realLine) {
              realLine.textContent = realTargetUrl;
            }
          }
        }
      );
    }
  }

  function isGoogleSearchPage() {
    try {
      var host = window.location.hostname.toLowerCase();
      var path = window.location.pathname;
      var isGoogle =
        host === 'www.google.com' ||
        host === 'google.com' ||
        /^www\.google\.[a-z.]+$/.test(host) ||
        /^google\.[a-z.]+$/.test(host);
      return isGoogle && (path === '/search' || path === '/url' || path === '/' || path === '/webhp');
    } catch (err) {
      return false;
    }
  }

  function handleGuardedActivation(event, anchor) {
    if (!guardEnabled || !window.TryFirstLinkGuard) return;
    if (anchor.getAttribute('data-tryfirst-bypass') === '1') return;
    if (anchor.hasAttribute('download')) return;
    // Don't flag Google search result links.
    if (isGoogleSearchPage()) return;

    var href = anchor.href;
    if (!href || href.indexOf('http') !== 0) return;
    if (CORE && CORE.isTryFirstAppUrl(href, API_BASE)) return;

    try {
      var destUrl = new URL(href);
      if (destUrl.origin === window.location.origin) return;
    } catch (e) {
      return;
    }

    var result = window.TryFirstLinkGuard.inspectUrl(href);
    // Real/safe links open normally with no warning.
    if (result.verdict === 'safe') return;

    // External link activations are stopped before the browser connects to the
    // destination when JavaScript receives the event in time.
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    var opensNewTab =
      event.button === 1 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      String(anchor.target || '').toLowerCase() === '_blank';

    if (opensNewTab) {
      if (openVerifyTab(href)) return;
    }

    if (result.verdict === 'danger' || result.verdict === 'caution') {
      recordBlockedEvent(href, result);
    }
    showPreSiteVerificationModal(href, result, anchor);
  }

  document.addEventListener(
    'click',
    function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      var anchor = target.closest('a[href]');
      if (!anchor) return;
      handleGuardedActivation(event, anchor);
    },
    true
  );

  document.addEventListener(
    'auxclick',
    function (event) {
      if (event.button !== 1) return;
      var target = event.target;
      if (!target || typeof target.closest !== 'function') return;
      var anchor = target.closest('a[href]');
      if (!anchor) return;
      handleGuardedActivation(event, anchor);
    },
    true
  );
})();
