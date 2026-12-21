(function(){
  "use strict";

  var RT = window.RT = {};
  var $ = function(id){ return document.getElementById(id); };
  var uid = function(){ return Date.now() + '_' + Math.random().toString(36).slice(2, 8); };
  RT.$ = $;
  RT.uid = uid;

  // Tap helper: handles touch directly (no missed taps on mobile) and click on desktop, once per tap.
  function onTap(el, fn){
    if (!el) return;
    var lastTouch = 0;
    el.addEventListener('touchend', function(ev){
      lastTouch = Date.now();
      if (ev.cancelable) ev.preventDefault();
      fn(ev);
    }, { passive: false });
    el.addEventListener('click', function(ev){
      if (Date.now() - lastTouch < 700) return;
      fn(ev);
    });
  }

  // ---------- सेटिंग्ज: भाषा ----------
  var SETTINGS_KEY = 'rtagent_settings_v1';
  var LANGS = ['mr', 'hi', 'en'];
  var DEFAULT_SETTINGS = { language: 'mr' };
  var settings = { language: 'mr' };

  // ---------- भाषांतर (मराठी / हिंदी / English) ----------
  var I18N = window.RT_I18N || {};
  var LANG_NAMES = window.RT_LANG_NAMES || { mr: 'मराठी', hi: 'हिंदी', en: 'English' };

  function fmt(s, v){ return String(s).replace('%s', v); }
  function t(lang, key){
    var d = I18N[lang] || I18N.mr;
    if (d[key] != null) return d[key];
    if (I18N.mr[key] != null) return I18N.mr[key];
    return key;
  }
  function T(key){ return t(settings.language, key); }

  function applyI18n(){
    document.documentElement.lang = settings.language;
    var nodes = document.querySelectorAll('[data-i18n]');
    Array.prototype.forEach.call(nodes, function(el){
      el.textContent = T(el.getAttribute('data-i18n'));
    });
    nodes = document.querySelectorAll('[data-i18n-ph]');
    Array.prototype.forEach.call(nodes, function(el){
      el.setAttribute('placeholder', T(el.getAttribute('data-i18n-ph')));
    });
    nodes = document.querySelectorAll('[data-i18n-aria]');
    Array.prototype.forEach.call(nodes, function(el){
      el.setAttribute('aria-label', T(el.getAttribute('data-i18n-aria')));
    });
  }
  RT.applyI18n = applyI18n;

  // ---------- toast ----------
  var toastTimer = null;
  function toast(msg){
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ el.classList.remove('show'); }, 2400);
  }
  RT.toast = toast;

  // ---------- दोन पडदे: चॅट आणि सेटिंग्ज ----------
  var TABS = ['chat', 'settings'];
  function showTab(name){
    if (TABS.indexOf(name) < 0) name = 'chat';
    TABS.forEach(function(tab){
      var el = $('tab-' + tab);
      if (el) el.hidden = (tab !== name);
    });
    var isChat = name === 'chat';
    $('menuBtn').hidden = !isChat;
    $('backBtn').hidden = isChat;
    $('topActions').style.visibility = isChat ? '' : 'hidden';
    if (isChat) setTimeout(scrollChatToBottom, 30);
  }
  RT.showTab = showTab;

  function openDrawer(){ $('drawerOverlay').hidden = false; }
  function closeDrawer(){ $('drawerOverlay').hidden = true; }
  RT.openDrawer = openDrawer;
  RT.closeDrawer = closeDrawer;

  onTap($('menuBtn'), function(){ openDrawer(); });
  onTap($('backBtn'), function(){ showTab('chat'); });
  onTap($('drawerCloseBtn'), function(){ closeDrawer(); });

  onTap($('drawerOverlay'), function(ev){
    if (ev.target === $('drawerOverlay')){ closeDrawer(); return; }
    var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-nav]') : null;
    if (btn){
      closeDrawer();
      showTab(btn.getAttribute('data-nav'));
    }
  });

  onTap($('profileBtn'), function(){ closeDrawer(); showTab('settings'); });

  document.addEventListener('keydown', function(ev){
    if (ev.key === 'Escape') closeDrawer();
  });

  function newChat(){
    var hasUser = chat.some(function(m){ return m.role === 'user'; });
    if (!hasUser){ toast(T('tNewExists')); return; }
    if (!window.confirm(T('tNewConfirm'))) return;
    clearChat();
    showTab('chat');
    toast(T('tNewStarted'));
  }
  onTap($('newChatBtn'), newChat);

  function loadSettings(){
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch(e){ saved = {}; }
    var lang = String(saved.language || DEFAULT_SETTINGS.language);
    settings = { language: LANGS.indexOf(lang) >= 0 ? lang : DEFAULT_SETTINGS.language };
  }
  function saveSettings(){
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
    catch(e){ toast(T('tSettingsFail')); }
  }
  RT.getSettings = function(){ return settings; };
  RT.getLanguage = function(){ return settings.language; };

  function renderLang(){
    var btns = $('langSeg').querySelectorAll('button[data-lang]');
    Array.prototype.forEach.call(btns, function(b){
      b.classList.toggle('active', b.getAttribute('data-lang') === settings.language);
    });
  }
  onTap($('langSeg'), function(ev){
    var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-lang]') : null;
    if (!btn) return;
    var lang = btn.getAttribute('data-lang');
    if (LANGS.indexOf(lang) < 0) return;
    if (lang === settings.language){ toast(fmt(T('toastLang'), LANG_NAMES[lang])); return; }
    settings.language = lang;
    saveSettings();
    applyI18n();
    renderLang();
    renderKeys();
    renderQA();
    renderChat();
    updateSendState();
    toast(fmt(T('toastLang'), LANG_NAMES[lang]));
  });

  function speechLang(lang){
    if (lang === 'en') return { tts: 'en', web: 'en-IN' };
    if (lang === 'hi') return { tts: 'hi', web: 'hi-IN' };
    return { tts: 'mr', web: 'mr-IN' };
  }

  function systemPrompt(userLang){
    var base = {
      mr: 'तू RT Agent आहेस — रोहनचा AI सहाय्यक.',
      hi: 'तू RT Agent है — रोहन का AI सहायक.',
      en: "You are RT Agent, Rohan's AI assistant."
    }[settings.language] || I18N.mr.heroTitle;
    var same = 'Always reply in the SAME language the user writes in: Marathi question → Marathi answer, Hindi question → Hindi answer, English question → English answer. Never switch the language.';
    var hint = userLang === 'hi'
      ? 'The user wrote in Hindi — reply in Hindi.'
      : (userLang === 'en' ? 'The user wrote in English — reply in English.' : 'The user wrote in Marathi — reply in Marathi.');
    var style = {
      mr: 'उत्तर सोप्या आणि मुद्देसूद शब्दांत दे.',
      hi: 'जवाब आसान और मुद्देसूद शब्दों में दे.',
      en: 'Answer simply and to the point.'
    }[userLang] || '';
    return base + ' ' + same + ' ' + hint + ' ' + style;
  }

  // ---------- मजकूर नॉर्मलाइझ + भाषा ओळख + भाषांतर-जोडणी ----------
  function norm(s){
    return String(s || '').normalize('NFC').toLowerCase()
      .replace(/[।॥?!.,;:"'\u201c\u201d\u2018\u2019()\[\]{}<>\/\\|@#$%^&*_+=~`]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  var W = window.RT_WORDS || { mrHint: '', hiHint: '', groups: {}, phrases: {} };
  var MR_HINT = String(W.mrHint || '').split(' ');
  var HI_HINT = String(W.hiHint || '').split(' ');
  var MR_SET = {}, HI_SET = {};
  MR_HINT.forEach(function(w){ MR_SET[norm(w)] = 1; });
  HI_HINT.forEach(function(w){ HI_SET[norm(w)] = 1; });

  function detectLang(text){
    var s = norm(text);
    if (!s) return settings.language;
    var devM = s.match(/[\u0900-\u097F]/g);
    var latM = s.match(/[a-z]/g);
    var dev = devM ? devM.length : 0;
    var lat = latM ? latM.length : 0;
    if (dev === 0) return 'en';
    if (lat > dev) return 'en';
    var toks = s.split(' ');
    var m = 0, h = 0;
    for (var i = 0; i < toks.length; i++){
      if (MR_SET[toks[i]]) m++;
      if (HI_SET[toks[i]]) h++;
    }
    if (/[ळऱ]/.test(s)) m += 2;
    return h > m ? 'hi' : 'mr';
  }
  RT.detectLang = detectLang;

  // छोटा मराठी ↔ हिंदी ↔ इंग्रजी शब्दकोश: प्रत्येक गट एकच अर्थ देतो.
  var GROUPS = W.groups || {};
  var CANON_WORDS = {};
  Object.keys(GROUPS).forEach(function(canon){
    GROUPS[canon].forEach(function(w){
      var n = norm(w);
      if (n) CANON_WORDS[n] = canon;
    });
  });

  // वाक्यांश (एकापेक्षा जास्त शब्द) प्रथम एका अर्थात बदलतो.
  var PHRASE_DEFS = W.phrases || {};
  var CANON_PHRASES = [];
  Object.keys(PHRASE_DEFS).forEach(function(canon){
    PHRASE_DEFS[canon].forEach(function(ph){
      var f = norm(ph);
      if (f) CANON_PHRASES.push({ c: canon, f: f });
    });
  });
  CANON_PHRASES.sort(function(a, b){ return b.f.length - a.f.length; });

  function canonicalize(text){
    var s = ' ' + norm(text) + ' ';
    for (var i = 0; i < CANON_PHRASES.length; i++){
      var ph = CANON_PHRASES[i];
      var needle = ' ' + ph.f + ' ';
      if (s.indexOf(needle) >= 0){
        s = s.split(needle).join(' ' + ph.c + ' ');
      }
    }
    var toks = s.trim().split(' ');
    var out = [];
    for (var j = 0; j < toks.length; j++){
      if (!toks[j]) continue;
      out.push(CANON_WORDS[toks[j]] || toks[j]);
    }
    return out.join(' ');
  }
  RT.canonicalize = canonicalize;

  // ---------- शिकवलेलं उत्तर शोध: कडक जुळणी ----------
  // फक्त स्पष्टपणे तोच प्रश्न असेल तरच उत्तर. एकटा साधा शब्द (का/हो/आहे/काय) जुळून चुकीचं उत्तर येऊ नये.
  var QA_STOP = {};
  ('what why how when where who yes no you your i can do want know say good bad thanks thank hello bye ' +
   'आहे आहेस आहेत आहात आहोत आणि पण खूप म्हणजे यात मध्ये साठी करायचे करायचा करायचं करायची करावे करावा करावी करावं झाल्यास असल्यास असते असेल करून तर ना एक हे हा ही ते ती तो चा ची चे ला ने वर खाली ' +
   'है हैं हूँ हूं क्या कैसा कैसी कैसे करो करें कीजिए और लेकिन बहुत अच्छा ठीक').split(/\s+/).forEach(function(w){
    if (w) QA_STOP[w] = 1;
  });

  function sigTokens(cq){
    var out = [], seen = {};
    var toks = String(cq || '').split(' ');
    for (var i = 0; i < toks.length; i++){
      var tk = toks[i];
      if (tk && !QA_STOP[tk] && !seen[tk]){ seen[tk] = 1; out.push(tk); }
    }
    return out;
  }
  function tokMatch(a, b){
    if (a === b) return true;
    if (a.length >= 4 && b.length >= 4 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)) return true;
    return false;
  }

  function findAnswer(query, list){
    var q = canonicalize(query);
    if (!q) return null;
    var qSig = sigTokens(q);
    var best = null, bestScore = 0;
    for (var i = 0; i < list.length; i++){
      var item = list[i];
      var tq = item._cq || (item._cq = canonicalize(item.q));
      if (!tq) continue;
      var score = 0;
      if (tq === q){
        score = 1000;
      } else if (qSig.length){
        var tSig = sigTokens(tq);
        if (!tSig.length) continue;
        var used = {};
        var hit = 0;
        for (var a = 0; a < qSig.length; a++){
          for (var b = 0; b < tSig.length; b++){
            if (used[b]) continue;
            if (tokMatch(qSig[a], tSig[b])){ hit++; used[b] = true; break; }
          }
        }
        if (hit > 0){
          var qCov = hit / qSig.length;
          var tCov = hit / tSig.length;
          var ok = qSig.length >= 2 ? (qCov >= 0.75 && tCov >= 0.5) : (hit === 1 && tCov >= 0.3);
          if (ok) score = Math.round(1000 * (0.7 * qCov + 0.3 * tCov));
        }
      }
      if (score > bestScore){ bestScore = score; best = item; }
    }
    return bestScore > 0 ? best : null;
  }
  RT.findAnswer = findAnswer;

  var QA_MISS = {
    mr: 'हे माझ्याकडे शिकवलेलं नाही. कृपया दुसऱ्या शब्दांत विचारा.',
    hi: 'यह मेरे पास सिखाया नहीं गया है. कृपया दूसरे शब्दों में पूछें.',
    en: "I haven't been taught this yet. Please ask in different words."
  };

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
    catch(e){ toast(T('tKeysStoreFail')); }
  }
  function maskKey(k){
    var s = String(k || '');
    if (s.length <= 10) return s ? '••••' + s.slice(-2) : '';
    return s.slice(0, 4) + '…' + s.slice(-4);
  }

  function renderKeys(){
    $('keyCount').textContent = fmt(T('keyCount'), apiKeys.length);
    var box = $('keyList');
    box.innerHTML = '';
    if (!apiKeys.length){
      var d = document.createElement('div');
      d.className = 'empty';
      d.textContent = T('keysEmpty');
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
      name.textContent = (k.label || 'API') + (idx === 0 ? '  ' + T('keyFirst') : '');
      var sw = document.createElement('label');
      sw.className = 'switch';
      sw.setAttribute('aria-label', T('keyToggle'));
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = k.enabled !== false;
      chk.addEventListener('change', function(){
        k.enabled = chk.checked; saveKeys();
        toast(k.enabled ? T('tKeyOn') : T('tKeyOff'));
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
      up.type = 'button'; up.className = 'chip-btn'; up.textContent = T('keyUp'); up.setAttribute('aria-label', T('keyUp'));
      if (idx === 0) up.disabled = true;
      onTap(up, function(){
        if (idx <= 0){ toast(T('tKeyUpFirst')); return; }
        var tmp = apiKeys[idx - 1]; apiKeys[idx - 1] = apiKeys[idx]; apiKeys[idx] = tmp;
        saveKeys(); renderKeys(); toast(T('tKeyUp'));
      });

      var down = document.createElement('button');
      down.type = 'button'; down.className = 'chip-btn'; down.textContent = T('keyDown'); down.setAttribute('aria-label', T('keyDown'));
      if (idx === apiKeys.length - 1) down.disabled = true;
      onTap(down, function(){
        if (idx >= apiKeys.length - 1){ toast(T('tKeyDownLast')); return; }
        var tmp = apiKeys[idx + 1]; apiKeys[idx + 1] = apiKeys[idx]; apiKeys[idx] = tmp;
        saveKeys(); renderKeys(); toast(T('tKeyDown'));
      });

      var del = document.createElement('button');
      del.type = 'button'; del.className = 'chip-btn danger'; del.textContent = T('keyDelete');
      onTap(del, function(){
        apiKeys = apiKeys.filter(function(x){ return x.id !== k.id; });
        saveKeys(); renderKeys();
        toast(T('tKeyDel'));
      });

      acts.appendChild(up); acts.appendChild(down); acts.appendChild(del);
      row.appendChild(acts);
      box.appendChild(row);
    });
  }
  RT.renderKeys = renderKeys;

  function syncKeyPreset(){
    var sel = $('keyPreset').value;
    $('keyCustom').hidden = sel !== 'custom';
  }
  $('keyPreset').addEventListener('change', function(){
    syncKeyPreset();
    if (PRESETS[$('keyPreset').value]) $('keyValue').focus();
  });

  onTap($('keyAddBtn'), function(){
    var form = $('keyForm');
    var opening = form.hidden;
    form.hidden = !opening;
    if (opening){
      syncKeyPreset();
      $('keyPreset').focus();
    }
  });

  onTap($('keyCancelBtn'), function(){
    $('keyForm').hidden = true;
  });

  onTap($('keySaveBtn'), function(){
    if (apiKeys.length >= MAX_KEYS){ toast(T('tKeyFull')); return; }
    var sel = $('keyPreset').value;
    var key = $('keyValue').value.trim();
    var label = '', baseUrl = '', model = '';
    if (sel === 'custom'){
      label = $('keyLabel').value.trim();
      baseUrl = $('keyBaseUrl').value.trim();
      model = $('keyModel').value.trim();
      if (!baseUrl){ toast(T('tNeedBaseUrl')); $('keyBaseUrl').focus(); return; }
      if (!/^https?:\/\//i.test(baseUrl)){ toast(T('tBadBaseUrl')); $('keyBaseUrl').focus(); return; }
      if (!model){ toast(T('tNeedModel')); $('keyModel').focus(); return; }
    } else if (PRESETS[sel]){
      var p = PRESETS[sel];
      label = p.label; baseUrl = p.baseUrl; model = p.model;
    } else {
      toast(T('tNeedProvider')); $('keyPreset').focus(); return;
    }
    if (!key){ toast(T('tNeedKey')); $('keyValue').focus(); return; }
    apiKeys.push({ id: uid(), label: label || 'API', baseUrl: baseUrl.replace(/\/+$/, ''), model: model, key: key, enabled: true });
    saveKeys();
    $('keyValue').value = '';
    $('keyPreset').value = '';
    $('keyLabel').value = '';
    $('keyModel').value = '';
    $('keyBaseUrl').value = '';
    $('keyForm').hidden = true;
    syncKeyPreset();
    renderKeys();
    toast(T('tKeyAdded'));
  });

  // ---------- शिकवलेलं (प्रश्न-उत्तर संग्रह) ----------
  // qa.json + qa-extra.json (डिफॉल्ट संग्रह) + या फोनमध्ये जोडलेले प्रश्न (localStorage) एकत्र.
  var QA_KEY = 'rtagent_qa_v1';
  var QA_BASE_URL = 'qa.json';
  var QA_EXTRA_URL = 'qa-extra.json';
  var qaList = [];
  var baseQA = [];
  var mergedQA = [];

  function rebuildQA(){
    var seen = {};
    var out = [];
    qaList.forEach(function(it){
      var c = canonicalize(it.q);
      it._cq = c;
      if (c) seen[c] = 1;
      out.push(it);
    });
    baseQA.forEach(function(it){
      var c = it._cq || (it._cq = canonicalize(it.q));
      if (c && !seen[c]){ seen[c] = 1; out.push(it); }
    });
    mergedQA = out;
  }
  RT.rebuildQA = rebuildQA;

  function loadQA(){
    try {
      var raw = localStorage.getItem(QA_KEY);
      var data = raw ? JSON.parse(raw) : [];
      qaList = Array.isArray(data) ? data.filter(function(it){ return it && typeof it.q === 'string' && typeof it.a === 'string'; }) : [];
      qaList.forEach(function(it){ if (!it.id) it.id = uid(); });
    } catch(e){ qaList = []; }
    rebuildQA();
  }

  function loadBaseQA(){
    if (typeof fetch !== 'function') return;
    function getList(url){
      return fetch(url, { cache: 'no-store' })
        .then(function(res){
          if (!res.ok) throw new Error('bad status');
          return res.json();
        })
        .then(function(data){
          return (Array.isArray(data) ? data : []).filter(function(it){
            return it && typeof it.q === 'string' && typeof it.a === 'string' && it.q.trim() && it.a.trim();
          });
        })
        .catch(function(){ return []; });
    }
    Promise.all([getList(QA_BASE_URL), getList(QA_EXTRA_URL)]).then(function(lists){
      var data = lists[0].concat(lists[1]);
      if (!data.length) return;
      baseQA = data.map(function(it, i){
        return { id: 'base_' + i, q: it.q.trim(), a: it.a.trim(), base: true };
      });
      rebuildQA();
      renderQA();
    });
  }
  function saveQA(){
    try { localStorage.setItem(QA_KEY, JSON.stringify(qaList)); }
    catch(e){ toast(T('tQaStoreFail')); }
  }

  function renderQA(){
    $('qaCount').textContent = fmt(T('qaTotal'), mergedQA.length);
    var box = $('qaList');
    box.innerHTML = '';
    if (!qaList.length){
      var d = document.createElement('div');
      d.className = 'empty';
      d.textContent = baseQA.length ? fmt(T('qaDefaultNote'), baseQA.length) : T('qaEmpty');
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
      del.textContent = T('qaDelete');
      onTap(del, function(){
        qaList = qaList.filter(function(it){ return it.id !== item.id; });
        saveQA(); rebuildQA(); renderQA();
        toast(T('tQaDeleted'));
      });
      row.appendChild(txt); row.appendChild(del);
      box.appendChild(row);
    });
  }
  RT.renderQA = renderQA;

  onTap($('qaSaveBtn'), function(){
    var q = $('qaNewQ').value.trim();
    var a = $('qaNewA').value.trim();
    if (!q){ toast(T('tQaNeedQ')); $('qaNewQ').focus(); return; }
    if (!a){ toast(T('tQaNeedA')); $('qaNewA').focus(); return; }
    var nq = canonicalize(q);
    var existing = null;
    for (var i = 0; i < qaList.length; i++){ if (canonicalize(qaList[i].q) === nq){ existing = qaList[i]; break; } }
    if (existing){ existing.a = a; existing.q = q; existing._cq = null; }
    else { qaList.push({ id: uid(), q: q, a: a }); }
    saveQA();
    rebuildQA();
    $('qaNewQ').value = '';
    $('qaNewA').value = '';
    renderQA();
    toast(existing ? T('tQaUpdated') : T('tQaSaved'));
  });

  // ---------- कॉपी ----------
  function fallbackCopy(text, done){
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      done();
    } catch(e){ toast(T('tCopyFail')); }
  }
  function copyText(text, btn){
    function done(){
      toast(T('tCopiedShort'));
      if (btn){ btn.textContent = T('copied'); setTimeout(function(){ btn.textContent = T('copy'); }, 1400); }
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
      b.textContent = (b.getAttribute('data-speak') === speakingMsgId) ? T('stopListen') : T('listen');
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
    var L = speechLang(detectLang(m.text));
    if (window.RtAgent && typeof window.RtAgent.speak === 'function'){
      try { window.RtAgent.speak(m.text, L.tts, 1); return; } catch(e){}
    }
    if (!('speechSynthesis' in window)){
      speakingMsgId = null; refreshSpeakBtns();
      toast(T('tNoVoice'));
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
      toast(T('tVoiceFail'));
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
      toast(T('tHeard'));
    } else {
      toast(T('tNotHeard'));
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
    if (recognizing){ stopMic(); toast(T('tMicOff')); return; }
    if (window.RtAgent && typeof window.RtAgent.startListening === 'function'){
      var L = speechLang(settings.language);
      try { setMicUi(true); window.RtAgent.startListening(L.tts); toast(T('tSpeakNow')); }
      catch(e){ setMicUi(false); toast(T('tMicFail')); }
      return;
    }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR){ toast(T('tNoMic')); $('chatInput').focus(); return; }
    try {
      var rec = new SR();
      webRecognition = rec;
      rec.lang = speechLang(settings.language).web;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = function(ev){
        var heard = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
        RT.onSpeechResult(heard);
      };
      rec.onerror = function(){ setMicUi(false); webRecognition = null; toast(T('tNotHeard')); };
      rec.onend = function(){ setMicUi(false); webRecognition = null; };
      setMicUi(true);
      rec.start();
      toast(T('tSpeakNow'));
    } catch(e){
      setMicUi(false); webRecognition = null;
      toast(T('tMicFail'));
    }
  }
  onTap($('micBtn'), startMic);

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
        tag.textContent = T('tagQa');
        wrap.appendChild(tag);
      }
      var actions = document.createElement('div');
      actions.className = 'msg-actions';
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'act-btn';
      copyBtn.textContent = T('copy');
      onTap(copyBtn, function(){ copyText(m.text, copyBtn); });
      var speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'act-btn';
      speakBtn.setAttribute('data-speak', m.id);
      speakBtn.textContent = (speakingMsgId === m.id) ? T('stopListen') : T('listen');
      onTap(speakBtn, function(){ speakMsg(m); });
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
      for (var i = 0; i < 3; i++){
        var dot = document.createElement('span');
        dot.className = 'dot';
        b.appendChild(dot);
      }
      d.appendChild(b);
      $('chatMessages').appendChild(d);
      scrollChatToBottom();
    }
  }

  function callApi(keys, messages, lang){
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
            lastErr = (k.label || t(lang, 'apiKeyWord')) + ': ' + res.status + (detail ? ' — ' + String(detail).slice(0, 100) : '');
            return next();
          });
        }
        return res.json().then(function(data){
          var text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
          if (text && String(text).trim()) return { ok: true, text: String(text).trim(), label: k.label || 'API' };
          lastErr = (k.label || t(lang, 'apiKeyWord')) + ': ' + t(lang, 'emptyReply');
          return next();
        });
      }).catch(function(e){
        if (timer) clearTimeout(timer);
        lastErr = (k.label || t(lang, 'apiKeyWord')) + ': ' + (e && e.name === 'AbortError' ? t(lang, 'timeoutErr') : t(lang, 'netErr'));
        return next();
      });
    }
    return next();
  }

  function getAnswer(text){
    var userLang = detectLang(text);
    var keys = apiKeys.filter(function(k){ return k.enabled !== false && k.key && k.baseUrl && k.model; });
    if (keys.length){
      var hist = chat.filter(function(m){
        return m.role === 'user' || (m.role === 'assistant' && (m.source === 'api' || m.source === 'qa'));
      }).slice(-8);
      var msgs = [{ role: 'system', content: systemPrompt(userLang) }];
      hist.forEach(function(m){ msgs.push({ role: m.role, content: m.text }); });
      return callApi(keys, msgs, userLang).then(function(res){
        if (res.ok) return { text: res.text, source: 'api' };
        var qa = findAnswer(text, mergedQA);
        if (qa) return { text: qa.a, source: 'qa' };
        return { text: fmt(t(userLang, 'answerError'), res.error ? res.error + '. ' : ''), source: 'error' };
      });
    }
    var hit = findAnswer(text, mergedQA);
    if (hit) return Promise.resolve({ text: hit.a, source: 'qa' });
    return Promise.resolve({ text: QA_MISS[userLang] || QA_MISS.mr, source: 'qa_miss' });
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
    if (sending){ toast(T('tSending')); return; }
    var input = $('chatInput');
    var text = input.value.trim();
    if (!text){ toast(T('tEmptySend')); input.focus(); return; }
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
      var userLang = detectLang(text);
      finishAnswer({ text: t(userLang, 'tErrorGeneric'), source: 'error' });
    });
  }

  function updateSendState(){
    var btn = $('chatSendBtn');
    var empty = !$('chatInput').value.trim();
    btn.classList.toggle('dim', empty && !sending);
    btn.innerHTML = sending ? '<span class="spinner"></span>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  }
  function autoGrowInput(){
    var el = $('chatInput');
    el.style.height = 'auto';
    el.style.height = Math.min(120, el.scrollHeight) + 'px';
  }

  onTap($('chatSendBtn'), sendChat);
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
  var inited = false;
  function init(){
    if (inited) return;
    inited = true;
    loadSettings();
    applyI18n();
    loadKeys();
    loadQA();
    loadBaseQA();
    loadChat();
    closeDrawer();
    renderLang();
    renderKeys();
    renderQA();
    renderChat();
    updateSendState();
    showTab('chat');
  }
  RT.init = init;

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('load', init);
})();
