(function(){
  "use strict";

  var RT = window.RT = {};
  var $ = function(id){ return document.getElementById(id); };
  var uid = function(){ return Date.now() + '_' + Math.random().toString(36).slice(2, 8); };

  RT.$ = $;
  RT.uid = uid;

  // ---------- toast ----------
  var toastTimer = null;
  function toast(msg){
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2600);
  }
  RT.toast = toast;

  // ---------- tabs (bottom nav) ----------
  var TABS = ['chat', 'video', 'browser', 'settings'];
  var navButtons = $('bottomNav').querySelectorAll('button');
  function showTab(name){
    if (TABS.indexOf(name) < 0) name = 'chat';
    Array.prototype.forEach.call(navButtons, function(b){
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    TABS.forEach(function(t){ $('tab-' + t).hidden = (t !== name); });
    if (name === 'chat') setTimeout(scrollChatToBottom, 30);
  }
  RT.showTab = showTab;
  Array.prototype.forEach.call(navButtons, function(btn){
    btn.addEventListener('click', function(){ showTab(btn.getAttribute('data-tab')); });
  });

  // ---------- top bar, drawer, sheet ----------
  $('menuBtn').addEventListener('click', function(){ $('drawerOverlay').hidden = false; });
  $('drawerOverlay').addEventListener('click', function(ev){
    if (ev.target === $('drawerOverlay')) $('drawerOverlay').hidden = true;
    else if (ev.target.closest && ev.target.closest('button[data-nav]')){
      var tab = ev.target.closest('button[data-nav]').getAttribute('data-nav');
      $('drawerOverlay').hidden = true;
      showTab(tab);
    }
  });

  function openSheet(){ $('sheetOverlay').hidden = false; }
  function closeSheet(){ $('sheetOverlay').hidden = true; }
  $('plusBtn').addEventListener('click', openSheet);
  $('sheetOverlay').addEventListener('click', function(ev){
    var btn = ev.target.closest ? ev.target.closest('button[data-sheet]') : null;
    if (btn){
      var act = btn.getAttribute('data-sheet');
      closeSheet();
      if (act === 'newchat') newChat();
      else if (act === 'video' || act === 'browser') showTab(act);
      else if (act === 'qa'){ showTab('settings'); setTimeout(function(){ var el = $('qaNewQ'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, 60); }
      else if (act === 'settings') showTab('settings');
      return;
    }
    if (ev.target === $('sheetOverlay')) closeSheet();
  });

  $('profileBtn').addEventListener('click', function(){ showTab('settings'); });

  function newChat(){
    var hasUser = chat.some(function(m){ return m.role === 'user'; });
    if (hasUser && !window.confirm('नवीन चॅट सुरू करायची? सध्याची चॅट काढली जाईल.')) return;
    clearChat();
    showTab('chat');
    toast('नवीन चॅट');
  }
  $('newChatBtn').addEventListener('click', newChat);

  // ---------- सेटिंग्ज ----------
  var SETTINGS_KEY = 'rtagent_settings_v1';
  var DEFAULT_SETTINGS = {
    systemPrompt: 'तू RT Agent आहेस — रोहनचा मराठी AI सहाय्यक. उत्तरं मराठीत, सोप्या आणि मुद्देसूद शब्दांत दे.',
    language: 'mr',
    temperature: 0.7,
    maxTokens: 800,
    historyCount: 8,
    autoSpeak: false,
    speechRate: 1,
    theme: 'light',
    fontSize: 'normal'
  };
  var settings = {};

  function loadSettings(){
    settings = {};
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch(e){ saved = {}; }
    Object.keys(DEFAULT_SETTINGS).forEach(function(k){
      settings[k] = (saved[k] !== undefined && saved[k] !== null) ? saved[k] : DEFAULT_SETTINGS[k];
    });
    settings.temperature = Math.min(1, Math.max(0, Number(settings.temperature) || 0.7));
    settings.maxTokens = Math.min(4000, Math.max(50, Number(settings.maxTokens) || 800));
    settings.historyCount = Number(settings.historyCount) || 8;
    settings.speechRate = Math.min(2, Math.max(0.5, Number(settings.speechRate) || 1));
    settings.autoSpeak = !!settings.autoSpeak;
  }
  function saveSettings(){
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
    catch(e){ toast('सेटिंग्ज साठवता आल्या नाहीत'); }
  }
  RT.getSettings = function(){ return settings; };

  function applyTheme(){
    var t = settings.theme;
    if (t === 'system'){
      t = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0b1020' : '#f5f6fb');
  }
  function applyFont(){
    var map = { small: '14px', normal: '15px', large: '17px' };
    document.documentElement.style.setProperty('--msg-size', map[settings.fontSize] || '15px');
  }
  function fillSettingsForm(){
    $('setSystemPrompt').value = settings.systemPrompt;
    $('setLang').value = settings.language;
    $('setTemp').value = settings.temperature;
    $('tempVal').textContent = String(settings.temperature);
    $('setMaxTokens').value = settings.maxTokens;
    $('setHistory').value = String(settings.historyCount);
    $('setAutoSpeak').checked = !!settings.autoSpeak;
    $('setSpeechRate').value = settings.speechRate;
    $('rateVal').textContent = String(settings.speechRate);
    $('setTheme').value = settings.theme;
    $('setFontSize').value = settings.fontSize;
  }
  RT.fillSettingsForm = fillSettingsForm;
  RT.applyTheme = applyTheme;
  RT.applyFont = applyFont;

  $('setTemp').addEventListener('input', function(){ $('tempVal').textContent = $('setTemp').value; });
  $('setSpeechRate').addEventListener('input', function(){ $('rateVal').textContent = $('setSpeechRate').value; });
  $('saveChatSettingsBtn').addEventListener('click', function(){
    settings.systemPrompt = $('setSystemPrompt').value.trim() || DEFAULT_SETTINGS.systemPrompt;
    settings.language = $('setLang').value;
    settings.temperature = Math.min(1, Math.max(0, Number($('setTemp').value) || 0.7));
    settings.maxTokens = Math.min(4000, Math.max(50, Math.round(Number($('setMaxTokens').value) || 800)));
    settings.historyCount = Number($('setHistory').value) || 8;
    settings.autoSpeak = $('setAutoSpeak').checked;
    settings.speechRate = Math.min(2, Math.max(0.5, Number($('setSpeechRate').value) || 1));
    saveSettings();
    fillSettingsForm();
    toast('सेटिंग्ज जतन झाल्या');
  });
  $('setTheme').addEventListener('change', function(){
    settings.theme = $('setTheme').value; saveSettings(); applyTheme();
  });
  $('setFontSize').addEventListener('change', function(){
    settings.fontSize = $('setFontSize').value; saveSettings(); applyFont();
  });

  function resetSettings(){
    settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    saveSettings();
    fillSettingsForm();
    applyTheme();
    applyFont();
  }
  RT.resetSettings = resetSettings;

  // ---------- API की (localStorage) ----------
  var KEYS_STORAGE = 'rtagent_keys_v1';
  var MAX_KEYS = 10;
  var PRESETS = {
    openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    openrouter: { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
    groq: { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
    deepseek: { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    gemini: { label: 'Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
    mistral: { label: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
    together: { label: 'Together AI', baseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' }
  };
  var apiKeys = [];

  function loadKeys(){
    try {
      var arr = JSON.parse(localStorage.getItem(KEYS_STORAGE) || '[]');
      apiKeys = Array.isArray(arr) ? arr.filter(function(k){
        return k && typeof k.key === 'string' && typeof k.baseUrl === 'string' && typeof k.model === 'string';
      }).slice(0, MAX_KEYS) : [];
    } catch(e){ apiKeys = []; }
    return apiKeys;
  }
  function saveKeys(){
    try { localStorage.setItem(KEYS_STORAGE, JSON.stringify(apiKeys)); }
    catch(e){ toast('की साठवता आल्या नाहीत'); }
  }
  function maskKey(k){
    var s = String(k || '');
    if (s.length <= 10) return s ? '••••' + s.slice(-2) : '';
    return s.slice(0, 4) + '…' + s.slice(-4);
  }

  function renderKeys(){
    $('keyCount').textContent = apiKeys.length + ' / ' + MAX_KEYS + ' की';
    var box = $('keyList');
    box.innerHTML = '';
    if (!apiKeys.length){
      var d = document.createElement('div');
      d.className = 'empty';
      d.textContent = 'अजून एकही की जोडलेली नाही.';
      box.appendChild(d);
    }
    apiKeys.forEach(function(k, idx){
      var row = document.createElement('div');
      row.className = 'key-item';

      var top = document.createElement('div');
      top.className = 'kt';
      var name = document.createElement('div');
      name.className = 'kname';
      name.textContent = (k.label || 'API') + (idx === 0 ? '  (पहिली)' : '');
      var chkWrap = document.createElement('label');
      chkWrap.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);';
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = k.enabled !== false;
      chk.addEventListener('change', function(){
        k.enabled = chk.checked; saveKeys(); toast(k.enabled ? 'की चालू केली' : 'की बंद केली');
      });
      chkWrap.appendChild(chk);
      chkWrap.appendChild(document.createTextNode('चालू'));
      top.appendChild(name); top.appendChild(chkWrap);
      row.appendChild(top);

      var meta = document.createElement('div');
      meta.className = 'kmeta';
      meta.textContent = k.model + ' • ' + k.baseUrl + ' • ' + maskKey(k.key);
      row.appendChild(meta);

      var acts = document.createElement('div');
      acts.className = 'kacts';

      var up = document.createElement('button');
      up.type = 'button'; up.className = 'chip-btn'; up.textContent = 'वर';
      up.disabled = (idx === 0);
      up.addEventListener('click', function(){
        if (idx <= 0) return;
        var tmp = apiKeys[idx - 1]; apiKeys[idx - 1] = apiKeys[idx]; apiKeys[idx] = tmp;
        saveKeys(); renderKeys();
      });

      var down = document.createElement('button');
      down.type = 'button'; down.className = 'chip-btn'; down.textContent = 'खाली';
      down.disabled = (idx === apiKeys.length - 1);
      down.addEventListener('click', function(){
        if (idx >= apiKeys.length - 1) return;
        var tmp = apiKeys[idx + 1]; apiKeys[idx + 1] = apiKeys[idx]; apiKeys[idx] = tmp;
        saveKeys(); renderKeys();
      });

      var testBtn = document.createElement('button');
      testBtn.type = 'button'; testBtn.className = 'chip-btn'; testBtn.textContent = 'तपासा';

      var del = document.createElement('button');
      del.type = 'button'; del.className = 'chip-btn danger'; del.textContent = 'काढा';

      var st = document.createElement('span');
      st.className = 'key-status';

      testBtn.addEventListener('click', function(){ testKey(k, st, testBtn); });
      del.addEventListener('click', function(){
        apiKeys = apiKeys.filter(function(x){ return x.id !== k.id; });
        saveKeys(); renderKeys();
        toast('की काढली');
      });

      acts.appendChild(up); acts.appendChild(down); acts.appendChild(testBtn); acts.appendChild(del); acts.appendChild(st);
      row.appendChild(acts);
      box.appendChild(row);
    });
    refreshKeyBanner();
  }
  RT.renderKeys = renderKeys;

  function refreshKeyBanner(){
    var hasKey = apiKeys.some(function(k){ return k.enabled !== false && k.key && k.baseUrl && k.model; });
    $('noKeyBanner').hidden = hasKey;
  }

  function testKey(k, st, btn){
    st.textContent = 'तपासत आहे…';
    btn.disabled = true;
    var url = String(k.baseUrl || '').replace(/\/+$/, '') + '/chat/completions';
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + k.key },
      body: JSON.stringify({ model: k.model, messages: [{ role: 'user', content: 'hi' }], max_tokens: 5 })
    }).then(function(res){
      if (res.ok){ st.textContent = 'की चालते'; }
      else { st.textContent = 'की चालली नाही (' + res.status + ')'; }
    }).catch(function(){
      st.textContent = 'जोडणी झाली नाही';
    }).then(function(){ btn.disabled = false; });
  }

  $('keyPreset').addEventListener('change', function(){
    var p = PRESETS[$('keyPreset').value];
    if (!p) return;
    $('keyLabel').value = p.label;
    $('keyBaseUrl').value = p.baseUrl;
    $('keyModel').value = p.model;
  });

  $('keyAddBtn').addEventListener('click', function(){
    if (apiKeys.length >= MAX_KEYS){ toast('10 की पूर्ण झाल्या — आधी एक काढा'); return; }
    var label = $('keyLabel').value.trim();
    var baseUrl = $('keyBaseUrl').value.trim();
    var model = $('keyModel').value.trim();
    var key = $('keyValue').value.trim();
    if (!baseUrl){ toast('Base URL लिहा'); return; }
    if (!/^https?:\/\//i.test(baseUrl)){ toast('Base URL https:// ने सुरू व्हायला हवा'); return; }
    if (!model){ toast('Model लिहा'); return; }
    if (!key){ toast('API Key लिहा'); return; }
    apiKeys.push({ id: uid(), label: label || 'API', baseUrl: baseUrl.replace(/\/+$/, ''), model: model, key: key, enabled: true });
    saveKeys();
    $('keyValue').value = '';
    $('keyPreset').value = '';
    renderKeys();
    toast('की जोडली');
  });

  // ---------- प्रश्न-उत्तर संग्रह ----------
  var QA_KEY = 'rtagent_qa_v1';
  var qaList = [];

  function loadQA(){
    try {
      var raw = localStorage.getItem(QA_KEY);
      var data = raw ? JSON.parse(raw) : [];
      qaList = Array.isArray(data) ? data.filter(function(it){ return it && typeof it.q === 'string' && typeof it.a === 'string'; }) : [];
    } catch(e){ qaList = []; }
  }
  function saveQA(){
    try { localStorage.setItem(QA_KEY, JSON.stringify(qaList)); }
    catch(e){ toast('फोनमध्ये साठवता आलं नाही'); }
  }
  RT.saveQA = saveQA;
  RT.getQA = function(){ return qaList; };
  RT.setQA = function(arr){ qaList = Array.isArray(arr) ? arr : []; };

  function norm(s){
    return String(s || '').normalize('NFC').toLowerCase()
      .replace(/[।॥?!.,;:"'\u201c\u201d\u2018\u2019()\[\]{}<>\/\\|@#$%^&*_+=~`]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  RT.norm = norm;

  function findAnswer(query, list){
    var q = norm(query);
    if (!q) return null;
    var qw = q.split(' ');
    var best = null, bestScore = 0;
    for (var i = 0; i < list.length; i++){
      var item = list[i];
      var t = norm(item.q);
      if (!t) continue;
      var score = 0;
      if (t === q){
        score = 1000;
      } else if (t.indexOf(q) === 0 || q.indexOf(t) === 0){
        score = 800 - Math.abs(t.length - q.length);
      } else {
        var tw = t.split(' ');
        var used = {};
        var hit = 0;
        for (var a = 0; a < qw.length; a++){
          for (var b = 0; b < tw.length; b++){
            if (used[b]) continue;
            if (tw[b] === qw[a] || (qw[a].length >= 3 && (tw[b].indexOf(qw[a]) === 0 || qw[a].indexOf(tw[b]) === 0))){
              hit++; used[b] = true; break;
            }
          }
        }
        if (hit > 0){
          var precision = hit / qw.length;
          var recall = hit / tw.length;
          score = Math.round(500 * (0.6 * precision + 0.4 * recall));
        }
      }
      if (score > bestScore){ bestScore = score; best = item; }
    }
    return bestScore >= 150 ? best : null;
  }
  RT.findAnswer = findAnswer;

  function renderQA(){
    $('qaCount').textContent = 'एकूण ' + qaList.length;
    var box = $('qaList');
    box.innerHTML = '';
    if (!qaList.length){
      var d = document.createElement('div');
      d.className = 'empty';
      d.textContent = 'अजून काही साठवलेलं नाही.';
      box.appendChild(d);
      return;
    }
    qaList.slice().reverse().forEach(function(item){
      var row = document.createElement('div');
      row.className = 'qa-item';
      var txt = document.createElement('div');
      txt.className = 'txt';
      var qq = document.createElement('div');
      qq.className = 'qq';
      qq.textContent = item.q;
      var aa = document.createElement('div');
      aa.className = 'aa';
      aa.textContent = item.a;
      txt.appendChild(qq); txt.appendChild(aa);
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn danger small';
      del.textContent = 'काढा';
      del.addEventListener('click', function(){
        qaList = qaList.filter(function(it){ return it.id !== item.id; });
        saveQA(); renderQA();
      });
      row.appendChild(txt); row.appendChild(del);
      box.appendChild(row);
    });
  }
  RT.renderQA = renderQA;

  $('qaSaveBtn').addEventListener('click', function(){
    var q = $('qaNewQ').value.trim();
    var a = $('qaNewA').value.trim();
    if (!q){ toast('आधी प्रश्न लिहा'); return; }
    if (!a){ toast('आधी उत्तर लिहा'); return; }
    var nq = norm(q);
    var existing = null;
    for (var i = 0; i < qaList.length; i++){ if (norm(qaList[i].q) === nq){ existing = qaList[i]; break; } }
    if (existing){ existing.a = a; existing.q = q; }
    else { qaList.push({ id: uid(), q: q, a: a }); }
    saveQA();
    $('qaNewQ').value = '';
    $('qaNewA').value = '';
    renderQA();
    toast(existing ? 'उत्तर बदललं' : 'साठवलं');
  });

  // ---------- फाइल सेव्ह / कॉपी ----------
  function blobToBase64(blob){
    return new Promise(function(resolve, reject){
      var fr = new FileReader();
      fr.onloadend = function(){
        var s = String(fr.result || '');
        var i = s.indexOf(',');
        resolve(i >= 0 ? s.slice(i + 1) : '');
      };
      fr.onerror = function(){ reject(new Error('read')); };
      fr.readAsDataURL(blob);
    });
  }
  RT.blobToBase64 = blobToBase64;

  function saveBlobFile(blob, filename){
    if (window.RtAgent && typeof window.RtAgent.saveFile === 'function'){
      toast('फोनमध्ये सेव्ह करत आहे…');
      return blobToBase64(blob).then(function(b64){
        try { window.RtAgent.saveFile(b64, filename, blob.type || 'application/octet-stream'); }
        catch(e){ toast('सेव्ह करता आलं नाही'); }
      }).catch(function(){ toast('सेव्ह करता आलं नाही'); });
    }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(e){} }, 5000);
    toast('डाउनलोड सुरू झालं');
    return Promise.resolve();
  }
  RT.saveBlobFile = saveBlobFile;

  function fallbackCopy(text, done){
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); }
    catch(e){ toast('कॉपी करता आलं नाही'); }
    ta.remove();
  }

  function copyText(text, btn){
    function done(){
      toast('कॉपी झालं');
      if (btn){ btn.textContent = 'कॉपी झालं'; setTimeout(function(){ btn.textContent = 'कॉपी'; }, 1400); }
    }
    if (window.RtAgent && typeof window.RtAgent.copyText === 'function'){
      try { window.RtAgent.copyText(text); done(); return; } catch(e){}
    }
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(function(){ fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  // ---------- ऐक (speech) ----------
  var speakingMsgId = null;

  function speechLang(){
    if (settings.language === 'en') return { tts: 'en', web: 'en-IN' };
    if (settings.language === 'hi') return { tts: 'hi', web: 'hi-IN' };
    return { tts: 'mr', web: 'mr-IN' };
  }
  function refreshSpeakBtns(){
    var btns = document.querySelectorAll('[data-speak]');
    Array.prototype.forEach.call(btns, function(b){
      b.textContent = (b.getAttribute('data-speak') === speakingMsgId) ? 'थांबा' : 'ऐक';
    });
  }
  function stopSpeak(){
    if (speakingMsgId === null) return;
    speakingMsgId = null;
    if (window.RtAgent && typeof window.RtAgent.stopSpeaking === 'function'){
      try { window.RtAgent.stopSpeaking(); } catch(e){}
    }
    if ('speechSynthesis' in window){
      try { window.speechSynthesis.cancel(); } catch(e){}
    }
    refreshSpeakBtns();
  }
  function speakMsg(m){
    if (speakingMsgId === m.id){ stopSpeak(); return; }
    stopSpeak();
    speakingMsgId = m.id;
    refreshSpeakBtns();
    var L = speechLang();
    var rate = Math.min(2, Math.max(0.5, Number(settings.speechRate) || 1));
    if (window.RtAgent && typeof window.RtAgent.speak === 'function'){
      try { window.RtAgent.speak(m.text, L.tts, rate); return; } catch(e){}
    }
    if (!('speechSynthesis' in window)){
      speakingMsgId = null; refreshSpeakBtns();
      toast('या फोनमध्ये आवाजाची सुविधा नाही');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(m.text);
      u.lang = L.web;
      u.rate = rate;
      u.onend = function(){ if (speakingMsgId === m.id){ speakingMsgId = null; refreshSpeakBtns(); } };
      u.onerror = function(){ if (speakingMsgId === m.id){ speakingMsgId = null; refreshSpeakBtns(); } };
      window.speechSynthesis.speak(u);
    } catch(e){
      speakingMsgId = null; refreshSpeakBtns();
      toast('आवाज चालला नाही');
    }
  }

  // ---------- बोलून विचारा (mic) ----------
  var recognizing = false;
  var webRecognition = null;

  function setMicUi(on){
    recognizing = on;
    $('micBtn').classList.toggle('on', on);
  }
  RT.onSpeechResult = function(text){
    setMicUi(false);
    if (text && String(text).trim()){
      var input = $('chatInput');
      input.value = (input.value ? input.value + ' ' : '') + String(text).trim();
      input.style.height = 'auto';
      input.style.height = Math.min(120, input.scrollHeight) + 'px';
    } else {
      toast('आवाज ऐकला नाही');
    }
  };
  function stopMic(){
    setMicUi(false);
    if (window.RtAgent && typeof window.RtAgent.stopListening === 'function'){
      try { window.RtAgent.stopListening(); } catch(e){}
    }
    if (webRecognition){ try { webRecognition.stop(); } catch(e){} webRecognition = null; }
  }
  function startMic(){
    if (recognizing){ stopMic(); return; }
    if (window.RtAgent && typeof window.RtAgent.startListening === 'function'){
      var L = speechLang();
      try { setMicUi(true); window.RtAgent.startListening(L.tts); toast('बोला…'); }
      catch(e){ setMicUi(false); toast('मायक्रोफोन चालला नाही'); }
      return;
    }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR){ toast('या फोनमध्ये आवाज ऐकण्याची सुविधा नाही'); return; }
    try {
      var rec = new SR();
      webRecognition = rec;
      rec.lang = speechLang().web;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = function(ev){
        var t = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
        RT.onSpeechResult(t);
      };
      rec.onerror = function(){ setMicUi(false); webRecognition = null; toast('आवाज ऐकला नाही'); };
      rec.onend = function(){ setMicUi(false); webRecognition = null; };
      setMicUi(true);
      rec.start();
      toast('बोला…');
    } catch(e){
      setMicUi(false); webRecognition = null;
      toast('मायक्रोफोन चालला नाही');
    }
  }
  $('micBtn').addEventListener('click', startMic);

  // ---------- चॅट (होम) ----------
  var CHAT_KEY = 'rtagent_chat_v1';
  var chat = [];
  var sending = false;
  var thinkMode = false;
  var pendingAttach = null;

  function loadChat(){
    try {
      var arr = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]');
      chat = Array.isArray(arr) ? arr.filter(function(m){ return m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'; }) : [];
    } catch(e){ chat = []; }
  }
  function saveChat(){
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(chat.slice(-200))); } catch(e){}
  }
  function getChat(){ return chat; }
  RT.getChat = getChat;

  function scrollChatToBottom(){
    var last = $('chatMessages').lastElementChild;
    if (last && last.scrollIntoView) last.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }

  function messageEl(m){
    var wrap = document.createElement('div');
    wrap.className = 'msg ' + (m.role === 'user' ? 'user' : 'bot');
    var bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = m.text;
    if (m.image){
      var im = document.createElement('img');
      im.src = m.image;
      im.alt = '';
      bubble.appendChild(im);
    }
    wrap.appendChild(bubble);
    if (m.role === 'assistant'){
      if (m.source === 'qa'){
        var tag = document.createElement('div');
        tag.className = 'tag';
        tag.textContent = 'साठवलेल्या प्रश्न-उत्तरांतून';
        wrap.appendChild(tag);
      }
      var actions = document.createElement('div');
      actions.className = 'msg-actions';
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'act-btn';
      copyBtn.textContent = 'कॉपी';
      copyBtn.addEventListener('click', function(){ copyText(m.text, copyBtn); });
      var speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'act-btn';
      speakBtn.setAttribute('data-speak', m.id);
      speakBtn.textContent = (speakingMsgId === m.id) ? 'थांबा' : 'ऐक';
      speakBtn.addEventListener('click', function(){ speakMsg(m); });
      actions.appendChild(copyBtn);
      actions.appendChild(speakBtn);
      wrap.appendChild(actions);
    }
    return wrap;
  }

  function appendMessage(m){
    $('chatMessages').appendChild(messageEl(m));
  }

  function renderChat(){
    var box = $('chatMessages');
    box.innerHTML = '';
    var hasUser = chat.some(function(m){ return m.role === 'user'; });
    $('chatHero').hidden = hasUser;
    if (hasUser) chat.forEach(function(m){ box.appendChild(messageEl(m)); });
    scrollChatToBottom();
  }

  function showTyping(on){
    var old = $('typingMsg');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (on){
      var d = document.createElement('div');
      d.id = 'typingMsg';
      d.className = 'msg bot typing';
      var b = document.createElement('div');
      b.className = 'bubble';
      b.textContent = 'विचार करत आहे…';
      d.appendChild(b);
      $('chatMessages').appendChild(d);
      scrollChatToBottom();
    }
  }

  function msgContent(m){
    var t = m.text || '';
    if (m.attachText) t = (t ? t + '\n\n' : '') + m.attachText;
    if (m.attachImg){
      return [
        { type: 'text', text: t || 'इमेज पहा' },
        { type: 'image_url', image_url: { url: m.attachImg } }
      ];
    }
    return t;
  }

  function callApi(keys, messages){
    var idx = 0;
    var lastErr = '';
    function next(){
      if (idx >= keys.length) return Promise.resolve({ ok: false, error: lastErr });
      var k = keys[idx++];
      var url = String(k.baseUrl || '').replace(/\/+$/, '') + '/chat/completions';
      var ctrl = null;
      try { ctrl = new AbortController(); } catch(e){ ctrl = null; }
      var timer = null;
      if (ctrl) timer = setTimeout(function(){ try { ctrl.abort(); } catch(e){} }, 60000);
      var opts = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + k.key },
        body: JSON.stringify({ model: k.model, messages: messages, temperature: settings.temperature, max_tokens: settings.maxTokens })
      };
      if (ctrl) opts.signal = ctrl.signal;
      return fetch(url, opts).then(function(res){
        if (timer) clearTimeout(timer);
        if (!res.ok){
          var p = res.json().catch(function(){ return null; });
          return p.then(function(j){
            var detail = '';
            if (j && j.error) detail = typeof j.error === 'string' ? j.error : (j.error.message || '');
            lastErr = (k.label || 'की') + ': ' + res.status + (detail ? ' — ' + String(detail).slice(0, 100) : '');
            return next();
          });
        }
        return res.json().then(function(data){
          var text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
          if (text && String(text).trim()) return { ok: true, text: String(text).trim(), label: k.label || 'API' };
          lastErr = (k.label || 'की') + ': रिकामं उत्तर आलं';
          return next();
        });
      }).catch(function(e){
        if (timer) clearTimeout(timer);
        lastErr = (k.label || 'की') + ': ' + (e && e.name === 'AbortError' ? 'वेळ संपला' : 'जोडणी झाली नाही');
        return next();
      });
    }
    return next();
  }

  function getAnswer(text, userMsg){
    var keys = apiKeys.filter(function(k){ return k.enabled !== false && k.key && k.baseUrl && k.model; });
    if (keys.length){
      var histN = Math.max(2, Number(settings.historyCount) || 8);
      var hist = chat.filter(function(m){
        return m.role === 'user' || (m.role === 'assistant' && (m.source === 'api' || m.source === 'qa'));
      }).slice(-histN);
      var sys = settings.systemPrompt || DEFAULT_SETTINGS.systemPrompt;
      if (thinkMode) sys += ' उत्तर देण्याआधी व्यवस्थित विचार करून सविस्तर आणि टप्प्याटप्प्याने उत्तर दे.';
      var msgs = [{ role: 'system', content: sys }];
      hist.forEach(function(m){ msgs.push({ role: m.role, content: msgContent(m) }); });
      return callApi(keys, msgs).then(function(res){
        if (res.ok) return { text: res.text, source: 'api' };
        var q = text + (userMsg && userMsg.attachText ? ' ' + userMsg.attachText : '');
        var qa = findAnswer(q, qaList);
        if (qa) return { text: qa.a, source: 'qa' };
        return { text: 'उत्तर आलं नाही. ' + (res.error ? res.error + '. ' : '') + 'सेटिंग्ज → API की मध्ये की तपासा, किंवा सेटिंग्ज → प्रश्न-उत्तर संग्रहात हे उत्तर साठवा.', source: 'error' };
      });
    }
    var q2 = text + (userMsg && userMsg.attachText ? ' ' + userMsg.attachText : '');
    var hit = findAnswer(q2, qaList);
    if (hit) return Promise.resolve({ text: hit.a, source: 'qa' });
    return Promise.resolve({ text: 'याचं उत्तर माझ्याकडे साठवलेलं नाही. सेटिंग्ज → API की मध्ये तुमची की जोडा, मग मी कोणत्याही प्रश्नाचं उत्तर देईन. (किंवा सेटिंग्ज → प्रश्न-उत्तर संग्रहात हे उत्तर साठवा.)', source: 'qa_miss' });
  }

  function finishAnswer(ans){
    showTyping(false);
    sending = false;
    $('chatSendBtn').disabled = false;
    var aMsg = { id: uid(), role: 'assistant', text: ans.text, source: ans.source, ts: Date.now() };
    if (ans.image) aMsg.image = ans.image;
    chat.push(aMsg);
    saveChat();
    appendMessage(aMsg);
    scrollChatToBottom();
    if (settings.autoSpeak && ans.source !== 'error' && ans.source !== 'qa_miss') speakMsg(aMsg);
  }

  function sendChat(){
    if (sending) return;
    var input = $('chatInput');
    var text = input.value.trim();
    var attach = pendingAttach;
    if (!text && !attach) return;
    input.value = '';
    input.style.height = 'auto';
    stopSpeak();

    var userMsg = { id: uid(), role: 'user', text: text, ts: Date.now() };
    if (attach){
      if (attach.kind === 'image'){
        userMsg.attachImg = attach.dataUrl;
        userMsg.attachName = attach.name;
        if (!userMsg.text) userMsg.text = 'इमेज';
        userMsg.text = userMsg.text + '  [इमेज: ' + attach.name + ']';
      } else {
        userMsg.attachText = attach.text;
        userMsg.attachName = attach.name;
        if (!userMsg.text) userMsg.text = attach.text.slice(0, 200);
        userMsg.text = userMsg.text + '  [फाइल: ' + attach.name + ']';
      }
      pendingAttach = null;
      renderAttachChip();
    }
    chat.push(userMsg);
    saveChat();
    appendMessage(userMsg);
    scrollChatToBottom();

    sending = true;
    $('chatSendBtn').disabled = true;
    showTyping(true);

    getAnswer(text || (attach ? attach.name : ''), userMsg).then(finishAnswer).catch(function(){
      finishAnswer({ text: 'काहीतरी चूक झाली. पुन्हा प्रयत्न करा.', source: 'error' });
    });
  }

  $('chatSendBtn').addEventListener('click', sendChat);
  $('chatInput').addEventListener('keydown', function(ev){
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)){ ev.preventDefault(); sendChat(); }
  });
  $('chatInput').addEventListener('input', function(){
    var el = $('chatInput');
    el.style.height = 'auto';
    el.style.height = Math.min(120, el.scrollHeight) + 'px';
  });

  // ---------- फाइल जोडा (attach) ----------
  function renderAttachChip(){
    var chip = $('attachChip');
    if (!pendingAttach){ chip.hidden = true; chip.innerHTML = ''; return; }
    chip.hidden = false;
    chip.innerHTML = '';
    var label = document.createElement('span');
    label.textContent = (pendingAttach.kind === 'image' ? 'इमेज: ' : 'फाइल: ') + pendingAttach.name;
    var x = document.createElement('button');
    x.type = 'button';
    x.textContent = '✕';
    x.setAttribute('aria-label', 'काढा');
    x.addEventListener('click', function(){ pendingAttach = null; renderAttachChip(); });
    chip.appendChild(label);
    chip.appendChild(x);
  }

  $('chatFileInput').addEventListener('change', function(){
    var f = $('chatFileInput').files && $('chatFileInput').files[0];
    $('chatFileInput').value = '';
    if (!f) return;
    if (f.size > 8 * 1024 * 1024){ toast('फाइल खूप मोठी आहे (8MB पर्यंत)'); return; }
    if (!f.type || f.type.indexOf('image/') === 0){
      var fr = new FileReader();
      fr.onload = function(){
        pendingAttach = { kind: 'image', name: f.name || 'image.jpg', dataUrl: String(fr.result || '') };
        renderAttachChip();
        toast('इमेज जोडली');
      };
      fr.onerror = function(){ toast('इमेज वाचता आली नाही'); };
      fr.readAsDataURL(f);
    } else {
      var fr2 = new FileReader();
      fr2.onload = function(){
        var t = String(fr2.result || '').slice(0, 40000);
        pendingAttach = { kind: 'text', name: f.name || 'file.txt', text: t };
        renderAttachChip();
        toast('फाइल जोडली');
      };
      fr2.onerror = function(){ toast('फाइल वाचता आली नाही'); };
      fr2.readAsText(f);
    }
  });

  // ---------- इमेज बनव (quick action) ----------
  function quickImage(){
    var input = $('chatInput');
    var prompt = input.value.trim();
    if (!prompt){ toast('इमेजसाठी काय बनवायचं ते आधी लिहा'); return; }
    var keys = apiKeys.filter(function(k){ return k.enabled !== false && k.key && k.baseUrl && k.model; });
    if (!keys.length){ toast('सेटिंग्जमध्ये API की जोडा'); return; }
    var k = keys.filter(function(x){ return x.baseUrl.indexOf('api.openai.com') >= 0; })[0] || keys[0];

    input.value = '';
    input.style.height = 'auto';
    stopSpeak();
    var userMsg = { id: uid(), role: 'user', text: prompt, ts: Date.now() };
    chat.push(userMsg);
    saveChat();
    appendMessage(userMsg);
    scrollChatToBottom();

    sending = true;
    $('chatSendBtn').disabled = true;
    showTyping(true);

    var base = String(k.baseUrl).replace(/\/+$/, '');
    var models = ['gpt-image-1', 'dall-e-3'];

    function tryModel(i){
      if (i >= models.length) return Promise.reject(new Error('इमेज नाही बनली'));
      return fetch(base + '/images/generations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + k.key },
        body: JSON.stringify({ model: models[i], prompt: prompt, n: 1, size: '1024x1024' })
      }).then(function(res){
        if (!res.ok){
          return res.json().catch(function(){ return null; }).then(function(j){
            var d = j && j.error ? (typeof j.error === 'string' ? j.error : j.error.message) : '';
            if (i + 1 < models.length) return tryModel(i + 1);
            throw new Error('HTTP ' + res.status + (d ? ' — ' + String(d).slice(0, 100) : ''));
          });
        }
        return res.json().then(function(data){
          var it = data && data.data && data.data[0];
          var img = null;
          if (it && it.b64_json) img = 'data:image/png;base64,' + it.b64_json;
          else if (it && it.url) img = it.url;
          if (!img){
            if (i + 1 < models.length) return tryModel(i + 1);
            throw new Error('इमेज आली नाही');
          }
          return img;
        });
      }).catch(function(err){
        if (i + 1 < models.length && String(err && err.message || '').indexOf('HTTP 4') === 0) return tryModel(i + 1);
        throw err;
      });
    }

    tryModel(0).then(function(img){
      finishAnswer({ text: 'इमेज तयार: ' + prompt, source: 'image', image: img });
    }).catch(function(err){
      finishAnswer({ text: 'इमेज बनवता आली नाही. ' + (err && err.message ? err.message + '. ' : '') + 'OpenAI-सारख्या कीसाठी इमेज सुविधा लागते.', source: 'error' });
    });
  }

  // ---------- quick row ----------
  $('quickRow').addEventListener('click', function(ev){
    var btn = ev.target.closest ? ev.target.closest('button[data-quick]') : null;
    if (!btn) return;
    var q = btn.getAttribute('data-quick');
    if (q === 'search'){
      var text = $('chatInput').value.trim();
      if (!text){ toast('शोधायचं काय ते आधी लिहा'); return; }
      var url = 'https://duckduckgo.com/?q=' + encodeURIComponent(text);
      if (RT.openBrowser) RT.openBrowser(url);
      else showTab('browser');
    } else if (q === 'think'){
      thinkMode = !thinkMode;
      btn.classList.toggle('on', thinkMode);
      toast(thinkMode ? 'विचार मोड चालू — उत्तर सविस्तर येईल' : 'विचार मोड बंद');
    } else if (q === 'image'){
      quickImage();
    } else if (q === 'attach'){
      $('chatFileInput').click();
    } else if (q === 'more'){
      openSheet();
    }
  });

  function clearChat(){
    chat = [];
    saveChat();
    renderChat();
  }
  RT.clearChat = clearChat;

  function clearAllData(){
    try {
      localStorage.removeItem(CHAT_KEY);
      localStorage.removeItem(QA_KEY);
      localStorage.removeItem(KEYS_STORAGE);
      localStorage.removeItem(SETTINGS_KEY);
    } catch(e){}
    settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    qaList = [];
    apiKeys = [];
    chat = [];
    pendingAttach = null;
    fillSettingsForm();
    applyTheme();
    applyFont();
    renderQA();
    renderKeys();
    renderAttachChip();
    renderChat();
  }
  RT.clearAllData = clearAllData;

  // ---------- सुरुवात ----------
  function init(){
    loadSettings();
    loadKeys();
    loadQA();
    loadChat();
    applyTheme();
    applyFont();
    fillSettingsForm();
    renderKeys();
    renderQA();
    renderChat();
    showTab('chat');
    if (window.matchMedia){
      try {
        var mq = window.matchMedia('(prefers-color-scheme: dark)');
        if (mq.addEventListener) mq.addEventListener('change', function(){ if (settings.theme === 'system') applyTheme(); });
      } catch(e){}
    }
  }
  RT.init = init;
})();
