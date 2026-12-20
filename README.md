# RT Agent

फोनमध्येच चालणारं मराठी AI एजंट ॲप — एक पानाचं वेब ॲप (no build step, no dependencies) + Android WebView wrapper + GitHub Actions ने तयार होणारा APK.

- Live web app (GitHub Pages): https://usagaminghubcom-oss.github.io/rt-agent/
- Latest APK: [RT-Agent-debug.apk](https://github.com/usagaminghubcom-oss/rt-agent/releases/download/apk-latest/RT-Agent-debug.apk)
- Repo: https://github.com/usagaminghubcom-oss/rt-agent

## काय आहे यात

- **होम (चॅट):** ChatGPT-सारखी होम स्क्रीन — वर हॅमबर्गर मेनू, RT Agent लोगो + AI बॅज, नवीन चॅट आणि प्रोफाइल; मध्ये मोठा लोगो आणि "नमस्कार, मी RT Agent आहे / तुमचा स्मार्ट AI असिस्टंट / मी तुम्हाला कशी मदत करू शकतो?"; खाली गोल इनपुट बार (+, मायक्रोफोन, पाठवा) आणि शोध / विचार / इमेज / फाइल / अधिक या सोयी.
- **उत्तरं:** प्रत्येक उत्तराखाली **कॉपी** आणि **ऐक** (आवाजात, Android TextToSpeech किंवा browser speechSynthesis) बटणं. प्रत्येक उत्तर फोनमध्येच साठतं.
- **API की:** सेटिंग्जमध्ये स्वतःच्या OpenAI-सारख्या की (/chat/completions) 10 पर्यंत जोडता येतात (OpenAI, OpenRouter, Groq, DeepSeek, Gemini, Mistral, Together प्रीसेटसह). की फक्त फोनच्या localStorage मध्ये राहतात; एक की चालली नाही तर पुढची आपोआप वापरली जाते. की नसेल तर उत्तरं साठवलेल्या प्रश्न-उत्तरांतून येतात.
- **सोयी:** शोध (ब्राउझरमध्ये DuckDuckGo शोध), विचार मोड (सविस्तर उत्तर), इमेज बनव (OpenAI-सारखी की असल्यास), फाइल/इमेज जोडा, मायक्रोफोनने बोलून विचारा.
- **सेटिंग्ज:** System prompt, भाषा (मराठी/हिंदी/English), temperature, max tokens, आठवणीतील संदेश, auto-speak, बोलण्याचा वेग, थीम (फिकट/गडद/फोननुसार), अक्षरांचा आकार, प्रश्न-उत्तर संग्रह (जोडा/काढा/निर्यात/आयात), चॅट इतिहास काढणं, सेटिंग्ज रीसेट, सगळा डेटा काढणं.
- **व्हिडिओ बनव:** फोटो + शब्द + गाणं निवडून ब्राउझरमध्येच उभा 720×1280 व्हिडिओ (canvas + MediaRecorder) आणि डाउनलोड.
- **ब्राउझर:** पत्ता टाकून ॲपमध्येच उघडा; अडले तर फोनच्या ब्राउझरमध्ये "बाहेर उघडा".

सगळा डेटा (की, चॅट, प्रश्न-उत्तरं) फक्त फोनमध्येच राहतो. पानाच्या खाली: **Made by Rohan Thakare**.

## रचना

```
index.html + app-core.js + app-tools.js — संपूर्ण वेब ॲप (Marathi UI, single page, no build step)
android/                            — Android WebView wrapper (package com.rtagent.app, app name "RT Agent")
  app/src/main/java/com/rtagent/app/MainActivity.java
  app/src/main/AndroidManifest.xml
  app/src/main/res/...              — strings, theme
tools/build_icons.py                — launcher icons (Pillow) बिल्डच्या वेळी तयार करतो
.github/workflows/build-apk.yml     — debug APK बांधून artifact + apk-latest release वर टाकतो
```

## Build

`main` वर push केल्यावर (किंवा Actions मधून workflow_dispatch) APK आपोआप बनतो:

- Actions artifact: `rt-agent-debug-apk`
- Release: `apk-latest` → `RT-Agent-debug.apk`

APK मध्ये वेब ॲपच्या तिन्ही फाइल्स `android/app/src/main/assets/www/` मध्ये copy होऊन `https://appassets.androidplatform.net/assets/www/index.html` वरून WebView मध्ये उघडतात (offline चालतं; ब्राउझर टॅब आणि API साठी इंटरनेट लागतं).
WebView मधून फाइल निवड, डाउनलोड (Downloads → RT Agent), कॉपी, ऐक (Android TextToSpeech) आणि बोलून विचारा (Android SpeechRecognizer) साठी native bridge आहे.
