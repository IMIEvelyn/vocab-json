# IMI 專屬詞彙工具

獨立的靜態教師端。啟動任何靜態 HTTP 伺服器並以 `dist/` 為根目錄即可使用。Google Gemini Key 在老師的瀏覽器頁面中輸入，請求直接送往 Google，教材偏好與自訂語言儲存在瀏覽器本機。

## 資料相容性

`dist/upstream/` 的標音、匯入驗證、辭典及 pinyin-pro 檔案沿用 [IMIEvelyn/imi-vocab-hub](https://github.com/IMIEvelyn/imi-vocab-hub/tree/cfcfbb28418049492b9f21d6987f65d41a9e2cbd) main 的原始檔。辭典資料保留教育部的授權與來源。正簡轉換採用 opencc-js 1.4.2，授權文件與依賴放在同一目錄。

輸出為 `{"rows":[...]}`。每字一列，七個欄位依序為詞彙組別、聲調、中文、拼音、注音、注音聲調、外語。同組各列存放相同的整詞翻譯。未勾選的標音欄保留空字串，第四至第六欄不移位。未能標音的字沿用原工具的空白標音與預設聲調，並提示老師校對。

執行 `node --test tests/material.test.mjs` 可驗證七欄資料與 main 匯入程式的往返和翻譯順序。

## GitHub Pages

在 Settings → Pages 將 Source 設為 GitHub Actions。`main` 更新後，網站會部署至 <https://imievelyn.github.io/vocab-json/>。

本機測試前，在 Linux 執行 `bash scripts/fetch-vendor.sh`。此指令下載與目前網站一致的辭典、pinyin-pro、OpenCC，並檢查各檔案的 SHA-256。GitHub Actions 會先完成同一檢查，再測試和發布 `dist/`。
