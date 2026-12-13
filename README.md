# @loadingio/iconpick

開源圖示集的圖示選擇器 ( 全域變數 / 模組匯出為 `ldiconpicker` ). 資料來自 `osicon` ( 11 組、約 1.9 萬個圖示 ), 依圖示集 lazy load.

 - 搜尋: 英文名稱 / tags, 與繁體中文關鍵字 ( 約 4500 個英文單字的中文對照 )
 - 圖示集切換、通用分類篩選 ( 31 類 )
 - 選定後回傳可直接內嵌的 svg 字串 ( 只含白名單元素與屬性, 顏色用 `currentColor` ) 與穩定 id ( `lucide:star` )
 - 每個圖示可取得所屬圖示集的授權資訊, 可彙整成 credits
 - 不依賴其他套件, script tag 載入即可


## 安裝與載入

    npm install @loadingio/iconpick

    <link rel="stylesheet" href="@loadingio/iconpick/index.min.css">
    <script src="@loadingio/iconpick/index.min.js"></script>
    <script>
    ldiconpicker.config({base: "@loadingio/iconpick/data/"});
    </script>

`base` 是資料目錄的網址: 發布的套件中為 `data/`, repo 中為 `dist/data/`. 資料需放到可存取的位置.


## 圖示 id

格式為 `<圖示集>:<名稱>`, 例如 `lucide:star`、`tabler:phone`、`material:home`. 存這個 id 即可之後重新取用.


## 圖示物件

`ldiconpicker.icon`、`ldiconpicker.get` 與 `pick` 事件回傳的物件:

    {
      id: "lucide:star", set: "lucide", name: "star", cat: "shapes",
      viewBox: "0 0 24 24",
      body: "<g ...>...</g>",          # svg 內部標記
      svg: "<svg ...>...</svg>",       # 可直接內嵌
      credit: {
        set: "lucide", name: "Lucide", author: "Lucide Contributors", version: "1.64.0",
        license: {id: "ISC", name: "ISC License", url: "..."},
        repo: "https://github.com/lucide-icons/lucide", homepage: "https://lucide.dev"
      }
    }

`svg` 的根節點帶 `fill="currentColor"`, 線條圖示的 `stroke` 也是 `currentColor`, 顏色跟著 CSS `color` 走.
預設 `width="1em" height="1em"`, 大小跟著 `font-size` 走; 可用 `size` 選項改 ( `false` 為不加 ).


## 彈出視窗

    ldiconpicker.get({value: "lucide:star"}).then (icon) ->
      if !icon => return   # 取消
      node.innerHTML = icon.svg
      save icon.id

選項與 widget 相同 ( 見下方 ). Esc 或點背景取消.


## Widget

    picker = new ldiconpicker({root: "#picker", value: "lucide:star"})
    picker.on \pick, (icon) -> ...

選項:

 - `root`: 容器元素或 selector. widget 會撐滿容器高度, 容器需給高度
 - `base`: 資料目錄, 同 `ldiconpicker.config`
 - `value`: 初始選取的圖示 id
 - `set`: 初始顯示的圖示集. 預設為 `value` 所屬的圖示集, 或 `lucide`
 - `sets`: 可選的圖示集 id 陣列 ( 順序即選單順序 ), 預設全部
 - `lang`: `zh-TW` ( 預設 ) 或 `en`
 - `i18n`: 有 `t(key)` 的 i18n 物件, 可選
 - `size`: 回傳 svg 的寬高, 預設 `1em`
 - `footer`: 是否顯示下方的選取資訊與按鈕, 預設 `true`
 - `pageSize`: 單一圖示集時每頁數量, 預設 240
 - `pageSizeAll`: 全部圖示集搜尋時每頁數量, 預設 96 ( 只載入這頁用到的圖示集 )

事件:

 - `select`: 點選圖示, 參數為圖示物件
 - `pick`: 按「使用」或雙擊圖示, 參數為圖示物件
 - `cancel`: 按「取消」

方法:

 - `getValue()` / `setValue(id)`
 - `focus()`: 聚焦搜尋框

外觀可透過 CSS 變數調整: `--ldip-bg`、`--ldip-fg`、`--ldip-sub`、`--ldip-line`、`--ldip-hover`、`--ldip-accent`、`--ldip-cell`.


## 無介面 API

 - `ldiconpicker.config({base})`
 - `ldiconpicker.icon(id, {size, title})`: 取得圖示物件. `title` 有給時 svg 帶 `role="img"` 與 `aria-label`
 - `ldiconpicker.search(q, {sets, cat, limit})`: 回傳 `[{id, set, name, cat}]`, 依相關度排序
 - `ldiconpicker.credits(ids)`: 依圖示集彙整授權資訊, 回傳 `[{set, name, author, version, license, repo, homepage, icons: [名稱...]}]`
 - `ldiconpicker.sets()`: 所有圖示集的授權資訊
 - `ldiconpicker.cats()`: 分類清單 `[{id, name, zh}]`
 - `ldiconpicker.toSvg({body, vb, size, title})`

匯出頁面時列 credits 的例子:

    ldiconpicker.credits(ids).then (list) ->
      list.map (c) -> "#{c.name} ( #{c.license.id} ) - #{c.homepage or c.repo}"


## 資料

由 `tool/build-data.js` 從 `osicon` 的 dist 產生到 `dist/data/`:

    npm run data                          # 預設讀 ../osicon/dist
    node tool/build-data.js <osicon dist>

 - `index.json`: 各組資訊與分類 ( 約 12KB ), 一開始就載入
 - `set/<set>.json`: 一組的所有圖示內容, 顯示或取用該組圖示時才載入 ( gzip 後 6KB 到 1.1MB, Carbon 與 Material 最大 )
 - `search.json`: 搜尋索引 ( 名稱、分類、tags, gzip 後約 240KB ), 第一次搜尋時載入
 - `zh.json`: 中文關鍵字對照 ( gzip 後約 55KB ), 第一次輸入中文時載入
 - `license/<set>.txt`: 上游 LICENSE 全文

轉換時用白名單檢查元素 ( `g path rect circle ellipse line polyline polygon` ) 與屬性, 不符的圖示略過不收;
`#000` / `black` 改回 `currentColor`.

中文關鍵字來源是 `tool/zh/*.tsv` ( `英文單字<TAB>中文1,中文2` ), 由 LLM 翻譯, 可直接修改後重跑 `npm run data`.
分類中文名在 `tool/zh-cats.json`.


## 開發

    npm install
    npx fedep              # 前端相依套件複製到 web/static/assets/lib/
    npm run data
    ./build                # dist/index.* 並複製到 web/static/assets/lib/@loadingio/iconpick/dev/
    npm start              # demo 站 ( web/src/pug, @zbryikt/template )


## 授權

程式碼為 MIT License. 圖示依各圖示集的授權 ( MIT、ISC、Apache-2.0 ), 見 `dist/data/license/`.
