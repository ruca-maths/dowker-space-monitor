(function () {
  const KEY = 'dowker_gas_api_url';
  const origFetch = window.fetch.bind(window);

  function getGasUrl() {
    const q = new URLSearchParams(location.search).get('api');
    if (q) {
      localStorage.setItem(KEY, q.trim());
      return q.trim();
    }
    return (localStorage.getItem(KEY) || (window.MONITOR_CONFIG && window.MONITOR_CONFIG.gasApiUrl) || '').trim();
  }

  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const gas = getGasUrl();
    if (!gas) return origFetch(input, init);
    const sep = gas.includes('?') ? '&' : '?';

    if (url === 'state.json' || url.startsWith('state.json?')) {
      return origFetch(gas + sep + 'action=state&_t=' + Date.now(), { redirect: 'follow' });
    }
    if (url.startsWith('files/')) {
      const rel = url.slice(6).split('/').map(decodeURIComponent).join('/');
      return origFetch(gas + sep + 'action=file&p=' + encodeURIComponent(rel) + '&_t=' + Date.now(), { redirect: 'follow' });
    }
    return origFetch(input, init);
  };

  window.addEventListener('DOMContentLoaded', function () {
    const btn = document.getElementById('btnGasCfg');
    if (btn) {
      btn.addEventListener('click', function () {
        const cur = getGasUrl();
        const next = prompt('Google Apps Script のウェブアプリ URL（https://script.google.com/macros/s/.../exec）を入力してください:', cur);
        if (next === null) return;
        const v = next.trim();
        if (v) localStorage.setItem(KEY, v);
        else localStorage.removeItem(KEY);
        location.reload();
      });
    }
    if (!getGasUrl()) {
      const live = document.getElementById('liveText');
      if (live) live.textContent = '右上の「API設定」から GAS URL を設定してください';
    }
  });
})();