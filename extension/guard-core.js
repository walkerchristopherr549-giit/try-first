(function (root) {
  'use strict';

  /**
   * Small deterministic helpers shared by the extension background page and
   * the content script. They deliberately contain no browser APIs so they can
   * be tested in Node and audited independently from the navigation adapter.
   */

  var MAX_URL_LENGTH = 4096;
  var TRYFIRST_HOSTS = ['tryfirst.giitlearn.com'];

  function normalizeNavigationUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return '';
    var trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > MAX_URL_LENGTH) return '';
    try {
      var url = new URL(trimmed);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
      if (url.username || url.password) return '';
      // Fragments are never sent to the destination server and are not part of
      // the network destination. Everything else must match exactly.
      url.hash = '';
      return url.toString();
    } catch (err) {
      return '';
    }
  }

  function normalizedOrigin(apiBase) {
    if (typeof apiBase !== 'string' || !/^https?:\/\//i.test(apiBase)) return '';
    try {
      return new URL(apiBase).origin.toLowerCase();
    } catch (err) {
      return '';
    }
  }

  function isTryFirstHost(hostname) {
    var host = String(hostname || '').toLowerCase().replace(/\.$/, '');
    if (!host) return false;
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
    return TRYFIRST_HOSTS.indexOf(host) !== -1;
  }

  /**
   * True when the address belongs to the TryFirst app itself (including the
   * configured deployment origin). The guard must not wrap its own warning or
   * protected-link pages in a second prompt.
   */
  function isTryFirstAppUrl(rawUrl, apiBase) {
    if (typeof rawUrl !== 'string' || !rawUrl) return false;
    try {
      var url = new URL(rawUrl);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
      var configured = normalizedOrigin(apiBase);
      if (configured && url.origin.toLowerCase() === configured) return true;
      return isTryFirstHost(url.hostname);
    } catch (err) {
      return false;
    }
  }

  function isTryFirstProtectedPath(rawUrl, apiBase) {
    if (!isTryFirstAppUrl(rawUrl, apiBase)) return false;
    try {
      var pathname = new URL(rawUrl).pathname;
      return (
        pathname === '/check' ||
        pathname === '/admin' ||
        pathname.indexOf('/v/') === 0
      );
    } catch (err) {
      return false;
    }
  }

  function createApproval(rawUrl, nowMs, ttlMs) {
    var normalized = normalizeNavigationUrl(rawUrl);
    if (!normalized) return null;
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var ttl = typeof ttlMs === 'number' && ttlMs > 0 ? ttlMs : 60 * 1000;
    return { url: normalized, expiresAt: now + ttl };
  }

  function isApprovalValid(entry, rawUrl, nowMs) {
    var normalized = normalizeNavigationUrl(rawUrl);
    if (!entry || !normalized) return false;
    if (entry.url !== normalized) return false;
    var expiresAt = Number(entry.expiresAt);
    return Number.isFinite(expiresAt) && expiresAt > (typeof nowMs === 'number' ? nowMs : Date.now());
  }

  /**
   * Consume one exact URL from a per-tab approval collection.
   * Returns a new collection with expired entries and the used approval removed.
   */
  function takeApproval(collection, rawUrl, nowMs) {
    var normalized = normalizeNavigationUrl(rawUrl);
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var next = {};
    var approved = false;
    var source = collection && typeof collection === 'object' ? collection : {};

    Object.keys(source).forEach(function (key) {
      var entry = source[key];
      if (!entry || !entry.url || !Number.isFinite(Number(entry.expiresAt))) return;
      if (Number(entry.expiresAt) <= now) return;
      if (!approved && normalized && entry.url === normalized) {
        approved = true;
        return;
      }
      next[key] = entry;
    });

    return { approved: approved, next: next };
  }

  function safeHost(rawUrl) {
    try {
      return new URL(rawUrl).hostname.toLowerCase();
    } catch (err) {
      return '';
    }
  }

  root.TryFirstGuardCore = {
    normalizeNavigationUrl: normalizeNavigationUrl,
    isTryFirstAppUrl: isTryFirstAppUrl,
    isTryFirstProtectedPath: isTryFirstProtectedPath,
    createApproval: createApproval,
    isApprovalValid: isApprovalValid,
    takeApproval: takeApproval,
    safeHost: safeHost,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
