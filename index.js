(function(){
  var i18nRes, cjk, esc, words, store, parseId, toSvg, zhLookup, scoreTerm, search, setInfo, licenseOf, icon, credits, ldiconpicker, ref$;
  i18nRes = {
    en: {
      "search": "Search icons ...",
      "all sets": "All sets",
      "all": "All",
      "use": "Use",
      "cancel": "Cancel",
      "loading": "Loading ...",
      "no result": "No icons found.",
      "type to search": "Type keywords to search all sets.",
      "more": "Load more"
    },
    "zh-TW": {
      "search": "搜尋圖示 ( 中英文皆可 ) ...",
      "all sets": "全部圖示集",
      "all": "全部",
      "use": "使用",
      "cancel": "取消",
      "loading": "載入中 ...",
      "no result": "找不到符合的圖示。",
      "type to search": "輸入關鍵字以搜尋全部圖示集。",
      "more": "載入更多"
    }
  };
  cjk = /[　-鿿豈-﫿]/;
  esc = function(it){
    return (it + "").replace(/[&<>"']/g, function(it){
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[it];
    });
  };
  words = function(it){
    return ((it || '') + "").toLowerCase().split(/[^a-z0-9]+/).filter(function(it){
      return it;
    });
  };
  store = {
    base: '',
    cache: {},
    fetch: function(p){
      var that, url, this$ = this;
      if (that = this.cache[p]) {
        return that;
      }
      url = this.base.replace(/\/?$/, '/') + p;
      return this.cache[p] = fetch(url).then(function(r){
        if (r.ok) {
          return r.json();
        } else {
          return Promise.reject(new Error("ldiconpicker: fetch " + url + " failed (" + r.status + ")"));
        }
      })['catch'](function(e){
        delete this$.cache[p];
        return Promise.reject(e);
      });
    },
    index: function(){
      return this.fetch('index.json');
    },
    zh: function(){
      return this.fetch('zh.json');
    },
    set: function(id){
      var k, that;
      k = "set:" + id;
      if (that = this.cache[k]) {
        return that;
      }
      return this.cache[k] = this.fetch("set/" + id + ".json").then(function(d){
        var map, list;
        map = {};
        list = d.icons.map(function(i){
          map[i[0]] = [i[1], i[2], i[3] || d.vb];
          return i[0];
        });
        return {
          id: d.id,
          vb: d.vb,
          map: map,
          list: list
        };
      });
    },
    search: function(){
      var that;
      if (that = this.cache.search) {
        return that;
      }
      return this.cache.search = this.fetch("search.json").then(function(d){
        var ret, k, ref$, list;
        ret = {};
        for (k in ref$ = d.sets) {
          list = ref$[k];
          ret[k] = list.map(fn$);
        }
        return ret;
        function fn$(i){
          return {
            name: i[0],
            cat: d.cats[i[1]],
            w: words(i[0]),
            t: words(i[2])
          };
        }
      });
    }
  };
  parseId = function(id){
    var ref$, set, name;
    id == null && (id = '');
    ref$ = (id + "").split(':'), set = ref$[0], name = ref$[1];
    if (!(set && name)) {
      return null;
    } else {
      return {
        set: set,
        name: name
      };
    }
  };
  toSvg = function(arg$){
    var body, vb, size, ref$, title, sz, label;
    body = arg$.body, vb = arg$.vb, size = (ref$ = arg$.size) != null ? ref$ : '1em', title = arg$.title;
    sz = size !== false ? " width=\"" + esc(size) + "\" height=\"" + esc(size) + "\"" : '';
    label = title ? " role=\"img\" aria-label=\"" + esc(title) + "\"" : ' aria-hidden="true"';
    return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"" + vb + "\"" + sz + " fill=\"currentColor\"" + label + ">" + body + "</svg>";
  };
  zhLookup = function(zh, q){
    var ret, w, v, i$, ref$, len$, t, s;
    ret = {};
    for (w in zh) {
      v = zh[w];
      for (i$ = 0, len$ = (ref$ = v.split(',')).length; i$ < len$; ++i$) {
        t = ref$[i$];
        s = t === q
          ? 3
          : t.length >= 2 && q.includes(t)
            ? 2
            : q.length >= 2 && t.includes(q) ? 1 : 0;
        if (s > (ret[w] || 0)) {
          ret[w] = s;
        }
      }
    }
    return ret;
  };
  scoreTerm = function(icon, term){
    var best, w, ref$, s, t;
    if (term.zh) {
      best = 0;
      for (w in ref$ = term.zh) {
        s = ref$[w];
        if (in$(w, icon.w)) {
          best = Math.max(best, s * 3);
        } else if (in$(w, icon.t)) {
          best = Math.max(best, s);
        }
      }
      return best;
    }
    t = term.en;
    if (icon.name === t) {
      return 20;
    }
    if (in$(t, icon.w)) {
      return 12;
    }
    if (icon.w.some(function(it){
      return it.startsWith(t);
    })) {
      return 8;
    }
    if (icon.name.includes(t)) {
      return 5;
    }
    if (in$(t, icon.t)) {
      return 3;
    }
    if (icon.t.some(function(it){
      return it.startsWith(t);
    })) {
      return 1;
    }
    return 0;
  };
  search = function(q, opt){
    opt == null && (opt = {});
    q = ((q || '') + "").trim().toLowerCase();
    if (!q) {
      return Promise.resolve([]);
    }
    return Promise.all([
      store.index(), store.search(), cjk.test(q)
        ? store.zh()
        : Promise.resolve({})
    ]).then(function(arg$){
      var index, idx, zh, sets, terms, ret;
      index = arg$[0], idx = arg$[1], zh = arg$[2];
      sets = (opt.sets || index.sets.map(function(it){
        return it.id;
      })).filter(function(it){
        return idx[it];
      });
      terms = q.split(/\s+/).flatMap(function(t){
        var z;
        if (!cjk.test(t)) {
          return words(t).map(function(it){
            return {
              en: it
            };
          });
        }
        z = zhLookup(zh, t);
        if (!Object.keys(z).length) {
          return [{
            zh: {}
          }];
        }
        return [{
          zh: z
        }];
      });
      ret = [];
      sets.map(function(s, si){
        var i$, ref$, len$, ic, total, j$, ref1$, len1$, term, v, results$ = [];
        for (i$ = 0, len$ = (ref$ = idx[s]).length; i$ < len$; ++i$) {
          ic = ref$[i$];
          if (opt.cat && ic.cat !== opt.cat) {
            continue;
          }
          total = 0;
          for (j$ = 0, len1$ = (ref1$ = terms).length; j$ < len1$; ++j$) {
            term = ref1$[j$];
            v = scoreTerm(ic, term);
            if (!v) {
              total = 0;
              break;
            }
            total += v;
          }
          if (total) {
            results$.push(ret.push({
              id: s + ":" + ic.name,
              set: s,
              name: ic.name,
              cat: ic.cat,
              score: total,
              si: si
            }));
          }
        }
        return results$;
      });
      ret.sort(function(a, b){
        return b.score - a.score || a.si - b.si || a.name.length - b.name.length;
      });
      ret = ret.map(function(arg$){
        var id, set, name, cat;
        id = arg$.id, set = arg$.set, name = arg$.name, cat = arg$.cat;
        return {
          id: id,
          set: set,
          name: name,
          cat: cat
        };
      });
      if (opt.limit) {
        return ret.slice(0, opt.limit);
      } else {
        return ret;
      }
    });
  };
  setInfo = function(index, id){
    return index.sets.filter(function(it){
      return it.id === id;
    })[0];
  };
  licenseOf = function(s){
    return {
      set: s.id,
      name: s.name,
      author: s.author,
      version: s.version,
      license: s.license,
      repo: s.repo,
      homepage: s.homepage
    };
  };
  icon = function(id, opt){
    var p;
    opt == null && (opt = {});
    if (!(p = parseId(id))) {
      return Promise.reject(new Error("ldiconpicker: invalid icon id '" + id + "'"));
    }
    return Promise.all([store.index(), store.set(p.set)]).then(function(arg$){
      var index, set, s, i, ref$;
      index = arg$[0], set = arg$[1];
      if (!(s = setInfo(index, p.set)) || !(i = set.map[p.name])) {
        return Promise.reject(new Error("ldiconpicker: icon '" + id + "' not found"));
      }
      return {
        id: p.set + ":" + p.name,
        set: p.set,
        name: p.name,
        cat: i[0],
        viewBox: i[2],
        body: i[1],
        svg: toSvg((ref$ = {
          body: i[1],
          vb: i[2]
        }, ref$.size = opt.size, ref$.title = opt.title, ref$)),
        credit: licenseOf(s)
      };
    });
  };
  credits = function(ids){
    ids == null && (ids = []);
    return store.index().then(function(index){
      var group;
      group = {};
      ids.map(parseId).filter(function(it){
        return it;
      }).map(function(p){
        var key$;
        return (group[key$ = p.set] || (group[key$] = {}))[p.name] = true;
      });
      return index.sets.filter(function(it){
        return group[it.id];
      }).map(function(s){
        var ref$;
        return ref$ = licenseOf(s), ref$.icons = Object.keys(group[s.id]), ref$;
      });
    });
  };
  ldiconpicker = function(opt){
    var lang, res;
    opt == null && (opt = {});
    this.opt = opt;
    this.evtHandler = {};
    this.value = opt.value || null;
    this.set = opt.set || null;
    this.cat = null;
    this.query = '';
    this.pageSize = opt.pageSize || 240;
    this.pageSizeAll = opt.pageSizeAll || 96;
    if (opt.base) {
      store.base = opt.base;
    }
    lang = opt.lang || 'zh-TW';
    res = i18nRes[lang] || i18nRes.en;
    this.t = opt.i18n && opt.i18n.t
      ? function(k){
        return opt.i18n.t(k) || res[k] || k;
      }
      : function(k){
        return res[k] || k;
      };
    this.lang = lang;
    this.root = typeof opt.root === 'string'
      ? document.querySelector(opt.root)
      : opt.root;
    if (!this.root) {
      this.root = document.createElement('div');
    }
    this.init();
    return this;
  };
  ldiconpicker.prototype = (ref$ = Object.create(Object.prototype), ref$.constructor = ldiconpicker, ref$.on = function(n, cb){
    var ref$;
    ((ref$ = this.evtHandler)[n] || (ref$[n] = [])).push(cb);
    return this;
  }, ref$.fire = function(n){
    var v, res$, i$, to$, ref$, len$, cb, results$ = [];
    res$ = [];
    for (i$ = 1, to$ = arguments.length; i$ < to$; ++i$) {
      res$.push(arguments[i$]);
    }
    v = res$;
    for (i$ = 0, len$ = (ref$ = this.evtHandler[n] || []).length; i$ < len$; ++i$) {
      cb = ref$[i$];
      results$.push(cb.apply(this, v));
    }
    return results$;
  }, ref$.init = function(){
    var t, deb, this$ = this;
    t = this.t;
    this.root.classList.add('ldip');
    this.root.innerHTML = "<div class=\"ldip-head\">\n  <input class=\"ldip-q\" type=\"search\" placeholder=\"" + esc(t('search')) + "\">\n  <select class=\"ldip-set\"></select>\n</div>\n<div class=\"ldip-cats\"></div>\n<div class=\"ldip-body\"><div class=\"ldip-grid\"></div><div class=\"ldip-msg\"></div>\n  <button class=\"ldip-more\" type=\"button\">" + esc(t('more')) + "</button></div>\n<div class=\"ldip-foot\">\n  <div class=\"ldip-sel\"><span class=\"ldip-sel-icon\"></span><span class=\"ldip-sel-info\">\n    <span class=\"ldip-sel-id\"></span><span class=\"ldip-sel-lic\"></span></span></div>\n  <button class=\"ldip-cancel\" type=\"button\">" + esc(t('cancel')) + "</button>\n  <button class=\"ldip-use\" type=\"button\" disabled>" + esc(t('use')) + "</button>\n</div>";
    this.el = {};
    ['q', 'set', 'cats', 'body', 'grid', 'msg', 'more', 'sel-icon', 'sel-id', 'sel-lic', 'cancel', 'use'].map(function(it){
      return this$.el[it.replace(/-(.)/g, function(arg$, c){
        return c.toUpperCase();
      })] = this$.root.querySelector(".ldip-" + it);
    });
    if (this.opt.footer == null || this.opt.footer) {
      this.root.classList.add('ldip-has-foot');
    }
    deb = null;
    this.el.q.addEventListener('input', function(){
      clearTimeout(deb);
      return deb = setTimeout(function(){
        this$.query = this$.el.q.value.trim();
        this$.cat = null;
        return this$.render();
      }, 200);
    });
    this.el.set.addEventListener('change', function(){
      this$.set = this$.el.set.value || null;
      this$.cat = null;
      return this$.render();
    });
    this.el.cats.addEventListener('click', function(e){
      var n;
      if (!(n = e.target.closest('[data-cat]'))) {
        return;
      }
      this$.cat = n.dataset.cat || null;
      return this$.render();
    });
    this.el.grid.addEventListener('click', function(e){
      var n;
      if (!(n = e.target.closest('[data-id]'))) {
        return;
      }
      return this$.select(n.dataset.id);
    });
    this.el.grid.addEventListener('dblclick', function(e){
      var n;
      if (!(n = e.target.closest('[data-id]'))) {
        return;
      }
      return this$.select(n.dataset.id).then(function(){
        return this$.use();
      });
    });
    this.el.more.addEventListener('click', function(){
      return this$.more();
    });
    this.el.cancel.addEventListener('click', function(){
      return this$.fire('cancel');
    });
    this.el.use.addEventListener('click', function(){
      return this$.use();
    });
    this.ready = store.index().then(function(index){
      var sets, ref$;
      this$.index = index;
      sets = (this$.opt.sets || index.sets.map(function(it){
        return it.id;
      })).filter(function(id){
        return setInfo(index, id);
      });
      this$.sets = sets;
      if (!this$.set && this$.value) {
        this$.set = (ref$ = parseId(this$.value)) != null ? ref$.set : void 8;
      }
      if (!this$.set || !in$(this$.set, sets)) {
        this$.set = in$('lucide', sets)
          ? 'lucide'
          : sets[0];
      }
      this$.el.set.innerHTML = (["<option value=\"\">" + esc(t('all sets')) + "</option>"].concat(sets.map(function(id){
        var s;
        s = setInfo(index, id);
        return "<option value=\"" + id + "\">" + esc(s.name) + " ( " + s.count + " )</option>";
      }))).join('');
      this$.el.set.value = this$.set;
      if (this$.value) {
        this$.select(this$.value);
      }
      return this$.render();
    });
    return this.ready['catch'](function(e){
      return this$.el.msg.textContent = e.message;
    });
  }, ref$.catName = function(id){
    var c;
    c = this.index.cats.filter(function(it){
      return it.id === id;
    })[0];
    if (!c) {
      return id;
    } else if (/^zh/.test(this.lang)) {
      return c.zh;
    } else {
      return c.name;
    }
  }, ref$.render = function(){
    var tok, p, this$ = this;
    tok = this.tok = {};
    this.list = [];
    this.shown = 0;
    this.el.grid.innerHTML = '';
    this.el.more.style.display = 'none';
    this.el.msg.textContent = this.t('loading');
    p = this.query
      ? search(this.query, {
        sets: this.set
          ? [this.set]
          : this.sets
      }).then(function(list){
        var order;
        if (this$.set) {
          return {
            list: list
          };
        }
        order = {};
        list.map(function(i, idx){
          if (!(order[i.set] != null)) {
            return order[i.set] = idx;
          }
        });
        return {
          list: list.map(function(i, idx){
            return i.idx = idx, i;
          }).sort(function(a, b){
            return order[a.set] - order[b.set] || a.idx - b.idx;
          })
        };
      })
      : !this.set
        ? Promise.resolve({
          list: [],
          hint: true
        })
        : store.set(this.set).then(function(s){
          return {
            list: s.list.map(function(name){
              return {
                id: this$.set + ":" + name,
                set: this$.set,
                name: name,
                cat: s.map[name][0]
              };
            })
          };
        });
    return p.then(function(arg$){
      var list, hint, counts;
      list = arg$.list, hint = arg$.hint;
      if (tok !== this$.tok) {
        return;
      }
      counts = {};
      list.map(function(it){
        return counts[it.cat] = (counts[it.cat] || 0) + 1;
      });
      this$.renderCats(counts, list.length);
      this$.list = this$.cat ? list.filter(function(it){
        return it.cat === this$.cat;
      }) : list;
      this$.el.msg.textContent = hint
        ? this$.t('type to search')
        : !this$.list.length ? this$.t('no result') : '';
      return this$.more();
    })['catch'](function(e){
      if (tok === this$.tok) {
        return this$.el.msg.textContent = e.message;
      }
    });
  }, ref$.renderCats = function(counts, total){
    var cats, this$ = this;
    cats = this.index.cats.filter(function(it){
      return counts[it.id];
    });
    if (!cats.length) {
      return this.el.cats.innerHTML = '';
    }
    return this.el.cats.innerHTML = (["<button type=\"button\" data-cat=\"\" class=\"" + (!this.cat ? 'active' : '') + "\">" + esc(this.t('all')) + " <small>" + total + "</small></button>"].concat(cats.map(function(c){
      return ("<button type=\"button\" data-cat=\"" + c.id + "\" class=\"" + (this$.cat === c.id ? 'active' : '') + "\">") + (esc(this$.catName(c.id)) + " <small>" + counts[c.id] + "</small></button>");
    }))).join('');
  }, ref$.more = function(){
    var tok, page, frag, last, ref$, cells, sets, this$ = this;
    tok = this.tok;
    page = this.list.slice(this.shown, this.shown + (this.set
      ? this.pageSize
      : this.pageSizeAll));
    this.shown += page.length;
    this.el.more.style.display = this.shown < this.list.length ? '' : 'none';
    if (!page.length) {
      return Promise.resolve();
    }
    frag = document.createDocumentFragment();
    last = (ref$ = this.list[this.shown - page.length - 1]) != null ? ref$.set : void 8;
    cells = page.map(function(i){
      var h, b;
      if (!this$.set && i.set !== last) {
        h = document.createElement('div');
        h.className = 'ldip-group';
        h.textContent = setInfo(this$.index, i.set).name;
        frag.appendChild(h);
        last = i.set;
      }
      b = document.createElement('button');
      b.type = 'button';
      b.title = i.name;
      b.className = "ldip-cell" + (i.id === this$.value ? ' active' : '');
      b.dataset.id = i.id;
      frag.appendChild(b);
      return b;
    });
    this.el.grid.appendChild(frag);
    sets = Array.from(new Set(page.map(function(it){
      return it.set;
    })));
    return Promise.all(sets.map(function(s){
      return store.set(s);
    })).then(function(list){
      var map;
      if (tok !== this$.tok) {
        return;
      }
      map = {};
      list.map(function(it){
        return map[it.id] = it;
      });
      return page.map(function(i, idx){
        var d;
        if (!(d = map[i.set].map[i.name])) {
          return;
        }
        return cells[idx].innerHTML = toSvg({
          body: d[1],
          vb: d[2],
          size: false
        });
      });
    });
  }, ref$.select = function(id){
    var n, this$ = this;
    this.value = id;
    Array.from(this.el.grid.querySelectorAll('.ldip-cell.active')).map(function(it){
      return it.classList.remove('active');
    });
    if (n = Array.from(this.el.grid.querySelectorAll('.ldip-cell')).filter(function(it){
      return it.dataset.id === id;
    })[0]) {
      n.classList.add('active');
    }
    return icon(id).then(function(ic){
      if (this$.value !== id) {
        return ic;
      }
      this$.el.selIcon.innerHTML = ic.svg;
      this$.el.selId.textContent = ic.id;
      this$.el.selLic.textContent = ic.credit.name + " · " + ic.credit.license.id;
      this$.el.use.disabled = false;
      this$.fire('select', ic);
      return ic;
    })['catch'](function(e){
      this$.el.selIcon.innerHTML = '';
      this$.el.selId.textContent = id;
      this$.el.selLic.textContent = e.message;
      this$.el.use.disabled = true;
      return null;
    });
  }, ref$.use = function(){
    var this$ = this;
    if (!this.value) {
      return Promise.resolve(null);
    }
    return icon(this.value, {
      size: this.opt.size
    }).then(function(ic){
      this$.fire('pick', ic);
      return ic;
    });
  }, ref$.getValue = function(){
    return this.value;
  }, ref$.setValue = function(v){
    this.value = v;
    if (v) {
      return this.select(v);
    }
  }, ref$.focus = function(){
    return this.el.q.focus();
  }, ref$);
  ldiconpicker.get = function(opt){
    opt == null && (opt = {});
    return new Promise(function(res){
      var cover, panel, picker, ref$, done, key;
      cover = document.createElement('div');
      cover.className = 'ldip-cover';
      panel = document.createElement('div');
      cover.appendChild(panel);
      document.body.appendChild(cover);
      picker = new ldiconpicker((ref$ = import$({}, opt), ref$.root = panel, ref$));
      done = function(v){
        document.removeEventListener('keydown', key);
        cover.remove();
        return res(v);
      };
      key = function(e){
        if (e.key === 'Escape') {
          return done(null);
        }
      };
      document.addEventListener('keydown', key);
      cover.addEventListener('mousedown', function(e){
        if (e.target === cover) {
          return done(null);
        }
      });
      picker.on('pick', done);
      picker.on('cancel', function(){
        return done(null);
      });
      return setTimeout(function(){
        return picker.focus();
      }, 0);
    });
  };
  ldiconpicker.config = function(o){
    o == null && (o = {});
    if (o.base != null) {
      return store.base = o.base;
    }
  };
  ldiconpicker.icon = icon;
  ldiconpicker.search = search;
  ldiconpicker.credits = credits;
  ldiconpicker.sets = function(){
    return store.index().then(function(index){
      return index.sets.map(licenseOf);
    });
  };
  ldiconpicker.cats = function(){
    return store.index().then(function(index){
      return index.cats;
    });
  };
  ldiconpicker.toSvg = toSvg;
  if (typeof module != 'undefined' && module !== null) {
    module.exports = ldiconpicker;
  } else if (typeof window != 'undefined' && window !== null) {
    window.ldiconpicker = ldiconpicker;
  }
  function in$(x, xs){
    var i = -1, l = xs.length >>> 0;
    while (++i < l) if (x === xs[i]) return true;
    return false;
  }
  function import$(obj, src){
    var own = {}.hasOwnProperty;
    for (var key in src) if (own.call(src, key)) obj[key] = src[key];
    return obj;
  }
}).call(this);
