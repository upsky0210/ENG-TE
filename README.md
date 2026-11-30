# 溪口英語探險隊

低年級（一、二年級合併）與三到六年級各有一張地圖。先用字卡練習發音，再做英翻中、中翻英、聽音選字和拼字任務。每輪抽 7 題，答對 5 題即拿到本站徽章。各站都精熟後開放該年級的總複習。自由練習有隨機 10 題和 500 分挑戰，錯題本可按年級回練。已作答的題目、徽章和進度保存在同一瀏覽器。

## 本機開啟

```sh
node scripts/check.mjs
node scripts/build.mjs
python -m http.server 8134 --bind 127.0.0.1 --directory dist
```

開啟 [本機網站](http://127.0.0.1:8134/)。建置會將 `site/` 與原始 `words.json` 複製到 `dist/`。GitHub Pages 工作流程在上傳 `dist/` 前執行資料檢查；GitHub 儲存庫的 Pages 來源設為 GitHub Actions。

## 資料與維護

- 字表採 Muse 核對的《英語千字王》107 年版手冊定稿 `words.json`，共 1,211 筆。各年級依類別分站並從同級字池抽取干擾項。四年級沿用試辦動詞站、形容詞站的關卡 ID 和進度。正式總複習使用獨立 ID。本階段沿用手冊原分級。
- 原始字庫的年級字串在讀取時轉成數字。完整單字或片語直接作為拼字答案，手冊明列的變形另收入 `site/spelling-variants.json`，以原詞條 ID 對應。用 `node scripts/check.mjs --audit` 可重抽各年級 10 字抽驗清單（grade-audit.md）。
- 發音採 Muse 提供的舊站錄音切片。五個年級區共接入 1,051 段 MP3。回填時將檔案放到 `site/audio/`，並於字庫的 `audio` 欄填入 `audio/檔名.mp3`。該欄為空的詞條不顯示發音按鈕，也不會出成聽音題。
- 版面沿用同系列的 [XKInfoSec](https://github.com/upsky0210/XKInfoSec) `17cba4c`。首頁的柯基犬與小獅王，以及春日草地、夏日海岸、秋日果園、冬日雪谷和夜間星空地圖，皆使用 ImageGen 繪成蠟筆插畫，存放於 `site/assets/`。站點資料定義於 `site/worlds.mjs`。

## 進度格式

`localStorage` key 為 `engte:pilot4:state:v1`。`version` 用於管理格式，`mastered` 保存精熟關卡 ID 集合，`wrongWordIds` 保存錯題詞條 ID 集合，`records` 依關卡 ID 保存 `{ best, score, at, total }`，`updatedAt` 為最近更新時間（Unix 毫秒）。`drafts` 保存瀏覽器上作答到一半的題目與本輪結果。這份格式供日後 Claude Code 接登入和同步時使用。
