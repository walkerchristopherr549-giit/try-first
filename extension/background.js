if (typeof importScripts === 'function') {
  // Chrome MV3 service worker. The Firefox build injects these as background
  // scripts instead, so importScripts is not available there.
  importScripts('config.js', 'guard-core.js', 'rules.js');
}

var guardEnabled = true;
var approvedByTab = new Map();
var APPROVAL_TTL_MS = 90 * 1000;
var CORE = globalThis.TryFirstGuardCore;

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

chrome.runtime.onInstalled.addListener(function () {
  chrome.storage.local.get(
    ['tryfirstGuardEnabled', 'blockedCount', 'verifiedCount', 'recentBlocks'],
    function (data) {
      if (typeof data.tryfirstGuardEnabled !== 'boolean') {
        chrome.storage.local.set({ tryfirstGuardEnabled: true });
      }
      if (typeof data.blockedCount !== 'number') {
        chrome.storage.local.set({ blockedCount: 0 });
      }
      if (typeof data.verifiedCount !== 'number') {
        chrome.storage.local.set({ verifiedCount: 0 });
      }
      if (!Array.isArray(data.recentBlocks)) {
        chrome.storage.local.set({ recentBlocks: [] });
      }
    }
  );
});

function getApiBase() {
  return (globalThis.TRYFIRST_CONFIG && globalThis.TRYFIRST_CONFIG.apiBase) || '';
}

function isLocalAppUrl(rawUrl) {
  if (!rawUrl) return true;
  if (rawUrl.indexOf('chrome-extension:') === 0) return true;
  if (rawUrl.indexOf('moz-extension:') === 0) return true;
  if (rawUrl.indexOf('chrome:') === 0) return true;
  if (rawUrl.indexOf('about:') === 0) return true;
  if (rawUrl.indexOf('edge:') === 0) return true;
  return CORE.isTryFirstAppUrl(rawUrl, getApiBase());
}

function verifyPageUrl(targetUrl, mode) {
  var query =
    chrome.runtime.getURL('verify.html') +
    '?target=' +
    encodeURIComponent(targetUrl) +
    (mode ? '&mode=' + encodeURIComponent(mode) : '');
  return query;
}

function sessionKey(tabId) {
  return 'approved_' + String(tabId);
}

function writeSessionApprovals(tabId, collection) {
  if (!chrome.storage || !chrome.storage.session) return;
  var payload = {};
  payload[sessionKey(tabId)] = collection || {};
  chrome.storage.session.set(payload);
}

function updateMemoryApprovals(tabId, collection) {
  if (collection && Object.keys(collection).length > 0) {
    approvedByTab.set(tabId, collection);
  } else {
    approvedByTab.delete(tabId);
  }
}

function approveTabDestination(tabId, targetUrl) {
  if (!tabId || !targetUrl) return false;
  var approval = CORE.createApproval(targetUrl, Date.now(), APPROVAL_TTL_MS);
  if (!approval) return false;

  var collection = approvedByTab.get(tabId) || {};
  collection[approval.url] = approval;
  approvedByTab.set(tabId, collection);
  writeSessionApprovals(tabId, collection);
  return true;
}

function isTabDestinationApproved(tabId, targetUrl, callback) {
  var now = Date.now();
  var memory = approvedByTab.get(tabId);
  var memoryResult = CORE.takeApproval(memory, targetUrl, now);
  if (memoryResult.approved) {
    updateMemoryApprovals(tabId, memoryResult.next);
    writeSessionApprovals(tabId, memoryResult.next);
    callback(true);
    return;
  }
  if (memory) {
    updateMemoryApprovals(tabId, memoryResult.next);
  }

  if (!chrome.storage || !chrome.storage.session) {
    callback(false);
    return;
  }

  var key = sessionKey(tabId);
  chrome.storage.session.get([key], function (res) {
    if (chrome.runtime.lastError) {
      callback(false);
      return;
    }
    var saved = (res && res[key]) || {};
    var result = CORE.takeApproval(saved, targetUrl, now);
    if (result.approved || Object.keys(saved).length !== Object.keys(result.next).length) {
      writeSessionApprovals(tabId, result.next);
    }
    if (result.approved) {
      var merged = approvedByTab.get(tabId) || {};
      Object.keys(result.next).forEach(function (entryKey) {
        merged[entryKey] = result.next[entryKey];
      });
      updateMemoryApprovals(tabId, merged);
    }
    callback(result.approved);
  });
}

function setTabBadge(tabId, text, color) {
  if (!tabId || !chrome.action) return;
  chrome.action.setBadgeBackgroundColor({ color: color, tabId: tabId });
  chrome.action.setBadgeText({ text: text, tabId: tabId });
}

// Best-effort navigation gate. webNavigation.onBeforeNavigate can redirect the
// tab before the page replaces the current document, but it is not a network
// firewall: on some browser versions the destination request may already have
// started. Same-page link clicks are stopped earlier by content.js.
if (chrome.webNavigation && chrome.webNavigation.onBeforeNavigate) {
  chrome.webNavigation.onBeforeNavigate.addListener(function (details) {
    if (!guardEnabled || details.frameId !== 0) return;
    if (!details.url || details.url.indexOf('http') !== 0) return;
    if (isLocalAppUrl(details.url)) return;

    isTabDestinationApproved(details.tabId, details.url, function (approved) {
      if (approved) {
        setTabBadge(details.tabId, '', '#065F46');
        return;
      }

      // Real/safe links open normally with no warning page.
      var inspection = globalThis.TryFirstLinkGuard
        ? globalThis.TryFirstLinkGuard.inspectUrl(details.url)
        : null;
      if (inspection && inspection.verdict === 'safe') {
        setTabBadge(details.tabId, '', '#065F46');
        return;
      }

      setTabBadge(details.tabId, '?', '#B45309');
      chrome.tabs.update(
        details.tabId,
        { url: verifyPageUrl(details.url, 'navigation') },
        function () {
          void chrome.runtime.lastError;
        }
      );
    });
  });
}

chrome.tabs.onRemoved.addListener(function (tabId) {
  approvedByTab.delete(tabId);
  if (chrome.storage && chrome.storage.session) {
    chrome.storage.session.remove(sessionKey(tabId));
  }
});

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg) return;

  if (msg.type === 'VERIFY_COMPANY_REMOTE') {
    var apiBase = getApiBase();
    if (!apiBase) {
      sendResponse({ ok: false, liveStatus: 'offline', liveMessage: 'Offline local mode' });
      return false;
    }

    fetch(apiBase + '/api/extension/verify-company', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: msg.url,
        companyHint: msg.companyHint || '',
      }),
    })
      .then(function (resp) {
        return resp.json().then(function (data) {
          sendResponse({ ok: resp.ok, data: data });
        });
      })
      .catch(function (err) {
        sendResponse({
          ok: false,
          liveStatus: 'error',
          liveMessage: (err && err.message) || 'Network error while verifying official company site.',
        });
      });

    return true;
  }

  if (msg.type === 'APPROVE_NAVIGATION') {
    var normalized = CORE.normalizeNavigationUrl(msg.url);
    if (!normalized) {
      if (sendResponse) sendResponse({ ok: false, error: 'invalid_destination' });
      return true;
    }
    var senderTabId = sender && sender.tab && sender.tab.id;
    if (msg.tabId && senderTabId && Number(msg.tabId) !== Number(senderTabId)) {
      if (sendResponse) sendResponse({ ok: false, error: 'tab_mismatch' });
      return true;
    }
    var tabId = senderTabId || msg.tabId;
    if (!tabId) {
      if (sendResponse) sendResponse({ ok: false, error: 'missing_tab' });
      return true;
    }
    approveTabDestination(tabId, normalized);
    if (msg.verdict === 'safe') {
      chrome.storage.local.get(['verifiedCount'], function (data) {
        chrome.storage.local.set({ verifiedCount: (data.verifiedCount || 0) + 1 });
      });
      setTabBadge(tabId, 'OK', '#065F46');
    }
    if (sendResponse) sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'OPEN_VERIFY_TAB') {
    var target = CORE.normalizeNavigationUrl(msg.url);
    if (!target) {
      if (sendResponse) sendResponse({ ok: false, error: 'invalid_destination' });
      return true;
    }
    chrome.tabs.create({ url: verifyPageUrl(target, 'tab') }, function () {
      void chrome.runtime.lastError;
    });
    if (sendResponse) sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'GO_BACK_SAFELY') {
    var backTabId = (sender && sender.tab && sender.tab.id) || msg.tabId;
    if (!backTabId) {
      if (sendResponse) sendResponse({ ok: false });
      return true;
    }
    var fallbackUrl = chrome.runtime.getURL('landing.html');
    var goToLanding = function () {
      chrome.tabs.update(backTabId, { url: fallbackUrl }, function () {
        void chrome.runtime.lastError;
      });
    };
    if (chrome.tabs.goBack) {
      chrome.tabs.goBack(backTabId, function () {
        if (chrome.runtime.lastError) goToLanding();
      });
    } else {
      goToLanding();
    }
    if (sendResponse) sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'LINK_BLOCKED') {
    chrome.storage.local.get(['blockedCount', 'recentBlocks'], function (data) {
      var nextCount = (data.blockedCount || 0) + 1;
      var recent = Array.isArray(data.recentBlocks) ? data.recentBlocks : [];
      recent.unshift({
        host: CORE.safeHost(msg.url),
        headline: msg.headline,
        realLink: msg.realLink,
        time: Date.now(),
      });
      if (recent.length > 10) recent.length = 10;

      chrome.storage.local.set({
        blockedCount: nextCount,
        recentBlocks: recent,
      });

      var targetTabId = msg.tabId || (sender && sender.tab && sender.tab.id);
      setTabBadge(targetTabId, '!', '#E61E78');
    });
  }
});
