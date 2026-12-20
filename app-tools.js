(function(){
  "use strict";

  var RT = window.RT;
  var $ = RT.$;
  var uid = RT.uid;
  var toast = RT.toast;

  // ---------- व्हिडिओ बनव ----------
  var videoState = { photos: [], photoUrls: [], songFile: null, busy: false, resultUrl: null, resultBlob: null, resultExt: 'mp4' };

  var vEls = {
    photoInput: $('photoInput'), photoCount: $('photoCount'), thumbs: $('thumbs'),
    videoText: $('videoText'), songInput: $('songInput'), songName: $('songName'),
    secPer: $('secPer'), makeVideoBtn: $('makeVideoBtn'), videoStatus: $('videoStatus'),
    stage: $('stage'), canvas: $('preview'), resultStage: $('resultStage'), result: $('result'),
    downloadBtn: $('downloadBtn')
  };

  vEls.photoInput.addEventListener('change', function(){
    videoState.photoUrls.forEach(function(u){ try { URL.revokeObjectURL(u); } catch(e){} });
    videoState.photoUrls = [];
    var files = Array.prototype.slice.call(vEls.photoInput.files || []).filter(function(f){
      return !f.type || f.type.indexOf('image/') === 0;
    }).slice(0, 30);
    videoState.photos = files;
    vEls.thumbs.innerHTML = '';
    files.forEach(function(f){
      var u = URL.createObjectURL(f);
      videoState.photoUrls.push(u);
      var img = document.createElement('img');
      img.src = u;
      img.alt = '';
      vEls.thumbs.appendChild(img);
    });
    vEls.photoCount.textContent = files.length + ' फोटो निवडले';
    if (vEls.photoInput.files && vEls.photoInput.files.length > files.length){
      toast('फक्त 30 फोटो वापरले जातील');
    }
  });

  vEls.songInput.addEventListener('change', function(){
    var f = vEls.songInput.files && vEls.songInput.files[0];
    videoState.songFile = (f && (!f.type || f.type.indexOf('audio/') === 0)) ? f : null;
    vEls.songName.textContent = videoState.songFile ? ('गाणं: ' + videoState.songFile.name) : 'गाणं निवडलेलं नाही';
  });

  function loadImage(url){
    return new Promise(function(resolve, reject){
      var img = new Image();
      img.onload = function(){ resolve(img); };
      img.onerror = function(){ reject(new Error('image')); };
      img.src = url;
    });
  }

  function drawCover(ctx, img, W, H, zoom){
    var iw = img.width || img.naturalWidth || W;
    var ih = img.height || img.naturalHeight || H;
    var scale = Math.max(W / iw, H / ih) * zoom;
    var dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  function wrapText(ctx, text, maxWidth){
    var lines = [];
    String(text).split(/\n/).forEach(function(raw){
      var words = raw.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return;
      var line = '';
      words.forEach(function(w){
        var test = line ? (line + ' ' + w) : w;
        if (line && ctx.measureText(test).width > maxWidth){
          lines.push(line); line = w;
        } else {
          line = test;
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  function drawFrame(ctx, W, H, img, localProgress, text, globalProgress){
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (img) drawCover(ctx, img, W, H, 1 + 0.06 * localProgress);
    var g = ctx.createLinearGradient(0, H * 0.55, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
    if (text && text.trim()){
      ctx.font = '700 52px system-ui, -apple-system, "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var lines = wrapText(ctx, text.trim(), W - 100).slice(0, 8);
      var lh = 66;
      var y = H - 130 - (lines.length - 1) * lh;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#ffffff';
      lines.forEach(function(ln){ ctx.fillText(ln, W / 2, y); y += lh; });
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(0, 0, W, 8);
    ctx.fillStyle = '#6c8cff';
    ctx.fillRect(0, 0, W * Math.min(1, globalProgress), 8);
  }

  function pickMime(withAudio){
    var list = withAudio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < list.length; i++){
      try { if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch(e){}
    }
    return '';
  }

  function setBusy(b){
    videoState.busy = b;
    vEls.makeVideoBtn.disabled = b;
    vEls.makeVideoBtn.textContent = b ? 'बनवत आहे…' : 'व्हिडिओ बनव';
  }

  function makeVideo(){
    if (videoState.busy) return;
    if (!videoState.photos.length){ toast('आधी फोटो निवडा'); return; }
    var supports = window.MediaRecorder && document.createElement('canvas').captureStream;
    if (!supports){
      vEls.videoStatus.textContent = 'या ब्राउझरमध्ये व्हिडिओ रेकॉर्डिंग चालत नाही. Chrome मध्ये उघडून पाहा.';
      return;
    }

    setBusy(true);
    vEls.videoStatus.textContent = 'फोटो तयार करत आहे…';
    vEls.resultStage.hidden = true;
    vEls.stage.hidden = false;

    var W = 720, H = 1280;
    var canvas = vEls.canvas;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');

    var perSec = Math.min(10, Math.max(1, parseFloat(vEls.secPer.value) || 3));
    var text = vEls.videoText.value || '';
    var photos = videoState.photos.slice();
    var imgs = [];
    var loadedUrls = [];
    var audioEl = null, audioCtx = null, audioUrl = null;
    var rec = null, stream = null;

    function cleanupAudio(){
      if (audioEl){ try { audioEl.pause(); } catch(e){} audioEl = null; }
      if (audioCtx){ try { audioCtx.close(); } catch(e){} audioCtx = null; }
      if (audioUrl){ try { URL.revokeObjectURL(audioUrl); } catch(e){} audioUrl = null; }
    }

    function fail(err){
      cleanupAudio();
      loadedUrls.forEach(function(u){ try { URL.revokeObjectURL(u); } catch(e){} });
      setBusy(false);
      var msg = (err && err.message === 'image') ? 'फोटो उघडता आला नाही.' : 'व्हिडिओ बनवता आला नाही. पुन्हा प्रयत्न करा.';
      vEls.videoStatus.textContent = msg;
    }

    (function loadAll(i){
      if (i >= photos.length) return start();
      vEls.videoStatus.textContent = 'फोटो तयार करत आहे… ' + (i + 1) + '/' + photos.length;
      var u = URL.createObjectURL(photos[i]);
      loadedUrls.push(u);
      loadImage(u).then(function(img){
        imgs.push(img);
        loadAll(i + 1);
      }).catch(fail);
    })(0);

    function start(){
      var totalMs = imgs.length * perSec * 1000;
      drawFrame(ctx, W, H, imgs[0], 0, text, 0);

      try {
        stream = canvas.captureStream(30);
      } catch(e){ fail(e); return; }

      var withAudio = false;
      if (videoState.songFile){
        try {
          audioUrl = URL.createObjectURL(videoState.songFile);
          audioEl = new Audio(audioUrl);
          audioEl.preload = 'auto';
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          if (audioCtx.state === 'suspended'){ try { audioCtx.resume(); } catch(e){} }
          var srcNode = audioCtx.createMediaElementSource(audioEl);
          var dest = audioCtx.createMediaStreamDestination();
          srcNode.connect(dest);
          srcNode.connect(audioCtx.destination);
          var at = dest.stream.getAudioTracks()[0];
          if (at){ stream.addTrack(at); withAudio = true; }
        } catch(e){
          cleanupAudio();
        }
      }

      var mime = pickMime(withAudio);
      try {
        rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : { videoBitsPerSecond: 2500000 });
      } catch(e){
        if (withAudio){
          cleanupAudio();
          withAudio = false;
          stream.getAudioTracks().forEach(function(t){ try { stream.removeTrack(t); } catch(e2){} });
          try {
            rec = new MediaRecorder(stream, { videoBitsPerSecond: 2500000 });
            mime = rec.mimeType || '';
          } catch(e3){ fail(e3); return; }
        } else {
          fail(e); return;
        }
      }

      var chunks = [];
      var stopped = new Promise(function(resolve){
        rec.onstop = function(){ resolve(); };
        rec.onerror = function(){ resolve(); };
      });
      rec.ondataavailable = function(ev){
        if (ev.data && ev.data.size) chunks.push(ev.data);
      };

      try { rec.start(500); } catch(e){ fail(e); return; }

      if (audioEl){
        try {
          var pr = audioEl.play();
          if (pr && pr.catch) pr.catch(function(){});
        } catch(e){}
      }

      var t0 = performance.now();
      var finished = false;
      var rafId = 0;
      var iv = 0;
      var lastPct = -1;

      var done = new Promise(function(resolve){
        function tick(){
          if (finished) return;
          var p = Math.min(1, (performance.now() - t0) / totalMs);
          var idx = Math.min(imgs.length - 1, Math.floor(p * imgs.length));
          var local = Math.min(1, p * imgs.length - idx);
          drawFrame(ctx, W, H, imgs[idx], local, text, p);
          var pct = Math.round(p * 100);
          if (pct !== lastPct && (pct % 5 === 0 || p >= 1)){
            lastPct = pct;
            vEls.videoStatus.textContent = 'व्हिडिओ तयार होतोय… ' + pct + '%';
          }
          if (p >= 1){
            finished = true;
            clearInterval(iv);
            try { cancelAnimationFrame(rafId); } catch(e){}
            resolve();
            return;
          }
        }
        function loop(){
          tick();
          if (!finished) rafId = requestAnimationFrame(loop);
        }
        rafId = requestAnimationFrame(loop);
        iv = setInterval(tick, 150);
      });

      done.then(function(){
        return new Promise(function(r){ setTimeout(r, 250); });
      }).then(function(){
        try { rec.stop(); } catch(e){}
        return stopped;
      }).then(function(){
        cleanupAudio();
        var outMime = (rec && rec.mimeType) || mime || 'video/webm';
        var blob = new Blob(chunks, { type: outMime });
        var ext = outMime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
        if (videoState.resultUrl){ try { URL.revokeObjectURL(videoState.resultUrl); } catch(e){} }
        videoState.resultBlob = blob;
        videoState.resultExt = ext;
        videoState.resultUrl = URL.createObjectURL(blob);
        vEls.result.src = videoState.resultUrl;
        vEls.resultStage.hidden = false;
        vEls.stage.hidden = true;
        vEls.videoStatus.textContent = 'तयार! वरच्या व्हिडिओत पाहा किंवा डाउनलोड करा.';
        loadedUrls.forEach(function(u){ try { URL.revokeObjectURL(u); } catch(e){} });
        setBusy(false);
      }).catch(fail);
    }
  }

  vEls.makeVideoBtn.addEventListener('click', makeVideo);

  vEls.downloadBtn.addEventListener('click', function(){
    if (!videoState.resultBlob) return;
    var filename = 'rt-agent-video-' + Date.now() + '.' + videoState.resultExt;
    RT.saveBlobFile(videoState.resultBlob, filename);
  });

  // ---------- ब्राउझर ----------
  var currentUrl = '';
  var frame = $('frame');
  var frameLoading = $('frameLoading');

  function normalizeUrl(input){
    var u = String(input || '').trim();
    if (!u) return '';
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u)) u = 'https://' + u;
    try {
      var parsed = new URL(u);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      return parsed.href;
    } catch(e){ return ''; }
  }

  function openInFrame(){
    var url = normalizeUrl($('urlInput').value);
    if (!url){ toast('बरोबर पत्ता लिहा (उदा. example.com)'); return; }
    currentUrl = url;
    frameLoading.hidden = false;
    frameLoading.textContent = 'उघडत आहे…';
    frame.src = url;
  }

  $('openUrlBtn').addEventListener('click', openInFrame);
  $('urlInput').addEventListener('keydown', function(ev){
    if (ev.key === 'Enter'){ ev.preventDefault(); openInFrame(); }
  });
  frame.addEventListener('load', function(){
    if (frame.src && frame.src !== 'about:blank'){
      frameLoading.hidden = true;
    }
  });
  $('openExternalBtn').addEventListener('click', function(){
    var url = currentUrl || normalizeUrl($('urlInput').value);
    if (!url){ toast('आधी पत्ता लिहा'); return; }
    if (window.RtAgent && typeof window.RtAgent.openExternal === 'function'){
      try { window.RtAgent.openExternal(url); return; } catch(e){}
    }
    window.open(url, '_blank', 'noopener');
  });

  RT.openBrowser = function(url){
    $('urlInput').value = url;
    RT.showTab('browser');
    openInFrame();
  };

  // ---------- डेटा: निर्यात / आयात / काढणं ----------
  $('exportChatBtn').addEventListener('click', function(){
    var chat = RT.getChat();
    if (!chat.length){ toast('चॅट रिकामी आहे'); return; }
    var lines = chat.map(function(m){
      var who = m.role === 'user' ? 'तुम्ही' : 'RT Agent';
      var d = m.ts ? new Date(m.ts).toLocaleString() : '';
      return '[' + who + (d ? ' • ' + d : '') + ']\n' + m.text;
    });
    var blob = new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    RT.saveBlobFile(blob, 'rt-agent-chat-' + Date.now() + '.txt');
  });

  $('exportQaBtn').addEventListener('click', function(){
    var qaList = RT.getQA();
    if (!qaList.length){ toast('प्रश्न-उत्तरं रिकामी आहेत'); return; }
    var blob = new Blob([JSON.stringify(qaList, null, 2)], { type: 'application/json' });
    RT.saveBlobFile(blob, 'rt-agent-qa-' + Date.now() + '.json');
  });

  $('importQaBtn').addEventListener('click', function(){ $('importQaFile').click(); });

  $('importQaFile').addEventListener('change', function(){
    var f = $('importQaFile').files && $('importQaFile').files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function(){
      try {
        var arr = JSON.parse(String(fr.result || '[]'));
        if (!Array.isArray(arr)) throw new Error('bad');
        var qaList = RT.getQA();
        var added = 0, updated = 0;
        arr.forEach(function(it){
          if (!it || typeof it.q !== 'string' || typeof it.a !== 'string') return;
          var q = it.q.trim(), a = it.a.trim();
          if (!q || !a) return;
          var nq = RT.norm(q);
          var ex = null;
          for (var i = 0; i < qaList.length; i++){ if (RT.norm(qaList[i].q) === nq){ ex = qaList[i]; break; } }
          if (ex){ ex.a = a; updated++; }
          else { qaList.push({ id: uid(), q: q, a: a }); added++; }
        });
        RT.saveQA(); RT.renderQA();
        toast('आयात झालं (' + added + ' नवीन, ' + updated + ' बदलले)');
      } catch(e){ toast('फाइल वाचता आली नाही (JSON हवी)'); }
      $('importQaFile').value = '';
    };
    fr.readAsText(f);
  });

  $('clearChatBtn').addEventListener('click', function(){
    if (!window.confirm('चॅटचा सगळा इतिहास काढायचा?')) return;
    RT.clearChat();
    toast('चॅट इतिहास काढला');
  });

  $('resetSettingsBtn').addEventListener('click', function(){
    if (!window.confirm('सेटिंग्ज पहिल्यासारख्या करायच्या? (API की आणि प्रश्न-उत्तरं तशीच राहतील)')) return;
    RT.resetSettings();
    toast('सेटिंग्ज रीसेट झाल्या');
  });

  $('clearAllBtn').addEventListener('click', function(){
    if (!window.confirm('सगळा डेटा काढायचा? चॅट, प्रश्न-उत्तरं, API की आणि सेटिंग्ज सगळं जाईल.')) return;
    RT.clearAllData();
    toast('सगळा डेटा काढला');
  });

  // ---------- सुरुवात ----------
  RT.init();
})();
