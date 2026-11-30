# 各年級發音交接｜2026-11-30

[開啟逐字複核頁](https://upsky0210.github.io/ENG-TE/audio-review/) · [開啟學生站](https://upsky0210.github.io/ENG-TE/)

## 試聽範例

- [四年級 believe（453）](https://upsky0210.github.io/ENG-TE/audio-review/#453) 可依序按「播放舊版切片」、「聽原音前後文」、「播放本次切片」，比較英文結尾和後面的中文。
- [四年級 know（469）](https://upsky0210.github.io/ENG-TE/audio-review/#469) 是短字複核例。請聽同節前後單字及中文意思，確認聽到的是「知道」的英文。
- [六年級複核清單](https://upsky0210.github.io/ENG-TE/audio-review/) 可在年級選單選 6，再搜尋 chopsticks 或 wallet。624 的內容是餐具；衣服、配件的來源尚待定位。

## 本次交付

| 年級 | 詞條 | 原音 | 合成發音 | 待人工複核 |
| --- | ---: | ---: | ---: | ---: |
| 低年級（一、二年級） | 302 | 273 | 29 | 0 |
| 三年級 | 134 | 111 | 23 | 0 |
| 四年級 | 197 | 167 | 0 | 30 |
| 五年級 | 282 | 253 | 0 | 29 |
| 六年級 | 296 | 256 | 0 | 40 |
| 合計 | 1,211 | 1,060 | 52 | 99 |

表中是本次發布時的數字。最新狀態以複核頁的逐字紀錄為準。自動通過仍可能有口音、同音字或字首字尾切不乾淨的問題，尚待人工抽聽。待複核的字在學生站保留字卡及可用的文字題型。複核頁有候選切片時可試聽，有些詞條只能從整節錄音找起。

低年級和三年級的 52 段補音採美式英語，其中 47 段使用 Kokoro v1.0，5 段使用 Microsoft Zira。檔案存於 `site/audio/synthetic/`。在複核頁選「合成發音」可逐字試聽，有候選原音的詞條也可直接比較。找到合格切點後，沿用下方的人工確認指令，即可改用原音。[Kokoro 模型與音色](https://huggingface.co/hexgrad/Kokoro-82M)

## 對齊與反查

使用 27 段低年級、23 段三年級、25 段四年級、31 段五年級和 24 段六年級整節錄音。先做整節英中轉錄，取英文出現時間，依手冊類別與單字順序比對，允許跳過未讀或漏辨的字，再用附近語音能量和停頓修整切點。將候選片段單獨交給 wav2vec2 英文 CTC 和 Whisper 辨識，辨識器沒有取得題目的正解。遇到短字、數字或疑似中英相黏，再用英文專用模型及較大的多語模型核對。複核頁列出的辨識文字保留模型原本的輸出，可直接與實際聲音比較。

六年級 622 的錄音內容是科技，623 是學校，624 是餐具。工作區另有帶類別名稱的 MP3 版本，這三個編號的聲音抽段比對均與對應編號 M4A 高度相符。請依實際音訊內容定位 pocket、wallet 的來源。

## 核聽與修改

1. 在複核頁選年級與「待複核」，或查詢英文與 ID。聽原音前後文，確認整個詞或完整片語、語序與後續中文解釋。網址末尾的 ID 可以直接分享。
2. 選擇正確的整節錄音，填寫英文起訖秒數，按「試聽這一段」。留意子音起頭、尾音、複數及片語最後一個字。網頁上的調整可反覆試聽，正式修改使用頁面產生的指令。
3. 在家中的電腦開啟最新的 ENG-TE 儲存庫。首次可執行 `git clone https://github.com/upsky0210/ENG-TE.git`，進入專案根目錄。已有專案時執行 `git pull --ff-only`。準備 Python 3、Node.js、ffmpeg 和 ffprobe，並確認這些指令可在終端機使用。
4. 執行頁面產生的 `python scripts/approve_audio.py 詞條ID 錄音編號 起點秒 終點秒`。工具會讀取已隨專案發布的原音，產出 MP3，同步寫入字庫及複核清單，標記為「人工確認」。若發現線上片段有錯且尚未找到正確切點，可執行 `python scripts/approve_audio.py 詞條ID --withdraw`，先退回待複核。
5. 執行以下指令檢查並在本機試聽。網站入口為 [本機複核頁](http://127.0.0.1:8134/audio-review/)。

```sh
node scripts/check.mjs
node scripts/build.mjs
python -m http.server 8134 --bind 127.0.0.1 --directory dist
```

6. 確認後在另一個終端機提交。只加入這次修改的切片與兩份資料檔，推送後可在 [Actions](https://github.com/upsky0210/ENG-TE/actions) 確認部署並用正式網址重聽。

```sh
git add -- words.json site/audio-review/entries.json site/audio/reviewed/
git diff --cached --stat
git commit -m "Correct reviewed word audio"
git push
```

## 接手檔案

- `words.json` 的 `audio` 是學生站唯一的單字發音來源。
- `site/audio-review/entries.json` 按穩定詞條 ID 保存狀態、詞義、舊片、新片或候選片、實際來源編號、起訖秒數及辨識結果。起訖缺漏時，前後文按鈕會從估計位置播放，請自行定位。
- `site/audio-review/sources/` 保存 130 段整節錄音，在家可直接使用。`site/audio/reviewed/` 是學生站發音；`site/audio-review/candidates/` 是仍需確認的候選片。
- 低年級原有的 101–127 M4A 解碼報錯。本次使用二年級資料夾裡同編號的整節錄音，擷取音軌轉為 M4A。三年級直接使用 301–323 M4A。
