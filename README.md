# RT Agent

फोनमध्ये चालणारं मराठी AI ॲप — एका पानाचं वेब ॲप (no build step, no dependencies).

- Live web app (GitHub Pages): https://usagaminghubcom-oss.github.io/rt-agent/
- Repo: https://github.com/usagaminghubcom-oss/rt-agent

## काय आहे यात

- **चॅट (होम):** वरचा बार — मेनू, RT Agent लोगो + नाव, नवीन चॅट, प्रोफाइल. मध्यभागी "नमस्कार, मी RT Agent आहे / तुमचा स्मार्ट AI असिस्टंट / मी तुम्हाला कशी मदत करू शकतो?" आणि खाली एक गोल इनपुट बार — मायक्रोफोन आणि पाठवा. दुसरं काही होमवर नाही.
- **उत्तरं:** API की जोडलेली असेल तर उत्तर तुमच्याच कीतून येतं (OpenAI-सारखा `/chat/completions` पत्ता); की नसेल किंवा की चालली नाही तर शिकवलेल्या प्रश्न-उत्तरांतून. प्रत्येक उत्तराखाली **कॉपी** आणि **ऐक** बटणं.
- **सेटिंग्ज:** फक्त तीन गोष्टी —
  - **भाषा:** मराठी / हिंदी / English (उत्तरं आणि आवाज याच भाषेत).
  - **API की:** 20 पर्यंत की — जोडा, चालू/बंद करा, वर/खाली सरकवा (पहिली चालली नाही तर पुढची वापरली जाते), काढा.
  - **शिकवलेलं:** प्रश्न-उत्तर संग्रह — जोडा, काढा. API की नसेल तेव्हा उत्तरं यातून येतात.
- सगळा डेटा (की, चॅट, शिकवलेलं) फक्त फोनच्या `localStorage` मध्ये राहतो.
- पानाच्या खाली: **Made by Rohan Thakare**.

## रचना

```
index.html + app-core.js  — संपूर्ण वेब ॲप (Marathi UI, single page, no build step)
android/                  — Android WebView wrapper (package com.rtagent.app, app name "RT Agent")
  app/src/main/java/com/rtagent/app/MainActivity.java
  app/src/main/AndroidManifest.xml
  app/src/main/res/...    — strings, theme
tools/build_icons.py      — launcher icons (Pillow)
.github/workflows/build-apk.yml — APK बिल्ड (फक्त हाताने चालवायचा)
```

## APK

सध्या वेब ॲपच वापरात आहे आणि APK आपोआप बांधला जात नाही — `main` वर push केल्यावर workflow चालत नाही.
APK हवा असेल तेव्हा GitHub → **Actions** → **Build RT Agent APK** → **Run workflow** दाबा.
बनलेला APK `apk-latest` release मध्ये `RT-Agent-debug.apk` म्हणून मिळतो.
APK मध्ये वेब ॲपच्या `index.html` आणि `app-core.js` या दोन फाइल्स `android/app/src/main/assets/www/` मध्ये copy होतात.

## डेटा कुठे राहतो

| काय | localStorage key |
|---|---|
| चॅट | `rtagent_chat_v1` |
| API की | `rtagent_keys_v1` |
| शिकवलेलं (प्रश्न-उत्तरं) | `rtagent_qa_v1` |
| सेटिंग्ज (भाषा) | `rtagent_settings_v1` |
