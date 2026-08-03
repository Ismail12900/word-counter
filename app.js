/* Word Counter — shared analyzer + PWA logic */
(function () {
  var input = document.getElementById('input');
  if (!input) return;

  var STOP = new Set(('a,an,and,are,as,at,be,been,but,by,can,could,did,do,does,for,from,had,has,have,he,her,here,hers,him,his,how,i,if,in,into,is,it,its,me,my,no,not,of,on,or,our,out,she,so,some,such,than,that,the,their,them,then,there,these,they,this,those,to,too,up,us,was,we,were,what,when,where,which,while,who,why,will,with,would,you,your').split(','));

  function set(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function fmt(n) { return n.toLocaleString('en-US'); }

  function minutes(words, wpm) {
    if (!words) return '0 min';
    var total = words / wpm;
    if (total < 1) return Math.max(1, Math.round(total * 60)) + ' sec';
    return Math.round(total) + ' min';
  }

  function analyze() {
    var text = input.value;
    var trimmed = text.trim();

    var words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    var sentences = trimmed
      ? trimmed.split(/[.!?…]+/).map(function (s) { return s.trim(); }).filter(Boolean)
      : [];
    var paragraphs = trimmed ? trimmed.split(/\n+/).filter(function (p) { return p.trim(); }) : [];

    set('words', fmt(words.length));
    set('chars', fmt(text.length));
    set('charsNs', fmt(text.replace(/\s/g, '').length));
    set('sentences', fmt(sentences.length));
    set('paragraphs', fmt(paragraphs.length));
    set('read', minutes(words.length, 238));
    set('speak', minutes(words.length, 140));
    set('avgSentence', sentences.length
      ? (words.length / sentences.length).toFixed(1)
      : '0');

    drawRhythm(sentences);
    drawKeywords(words);
  }

  function drawRhythm(sentences) {
    var box = document.getElementById('rhythm');
    var note = document.getElementById('rhythmNote');
    if (!box) return;
    box.innerHTML = '';

    if (!sentences.length) {
      if (note) note.textContent = 'Each bar is one sentence. Even bars mean a flat rhythm — mix short and long ones.';
      return;
    }

    var lengths = sentences.map(function (s) {
      return s.split(/\s+/).filter(Boolean).length;
    });
    var max = Math.max.apply(null, lengths);
    var avg = lengths.reduce(function (a, b) { return a + b; }, 0) / lengths.length;

    lengths.forEach(function (len, i) {
      var bar = document.createElement('div');
      bar.className = 'bar' + (len >= 25 ? ' long' : len < 10 ? ' short' : '');
      bar.style.height = Math.max(4, Math.round((len / max) * 68)) + 'px';
      bar.title = 'Sentence ' + (i + 1) + ': ' + len + ' words';
      box.appendChild(bar);
    });

    if (!note) return;
    var longOnes = lengths.filter(function (l) { return l >= 25; }).length;
    note.textContent = 'Average ' + avg.toFixed(1) + ' words per sentence, longest ' + max + '. ' +
      (longOnes ? longOnes + ' sentence' + (longOnes > 1 ? 's run' : ' runs') + ' past 25 words.'
                : 'No sentence runs past 25 words.');
  }

  function drawKeywords(words) {
    var list = document.getElementById('keywords');
    var empty = document.getElementById('kwEmpty');
    if (!list) return;
    list.innerHTML = '';

    var counts = {};
    var total = 0;
    words.forEach(function (raw) {
      var w = raw.toLowerCase().replace(/[^a-z0-9'-]/g, '');
      if (w.length < 3 || STOP.has(w)) return;
      counts[w] = (counts[w] || 0) + 1;
      total++;
    });

    var top = Object.keys(counts)
      .sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); })
      .slice(0, 5);

    if (!top.length) { if (empty) empty.hidden = false; return; }
    if (empty) empty.hidden = true;

    var best = counts[top[0]];
    top.forEach(function (word) {
      var li = document.createElement('li');
      var pct = ((counts[word] / total) * 100).toFixed(1);
      li.innerHTML =
        '<span>' + word + '</span>' +
        '<span class="pct">' + counts[word] + ' · ' + pct + '%</span>' +
        '<span class="track"><i class="fill" style="width:' + ((counts[word] / best) * 100) + '%"></i></span>';
      list.appendChild(li);
    });
  }

  input.addEventListener('input', analyze);

  var clearBtn = document.getElementById('clear');
  if (clearBtn) clearBtn.addEventListener('click', function () {
    input.value = '';
    analyze();
    input.focus();
  });

  var copyBtn = document.getElementById('copy');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var btn = this;
    if (!input.value) return;
    navigator.clipboard.writeText(input.value).then(function () {
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1400);
    });
  });

  var pasteBtn = document.getElementById('paste');
  if (pasteBtn) pasteBtn.addEventListener('click', function () {
    var btn = this;
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      btn.textContent = 'Use Ctrl+V';
      setTimeout(function () { btn.textContent = 'Paste'; }, 1600);
      return;
    }
    navigator.clipboard.readText().then(function (t) {
      input.value += t;
      analyze();
      input.focus();
    }).catch(function () {
      btn.textContent = 'Use Ctrl+V';
      setTimeout(function () { btn.textContent = 'Paste'; }, 1600);
    });
  });

  analyze();
})();

/* ---------- PWA: offline + install ---------- */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* offline mode unavailable */ });
    });
  }

  var bar = document.getElementById('installBar');
  var btn = document.getElementById('installBtn');
  var dismiss = document.getElementById('installDismiss');
  if (!bar || !btn) return;
  var deferred = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    bar.classList.add('show');
  });

  btn.addEventListener('click', function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function () {
      deferred = null;
      bar.classList.remove('show');
    });
  });

  if (dismiss) dismiss.addEventListener('click', function () {
    bar.classList.remove('show');
  });

  window.addEventListener('appinstalled', function () {
    bar.classList.remove('show');
  });
})();
