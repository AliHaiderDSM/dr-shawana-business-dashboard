(function () {
  var KEY = 'dsm.bootReloadAt';
  var GAP_MS = 30000;

  function isBuildAsset(target) {
    if (!target || (target.tagName !== 'SCRIPT' && target.tagName !== 'LINK')) return false;
    var url = target.src || target.href || '';
    return url.indexOf('/assets/') !== -1;
  }

  function reloadOnce() {
    try {
      var last = Number(window.sessionStorage.getItem(KEY) || 0);
      if (Date.now() - last < GAP_MS) return;
      window.sessionStorage.setItem(KEY, String(Date.now()));
    } catch (error) {
      return;
    }
    window.location.reload();
  }

  window.addEventListener(
    'error',
    function (event) {
      if (isBuildAsset(event.target)) reloadOnce();
    },
    true,
  );
})();
