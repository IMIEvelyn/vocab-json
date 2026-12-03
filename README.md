# IMI 專屬詞彙工具

教師透過 [GitHub Pages 正式入口](https://imievelyn.github.io/vocab-json/) 開啟翻譯站。教師授權管理中心決定入口和可使用的語言。老師在瀏覽器輸入自己的 Gemini API Key，翻譯請求直接送往 Google。教材偏好與自訂語言由瀏覽器依網站保存。

## 資料相容性

`dist/upstream/` 的標音、匯入驗證、辭典及 pinyin-pro 檔案沿用 [IMIEvelyn/imi-vocab-hub](https://github.com/IMIEvelyn/imi-vocab-hub/tree/cfcfbb28418049492b9f21d6987f65d41a9e2cbd) main 的原始檔。辭典資料保留教育部的授權與來源。正簡轉換採用 opencc-js 1.4.2，授權文件與依賴放在同一目錄。

輸出為 `{"rows":[...]}`。每字一列，七個欄位依序為詞彙組別、聲調、中文、拼音、注音、注音聲調、外語。同組各列存放相同的整詞翻譯。未勾選的標音欄保留空字串，第四至第六欄不移位。未能標音的字沿用原工具的空白標音與預設聲調，並提示老師校對。

執行 `node --test tests/material.test.mjs` 可驗證七欄資料與 main 匯入程式的往返和翻譯順序。

完成本次所有勾選的語言（至少兩種）後，可下載一個整批 JSON。檔案使用 `format: "imi-vocab-batch"` 和 `version: 1`，`languages` 依勾選順序列出各語的 `code`、`label` 和 `rows`。自訂語言的 `code` 為 `null`，以原本的 `label` 辨識。`combined.rows` 的外語欄使用全形斜線並列各語翻譯。各份 `rows` 沿用同一組詞彙編號及七欄格式。整批檔供詞序擴充整批匯入後直接讀取，目前可取出任一份 `rows`，用現有的七欄匯入程式驗證。

## GitHub Pages

在 Settings → Pages 將 Source 設為 GitHub Actions。`main` 更新後，網站會部署至 <https://imievelyn.github.io/vocab-json/>。

本機測試前，在 Linux 執行 `bash scripts/fetch-vendor.sh`。此指令下載與目前網站一致的辭典、pinyin-pro、OpenCC，並檢查各檔案的 SHA-256。GitHub Actions 會先完成同一檢查，再測試和發布 `dist/`。

## 教師授權接入

`dist/index.html` 是原網址的導向頁，`src/studio.html` 和 `src/app.js` 由具授權檢查的教師入口載入。修改翻譯介面時先更新 `src/`。授權入口的發布包使用同一個 GitHub 版本的 HTML、程式和已校驗的素材。發布更新時，將 `src/` 同步到課堂活動站的 `lib/translation-source/`，將 `dist/` 中的共用樣式、模組、圖檔與 `upstream/` 同步到 `public/vocab-json-assets/`，再發布授權入口。GitHub Pages 依原工作流程發布原網址的導向頁與共用資源。管理者從教師授權管理中心的「IMI 專屬詞彙 JSON 翻譯站」調整公開、指定教師或關閉設定。
