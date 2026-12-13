// 從 osicon 的 dist 產生 ldiconpicker 用的資料 ( dist/data/ ).
//
//    node tool/build-data.js [osicon dist 路徑]   # 預設 ../osicon/dist
//
// 產出:
//  - index.json        各組資訊 ( 名稱、作者、授權、repo、數量 ) 與分類清單 ( 含中文名 )
//  - set/<set>.json    一組的所有圖示: { id, vb, icons: [[名稱, 分類, 內容, viewBox?], ...] }
//                      內容是 <svg> 內部的標記, 顏色已改回 currentColor; viewBox 與 vb 相同時省略
//  - search.json       搜尋用: { cats: [分類 id], sets: { <set>: [[名稱, 分類序號, tags?], ...] } }, tags 以空白分隔
//  - zh.json           英文單字 → 中文關鍵字 ( 逗號分隔 ), 來源 tool/zh/*.tsv
//  - license/<set>.txt 上游 LICENSE 全文
const fs = require("fs");
const path = require("path");

const src = path.resolve(process.argv[2] || path.join(__dirname, "../../osicon/dist"));
const out = path.join(__dirname, "../dist/data");
const zhcat = require("./zh-cats.json");

// 白名單: osicon 只用到這些元素與屬性, 其餘出現就整個圖示略過, 確保輸出可直接內嵌
const tags = new Set(["g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
const attrs = new Set([
  "d", "x", "y", "cx", "cy", "r", "rx", "ry", "x1", "y1", "x2", "y2", "points", "width", "height", "transform",
  "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray",
  "fill-rule", "clip-rule", "opacity", "fill-opacity", "stroke-opacity", "style"
]);

const color = (v) => /^(#000|#000000|black|currentColor)$/i.test(v) ? "currentColor" : v;

// 回傳 { vb, body } 或錯誤訊息字串
function convert(svg) {
  svg = svg.replace(/<!--[\s\S]*?-->/g, "").trim();
  const m = /^<svg([^>]*)>([\s\S]*)<\/svg>$/.exec(svg);
  if(!m) { return "no svg root"; }
  const vb = (/viewBox="([^"]+)"/.exec(m[1]) || [])[1];
  if(!vb) { return "no viewBox"; }
  let err = null;
  const body = m[2].replace(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g, (all, close, tag, attr, self) => {
    if(!tags.has(tag)) { err = err || `tag ${tag}`; }
    if(close) { return `</${tag}>`; }
    attr = attr.replace(/\s*([a-zA-Z:-]+)="([^"]*)"/g, (a, k, v) => {
      if(!attrs.has(k)) { err = err || `attr ${k}`; }
      if(k == "style" && /url\(|expression|@import|javascript:/i.test(v)) { err = err || "style"; }
      if(k == "fill" || k == "stroke") { v = color(v); }
      return ` ${k}="${v}"`;
    });
    if(attr.replace(/\s*[a-zA-Z][a-zA-Z0-9:-]*="[^"]*"/g, "").trim()) { err = err || "malformed attr"; }
    return `<${tag}${attr}${self ? "/" : ""}>`;
  }).replace(/>\s+</g, "><").replace(/\s+\/>/g, "/>").trim();
  if(/[<>]/.test(body.replace(/<[^<>]+>/g, ""))) { err = err || "stray bracket"; }
  return err || {vb, body};
}

function words(s) { return s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w); }

fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(path.join(out, "set"), {recursive: true});
fs.mkdirSync(path.join(out, "license"), {recursive: true});

const index = JSON.parse(fs.readFileSync(path.join(src, "index.json"), "utf8"));
const search = {cats: index.cats.map((c) => c.id), sets: {}};
const sets = [];
let skipped = 0;
for(const meta of index.sets) {
  const data = JSON.parse(fs.readFileSync(path.join(src, "data", meta.id + ".json"), "utf8"));
  const list = [];
  const vbs = {};
  for(const [name, cat, , tagList] of data.icons) {
    const ret = convert(fs.readFileSync(path.join(src, "svg", meta.id, name + ".svg"), "utf8"));
    if(typeof ret == "string") {
      console.warn(`skip ${meta.id}:${name} - ${ret}`);
      skipped++;
      continue;
    }
    vbs[ret.vb] = (vbs[ret.vb] || 0) + 1;
    const nw = new Set(words(name));
    const tw = [...new Set(tagList.filter((t) => !t.startsWith("$")).flatMap(words))].filter((w) => !nw.has(w));
    list.push({name, cat, tags: tw.join(" "), ...ret});
  }
  const vb = Object.entries(vbs).sort((a, b) => b[1] - a[1])[0][0];
  const icons = list.map((i) => i.vb == vb ? [i.name, i.cat, i.body] : [i.name, i.cat, i.body, i.vb]);
  fs.writeFileSync(path.join(out, "set", meta.id + ".json"), JSON.stringify({id: meta.id, vb, icons}));
  search.sets[meta.id] = list.map((i) => {
    const r = [i.name, search.cats.indexOf(i.cat)];
    return i.tags ? r.concat([i.tags]) : r;
  });
  const {cats, ...rest} = meta;
  sets.push({...rest, count: list.length, cats});
  const lic = path.join(src, "license", meta.id + ".txt");
  if(fs.existsSync(lic)) { fs.copyFileSync(lic, path.join(out, "license", meta.id + ".txt")); }
}
const cats = index.cats.map((c) => ({id: c.id, name: c.name, zh: zhcat[c.id] || c.name}));
fs.writeFileSync(path.join(out, "index.json"), JSON.stringify({
  source: "osicon", updated: index.updated, sets, cats
}, null, 1));
fs.writeFileSync(path.join(out, "search.json"), JSON.stringify(search));

// 中文關鍵字
const zh = {};
const zhdir = path.join(__dirname, "zh");
for(const f of fs.readdirSync(zhdir).filter((f) => /\.tsv$/.test(f)).sort()) {
  for(const line of fs.readFileSync(path.join(zhdir, f), "utf8").split("\n")) {
    const [w, v] = line.split("\t");
    const terms = (v || "").split(/[,，、]/).map((t) => t.trim()).filter((t) => t);
    if(w && terms.length) { zh[w.trim().toLowerCase()] = terms.join(","); }
  }
}
fs.writeFileSync(path.join(out, "zh.json"), JSON.stringify(zh));

const total = sets.reduce((a, s) => a + s.count, 0);
console.log(`${sets.length} sets, ${total} icons, ${skipped} skipped, ${Object.keys(zh).length} zh words -> ${out}`);
