/* المهيب الشمالي - تحديث: رد فوري، دردشة تنفيذية، مايك بالضغط المستمر، إيقاف واضح */
(function () {
  'use strict';
  try {
    if (typeof go !== 'function' || typeof api !== 'function' || typeof status !== 'function' || typeof S === 'undefined') return;

    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

    // ---------- شكل الأزرار ----------
    var st = document.createElement('style');
    st.textContent = '#mic{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
      '.st .stopb{margin-inline-start:auto;background:var(--sf2);color:var(--tx);border-radius:14px;padding:6px 12px;font-size:13px}';
    document.head.appendChild(st);

    // ---------- الدردشة التنفيذية ----------
    T.exe = '⚡ التنفيذي';
    PH.exe = 'اطلب أي شيء: صوت، موال، حوار، صورة...';
    ET.exe = 'اكتب طلبك وأنا أنفذه فوراً';
    KI.exe = '⚡';
    var grid = document.querySelector('#sheet .g');
    if (grid) {
      var eb = document.createElement('button');
      eb.setAttribute('data-a', 'mkexe');
      eb.innerHTML = '<b>⚡</b>دردشة تنفيذية';
      eb.onclick = function () {
        document.querySelector('#sheet').classList.remove('o');
        newChat('exe'); save(); render(); $('#in').focus();
      };
      grid.appendChild(eb);
    }

    // ---------- زر الإيقاف بجانب حالة التنفيذ ----------
    status = function (txt) {
      var s = esc('div', 'st');
      var d = esc('div', 'dots');
      d.append(esc('i'), esc('i'), esc('i'));
      var b = esc('button', 'stopb', '⏹ إيقاف');
      b.onclick = function () { stop(); };
      s.append(d, esc('span', '', txt), b);
      $('#msgs').append(s);
      $('#msgs').scrollTop = 1e9;
      return s;
    };

    // ---------- إعادة المحاولة تلقائياً مرة واحدة عند عطل عابر ----------
    var _api = api;
    api = async function (p, b, sg) {
      for (var i = 0; i < 2; i++) {
        try {
          return await _api(p, b, sg);
        } catch (e) {
          if ((sg && sg.aborted) || i === 1 || /HTTP (400|401|403|404)/.test(String(e && e.message))) throw e;
          await sleep(800);
        }
      }
    };

    // ---------- حفظ آمن: لا يضيع كل شيء إذا امتلأ التخزين ----------
    function safeSave() {
      try {
        var copy = JSON.parse(JSON.stringify(S));
        copy.chats.forEach(function (c) {
          c.msgs.forEach(function (m) {
            if (m.aud && String(m.aud).indexOf('blob:') === 0) { delete m.aud; m.t = (m.t || '') + ' (المقطع كان كبيراً ولم يُحفظ، حمّله عند التوليد)'; }
          });
        });
        for (var n = 0; n < 200; n++) {
          try { localStorage.setItem(K, JSON.stringify(copy)); return; } catch (e) { /* امتلأ */ }
          var done = false;
          for (var ci = copy.chats.length - 1; ci >= 0 && !done; ci--) {
            var ms = copy.chats[ci].msgs;
            for (var mi = 0; mi < ms.length; mi++) {
              if (ms[mi].img || ms[mi].aud) { delete ms[mi].img; delete ms[mi].aud; done = true; break; }
            }
          }
          if (!done) return;
        }
      } catch (e) { /* ignore */ }
    }
    save = safeSave;
    window.addEventListener('pagehide', safeSave);
    document.addEventListener('visibilitychange', safeSave);

    // ---------- المايك: يسجل طالما إصبعك ضاغط، ولا يرسل أبداً ----------
    var mic = $('#mic');
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (mic && SR) {
      mic.onclick = null;
      var rec = null, holding = false, base = '', acc = '', sess = '';
      var show = function (t) {
        var inp = $('#in');
        inp.value = [base, acc, t].filter(Boolean).join(' ').trim();
        inp.style.height = 'auto';
        inp.style.height = inp.scrollHeight + 'px';
      };
      var startRec = function () {
        sess = '';
        rec = new SR();
        rec.lang = 'ar-SA';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = function (e) {
          var t = '';
          for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
          sess = t;
          show(t);
        };
        rec.onerror = function () { };
        rec.onend = function () {
          acc = [acc, sess].filter(Boolean).join(' ').trim();
          sess = '';
          if (holding) { try { startRec(); } catch (e) { /* ignore */ } }
        };
        rec.start();
      };
      mic.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (holding) return;
        holding = true; base = $('#in').value.trim(); acc = '';
        mic.classList.add('on');
        try { mic.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
        try { startRec(); } catch (x) { holding = false; mic.classList.remove('on'); }
      });
      var release = function () {
        if (!holding) return;
        holding = false;
        mic.classList.remove('on');
        try { rec && rec.stop(); } catch (x) { /* ignore */ }
      };
      mic.addEventListener('pointerup', release);
      mic.addEventListener('pointercancel', release);
      mic.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }

    // ---------- أدوات الصوت: تقطيع النص الطويل ودمج المقاطع ----------
    function split(t, max) {
      t = String(t).replace(/[ \t]+/g, ' ').trim();
      var out = [];
      while (t.length > max) {
        var cut = -1, ds = ['. ', '؟ ', '! ', '? ', '\n', '، ', ', ', '؛ ', ' '];
        for (var i = 0; i < ds.length; i++) {
          var p = t.lastIndexOf(ds[i], max);
          if (p > max * 0.4) { cut = p + ds[i].length; break; }
        }
        if (cut < 0) cut = max;
        out.push(t.slice(0, cut).trim());
        t = t.slice(cut).trim();
      }
      if (t) out.push(t);
      return out;
    }
    function readBuf(blob) {
      if (blob.arrayBuffer) return blob.arrayBuffer();
      return new Promise(function (res, rej) {
        var f = new FileReader();
        f.onload = function () { res(f.result); };
        f.onerror = rej;
        f.readAsArrayBuffer(blob);
      });
    }
    async function mergeWav(blobs) {
      var pcms = [], total = 0, gap = new Uint8Array(Math.floor(24000 * 0.35) * 2);
      for (var i = 0; i < blobs.length; i++) {
        var a = new Uint8Array(await readBuf(blobs[i])).subarray(44);
        pcms.push(a); total += a.length;
        if (i < blobs.length - 1) { pcms.push(gap); total += gap.length; }
      }
      var h = new ArrayBuffer(44), v = new DataView(h);
      var w = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + total, true); w(8, 'WAVEfmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 24000, true); v.setUint32(28, 48000, true);
      v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, total, true);
      return new Blob([h].concat(pcms), { type: 'audio/wav' });
    }

    // ---------- التنفيذ ----------
    var hasCmd = function (t) {
      return /(صمم|اعمل|سوي|ولد|ولّد|أنشئ|انشئ|اصنع|اعطني|عطني|ارسم|سجل|اقرأ|اقرا|انطق|غني|حول|جهز|بدي|أريد|اريد)/.test(t) &&
        /(صوتي|صوتية|صوتيه|صوت|مقطع|تسجيل|موال|رثاء|أغنية|اغنية|قصيدة|تعليق|حوار|صورة|صوره|لوغو|شعار|بوستر|تصميم|بنر|غلاف|بطاقة)/.test(t);
    };
    var setS = function (s, t) { var sp = s.querySelector('span'); if (sp) sp.textContent = t; };

    async function routeIt(txt, sig, s) {
      try {
        setS(s, 'جاري فهم الطلب...');
        var j = await (await api('route', { text: txt }, sig)).json();
        if (j && j.action) return j;
      } catch (e) { if (sig.aborted) throw e; }
      return { action: 'chat' };
    }

    async function manualAudioPlan(txt, sig) {
      var g = $('#gender').value;
      if (g === 'd') {
        var j = await (await api('chat', { messages: [{ role: 'user', content: 'اكتب حواراً قصيراً (6 أسطر كحد أقصى) بين مذيع وضيف بالعربية عن: ' + txt + '\nكل سطر يبدأ بـ Host: أو Guest: فقط، بدون أي شرح.' }], tier: 'quick' }, sig)).json();
        return { action: 'audio', spoken: j.text, dialog: true, written: true, gender: 'm' };
      }
      return { action: 'audio', spoken: txt, dialog: false, gender: g, voiceLabel: $('#voice').value };
    }

    async function doImage(c, plan, fl, sig, s, txt) {
      setS(s, 'جاري التوليد...');
      var imgs = await Promise.all(fl.filter(function (f) { return f.type.indexOf('image/') === 0; }).map(shr));
      var j = await (await api('image', { prompt: plan.image_prompt || txt, imgs: imgs }, sig)).json();
      if (!j.image) throw new Error('لم تصل صورة');
      c.msgs.push({ r: 'a', t: '', img: j.image });
    }

    async function doAudio(c, plan, sig, s) {
      var spoken = String(plan.spoken || '').trim();
      if (!spoken) throw new Error('ما وصلني نص لتحويله إلى صوت');
      var base = { gender: plan.gender === 'f' ? 'f' : 'm', voiceName: plan.voice, style: plan.style, voice: plan.voiceLabel };
      var blob;
      if (plan.dialog) {
        setS(s, 'جاري إنشاء الحوار...');
        blob = await (await api('tts', Object.assign({}, base, { text: spoken, dialog: 1 }), sig)).blob();
      } else {
        var parts = split(spoken, 650), out = new Array(parts.length), next = 0, done = 0, failed = false;
        setS(s, 'جاري إنشاء الصوت...');
        var worker = async function () {
          while (next < parts.length && !failed) {
            var i = next++;
            try {
              out[i] = await (await api('tts', Object.assign({}, base, { text: parts[i] }), sig)).blob();
            } catch (e) { failed = true; throw e; }
            done++;
            if (parts.length > 1) setS(s, 'جاري إنشاء الصوت (' + done + '/' + parts.length + ')...');
          }
        };
        await Promise.all([worker(), worker()]);
        blob = parts.length === 1 ? out[0] : await mergeWav(out);
      }
      var aud = blob.size < 1200000 ? await du(blob) : URL.createObjectURL(blob);
      c.msgs.push({ r: 'a', t: (plan.written || plan.dialog) ? spoken : '', aud: aud });
    }

    async function doChat(c, txt, fl, sig, s) {
      var tier = $('#model').value, mt = tier === 'team' ? 'complex' : tier;
      var extra = '', imgs = [];
      for (var i = 0; i < fl.length; i++) {
        var f = fl[i];
        if (f.type.indexOf('image/') === 0) imgs.push(await shr(f));
        else if (f.type.indexOf('text/') === 0 || /\.(txt|md|csv|json)$/i.test(f.name)) extra += '\n\n[ملف: ' + f.name + ']\n' + (await f.text()).slice(0, 8000);
      }
      var hist = c.msgs.filter(function (x) { return !x.e && x.t; }).slice(-20).map(function (x) { return { role: x.r === 'u' ? 'user' : 'assistant', content: x.t }; });
      if (!hist.length) hist.push({ role: 'user', content: txt });
      if (hist[0].role === 'user') hist[0].content = SYS + hist[0].content;
      hist[hist.length - 1].content += extra;
      if (tier === 'team') hist[hist.length - 1].content += '\n(فكّر بعمق كفريق خبراء متعدد التخصصات ثم قدّم خلاصة موحدة.)';
      setS(s, 'جاري التفكير...');
      var r = await fetch('/api/ai?k=chatstream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: hist, tier: mt, imgs: imgs }), signal: sig });
      if (!r.ok) {
        var d = ''; try { d = (await r.json()).error; } catch (e) { /* ignore */ }
        throw new Error(d || ('HTTP ' + r.status));
      }
      var m = { r: 'a', t: '' }, reader = r.body.getReader(), dec = new TextDecoder(), el = null, pend = false;
      var paint = function () { pend = false; if (el) { el.textContent = m.t; $('#msgs').scrollTop = 1e9; } };
      try {
        while (true) {
          var rd = await reader.read();
          if (rd.done) break;
          m.t += dec.decode(rd.value, { stream: true });
          if (!el) {
            s.remove(); c.msgs.push(m); render();
            var els = $('#msgs').querySelectorAll('.m'); el = els[els.length - 1];
          } else if (!pend) { pend = true; requestAnimationFrame(paint); }
        }
        m.t += dec.decode();
      } catch (e) { if (!sig.aborted) throw e; }
      if (!m.t.trim()) { if (sig.aborted) return; throw new Error('رد فارغ، حاول مرة ثانية'); }
      if (c.msgs.indexOf(m) < 0) c.msgs.push(m);
    }

    go = async function (retryText) {
      if (busy) return;
      var input = $('#in'), txt = (retryText || input.value).trim();
      if (!txt && !files.length) return;
      var c = cur() || newChat();
      input.value = ''; input.style.height = 'auto';
      if (!retryText) {
        c.msgs.push({ r: 'u', t: txt || '(مرفق)' });
        if (c.title === 'محادثة جديدة') c.title = txt.slice(0, 30) || 'محادثة';
      }
      var fl = files; files = []; chips(); save(); render();
      busy = true; ctl = new AbortController();
      var sig = ctl.signal, s = status('جاري التنفيذ...'), k = kind();
      try {
        if (k === 'vid') throw new Error('إنشاء الفيديو غير متاح حالياً.');
        var plan = { action: 'chat' };
        if (k === 'img') plan = { action: 'image', image_prompt: txt };
        else if (k === 'aud') plan = await manualAudioPlan(txt, sig);
        else if (k === 'exe' || hasCmd(txt)) plan = await routeIt(txt, sig, s);
        if (plan.action === 'image') await doImage(c, plan, fl, sig, s, txt);
        else if (plan.action === 'audio') await doAudio(c, plan, sig, s);
        else await doChat(c, txt, fl, sig, s);
      } catch (e) {
        if (!sig.aborted) c.msgs.push({ r: 'a', t: 'تعذر التنفيذ: ' + String(e && e.message).slice(0, 160), e: 1 });
      }
      busy = false; s.remove(); save(); render();
      var last = c.msgs[c.msgs.length - 1];
      if (last && last.e) {
        var rb = esc('button', 'chip', 'إعادة المحاولة');
        rb.style.margin = '0 14px';
        rb.onclick = function () { c.msgs.pop(); go(txt); };
        $('#msgs').append(rb);
      }
    };
  } catch (e) {
    try { console.error('patch.js', e); } catch (x) { /* ignore */ }
  }
})();
