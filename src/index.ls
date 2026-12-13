# ldiconpicker - 開源圖示集的圖示選擇器
#  - 資料由 tool/build-data.js 產生 ( dist/data/ ), 依圖示集 lazy load
#  - 回傳的 svg 只含白名單內的元素 / 屬性, 顏色用 currentColor

i18n-res =
  en:
    "search": "Search icons ..."
    "all sets": "All sets"
    "all": "All"
    "use": "Use"
    "cancel": "Cancel"
    "loading": "Loading ..."
    "no result": "No icons found."
    "type to search": "Type keywords to search all sets."
    "more": "Load more"
  "zh-TW":
    "search": "搜尋圖示 ( 中英文皆可 ) ..."
    "all sets": "全部圖示集"
    "all": "全部"
    "use": "使用"
    "cancel": "取消"
    "loading": "載入中 ..."
    "no result": "找不到符合的圖示。"
    "type to search": "輸入關鍵字以搜尋全部圖示集。"
    "more": "載入更多"

cjk = /[　-鿿豈-﫿]/
esc = -> "#it".replace /[&<>"']/g, -> {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[it]
words = -> "#{it or ''}".toLowerCase!split(/[^a-z0-9]+/).filter(->it)

# 資料存取 ( 共用快取 ). 各 Promise 只發一次請求
store =
  base: ''
  cache: {}
  fetch: (p) ->
    if @cache[p] => return that
    url = @base.replace(/\/?$/, '/') + p
    @cache[p] = fetch url
      .then (r) -> if r.ok => r.json! else Promise.reject new Error("ldiconpicker: fetch #url failed (#{r.status})")
      .catch (e) ~> delete @cache[p]; Promise.reject e
  index: -> @fetch 'index.json'
  zh: -> @fetch 'zh.json'
  # 一組的圖示: { id, vb, map: { 名稱: [分類, 內容, viewBox] }, list: [名稱...] }
  set: (id) ->
    k = "set:#id"
    if @cache[k] => return that
    @cache[k] = @fetch("set/#id.json").then (d) ->
      map = {}
      list = d.icons.map (i) -> map[i.0] = [i.1, i.2, i.3 or d.vb]; i.0
      {id: d.id, vb: d.vb, map, list}
  # 搜尋索引: { <set>: [{name, cat, w: 名稱單字, t: tags 單字}] }
  search: ->
    if @cache.search => return that
    @cache.search = @fetch("search.json").then (d) ->
      ret = {}
      for k, list of d.sets =>
        ret[k] = list.map (i) -> {name: i.0, cat: d.cats[i.1], w: words(i.0), t: words(i.2)}
      ret

parse-id = (id = '') ->
  [set, name] = "#id".split ':'
  if !(set and name) => null else {set, name}

# 把內容包成可內嵌的 svg 字串
# size 為 false 時不加寬高
to-svg = ({body, vb, size = '1em', title}) ->
  sz = if size != false => " width=\"#{esc size}\" height=\"#{esc size}\"" else ''
  label = if title => " role=\"img\" aria-label=\"#{esc title}\"" else ' aria-hidden="true"'
  """<svg xmlns="http://www.w3.org/2000/svg" viewBox="#vb"#sz fill="currentColor"#label>#body</svg>"""

# 中文 → 英文單字. 中文詞與查詢互相包含即算, 完全相同的分數較高
zh-lookup = (zh, q) ->
  ret = {}
  for w, v of zh =>
    for t in v.split(',') =>
      s = if t == q => 3 else if t.length >= 2 and q.includes(t) => 2 else if q.length >= 2 and t.includes(q) => 1 else 0
      if s > (ret[w] or 0) => ret[w] = s
  ret

# 一個查詢詞對一個圖示的分數, 0 表示不符
score-term = (icon, term) ->
  if term.zh =>
    best = 0
    for w, s of term.zh =>
      if w in icon.w => best = Math.max(best, s * 3)
      else if w in icon.t => best = Math.max(best, s)
    return best
  t = term.en
  if icon.name == t => return 20
  if t in icon.w => return 12
  if icon.w.some(-> it.startsWith t) => return 8
  if icon.name.includes t => return 5
  if t in icon.t => return 3
  if icon.t.some(-> it.startsWith t) => return 1
  0

search = (q, opt = {}) ->
  q = "#{q or ''}".trim!toLowerCase!
  if !q => return Promise.resolve []
  Promise.all [store.index!, store.search!, (if cjk.test(q) => store.zh! else Promise.resolve {})]
    .then ([index, idx, zh]) ->
      sets = (opt.sets or index.sets.map(-> it.id)).filter -> idx[it]
      terms = q.split(/\s+/).flatMap (t) ->
        if !cjk.test(t) => return words(t).map -> {en: it}
        z = zh-lookup zh, t
        if !Object.keys(z).length => return [{zh: {}}]
        [{zh: z}]
      ret = []
      sets.map (s, si) ->
        for ic in idx[s] =>
          if opt.cat and ic.cat != opt.cat => continue
          total = 0
          for term in terms =>
            v = score-term ic, term
            if !v => total = 0; break
            total += v
          if total => ret.push {id: "#s:#{ic.name}", set: s, name: ic.name, cat: ic.cat, score: total, si}
      ret.sort (a, b) -> (b.score - a.score) or (a.si - b.si) or (a.name.length - b.name.length)
      ret = ret.map ({id, set, name, cat}) -> {id, set, name, cat}
      if opt.limit => ret.slice(0, opt.limit) else ret

set-info = (index, id) -> index.sets.filter(-> it.id == id).0

license-of = (s) ->
  set: s.id, name: s.name, author: s.author, version: s.version
  license: s.license, repo: s.repo, homepage: s.homepage

icon = (id, opt = {}) ->
  if !(p = parse-id id) => return Promise.reject new Error("ldiconpicker: invalid icon id '#id'")
  Promise.all [store.index!, store.set(p.set)]
    .then ([index, set]) ->
      if !(s = set-info index, p.set) or !(i = set.map[p.name]) =>
        return Promise.reject new Error("ldiconpicker: icon '#id' not found")
      id: "#{p.set}:#{p.name}", set: p.set, name: p.name, cat: i.0, viewBox: i.2, body: i.1
      svg: to-svg({body: i.1, vb: i.2} <<< opt{size, title})
      credit: license-of(s)

credits = (ids = []) ->
  store.index!then (index) ->
    group = {}
    ids.map(parse-id).filter(->it).map (p) -> (group[p.set] ||= {}).[p.name] = true
    index.sets.filter(-> group[it.id]).map (s) -> license-of(s) <<< icons: Object.keys(group[s.id])

# 選擇器 widget
ldiconpicker = (opt = {}) ->
  @opt = opt
  @ <<<
    evt-handler: {}
    value: opt.value or null
    set: opt.set or null
    cat: null
    query: ''
    page-size: opt.page-size or 240
    page-size-all: opt.page-size-all or 96
  if opt.base => store.base = opt.base
  lang = opt.lang or 'zh-TW'
  res = i18n-res[lang] or i18n-res.en
  @t = if opt.i18n and opt.i18n.t => ((k) -> opt.i18n.t(k) or res[k] or k) else (k) -> res[k] or k
  @lang = lang
  @root = if typeof(opt.root) == 'string' => document.querySelector(opt.root) else opt.root
  if !@root => @root = document.createElement \div
  @init!
  @

ldiconpicker.prototype = Object.create(Object.prototype) <<<
  constructor: ldiconpicker
  on: (n, cb) -> (@evt-handler[n] ||= []).push cb; @
  fire: (n, ...v) -> for cb in (@evt-handler[n] or []) => cb.apply @, v

  init: ->
    t = @t
    @root.classList.add \ldip
    @root.innerHTML = """
    <div class="ldip-head">
      <input class="ldip-q" type="search" placeholder="#{esc t('search')}">
      <select class="ldip-set"></select>
    </div>
    <div class="ldip-cats"></div>
    <div class="ldip-body"><div class="ldip-grid"></div><div class="ldip-msg"></div>
      <button class="ldip-more" type="button">#{esc t('more')}</button></div>
    <div class="ldip-foot">
      <div class="ldip-sel"><span class="ldip-sel-icon"></span><span class="ldip-sel-info">
        <span class="ldip-sel-id"></span><span class="ldip-sel-lic"></span></span></div>
      <button class="ldip-cancel" type="button">#{esc t('cancel')}</button>
      <button class="ldip-use" type="button" disabled>#{esc t('use')}</button>
    </div>
    """
    @el = {}
    <[q set cats body grid msg more sel-icon sel-id sel-lic cancel use]>.map ~>
      @el[it.replace(/-(.)/g, (, c) -> c.toUpperCase!)] = @root.querySelector(".ldip-#it")
    if !@opt.footer? or @opt.footer => @root.classList.add \ldip-has-foot
    deb = null
    @el.q.addEventListener \input, ~>
      clearTimeout deb
      deb := setTimeout (~> @query = @el.q.value.trim!; @cat = null; @render!), 200
    @el.set.addEventListener \change, ~> @set = @el.set.value or null; @cat = null; @render!
    @el.cats.addEventListener \click, (e) ~>
      if !(n = e.target.closest '[data-cat]') => return
      @cat = n.dataset.cat or null
      @render!
    @el.grid.addEventListener \click, (e) ~>
      if !(n = e.target.closest '[data-id]') => return
      @select n.dataset.id
    @el.grid.addEventListener \dblclick, (e) ~>
      if !(n = e.target.closest '[data-id]') => return
      @select(n.dataset.id).then ~> @use!
    @el.more.addEventListener \click, ~> @more!
    @el.cancel.addEventListener \click, ~> @fire \cancel
    @el.use.addEventListener \click, ~> @use!
    @ready = store.index!then (index) ~>
      @index = index
      sets = (@opt.sets or index.sets.map(-> it.id)).filter((id) -> set-info index, id)
      @sets = sets
      if !@set and @value => @set = parse-id(@value)?set
      if !@set or !(@set in sets) => @set = if \lucide in sets => \lucide else sets.0
      @el.set.innerHTML = (
        ["<option value=\"\">#{esc t('all sets')}</option>"] ++
        sets.map (id) -> s = set-info(index, id); "<option value=\"#id\">#{esc s.name} ( #{s.count} )</option>"
      ).join('')
      @el.set.value = @set
      if @value => @select @value
      @render!
    @ready.catch (e) ~> @el.msg.textContent = e.message

  cat-name: (id) ->
    c = @index.cats.filter(-> it.id == id).0
    if !c => id else if /^zh/.test(@lang) => c.zh else c.name

  # 依目前的 set / cat / query 算出清單, 再分頁畫出
  render: ->
    tok = @tok = {}
    @list = []
    @shown = 0
    @el.grid.innerHTML = ''
    @el.more.style.display = \none
    @el.msg.textContent = @t('loading')
    p = if @query =>
      search(@query, {sets: if @set => [@set] else @sets}).then (list) ~>
        if @set => return {list}
        # 全部圖示集: 依圖示集分組 ( 各組照最佳結果的名次排 ), 分頁時只需載入前幾組
        order = {}
        list.map (i, idx) -> if !(order[i.set]?) => order[i.set] = idx
        list: list.map((i, idx) -> i <<< {idx}).sort((a, b) -> (order[a.set] - order[b.set]) or (a.idx - b.idx))
    else if !@set => Promise.resolve {list: [], hint: true}
    else
      store.set(@set).then (s) ~> list: s.list.map (name) ~> {id: "#{@set}:#name", set: @set, name, cat: s.map[name].0}
    p
      .then ({list, hint}) ~>
        if tok != @tok => return
        counts = {}
        list.map -> counts[it.cat] = (counts[it.cat] or 0) + 1
        @render-cats counts, list.length
        @list = if @cat => list.filter(~> it.cat == @cat) else list
        @el.msg.textContent = if hint => @t('type to search') else if !@list.length => @t('no result') else ''
        @more!
      .catch (e) ~> if tok == @tok => @el.msg.textContent = e.message

  render-cats: (counts, total) ->
    cats = @index.cats.filter(-> counts[it.id])
    if !cats.length => return @el.cats.innerHTML = ''
    @el.cats.innerHTML = (
      ["<button type=\"button\" data-cat=\"\" class=\"#{if !@cat => 'active' else ''}\">#{esc @t('all')} <small>#total</small></button>"] ++
      cats.map (c) ~>
        "<button type=\"button\" data-cat=\"#{c.id}\" class=\"#{if @cat == c.id => 'active' else ''}\">" +
        "#{esc @cat-name(c.id)} <small>#{counts[c.id]}</small></button>"
    ).join('')

  # 畫下一頁. 只載入這一頁用到的圖示集
  more: ->
    tok = @tok
    page = @list.slice @shown, @shown + (if @set => @page-size else @page-size-all)
    @shown += page.length
    @el.more.style.display = if @shown < @list.length => '' else \none
    if !page.length => return Promise.resolve!
    frag = document.createDocumentFragment!
    last = @list[@shown - page.length - 1]?set
    cells = page.map (i) ~>
      if !@set and i.set != last =>
        h = document.createElement \div
        h <<< className: \ldip-group, textContent: set-info(@index, i.set).name
        frag.appendChild h
        last := i.set
      b = document.createElement \button
      b <<< type: \button, title: i.name, className: "ldip-cell#{if i.id == @value => ' active' else ''}"
      b.dataset.id = i.id
      frag.appendChild b
      b
    @el.grid.appendChild frag
    sets = Array.from(new Set(page.map -> it.set))
    Promise.all(sets.map (s) -> store.set(s)).then (list) ~>
      if tok != @tok => return
      map = {}
      list.map -> map[it.id] = it
      page.map (i, idx) ->
        if !(d = map[i.set].map[i.name]) => return
        cells[idx].innerHTML = to-svg {body: d.1, vb: d.2, size: false}

  select: (id) ->
    @value = id
    Array.from(@el.grid.querySelectorAll '.ldip-cell.active').map -> it.classList.remove \active
    if (n = Array.from(@el.grid.querySelectorAll '.ldip-cell').filter(-> it.dataset.id == id).0) => n.classList.add \active
    icon(id)
      .then (ic) ~>
        if @value != id => return ic
        @el.sel-icon.innerHTML = ic.svg
        @el.sel-id.textContent = ic.id
        @el.sel-lic.textContent = "#{ic.credit.name} · #{ic.credit.license.id}"
        @el.use.disabled = false
        @fire \select, ic
        ic
      .catch (e) ~>
        @el.sel-icon.innerHTML = ''
        @el.sel-id.textContent = id
        @el.sel-lic.textContent = e.message
        @el.use.disabled = true
        null

  use: ->
    if !@value => return Promise.resolve null
    icon(@value, @opt{size}).then (ic) ~> @fire \pick, ic; ic

  get-value: -> @value
  set-value: (v) -> @value = v; if v => @select v

  focus: -> @el.q.focus!

# 彈出視窗選取: resolve 選到的 icon 物件, 取消時 resolve null
ldiconpicker.get = (opt = {}) ->
  new Promise (res) ->
    cover = document.createElement \div
    cover.className = \ldip-cover
    panel = document.createElement \div
    cover.appendChild panel
    document.body.appendChild cover
    picker = new ldiconpicker({} <<< opt <<< {root: panel})
    done = (v) ->
      document.removeEventListener \keydown, key
      cover.remove!
      res v
    key = (e) -> if e.key == \Escape => done null
    document.addEventListener \keydown, key
    cover.addEventListener \mousedown, (e) -> if e.target == cover => done null
    picker.on \pick, done
    picker.on \cancel, -> done null
    setTimeout (-> picker.focus!), 0

ldiconpicker <<<
  config: (o = {}) -> if o.base? => store.base = o.base
  icon: icon
  search: search
  credits: credits
  sets: -> store.index!then (index) -> index.sets.map license-of
  cats: -> store.index!then (index) -> index.cats
  to-svg: to-svg
