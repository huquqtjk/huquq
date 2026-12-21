// Start page of the web version: keeps a copy of the app for offline use and
// removes the loading picture when the first page is drawn.
(function () {
  var start = document.getElementById('start');
  window.addEventListener('flutter-first-frame', function () {
    start.classList.add('gone');
    setTimeout(function () { start.remove(); }, 400);
  });

  // Slow or broken connection on the first visit: say so instead of waiting.
  setTimeout(function () {
    var text = document.getElementById('start-text');
    if (text) {
      text.innerHTML = 'Бори аввал тақрибан 6 МБ боргирӣ мешавад. Агар дер кашад, интернетро санҷед ва ' +
        '<a href="">саҳифаро нав кунед</a>.';
    }
  }, 15000);

  // Asks the browser not to clear the grades when space runs low.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
