(function () {
  'use strict';

  var toggleBtn = document.getElementById('toggle-guard');
  var tabVerdict = document.getElementById('tab-verdict');
  var tabUrl = document.getElementById('tab-url');
  var tabRealBox = document.getElementById('tab-real-box');
  var tabRealUrl = document.getElementById('tab-real-url');
  var companyHintInput = document.getElementById('company-hint');
  var manualInput = document.getElementById('manual-url');
  var checkBtn = document.getElementById('check-btn');
  var manualResult = document.getElementById('manual-result');
  var blockedCountEl = document.getElementById('blocked-count');
  var verifiedCountEl = document.getElementById('verified-count');

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateToggleUI(enabled) {
    if (enabled) {
      toggleBtn.textContent = 'Protection On';
      toggleBtn.classList.remove('off');
    } else {
      toggleBtn.textContent = 'Paused';
      toggleBtn.classList.add('off');
    }
  }

  function formatContactsHtml(res, remote) {
    var org =
      (remote && remote.companyName) ||
      (res.matchedOfficial && res.matchedOfficial.organization) ||
      res.detectedCompanyHint;
    var officialUrl =
      (remote && (remote.careersUrl || remote.officialWebsite)) ||
      (res.matchedOfficial && (res.matchedOfficial.careersUrl || res.matchedOfficial.officialUrl)) ||
      res.suggestedRealLink;
    var phones =
      remote && Array.isArray(remote.phones) && remote.phones.length
        ? remote.phones
        : res.matchedOfficial && res.matchedOfficial.contacts
          ? res.matchedOfficial.contacts.phones || []
          : [];
    var emails =
      remote && Array.isArray(remote.emails) && remote.emails.length
        ? remote.emails
        : res.matchedOfficial && res.matchedOfficial.contacts
          ? res.matchedOfficial.contacts.emails || []
          : [];

    var parts = [];
    if (org) {
      parts.push('<strong>Official Company:</strong> ' + escapeHtml(org));
    }
    if (officialUrl) {
      parts.push('<strong>Official Site:</strong><br/><code>' + escapeHtml(officialUrl) + '</code>');
    }
    if (phones.length) {
      parts.push('<strong>Official Phone:</strong> ' + escapeHtml(phones.join(', ')));
    }
    if (emails.length) {
      parts.push('<strong>Official Email:</strong> ' + escapeHtml(emails.join(', ')));
    }
    if (remote && remote.liveStatus === 'checking') {
      parts.push('<em>Checking live official website &amp; contacts...</em>');
    }
    return parts.join('<br/>');
  }

  function renderManualInspection(raw, companyHint) {
    var res = window.TryFirstLinkGuard.inspectUrl(raw, companyHint);
    var renderWithRemote = function (remote) {
      var effectiveVerdict = (remote && remote.localVerdict) || res.verdict;
      manualResult.classList.remove('hidden', 'danger', 'safe');
      manualResult.classList.add(effectiveVerdict === 'safe' ? 'safe' : 'danger');
      var contactsBlock = formatContactsHtml(res, remote);
      manualResult.innerHTML =
        '<strong>' +
        escapeHtml(res.verdictLabel) +
        '</strong><br/>' +
        escapeHtml((remote && remote.liveMessage) || res.proceedMessage) +
        (contactsBlock ? '<br/><br/>' + contactsBlock : '');
    };

    renderWithRemote({ liveStatus: 'checking' });
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage(
        {
          type: 'VERIFY_COMPANY_REMOTE',
          url: raw,
          companyHint: companyHint || res.detectedCompanyHint || '',
        },
        function (resp) {
          if (chrome.runtime.lastError || !resp || !resp.data) {
            renderWithRemote(null);
            return;
          }
          renderWithRemote(resp.data);
        }
      );
    } else {
      renderWithRemote(null);
    }
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['tryfirstGuardEnabled', 'blockedCount', 'verifiedCount'], function (data) {
      var enabled = typeof data.tryfirstGuardEnabled === 'boolean' ? data.tryfirstGuardEnabled : true;
      updateToggleUI(enabled);
      blockedCountEl.textContent = String(data.blockedCount || 0);
      if (verifiedCountEl) verifiedCountEl.textContent = String(data.verifiedCount || 0);
    });

    toggleBtn.addEventListener('click', function () {
      chrome.storage.local.get(['tryfirstGuardEnabled'], function (data) {
        var current = typeof data.tryfirstGuardEnabled === 'boolean' ? data.tryfirstGuardEnabled : true;
        var next = !current;
        chrome.storage.local.set({ tryfirstGuardEnabled: next }, function () {
          updateToggleUI(next);
        });
      });
    });
  }

  if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var activeTab = tabs && tabs[0];
      var url = activeTab && activeTab.url ? activeTab.url : '';
      if (!url || url.indexOf('http') !== 0) {
        tabVerdict.textContent = 'Ready to inspect links on web pages';
        tabUrl.textContent = url || 'Browser internal page';
        return;
      }

      tabUrl.textContent = url;
      var res = window.TryFirstLinkGuard.inspectUrl(url);
      tabVerdict.textContent = res.verdictLabel;
      tabVerdict.classList.remove('safe', 'danger');
      tabVerdict.classList.add(res.verdict === 'safe' ? 'safe' : 'danger');
      if (res.verdict !== 'safe') {
        tabRealBox.classList.remove('hidden');
        tabRealUrl.textContent = res.suggestedRealLink;
      }
    });
  }

  checkBtn.addEventListener('click', function () {
    renderManualInspection(manualInput.value, companyHintInput ? companyHintInput.value : '');
  });
})();
