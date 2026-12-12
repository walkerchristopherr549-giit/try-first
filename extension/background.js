importScripts('config.js', 'rules.js');

var guardEnabled = true;
var approvedByTab = new Map();
var APPROVAL_TTL_MS = 10 * 60 * 1000;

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

function getOriginKey(rawUrl) {
  try {
    return new URL(rawUrl).origin.toLowerCase();
  } catch (e) {
    return rawUrl;
  }
}

function isLocalAppUrl(rawUrl) {
  try {
    var u = new URL(rawUrl);
    var cfgBase = (globalThis.TRYFIRST_CONFIG && globalThis.TRYFIRST_CONFIG.apiBase) || '';
    if (cfgBase) {
      try {
        if (u.origin.toLowerCase() === new URL(cfgBase).origin.toLowerCase()) {
          return true;
        }
      } catch (err) {
        // ignore invalid config base
      }
    }
    return (
      u.hostname === 'localhost' ||
      u.hostname === '127.0.0.1' ||
      u.protocol === 'chrome-extension:' ||
      u.protocol === 'chrome:' ||
      u.protocol === 'edge:' ||
      u.protocol === 'about:'
    );
  } catch (e) {
    return true;
  }
}

function approveTabDestination(tabId, targetUrl) {
  if (!tabId || !targetUrl) return;
  var originKey = getOriginKey(targetUrl);
  var now = Date.now();
  var entry = approvedByTab.get(tabId) || {};
  entry[originKey] = now + APPROVAL_TTL_MS;
  approvedByTab.set(tabId, entry);

  if (chrome.storage && chrome.storage.session) {
    var sessionKey = 'approved_' + String(tabId);
    var payload = {};
    payload[sessionKey] = entry;
    chrome.storage.session.set(payload);
  }
}

function isTabDestinationApproved(tabId, targetUrl, callback) {
  var originKey = getOriginKey(targetUrl);
  var now = Date.now();
  var memEntry = approvedByTab.get(tabId);
  if (memEntry && memEntry[originKey] && memEntry[originKey] > now) {
    callback(true);
    return;
  }

  if (chrome.storage && chrome.storage.session) {
    var sessionKey = 'approved_' + String(tabId);
    chrome.storage.session.get([sessionKey], function (res) {
      var saved = res && res[sessionKey];
      if (saved && saved[originKey] && saved[originKey] > now) {
        approvedByTab.set(tabId, saved);
        callback(true);
      } else {
        callback(false);
      }
    });
    return;
  }

  callback(false);
}

// Intercept top-frame navigation BEFORE any 3rd-party page, Cloudflare check, or tracker loads
if (chrome.webNavigation && chrome.webNavigation.onBeforeNavigate) {
  chrome.webNavigation.onBeforeNavigate.addListener(function (details) {
    if (!guardEnabled || details.frameId !== 0) return;
    if (!details.url || details.url.indexOf('http') !== 0) return;
    if (isLocalAppUrl(details.url)) return;

    isTabDestinationApproved(details.tabId, details.url, function (approved) {
      if (approved) return;

      var verifyPage =
        chrome.runtime.getURL('verify.html') + '?target=' + encodeURIComponent(details.url);
      chrome.tabs.update(details.tabId, { url: verifyPage });
    });
  });
}

chrome.tabs.onRemoved.addListener(function (tabId) {
  approvedByTab.delete(tabId);
  if (chrome.storage && chrome.storage.session) {
    chrome.storage.session.remove('approved_' + String(tabId));
  }
});

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg) return;

  if (msg.type === 'VERIFY_COMPANY_REMOTE') {
    var apiBase = (globalThis.TRYFIRST_CONFIG && globalThis.TRYFIRST_CONFIG.apiBase) || '';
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
    var tabId = msg.tabId || (sender && sender.tab && sender.tab.id);
    if (tabId && msg.url) {
      approveTabDestination(tabId, msg.url);
      if (msg.verdict === 'safe') {
        chrome.storage.local.get(['verifiedCount'], function (data) {
          chrome.storage.local.set({ verifiedCount: (data.verifiedCount || 0) + 1 });
        });
        chrome.action.setBadgeBackgroundColor({ color: '#065F46', tabId: tabId });
        chrome.action.setBadgeText({ text: 'OK', tabId: tabId });
      }
    }
    if (sendResponse) sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'LINK_BLOCKED') {
    chrome.storage.local.get(['blockedCount', 'recentBlocks'], function (data) {
      var nextCount = (data.blockedCount || 0) + 1;
      var recent = Array.isArray(data.recentBlocks) ? data.recentBlocks : [];
      recent.unshift({
        url: msg.url,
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
      if (targetTabId) {
        chrome.action.setBadgeBackgroundColor({ color: '#E61E78', tabId: targetTabId });
        chrome.action.setBadgeText({ text: '!', tabId: targetTabId });
      }
    });
  }
});
