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

  // ---------- दोन पडदे: चॅट आणि सेटिंग्ज ----------
  var TABS = ['chat', 'settings'];
  function showTab(name){
    if (TABS.indexOf(name) < 0) name = 'chat';
    TABS.forEach(function(t){ $('tab-' + t).hidden = (t !== name); });
    var isChat = name === 'chat';
    $('menuBtn').hidden = !isChat;
    $('backBtn').hidden = isChat;
    $('topActions').style.visibility = isChat ? '' : 'hidden';
    if (isChat) setTimeout(scrollChatToBottom, 30);
  }
  RT.showTab = showTab;

  $('menuBtn').addEventListener('click', function(){ $('drawerOverlay').hidden = false; });
  $('backBtn').addEventListener('click', function(){ showTab('chat'); });
  $('drawerOverlay').addEventListener('click', function(ev){
    if (ev.target === $('drawerOverlay')){ $('drawerOverlay').hidden = true; return; }
    var btn = ev.target.closest ? ev.target.closest('button[data-nav]') : null;
    if (btn){
      $('drawerOverlay').hidden = true;
      showTab(btn.getAttribute('data-nav'));
    }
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

  // ---------- सेटिंग्ज: फक्त भाषा ----------
  var SETTINGS_KEY = 'rtagent_settings_v1';
  var LANGS = ['mr', 'hi', 'en'];
  var DEFAULT_SETTINGS = { language: 'mr' };
  var settings = {};

  function loadSettings(){
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch(e){ saved = {}; }
    var lang = String(saved.language || DEFAULT_SETTINGS.language);
    settings = { language: LANGS.indexOf(lang) >= 0 ? lang : DEFAULT_SETTINGS.language };
  }
  function saveSettings(){
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
    catch(e){ toast('सेटिंग्ज साठवता आल्या नाहीत'); }
  }
  RT.getSettings = function(){ return settings; };
  RT.getLanguage = function(){ return settings.language; };

  function renderLang(){
    var btns = $('langSeg').querySelectorAll('button[data-lang]');
    Array.prototype.forEach.call(btns, function(b){
      b.classList.toggle('active', b.getAttribute('data-lang') === settings.language);
    });
  }
  $('langSeg').addEventListener('click', function(ev){
    var btn = ev.target.closest ? ev.target.closest('button[data-lang]') : null;
    if (!btn) return;
    var lang = btn.getAttribute('data-lang');
    if (LANGS.indexOf(lang) < 0 || lang === settings.language) return;
    settings.language = lang;
    saveSettings();
    renderLang();
  });

  function speechLang(){
    if (settings.language === 'en') return { tts: 'en', web: 'en-IN' };
    if (settings.language === 'hi') return { tts: 'hi', web: 'hi-IN' };
    return { tts: 'mr', web: 'mr-IN' };
  }

  function systemPrompt(){
    if (settings.language === 'en') return "You are RT Agent, Rohan's AI assistant. Answer in English, simply and to the point.";
    if (settings.language === 'hi') return 'तू RT Agent है — रोहन का AI सहायक. जवाब हिंदी में, आसान और मुद्देसूद शब्दों में दे.';
    return 'तू RT Agent आहेस — रोहनचा AI सहाय्यक. उत्तरं मराठीत, सोप्या आणि मुद्देसूद शब्दांत दे.';
  }

  // ---------- API की (localStorage) ----------
  var KEYS_STORAGE = 'rtagent_keys_v1';
  var MAX_KEYS = 20;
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
      apiKeys.forEach(function(k){ if (!k.id) k.id = uid(); });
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
      return;
    }
    apiKeys.forEach(function(k, idx){
      var row = document.createElement('div');
      row.className = 'key-item';

      var top = document.createElement('div');
      top.className = 'kt';
      var name = document.createElement('div');
      name.className = 'kname';
      name.textContent = (k.label || 'API') + (idx === 0 ? '  (पहिली)' : '');
      var sw = document.createElement('label');
      sw.className = 'switch';
      sw.setAttribute('aria-label', 'की चालू/बंद');
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = k.enabled !== false;
      chk.addEventListener('change', function(){
        k.enabled = chk.checked; saveKeys();
        toast(k.enabled ? 'की चालू केली' : 'की बंद केली');
      });
      var sl = document.createElement('span');
      sw.appendChild(chk); sw.appendChild(sl);
      top.appendChild(name); top.appendChild(sw);
      row.appendChild(top);

      var meta = document.createElement('div');
      meta.className = 'kmeta';
      meta.textContent = k.model + ' • ' + k.baseUrl + ' • ' + maskKey(k.key);
      row.appendChild(meta);

      var acts = document.createElement('div');
      acts.className = 'kacts';

      var up = document.createElement('button');
      up.type = 'button'; up.className = 'chip-btn'; up.textContent = 'वर'; up.setAttribute('aria-label', 'वर सरकवा');
      up.disabled = (idx === 0);
      up.addEventListener('click', function(){
        if (idx <= 0) return;
        var tmp = apiKeys[idx - 1]; apiKeys[idx - 1] = apiKeys[idx]; apiKeys[idx] = tmp;
        saveKeys(); renderKeys();
      });

      var down = document.createElement('button');
      down.type = 'button'; down.className = 'chip-btn'; down.textContent = 'खाली'; down.setAttribute('aria-label', 'खाली सरकवा');
      down.disabled = (idx === apiKeys.length - 1);
      down.addEventListener('click', function(){
        if (idx >= apiKeys.length - 1) return;
        var tmp = apiKeys[idx + 1]; apiKeys[idx + 1] = apiKeys[idx]; apiKeys[idx] = tmp;
        saveKeys(); renderKeys();
      });

      var del = document.createElement('button');
      del.type = 'button'; del.className = 'chip-btn danger'; del.textContent = 'काढा';
      del.addEventListener('click', function(){
        apiKeys = apiKeys.filter(function(x){ return x.id !== k.id; });
        saveKeys(); renderKeys();
        toast('की काढली');
      });

      acts.appendChild(up); acts.appendChild(down); acts.appendChild(del);
      row.appendChild(acts);
      box.appendChild(row);
    });
  }
  RT.renderKeys = renderKeys;

  $('keyPreset').addEventListener('change', function(){
    var p = PRESETS[$('keyPreset').value];
    if (!p) return;
    $('keyLabel').value = p.label;
    $('keyBaseUrl').value = p.baseUrl;
    $('keyModel').value = p.model;
  });

  $('keyAddBtn').addEventListener('click', function(){
    if (apiKeys.length >= MAX_KEYS){ toast('20 की पूर्ण झाल्या — आधी एक काढा'); return; }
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
    $('keyLabel').value = '';
    $('keyModel').value = '';
    $('keyBaseUrl').value = '';
    renderKeys();
    toast('की जोडली');
  });

  // ---------- शिकवलेलं (प्रश्न-उत्तर संग्रह) ----------
  var QA_KEY = 'rtagent_qa_v1';
  var qaList = [];

  function loadQA(){
    try {
      var raw = localStorage.getItem(QA_KEY);
      var data = raw ? JSON.parse(raw) : [];
      qaList = Array.isArray(data) ? data.filter(function(it){ return it && typeof it.q === 'string' && typeof it.a === 'string'; }) : [];
      qaList.forEach(function(it){ if (!it.id) it.id = uid(); });
    } catch(e){ qaList = []; }
  }
  function saveQA(){
    try { localStorage.setItem(QA_KEY, JSON.stringify(qaList)); }
    catch(e){ toast('फोनमध्ये साठवता आलं नाही'); }
  }

  function norm(s){
    return String(s || '').normalize('NFC').toLowerCase()
      .replace(/[।॥?!.,;:"'\u201c\u201d\u2018\u2019()\[\]{}<>\/\\|@#$%^&*_+=~`]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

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

  function renderQA(){
    $('qaCount').textContent = 'एकूण ' + qaList.length;
    var box = $('qaList');
    box.innerHTML = '';
    if (!qaList.length){
      var d = document.createElement('div');
      d.className = 'empty';
      d.textContent = 'अजून काही शिकवलेलं नाही.';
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
    toast(existing ? 'उत्तर बदललं' : 'शिकवलं');
  });

  // ---------- कॉपी ----------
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

  // ---------- ऐक (आवाज) ----------
  var speakingMsgId = null;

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
    if (window.RtAgent && typeof window.RtAgent.speak === 'function'){
      try { window.RtAgent.speak(m.text, L.tts, 1); return; } catch(e){}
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
      u.rate = 1;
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
      autoGrowInput();
      updateSendState();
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

  // ---------- चॅट ----------
  var CHAT_KEY = 'rtagent_chat_v1';
  var chat = [];
  var sending = false;

  function loadChat(){
    try {
      var arr = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]');
      chat = Array.isArray(arr) ? arr.filter(function(m){ return m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'; }) : [];
    } catch(e){ chat = []; }
  }
  function saveChat(){
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(chat.slice(-200))); } catch(e){}
  }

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
    wrap.appendChild(bubble);
    if (m.role === 'assistant'){
      if (m.source === 'qa'){
        var tag = document.createElement('div');
        tag.className = 'tag';
        tag.textContent = 'शिकवलेलं उत्तर';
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
        body: JSON.stringify({ model: k.model, messages: messages, temperature: 0.7, max_tokens: 800 })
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

  function getAnswer(text){
    var keys = apiKeys.filter(function(k){ return k.enabled !== false && k.key && k.baseUrl && k.model; });
    if (keys.length){
      var hist = chat.filter(function(m){
        return m.role === 'user' || (m.role === 'assistant' && (m.source === 'api' || m.source === 'qa'));
      }).slice(-8);
      var msgs = [{ role: 'system', content: systemPrompt() }];
      hist.forEach(function(m){ msgs.push({ role: m.role, content: m.text }); });
      return callApi(keys, msgs).then(function(res){
        if (res.ok) return { text: res.text, source: 'api' };
        var qa = findAnswer(text, qaList);
        if (qa) return { text: qa.a, source: 'qa' };
        return { text: 'उत्तर आलं नाही. ' + (res.error ? res.error + '. ' : '') + 'सेटिंग्ज → API की तपासा, किंवा सेटिंग्ज → शिकवलेलं मध्ये हे उत्तर साठवा.', source: 'error' };
      });
    }
    var hit = findAnswer(text, qaList);
    if (hit) return Promise.resolve({ text: hit.a, source: 'qa' });
    return Promise.resolve({ text: 'याचं उत्तर माझ्याकडे शिकवलेलं नाही. सेटिंग्ज → API की मध्ये तुमची की जोडा, मग मी कोणत्याही प्रश्नाचं उत्तर देईन. (किंवा सेटिंग्ज → शिकवलेलं मध्ये हे उत्तर साठवा.)', source: 'qa_miss' });
  }

  function finishAnswer(ans){
    showTyping(false);
    sending = false;
    updateSendState();
    var aMsg = { id: uid(), role: 'assistant', text: ans.text, source: ans.source, ts: Date.now() };
    chat.push(aMsg);
    saveChat();
    appendMessage(aMsg);
    scrollChatToBottom();
  }

  function sendChat(){
    if (sending) return;
    var input = $('chatInput');
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    input.style.height = 'auto';
    stopSpeak();

    var userMsg = { id: uid(), role: 'user', text: text, ts: Date.now() };
    chat.push(userMsg);
    saveChat();
    $('chatHero').hidden = true;
    appendMessage(userMsg);
    scrollChatToBottom();

    sending = true;
    updateSendState();
    showTyping(true);

    getAnswer(text).then(finishAnswer).catch(function(){
      finishAnswer({ text: 'काहीतरी चूक झाली. पुन्हा प्रयत्न करा.', source: 'error' });
    });
  }

  function updateSendState(){
    $('chatSendBtn').disabled = sending || !$('chatInput').value.trim();
  }
  function autoGrowInput(){
    var el = $('chatInput');
    el.style.height = 'auto';
    el.style.height = Math.min(120, el.scrollHeight) + 'px';
  }

  $('chatSendBtn').addEventListener('click', sendChat);
  $('chatInput').addEventListener('keydown', function(ev){
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)){ ev.preventDefault(); sendChat(); }
  });
  $('chatInput').addEventListener('input', function(){
    autoGrowInput();
    updateSendState();
  });

  function clearChat(){
    chat = [];
    saveChat();
    renderChat();
  }
  RT.clearChat = clearChat;

  // ---------- सुरुवात ----------
  function init(){
    loadSettings();
    loadKeys();
    loadQA();
    loadChat();
    renderLang();
    renderKeys();
    renderQA();
    renderChat();
    updateSendState();
    showTab('chat');
  }
  RT.init = init;
})();
