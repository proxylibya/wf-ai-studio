(function () {
  try {
    var stored = window.localStorage.getItem('wafar-theme');
    if (stored === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {
    // Ignore storage access failures
  }
})();
