(function () {
  'use strict';

  var home = document.getElementById('safe-home');
  var closeTab = document.getElementById('close-tab');
  var apiBase = (window.TRYFIRST_CONFIG && window.TRYFIRST_CONFIG.apiBase) || '';

  if (home && apiBase && /^https?:\/\//i.test(apiBase)) {
    home.href = apiBase.replace(/\/+$/, '') + '/check';
    home.classList.remove('hidden');
  }

  if (closeTab) {
    closeTab.addEventListener('click', function () {
      window.close();
      window.setTimeout(function () {
        closeTab.textContent = 'Close this tab from the browser toolbar';
      }, 200);
    });
  }
})();
