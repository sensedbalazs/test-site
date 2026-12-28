/* Senses 2027 · step 86, live since step 98: words built from dots.

   The method is step 03's mark.js: the word stays in the page as real text, the script draws
   the same letters into a hidden bitmap and puts one dot on every point of a staggered grid
   that falls inside a letter. A dot is large in the middle of a stroke and small at its edge.
   New here: the word is fitted to the width of its box (data-max caps the size in px), and a
   dot can be "in alarm": data-alarm="3" makes three small clusters of dots alarm red, the way
   the ESS matrix shows one fault in a field of grey.

   Without JavaScript, or before the fonts load, the word is plain solid text. */

(function () {
  var boxes = Array.prototype.slice.call(document.querySelectorAll('.dotted'));
  if (!boxes.length || !window.requestAnimationFrame) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  boxes.forEach(function (box) {
    var words = Array.prototype.slice.call(box.querySelectorAll('.word'));
    var word = words[0];
    var canvas = document.createElement('canvas');
    canvas.className = 'dots';
    canvas.setAttribute('aria-hidden', 'true');
    box.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var dots = [], pitch = 5, visible = true, raf = 0, last = '';
    var max = parseFloat(box.getAttribute('data-max')) || 1e4;
    var alarms = parseInt(box.getAttribute('data-alarm') || '0', 10);

    function fit() {                       /* each word (one per line) exactly as wide as its box */
      words.forEach(function (el) {
        el.style.fontSize = '100px';
        var w = el.getBoundingClientRect().width;
        var cs = getComputedStyle(box);   /* the width inside the page margins */
        var inner = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        el.style.fontSize = Math.min(max, 100 * inner / w) + 'px';
      });
    }

    function build() {
      if (!box.clientWidth) return;          /* hidden at this width */
      fit();
      var style = getComputedStyle(word);
      var size = Math.min.apply(null, words.map(function (el) { return parseFloat(getComputedStyle(el).fontSize); }));
      var area = box.getBoundingClientRect();
      var r = { top: words[0].getBoundingClientRect().top };
      var w = Math.ceil(area.width), h = Math.ceil(words[words.length - 1].getBoundingClientRect().bottom - r.top);
      var ink = style.getPropertyValue('--dot-ink') || getComputedStyle(box).color;
      var alarm = getComputedStyle(box).getPropertyValue('--alarm') || '#c81e10';

      var mask = document.createElement('canvas');
      mask.width = w; mask.height = h;
      var m = mask.getContext('2d', { willReadFrequently: true });
      m.textBaseline = 'alphabetic';
      words.forEach(function (el) {
        var s = getComputedStyle(el), er = el.getBoundingClientRect();
        m.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
        if ('letterSpacing' in m) m.letterSpacing = s.letterSpacing;
        /* the baseline: an empty inline-block sits on it */
        var probe = document.createElement('i');
        probe.style.cssText = 'display:inline-block;width:0;height:0;';
        el.appendChild(probe);
        var base = probe.getBoundingClientRect().bottom - r.top;
        el.removeChild(probe);
        m.fillText(el.textContent, er.left - area.left, base);
      });
      var px = m.getImageData(0, 0, w, h).data;
      function at(x, y) {
        x = Math.round(x); y = Math.round(y);
        if (x < 0 || y < 0 || x >= w || y >= h) return 0;
        return px[(y * w + x) * 4 + 3] / 255;
      }

      pitch = Math.max(2.6, Math.min(9, size / 30));
      var rowH = pitch * 0.866, near = [[0, 0]], wide = [];
      for (var k = 0; k < 6; k++) {
        var a = k * Math.PI / 3;
        near.push([Math.cos(a) * pitch * 0.42, Math.sin(a) * pitch * 0.42]);
        wide.push([Math.cos(a + 0.52) * pitch * 0.95, Math.sin(a + 0.52) * pitch * 0.95]);
        wide.push([Math.cos(a) * pitch * 1.7, Math.sin(a) * pitch * 1.7]);
      }
      dots = [];
      var row = 0, x, y, j;
      for (y = 0; y < h; y += rowH, row++) {
        for (x = (row % 2) * pitch / 2; x < w; x += pitch) {
          var hit = 0;
          for (j = 0; j < near.length; j++) hit = Math.max(hit, at(x + near[j][0], y + near[j][1]));
          if (hit < 0.5) continue;
          var sum = 0;
          for (j = 0; j < wide.length; j++) sum += at(x + wide[j][0], y + wide[j][1]);
          var t = sum / wide.length; t = t * t * (3 - 2 * t);
          dots.push({ x: x, y: y, r: pitch * (0.25 + 0.25 * t), red: false });
        }
      }
      /* the faults: a few small clusters, always at the same places (seeded, not random) */
      if (alarms && dots.length) {
        var seed = 7;
        function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
        for (var n = 0; n < alarms; n++) {
          var c = dots[Math.floor(rnd() * dots.length)];
          dots.forEach(function (d) {
            if (Math.hypot(d.x - c.x, d.y - c.y) < pitch * 1.6) d.red = true;
          });
        }
      }

      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      canvas.style.top = (r.top - area.top) + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      box.ink = ink.trim(); box.alarmInk = alarm.trim();
      box.classList.add('has-dots');
      draw(performance.now());
    }

    /* a slow swell along the diagonal, as in step 03; the red clusters blink very slowly */
    function draw(now) {
      var t = still ? 0 : now / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var wave = 2 * Math.PI / (pitch * 90);
      [false, true].forEach(function (red) {
        ctx.fillStyle = red ? box.alarmInk : box.ink;
        ctx.beginPath();
        dots.forEach(function (d) {
          if (d.red !== red) return;
          var s = 0.9 + 0.1 * Math.sin((d.x + d.y * 1.6) * wave - t * 0.7);
          if (red && !still) s *= 0.85 + 0.15 * Math.sin(t * 2.2);
          var rr = d.r * s;
          ctx.moveTo(d.x + rr, d.y);
          ctx.arc(d.x, d.y, rr, 0, 6.2832);
        });
        ctx.fill();
      });
    }

    function loop(now) { raf = 0; if (!visible || still) return; draw(now); raf = requestAnimationFrame(loop); }
    function start() { if (!raf && visible && !still) raf = requestAnimationFrame(loop); }
    function check() {
      var now = box.clientWidth + ':' + (document.fonts ? document.fonts.status : '');
      if (now === last) return;
      last = now; build();
    }

    function ready() {
      check(); start();
      [300, 1000, 2500].forEach(function (ms) { setTimeout(check, ms); });
      var timer = 0;
      window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(check, 150); });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (e) { visible = e[0].isIntersecting; start(); }).observe(box);
      }
    }
    var s = getComputedStyle(word);
    if (document.fonts && document.fonts.load) {
      document.fonts.load(s.fontWeight + ' 100px ' + s.fontFamily, word.textContent)
        .then(function () { return document.fonts.ready; }).then(ready, ready);
    } else { window.addEventListener('load', ready); }
  });
})();
