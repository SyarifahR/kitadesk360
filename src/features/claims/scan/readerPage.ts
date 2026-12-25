export const READER_VERSION = '7.0.0';
const READER_HASH = 'sha384-2BQ3U3OdKOb0Uczxqr41I9UvZkzr4V9Hv8uSzMMZAlmhsFClvdZX5wi5fDCzG+tM';

export const READER_PAGE = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<script src="https://cdn.jsdelivr.net/npm/tesseract.js@${READER_VERSION}/dist/tesseract.min.js" integrity="${READER_HASH}" crossorigin="anonymous"></script>
</head>
<body>
<script>
  var starting = null;
  function send(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
  function getWorker() {
    if (!starting) {
      starting = Tesseract.createWorker('eng', 1, {
        logger: function (m) { send({ type: 'progress', status: m.status, progress: m.progress || 0 }); }
      });
      starting.catch(function () { starting = null; });
    }
    return starting;
  }
  window.readReceipt = function (id, base64) {
    getWorker()
      .then(function (worker) { return worker.recognize('data:image/jpeg;base64,' + base64); })
      .then(function (result) { send({ type: 'result', id: id, text: result.data.text || '' }); })
      .catch(function () { send({ type: 'error', id: id, online: navigator.onLine }); });
  };
  send({ type: typeof Tesseract === 'undefined' ? 'unavailable' : 'ready' });
</script>
</body>
</html>`;
