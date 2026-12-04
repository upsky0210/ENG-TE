# 溪口英語探險隊｜全合成比較版

全站 1,211 個詞條採美式英語合成。先切到 `synthetic-only`，再於專案根目錄執行以下指令。本機進度儲存在全合成版專用的瀏覽器欄位。

```sh
node scripts/check.mjs
node scripts/build.mjs
python -m http.server 8144 --bind 127.0.0.1 --directory dist-synthetic
```

- [全合成版學生站](http://127.0.0.1:8144/)
- [全合成版發音對照頁](http://127.0.0.1:8144/audio-review/)
- [目前的正式站](https://upsky0210.github.io/ENG-TE/)

發音對照頁可依年級、英文或 ID 找詞條。每個詞條都有直接開啟正式站同一單字的連結，可切換分頁比較。正式站部分詞條已採用合成補音，頁面會顯示來源。

分支的 GitHub Actions 也會產出 `ENG-TE-synthetic-only` 網站 ZIP。下載解壓後，在解壓資料夾執行 `python -m http.server 8144 --bind 127.0.0.1` 即可試用。用瀏覽器開啟本機網址以載入詞庫。

全部 1,211 段都用 Kokoro 的美式英語（2026-12-04 把原本 1,094 段 Microsoft Zira 換掉，以 af_heart 為主；語音辨識聽不出來的字改用 af_bella 或 af_sarah）。字形相同而讀音會隨詞義變化時，採字庫中文詞義指定讀法。每個詞條的實際讀法及合成音色可在對照頁查看。[Kokoro 模型與音色](https://huggingface.co/hexgrad/Kokoro-82M)
