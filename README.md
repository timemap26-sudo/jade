# Jade 水晶手串

水晶手串網路商店，部署在 GitHub Pages：<https://timemap26-sudo.github.io/jade/>

- 商店：商品瀏覽、推車、填地址下單，美金計價，只寄海外
- 塔羅：選主題、問題與時間，抽三張牌，推薦寶石與店內手串
- 易卦：輸入生日，以梅花易數起卦並計算五行，推薦寶石與店內手串
- 店主後台：<https://timemap26-sudo.github.io/jade/admin.html>

## 開店前要做的兩件事

1. **連接後台**：打開後台，照畫面建立一把只限 `jade` 的 GitHub 金鑰，之後就能上傳照片、標價。
2. **開通收單**：後台「收單」頁有步驟。訂單會寫進你自己的 Google 試算表並寄信通知。也可以先在「設定」填 LINE 或 Email，由買家把訂單傳給你。

沒有開通收單前，結帳頁會明白告訴買家訂單不會送出。

所有金額都是美金（US$），可以有小數。運費是所有國家同一個價格，在後台「設定」修改。

## 刷卡

買家在結帳頁選信用卡後，會到 PayPal 的頁面付款，再回到網站。建立付款單、核對金額和扣款都在 `apps-script/Code.gs` 執行，PayPal 的 Secret 只放在 Apps Script 的「指令碼屬性」，不進這個儲存庫。開通步驟在後台「收單」頁；沒開通前，結帳頁不會出現信用卡。`PAYPAL_ENV` 沒有寫 `live` 時一律是測試模式。

試算表狀態「等待刷卡」表示還沒付款，「已刷卡付款」才可以出貨。退款請到 PayPal 處理。訂單成立後庫存不會自動扣除，售出後請在後台改庫存。

## 檔案

| 位置 | 內容 |
| --- | --- |
| `data/products.json`、`data/store.json` | 商品與商店設定，由後台寫入。這個儲存庫是公開的，不要放買家資料 |
| `images/p/` | 後台上傳的照片 |
| `social/` | FB 貼文文案與圖片 |
| `images/sample/` | 示意商品圖，電腦繪製，可從後台一鍵刪除 |
| `assets/js/stones.js` | 寶石字典（五行、寓意、小名） |
| `assets/js/countries.js` | 可寄送的國家與地區 |
| `assets/js/i18n.js` | 語言切換：繁體寫在程式裡，簡體即時轉換 |
| `assets/js/en.js` | 英文文案（中文原文 → 英文）；改了中文文案，這裡的對應也要一起改 |
| `assets/js/tarot-data.js`、`iching-data.js` | 牌義與卦義 |
| `apps-script/Code.gs` | 收單程式，貼到 Google Apps Script 使用 |

純靜態網站，不需要編譯。本機預覽：`python3 -m http.server`。

第三方：[lunar-javascript](https://github.com/6tail/lunar-javascript)（MIT）、簡繁轉換 [opencc-js](https://github.com/nk2028/opencc-js)（MIT）。

## 語言

頁首可切換繁體、簡體、英文，也可以用網址指定：`?lang=hant`、`?lang=hans`、`?lang=en`。商品的英文名稱和說明在後台填，沒填就顯示中文。訂單內容固定用繁體中文寄給店家。
