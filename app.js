/* ============================================================
   صنايعي — التطبيق
   ============================================================ */
(function () {
  "use strict";

  var CFG = window.SAN_CONFIG || {};
  var TRADES = window.SAN_TRADES || [];
  var AREAS = window.SAN_AREAS || [];
  var CATS = window.SAN_CATEGORIES || [];
  var SB = CFG.supabaseUrl, KEY = CFG.supabaseAnonKey;
  var BUCKET = CFG.storageBucket || "san-photos";
  var NAME = CFG.siteName || "صنايعي";
  var AREA_FLAT = AREAS.reduce(function (a, g) { return a.concat(g.list); }, []);

  var S = { cfg: null, stats: null, pin: sessionStorage.getItem("san_pin") || "", admin: null, atab: "overview" };

  /* ---------------- أدوات ---------------- */
  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function nf(n) { try { return new Intl.NumberFormat("ar-EG").format(n); } catch (e) { return String(n); } }
  function trade(slug) { for (var i = 0; i < TRADES.length; i++) if (TRADES[i].slug === slug) return TRADES[i]; return null; }
  function tradeName(slug) { var t = trade(slug); return t ? t.name : "حرفة"; }
  function tradeIcon(slug) { var t = trade(slug); return t ? t.icon : "🛠️"; }
  function catName(slug) { for (var i = 0; i < CATS.length; i++) if (CATS[i].slug === slug) return CATS[i].name; return "أقسام"; }
  function toast(msg, bad) {
    var el = q("#toast"); if (!el) return;
    el.textContent = msg; el.className = "toast show" + (bad ? " bad" : "");
    clearTimeout(el._t); el._t = setTimeout(function () { el.className = "toast"; }, 3200);
  }
  function ago(iso) {
    if (!iso) return "";
    var d = (Date.now() - new Date(iso).getTime()) / 1000;
    if (d < 3600) return "دلوقتي";
    if (d < 86400) return "النهاردة";
    if (d < 172800) return "امبارح";
    var days = Math.floor(d / 86400);
    if (days < 30) return "من " + nf(days) + " يوم";
    var mo = Math.floor(days / 30);
    return "من " + nf(mo) + " شهر";
  }
  function stars(rating, count) {
    var r = Number(rating || 0);
    if (!r) return '<span class="chip">جديد</span>';
    return '<span class="stars">★ ' + (Math.round(r * 10) / 10).toFixed(1).replace(".", "٫") + "</span>" +
      (count ? ' <span style="font-size:11.5px;color:#8a97a0">(' + nf(count) + ")</span>" : "");
  }
  function initials(name) {
    var p = String(name || "").trim().split(/\s+/);
    return (p[0] || "ص").slice(0, 1);
  }
  function avatarHTML(c, cls) {
    var ph = (c.photos && c.photos[0]) ? '<img src="' + esc(c.photos[0]) + '" alt="" loading="lazy">' : esc(initials(c.name));
    return '<div class="avatar ' + (cls || "") + '">' + ph + "</div>";
  }
  function icon(n) {
    var p = {
      home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>',
      grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
      back: '<path d="M9 6l6 6-6 6"/>',
      phone: '<path d="M6.5 3h3l1.5 4-2 1.5a12 12 0 0 0 6 6L16.5 12l4 1.5v3A2.5 2.5 0 0 1 18 19C10.8 18.4 5.6 13.2 5 6a2.5 2.5 0 0 1 1.5-3z"/>',
      wa: '<path d="M4 20l1.3-3.6A8 8 0 1 1 12 20a8 8 0 0 1-3.7-.9z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5"/>',
      shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="m9 12 2 2 4-4"/>'
    }[n] || "";
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">' + p + "</svg>";
  }

  /* ---------------- الاتصال بقاعدة البيانات ---------------- */
  function rest(path, opt) {
    opt = opt || {};
    var headers = { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" };
    if (opt.headers) for (var k in opt.headers) headers[k] = opt.headers[k];
    return fetch(SB + "/rest/v1" + path, {
      method: opt.method || "GET",
      headers: headers,
      body: opt.body ? JSON.stringify(opt.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        if (!r.ok) throw new Error("HTTP " + r.status + " " + t.slice(0, 160));
        return t ? JSON.parse(t) : null;
      });
    });
  }
  function rpc(fn, args) { return rest("/rpc/" + fn, { method: "POST", body: args || {} }); }

  function loadConfig() {
    if (S.cfg) return Promise.resolve(S.cfg);
    try { var c = localStorage.getItem("san_cfg"); if (c) S.cfg = JSON.parse(c); } catch (e) { }
    return rpc("san_config").then(function (d) {
      S.cfg = d || {}; try { localStorage.setItem("san_cfg", JSON.stringify(S.cfg)); } catch (e) { }
      return S.cfg;
    }).catch(function () { return S.cfg || {}; });
  }
  function loadStats() {
    return rpc("san_stats").then(function (d) {
      S.stats = d || {}; S.statMap = {};
      (d.trades || []).forEach(function (t) { S.statMap[t.slug] = t.n; });
      return S.stats;
    }).catch(function () { return {}; });
  }
  function countOf(slug) { return (S.statMap && S.statMap[slug]) || 0; }

  function listCraftsmen(o) {
    o = o || {};
    var p = ["select=id,name,trade_slug,area,rating,reviews_count,jobs_done,years,photos,featured_until,is_demo,created_at",
      "status=eq.approved", "order=featured_until.desc.nullslast,rating.desc,created_at.desc",
      "limit=" + (o.limit || 24)];
    if (o.trade) p.push("trade_slug=eq." + encodeURIComponent(o.trade));
    if (o.area) p.push("area=eq." + encodeURIComponent(o.area));
    if (o.q) {
      var t = String(o.q).replace(/[*,()%]/g, " ").trim();
      if (t) p.push("or=(name.ilike.*" + encodeURIComponent(t) + "*,area.ilike.*" + encodeURIComponent(t) + "*,bio.ilike.*" + encodeURIComponent(t) + "*)");
    }
    return rest("/san_craftsmen?" + p.join("&"));
  }
  function getCraftsman(id) {
    return rest("/san_craftsmen?select=*&id=eq." + encodeURIComponent(id) + "&limit=1").then(function (r) { return r && r[0]; });
  }

  /* ---------------- بناء الصفحة ---------------- */
  function header() {
    return '<header class="topbar"><div class="in">' +
      '<a class="brand" href="#/"><span class="mark">ص</span><span>' + esc(NAME) + "</span></a>" +
      '<span class="spacer"></span>' +
      '<a class="tb-btn" href="#/search">' + icon("search") + "<span>ابحث</span></a>" +
      '<a class="tb-btn" href="#/account">طلباتي</a>' +
      '<a class="tb-btn solid" href="#/join">سجّل كصنايعي</a>' +
      "</div></header>";
  }
  function tabbarHTML(active) {
    var items = [
      ["#/", "home", "الرئيسية"],
      ["#/trades", "grid", "الأقسام"],
      ["#/new", "search", "اطلب شغل"],
      ["#/account", "list", "طلباتي"],
      ["#/work", "user", "حسابي"]
    ];
    return items.map(function (it) {
      return '<a href="' + it[0] + '" class="' + (active === it[1] ? "on" : "") + '">' + icon(it[1]) + "<span>" + it[2] + "</span></a>";
    }).join("");
  }
  function footer() {
    return '<div class="foot">' +
      '<div class="brandrow"><span class="mark" style="width:26px;height:26px;border-radius:9px;background:linear-gradient(135deg,#f0a03c,#e5612a);display:grid;place-items:center;color:#fff;font-size:14px;font-weight:900">ص</span>' + esc(NAME) + "</div>" +
      '<div style="margin-bottom:10px">دليل الصنايعية في مصر — شغل نضيف وسعر واضح</div>' +
      '<div><a href="#/how">كيف بيشتغل</a><a href="#/join">انضم كصنايعي</a><a href="#/my">طلبي</a><a href="#/admin">إدارة</a><a href="#/terms">الشروط</a><a href="#/privacy">الخصوصية</a></div>' +
      '<button class="btn ghost" id="install-btn" style="display:none;margin-top:10px">ثبّت التطبيق على شاشتك</button>' +
      '<div style="margin-top:10px;font-size:12.5px">محتاج مساعدة؟ <a href="https://wa.me/201208485732" target="_blank" rel="noopener" style="color:#c94d1b;font-weight:800">كلّمنا على واتساب</a></div>' +
      "</div>";
  }
  function render(html, opts) {
    opts = opts || {};
    var app = q("#app");
    app.className = opts.noTabs ? "no-tabs" : "";
    app.innerHTML = (opts.bare ? "" : header()) + '<div class="wrap">' + html + "</div>" + (opts.bare ? "" : footer());
    q("#tabbar").innerHTML = opts.noTabs ? "" : tabbarHTML(opts.tab);
    var ib = q("#install-btn");
    if (ib) { if (window.__sanInstall) ib.style.display = "inline-flex"; ib.addEventListener("click", function () { installApp(); }); }
    window.scrollTo(0, 0);
  }
  function setTab(t) { q("#tabbar").innerHTML = tabbarHTML(t); }

  /* ---------------- الرئيسية ---------------- */
  function searchCard(pre) {
    pre = pre || {};
    return '<form class="searchcard" id="quick-search">' +
      '<div class="row">' +
      '<label class="field" style="margin:0"><span style="font-size:12px;font-weight:800;color:#33475a;display:block;margin-bottom:6px">الحرفة</span>' +
      '<select name="trade"><option value="">كل الحرف</option>' + TRADES.map(function (t) {
        return '<option value="' + t.slug + '"' + (pre.trade === t.slug ? " selected" : "") + ">" + t.icon + " " + esc(t.name) + "</option>";
      }).join("") + "</select></label>" +
      '<label class="field" style="margin:0"><span style="font-size:12px;font-weight:800;color:#33475a;display:block;margin-bottom:6px">المنطقة</span>' +
      '<select name="area"><option value="">كل المناطق</option>' + AREAS.map(function (g) {
        return '<optgroup label="' + esc(g.gov) + '">' + g.list.map(function (a) {
          return '<option value="' + esc(a) + '"' + (pre.area === a ? " selected" : "") + ">" + esc(a) + "</option>";
        }).join("") + "</optgroup>";
      }).join("") + "</select></label>" +
      "</div>" +
      '<button class="btn" type="submit" style="margin-top:10px">' + icon("search") + " دوّر على صنايعي</button>" +
      "</form>";
  }

  function tileHTML(t) {
    var n = countOf(t.slug);
    return '<a class="tile" href="#/t/' + t.slug + '">' +
      '<span class="ic">' + t.icon + "</span><b>" + esc(t.name) + "</b>" +
      "<small>" + (n ? nf(n) + " صنايعي" : "لسه فاضي") + "</small></a>";
  }

  function ccardHTML(c) {
    var feat = c.featured_until && new Date(c.featured_until) > new Date();
    return '<a class="ccard' + (feat ? " feat" : "") + '" href="#/c/' + c.id + '">' +
      avatarHTML(c) +
      '<div class="body"><h3>' + esc(c.name) + "</h3>" +
      '<div class="meta"><span>' + tradeIcon(c.trade_slug) + " " + esc(tradeName(c.trade_slug)) + "</span>" +
      '<span class="dot"></span><span>' + esc(c.area || "—") + "</span></div>" +
      '<div class="meta">' + stars(c.rating, c.reviews_count) +
      (c.years ? '<span class="dot"></span><span>' + nf(c.years) + " سنة خبرة</span>" : "") +
      (feat ? '<span class="chip accent">مميّز</span>' : "") +
      "</div></div>" +
      '<span class="btn sm flat">اطلب</span></a>';
  }

  function viewHome() {
    document.title = NAME + " — " + (CFG.tagline || "صنايعية شاطرين جنب بيتك");
    var html =
      '<div class="hero"><span class="glow"></span>' +
      '<span class="eyebrow">' + nf(TRADES.length) + " حرفة · القاهرة والجيزة والقليوبية</span>" +
      "<h1>لاقي صنايعي شاطر<br>جنب بيتك في دقايق</h1>" +
      "<p>انشر طلبك مرة واحدة، والصنايعية في قسمك يبعتوا لك عروض بأسعارهم، وانت تختار.</p></div>" +
      searchCard() +
      '<div style="text-align:center;margin:10px 14px 0"><a href="#/my" style="font-size:13px;font-weight:800;color:#c94d1b;text-decoration:none">عندك طلب منشور؟ افتحه بالكود</a></div>' +
      '<div class="sec"><div class="sec-h"><h2>أشهر الحرف</h2><a href="#/trades">كل الأقسام</a></div>' +
      '<div class="tgrid">' + ["najjar", "sabak", "kahraba", "naqash", "takyif", "haddad"].map(function (s) { var t = trade(s); return t ? tileHTML(t) : ""; }).join("") + "</div></div>" +
      '<div class="statband" id="statband">' +
      '<div><b>' + (S.stats ? nf(S.stats.craftsmen) : "—") + "</b><span>صنايعي مسجّل</span></div>" +
      "<div><b>" + nf(TRADES.length) + "</b><span>حرفة وقسم</span></div>" +
      "<div><b>" + nf(AREA_FLAT.length) + "</b><span>منطقة</span></div></div>" +
      '<div class="sec"><div class="sec-h"><h2>أحدث الصنايعية</h2><a href="#/search">شوف الكل</a></div>' +
      '<div class="list" id="home-list"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div></div>' +
      '<div class="sec"><div class="sec-h"><h2>كل الأقسام</h2><a href="#/trades">صفحة الأقسام</a></div>' +
      CATS.map(function (cat) {
        var list = TRADES.filter(function (t) { return t.cat === cat.slug; });
        return '<div style="margin-bottom:16px"><div style="font-size:13px;font-weight:900;color:#6c7d88;margin:0 0 8px">' + esc(cat.name) + " (" + nf(list.length) + ")</div>" +
          '<div class="tgrid">' + list.map(tileHTML).join("") + "</div></div>";
      }).join("") + "</div>" +
      '<div class="sec"><div class="sec-h"><h2>كيف بيشتغل ' + esc(NAME) + "؟</h2></div>" +
      '<div class="steps">' +
      '<div class="step"><span class="n">1</span><div><b>اختار الحرفة والمنطقة</b><p>نجار، سباك، كهربائي… وحدد منطقتك عشان تشوف أقرب صنايعية.</p></div></div>' +
      '<div class="step"><span class="n">2</span><div><b>شوف البروفايل والتقييم</b><p>شغل قبل كده، صور الأعمال، والخبرة. تختار وانت عارف.</p></div></div>' +
      '<div class="step"><span class="n">3</span><div><b>ابعت طلبك</b><p>اكتب الشغل اللي محتاجه وامتى — الصنايعي يتواصل معاك ويحدد السعر.</p></div></div>' +
      "</div></div>" +
      '<div class="cta"><h3>انت صنايعي؟</h3><p>سجّل مجانًا واعمل بروفايل بشغلك. ' + (S.cfg && S.cfg.free_requests ? nf(S.cfg.free_requests) + " طلبات مجانية أول ما تنضم." : "") + "</p>" +
      '<a class="btn dark" href="#/join">سجّل كصنايعي دلوقتي</a></div>';

    render(html, { tab: "home" });

    loadStats().then(function () {
      refreshTiles();
      var sb = q("#statband b");
      if (sb && S.stats) sb.textContent = nf(S.stats.craftsmen);
    });
    loadConfig().then(function () {
      var el = q("#statband b"); if (el && S.stats) el.textContent = nf(S.stats.craftsmen);
    });
    listCraftsmen({ limit: 6 }).then(function (rows) {
      var box = q("#home-list"); if (!box) return;
      if (!rows || !rows.length) {
        box.innerHTML = '<div class="empty"><b>لسه مفيش صنايعية مسجّلين</b>كن أول صنايعي على ' + esc(NAME) + '<a class="btn dark" href="#/join" style="display:inline-flex">سجّل كصنايعي</a></div>';
      } else {
        box.innerHTML = rows.map(ccardHTML).join("");
      }
    }).catch(function () {
      var box = q("#home-list");
      if (box) box.innerHTML = '<div class="empty"><b>مش قادر أجيب البيانات</b>اتأكد من النت وجرب تاني.</div>';
    });
  }

  /* ---------------- صفحة الأقسام ---------------- */
  function refreshTiles() {
    qa(".tile").forEach(function (el) {
      var slug = (el.getAttribute("href") || "").split("/").pop();
      var n = countOf(slug), small = el.querySelector("small");
      if (small) small.textContent = n ? nf(n) + " صنايعي" : "لسه فاضي";
    });
  }

  function viewTrades() {
    document.title = "الأقسام — " + NAME;
    var html = '<div class="phead"><h1>كل الأقسام</h1><p>' + nf(TRADES.length) + " حرفة ومجال، كل واحد له قسم وصفحة وصنايعيته.</p></div>";
    html += CATS.map(function (cat) {
      var list = TRADES.filter(function (t) { return t.cat === cat.slug; });
      return '<div class="sec"><div class="sec-h"><h2>' + esc(cat.name) + "</h2><span class=\"chip\">" + nf(list.length) + " حرفة</span></div>" +
        '<div class="tgrid">' + list.map(tileHTML).join("") + "</div></div>";
    }).join("");
    render(html, { tab: "grid" });
    loadStats().then(refreshTiles);
  }

  /* ---------------- صفحة الحرفة ---------------- */
  function viewTrade(slug, params) {
    var t = trade(slug);
    if (!t) { location.hash = "#/trades"; return; }
    var area = params.get("area") || "";
    document.title = (area ? area + " — " : "") + t.name + " — " + NAME;
    var html = '<div class="phead"><a class="back" href="#/trades">' + icon("back") + " كل الأقسام</a>" +
      "<h1><span class=\"ic\">" + t.icon + "</span> " + esc(t.name) + (area ? " في " + esc(area) : "") + "</h1>" +
      "<p>" + esc(t.blurb || "") + " · " + esc(catName(t.cat)) + "</p></div>" +
      '<div class="chips" id="area-chips"></div>' +
      '<div class="sec" style="padding-top:8px"><div class="sec-h"><h2 id="trade-count">الصنايعية</h2>' +
      '<a href="#/search?trade=' + t.slug + '">بحث متقدم</a></div>' +
      '<div class="list" id="trade-list"><div class="skel"></div><div class="skel"></div></div></div>' +
      '<div class="sec" id="area-links"><div class="sec-h"><h2>صنايعي ' + esc(t.name) + ' في منطقتك</h2></div>' +
      '<div class="chips" style="padding:0;gap:6px;flex-wrap:wrap">' + AREA_FLAT.slice(0, 28).map(function (a) { return '<a class="chip" href="#/t/' + t.slug + '/' + encodeURIComponent(a) + '">' + esc(a) + "</a>"; }).join("") + "</div></div>" +
      '<div class="cta"><h3>مش لاقي اللي يناسبك؟</h3><p>ابعتلنا طلبك ونساعدك نوصل لصنايعي في ' + esc(t.name) + " في منطقتك.</p>" +
      '<a class="btn dark" href="#/search?trade=' + t.slug + '">ابعت طلب</a></div>';
    render(html, { tab: "grid" });

    var chips = '<button class="chip' + (!area ? " on" : "") + '" data-area="">كل المناطق</button>' +
      ["مدينة نصر", "المعادي", "مصر الجديدة", "الهرم", "المهندسين", "6 أكتوبر", "القاهرة الجديدة", "شبرا الخيمة", "حلوان", "فيصل", "إمبابة", "الشيخ زايد"].map(function (a) {
        return '<button class="chip' + (area === a ? " on" : "") + '" data-area="' + esc(a) + '">' + esc(a) + "</button>";
      }).join("");
    q("#area-chips").innerHTML = chips;
    qa("#area-chips .chip").forEach(function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-area");
        location.hash = "#/t/" + t.slug + (a ? "/" + encodeURIComponent(a) : "");
      });
    });

    listCraftsmen({ trade: t.slug, area: area, limit: 40 }).then(function (rows) {
      var box = q("#trade-list"); if (!box) return;
      var cnt = q("#trade-count");
      if (cnt) cnt.textContent = (area ? "في " + area : "كل المناطق") + " · " + nf(rows.length) + " صنايعي";
      if (!rows.length) {
        box.innerHTML = '<div class="empty"><b>مفيش صنايعي ' + esc(t.name) + (area ? " في " + esc(area) : "") + " لسه</b>" +
          "جرب منطقة تانية، أو سجّل نفسك لو انت صنايعي.<a class=\"btn dark\" href=\"#/join\" style=\"display:inline-flex\">سجّل كصنايعي</a></div>";
      } else box.innerHTML = rows.map(ccardHTML).join("");
    }).catch(function () {
      var box = q("#trade-list");
      if (box) box.innerHTML = '<div class="empty"><b>مش قادر أجيب البيانات</b>جرب تاني بعد لحظة.</div>';
    });
  }

  /* ---------------- بروفايل الصنايعي ---------------- */
  function viewProfile(id) {
    document.title = "بروفايل — " + NAME;
    render('<div class="sec"><div class="skel" style="height:150px"></div></div>', { noTabs: true });
    getCraftsman(id).then(function (c) {
      if (!c) {
        render('<div class="empty" style="margin:40px 16px"><b>الصنايعي مش موجود</b>يمكن الحساب اتشال أو اللينك غلط.<a class="btn ghost" href="#/trades" style="display:inline-flex">كل الأقسام</a></div>', { noTabs: true });
        return;
      }
      document.title = c.name + " — " + tradeName(c.trade_slug) + " — " + NAME;
      var feat = c.featured_until && new Date(c.featured_until) > new Date();
      var photos = c.photos || [];
      var html =
        '<div class="phead"><a class="back" href="#/t/' + esc(c.trade_slug) + '">' + icon("back") + " " + esc(tradeName(c.trade_slug)) + "</a></div>" +
        '<div class="pcard">' +
        '<div class="top">' + avatarHTML(c, "lg") +
        '<div style="flex:1;min-width:0"><h1>' + esc(c.name) + "</h1>" +
        '<div class="meta" style="margin-top:4px"><span class="chip">' + tradeIcon(c.trade_slug) + " " + esc(tradeName(c.trade_slug)) + "</span>" +
        (feat ? '<span class="chip accent">مميّز</span>' : "") + "</div>" +
        '<div class="meta">' + stars(c.rating, c.reviews_count) + '<span class="dot"></span><span>' + esc(c.area || "—") + "</span></div>" +
        "</div></div>" +
        '<div class="rows"><div><b>' + (c.years ? nf(c.years) : "—") + "</b><span>سنة خبرة</span></div>" +
        "<div><b>" + nf(c.jobs_done || 0) + "</b><span>شغلانة خلصت</span></div>" +
        "<div><b>" + nf(c.reviews_count || 0) + "</b><span>تقييم</span></div></div>" +
        (c.bio ? '<p class="bio" style="margin:14px 0 0">' + esc(c.bio) + "</p>" : "") +
        (photos.length ? '<div class="gallery">' + photos.map(function (u) {
          return '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="من شغل ' + esc(c.name) + '" loading="lazy"></a>';
        }).join("") + "</div>" : '<div class="note" style="margin-top:14px">لسه مفيش صور لأعمال سابقة على البروفايل.</div>') +
        "</div>" +
        '<div class="sec"><div class="sec-h"><h2>آراء العملاء</h2></div><div id="revs"><div class="skel" style="height:60px"></div></div></div>' +
        '<div class="sec"><div class="sec-h"><h2>محتاج شغل ' + esc(tradeName(c.trade_slug)) + "؟</h2></div>" +
        '<p class="lead">انشر طلبك مرة واحدة، والصنايعية في قسم ' + esc(tradeName(c.trade_slug)) + " يبعتوا لك عروض بأسعارهم، وانت تختار.</p>" +
        '<a class="btn" href="#/new?trade=' + esc(c.trade_slug) + '">انشر طلب شغل</a>' +
        '<button class="btn ghost" id="report-c" data-id="' + c.id + '" style="margin-top:8px">الإبلاغ عن الحساب</button></div>' +
        '<div style="height:80px"></div>' +
        '<div class="actionbar">' +
        '<a class="btn" href="#/new?trade=' + esc(c.trade_slug) + '">اطلب شغل</a>' +
        (c.phone ? '<a class="iconbtn green" href="tel:' + esc(c.phone) + '" aria-label="اتصل">' + icon("phone") + "</a>" +
          '<a class="iconbtn green" href="https://wa.me/2' + esc(String(c.phone).replace(/^0/, "")) + '" target="_blank" rel="noopener" aria-label="واتساب">' + icon("wa") + "</a>" : "") +
        "</div>";
      render(html, { noTabs: true });
      rpc("san_reviews", { p_cid: c.id }).then(function (rd) {
        var box = q("#revs"); if (!box) return;
        var rv = (rd && rd.reviews) || [];
        if (!rv.length) { box.innerHTML = '<div class="note">لسه محدش كتب رأي. التقييم بيتفتح بعد ما الشغل يخلص.</div>'; return; }
        box.innerHTML = rv.slice(0, 12).map(function (v) {
          return '<div class="acard" style="margin-bottom:8px"><div class="sm"><b>★ ' + nf(v.stars) + '</b> · ' + esc(v.trade_name || "") + ' · ' + ago(v.at) + '</div>' +
            '<div style="margin-top:6px">' + esc(v.comment) + '</div></div>';
        }).join("");
      }).catch(function () { var b = q("#revs"); if (b) b.innerHTML = '<div class="note">مش قادر أجيب الآراء دلوقتي.</div>'; });
      var rb = q("#report-c");
      if (rb) rb.addEventListener("click", function () { openReport("craftsman", rb.getAttribute("data-id")); });
    }).catch(function () {
      render('<div class="empty" style="margin:40px 16px"><b>مش قادر أفتح البروفايل</b>جرب تاني بعد لحظة.</div>', { noTabs: true });
    });
  }

  /* ---------------- طلب خدمة ---------------- */
  function viewRequest(id) {
    render('<div class="sec"><div class="skel" style="height:120px"></div></div>', { noTabs: true });
    getCraftsman(id).then(function (c) {
      if (!c) { location.hash = "#/trades"; return; }
      document.title = "اطلب " + c.name + " — " + NAME;
      var html = '<div class="phead"><a class="back" href="#/c/' + c.id + '">' + icon("back") + " رجوع للبروفايل</a>" +
        "<h1>اطلب " + esc(c.name.split(" ")[0]) + "</h1><p>" + tradeIcon(c.trade_slug) + " " + esc(tradeName(c.trade_slug)) + " · " + esc(c.area || "") + "</p></div>" +
        '<div class="sec"><form id="req-form" class="pcard" style="margin:0">' +
        '<label class="field"><span>اسمك</span><input name="name" required placeholder="مثال: أحمد محمود" autocomplete="name"></label>' +
        '<label class="field"><span>رقم الموبايل</span><input name="phone" required inputmode="tel" placeholder="01xxxxxxxxx" autocomplete="tel"></label>' +
        '<label class="field"><span>المنطقة</span><select name="area">' + areaOptions(c.area) + "</select></label>" +
        '<label class="field"><span>الشغل المطلوب</span><textarea name="details" required placeholder="اكتب بالتفصيل: ايه الشغل، فين، وكام مساحة/عدد"></textarea></label>' +
        '<div class="field"><span style="display:block;font-size:13px;font-weight:800;margin-bottom:6px;color:#33475a">امتى ينفع؟</span>' +
        '<div class="chips" style="padding:0;gap:7px" id="when-chips">' +
        ["النهاردة", "بكرة", "خلال الأسبوع", "مش مستعجل"].map(function (w, i) {
          return '<button type="button" class="chip' + (i === 0 ? " on" : "") + '" data-when="' + w + '">' + w + "</button>";
        }).join("") + "</div></div>" +
        '<p class="hint">بالموافقة انت بتوافق إن رقمك يوصل للصنايعي عشان يتواصل معاك.</p>' +
        '<div id="req-err"></div>' +
        '<button class="btn" type="submit" style="margin-top:12px">ابعت الطلب</button>' +
        "</form></div>";
      render(html, { noTabs: true });

      var when = "النهاردة";
      qa("#when-chips .chip").forEach(function (b) {
        b.addEventListener("click", function () {
          when = b.getAttribute("data-when");
          qa("#when-chips .chip").forEach(function (x) { x.classList.remove("on"); });
          b.classList.add("on");
        });
      });

      q("#req-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var f = e.target, btn = f.querySelector("button[type=submit]");
        var name = f.name.value.trim(), phone = f.phone.value.trim(), details = f.details.value.trim();
        var err = q("#req-err");
        if (name.length < 3) { err.innerHTML = '<p class="err">اكتب اسمك بالكامل</p>'; return; }
        if (!/^01[0125][0-9]{8}$/.test(phone)) { err.innerHTML = '<p class="err">رقم الموبايل مش مظبوط — لازم 11 رقم يبدأ ب 010 أو 011 أو 012 أو 015</p>'; return; }
        if (details.length < 10) { err.innerHTML = '<p class="err">اكتب تفاصيل الشغل شوية أكتر</p>'; return; }
        err.innerHTML = ""; btn.disabled = true; btn.textContent = "بيتبعت…";
        rest("/san_requests", {
          method: "POST",
          body: {
            craftsman_id: c.id, trade_slug: c.trade_slug, customer_name: name, customer_phone: phone,
            area: f.area.value, details: details, when_text: when, status: "new", counted: false
          }
        }).then(function () {
          render('<div class="ok-wrap"><div class="big">✓</div><h1>طلبك وصل</h1>' +
            "<p>بعتناه لـ" + esc(c.name) + ". هيتواصل معاك على " + esc(phone) + " في أقرب وقت. السعر بيتفق عليه بينكم.</p>" +
            '<a class="btn" href="#/c/' + c.id + '" style="max-width:280px;margin:0 auto">رجوع للبروفايل</a>' +
            '<div style="height:10px"></div><a class="btn ghost" href="#/" style="max-width:280px;margin:0 auto">الرئيسية</a></div>', { noTabs: true });
        }).catch(function () {
          btn.disabled = false; btn.textContent = "ابعت الطلب";
          err.innerHTML = '<p class="err">مش قادر أبعت الطلب. اتأكد من النت وجرب تاني.</p>';
        });
      });
    });
  }

  function areaOptions(sel) {
    return '<option value="">اختار المنطقة</option>' + AREAS.map(function (g) {
      return '<optgroup label="' + esc(g.gov) + '">' + g.list.map(function (a) {
        return '<option value="' + esc(a) + '"' + (sel === a ? " selected" : "") + ">" + esc(a) + "</option>";
      }).join("") + "</optgroup>";
    }).join("") + '<option value="أخرى">منطقة تانية</option>';
  }

  /* ---------------- التسجيل كصنايعي ---------------- */
  function viewJoin() {
    document.title = "سجّل كصنايعي — " + NAME;
    var free = (S.cfg && S.cfg.free_requests) ? nf(S.cfg.free_requests) : "";
    var html = '<div class="phead"><a class="back" href="#/">' + icon("back") + " الرئيسية</a>" +
      "<h1>سجّل كصنايعي</h1><p>بروفايل بشغلك مجانًا، والعملاء يوصلوك. " + (free ? free + " طلبات مجانية أول ما تنضم." : "") + "</p></div>" +
      '<div class="sec"><form id="join-form" class="pcard" style="margin:0">' +
      '<label class="field"><span>اسمك</span><input name="name" required placeholder="مثال: محمود عبد العال" autocomplete="name"></label>' +
      '<label class="field"><span>حرفتك</span><select name="trade" required>' + TRADES.map(function (t) {
        return '<option value="' + t.slug + '">' + t.icon + " " + esc(t.name) + "</option>";
      }).join("") + "</select></label>" +
      '<label class="field"><span>منطقتك</span><select name="area" required>' + areaOptions("") + "</select></label>" +
      '<label class="field" id="other-area-wrap" style="display:none"><span>اكتب المنطقة</span><input name="area_other" placeholder="اسم المنطقة أو المدينة"></label>' +
      '<label class="field"><span>رقم الموبايل</span><input name="phone" required inputmode="tel" placeholder="01xxxxxxxxx" autocomplete="tel"></label>' +
      '<label class="field"><span>رقم سري للحساب (٤ أرقام أو أكتر)</span><input name="pin" required inputmode="numeric" placeholder="بتدخل بيه حسابك بعد كده"></label>' +
      '<label class="field"><span>سنين الخبرة</span><input name="years" inputmode="numeric" placeholder="مثال: 8" value="5"></label>' +
      '<label class="field"><span>تكلم عن شغلك</span><textarea name="bio" placeholder="اكتب اللي بتعمله بالظبط، والمناطق اللي بتشتغل فيها، ومواعيدك."></textarea></label>' +
      '<div class="field"><span style="display:block;font-size:13px;font-weight:800;margin-bottom:6px;color:#33475a">صور من شغلك (لحد 3 صور)</span>' +
      '<input type="file" name="photos" accept="image/*" multiple>' +
      '<p class="hint">الصور بتفرق كتير في إن العميل يختارك. بتتصغّر تلقائي قبل الرفع.</p></div>' +
      '<div class="note">حسابك بيتراجع من الإدارة قبل ما يظهر، عشان نضمن إن كل الصنايعية حقيقيين.</div>' +
      '<div id="join-err"></div>' +
      '<button class="btn" type="submit" style="margin-top:12px">سجّل دلوقتي</button>' +
      "</form></div>";
    render(html, { noTabs: true });

    var sel = q('#join-form select[name=area]');
    sel.addEventListener("change", function () {
      q("#other-area-wrap").style.display = sel.value === "أخرى" ? "block" : "none";
    });

    q("#join-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, btn = f.querySelector("button[type=submit]"), err = q("#join-err");
      var name = f.name.value.trim(), phone = f.phone.value.trim(), bio = f.bio.value.trim();
      var area = f.area.value === "أخرى" ? (f.area_other.value || "").trim() : f.area.value;
      var years = parseInt(f.years.value || "0", 10) || 0;
      if (name.length < 3) { err.innerHTML = '<p class="err">اكتب اسمك بالكامل</p>'; return; }
      if (!area) { err.innerHTML = '<p class="err">اختار منطقتك</p>'; return; }
      if (!/^01[0125][0-9]{8}$/.test(phone)) { err.innerHTML = '<p class="err">رقم الموبايل مش مظبوط — لازم 11 رقم يبدأ ب 010 أو 011 أو 012 أو 015</p>'; return; }
      err.innerHTML = ""; btn.disabled = true; btn.textContent = "بيترفع…";
      var tradeLabel = tradeName(f.trade.value);
      var pin = (f.pin.value || "").trim();
      if (pin.length < 4) { err.innerHTML = '<p class="err">اختار رقم سري ٤ أرقام على الأقل</p>'; return; }
      var files = Array.prototype.slice.call(f.photos.files || [], 0).slice(0, 3);
      Promise.all(files.map(uploadPhoto)).then(function (urls) {
        var photos = urls.filter(Boolean);
        return rpc("san_register", {
          p_name: name, p_trade: f.trade.value, p_area: area, p_phone: phone, p_pin: pin,
          p_years: years, p_bio: bio, p_photos: photos
        }).then(function (d) {
          if (!d || !d.ok) throw new Error(d && d.error ? d.error : "fail");
          return d;
        });
      }).then(function (d0) {
        var vcode = (d0 && d0.verify_code) ? d0.verify_code : "";
        render('<div class="ok-wrap"><div class="big">✓</div><h1>طلبك وصل للإدارة</h1>' +
          "<p>هنراجع حسابك ونفعّله، وبعدها اسمك يظهر في قسم " + esc(tradeLabel) + ".</p>" +
          (vcode ? '<div class="pcard" style="margin:0 auto 16px;max-width:340px;text-align:right">' +
            "<b style='display:block;margin-bottom:6px'>خطوة أخيرة: وثّق رقمك</b>" +
            "<p class='hint' style='margin:0 0 10px'>ابعت واتساب من رقمك على 01208485732 وفيه الكود ده. ده اللي بيخلي العميل يثق إنك حقيقي، ومش بيكلفك حاجة.</p>" +
            '<div style="font-size:24px;font-weight:900;letter-spacing:4px;text-align:center;background:#fdf7ee;border-radius:12px;padding:10px;margin-bottom:10px">' + esc(vcode) + "</div>" +
            '<a class="btn green" href="https://wa.me/201208485732?text=' + encodeURIComponent("كود توثيق حسابي في صنايعي: " + vcode) + '" target="_blank" rel="noopener">ابعت الكود على واتساب</a></div>' : "") +
          '<div class="note" style="text-align:right;max-width:320px;margin:0 auto 18px">هنكلمك على ' + esc(phone) + " لو محتاجين أي حاجة.</div>" +
          '<a class="btn" href="#/" style="max-width:280px;margin:0 auto">الرئيسية</a></div>', { noTabs: true });
      }).catch(function (ex) {
        btn.disabled = false; btn.textContent = "سجّل دلوقتي";
        err.innerHTML = '<p class="err">' + (String(ex && ex.message) === "exists"
          ? "الرقم ده مسجل قبل كده — افتح «حسابي» وادخل برقمك"
          : "مش قادر أسجّل دلوقتي. جرب تاني — لو المشكلة كملت قولي.") + "</p>";
      });
    });
  }

  function compress(file) {
    return new Promise(function (resolve) {
      if (!file.type || file.type.indexOf("image/") !== 0) return resolve(null);
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1100, w = img.width, h = img.height;
        if (w > h && w > max) { h = Math.round(h * max / w); w = max; }
        else if (h >= w && h > max) { w = Math.round(w * max / h); h = max; }
        var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        cv.getContext("2d").drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { resolve(b); }, "image/jpeg", 0.72);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }
  function uploadPhoto(file) {
    return compress(file).then(function (blob) {
      if (!blob) return null;
      var path = "p/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
      return fetch(SB + "/storage/v1/object/" + BUCKET + "/" + path, {
        method: "POST",
        headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "image/jpeg" },
        body: blob
      }).then(function (r) {
        if (!r.ok) throw new Error("upload " + r.status);
        return SB + "/storage/v1/object/public/" + BUCKET + "/" + path;
      });
    }).catch(function () { return null; });
  }

  /* ---------------- البحث ---------------- */
  function viewSearch(params) {
    document.title = "ابحث عن صنايعي — " + NAME;
    var tsel = params.get("trade") || "", asel = params.get("area") || "", qq = params.get("q") || "";
    var html = '<div class="phead"><h1>ابحث عن صنايعي</h1><p>اختار الحرفة والمنطقة، أو اكتب اسم الصنايعي.</p></div>' +
      '<form class="searchcard" id="s-form" style="margin-top:0">' +
      '<label class="field"><span>كلمة بحث (اختياري)</span><input name="q" value="' + esc(qq) + '" placeholder="اسم صنايعي أو نوع الشغل"></label>' +
      '<div class="row"><label class="field" style="margin:0"><span>الحرفة</span><select name="trade"><option value="">كل الحرف</option>' +
      TRADES.map(function (t) { return '<option value="' + t.slug + '"' + (tsel === t.slug ? " selected" : "") + ">" + t.icon + " " + esc(t.name) + "</option>"; }).join("") +
      '</select></label><label class="field" style="margin:0"><span>المنطقة</span><select name="area"><option value="">كل المناطق</option>' +
      AREAS.map(function (g) {
        return '<optgroup label="' + esc(g.gov) + '">' + g.list.map(function (a) {
          return '<option value="' + esc(a) + '"' + (asel === a ? " selected" : "") + ">" + esc(a) + "</option>";
        }).join("") + "</optgroup>";
      }).join("") + "</select></label></div>" +
      '<button class="btn" type="submit" style="margin-top:10px">' + icon("search") + " دوّر</button></form>" +
      '<div class="sec"><div class="sec-h"><h2 id="s-count">النتايج</h2></div><div class="list" id="s-list"><div class="skel"></div><div class="skel"></div></div></div>';
    render(html, { tab: "search" });

    q("#s-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, p = [];
      if (f.trade.value) p.push("trade=" + encodeURIComponent(f.trade.value));
      if (f.area.value) p.push("area=" + encodeURIComponent(f.area.value));
      if (f.q.value.trim()) p.push("q=" + encodeURIComponent(f.q.value.trim()));
      location.hash = "#/search" + (p.length ? "?" + p.join("&") : "");
    });

    var box = q("#s-list");
    listCraftsmen({ trade: tsel, area: asel, q: qq, limit: 40 }).then(function (rows) {
      var cnt = q("#s-count");
      if (cnt) cnt.textContent = rows.length ? nf(rows.length) + " صنايعي" : "مفيش نتايج";
      if (!rows.length) {
        box.innerHTML = '<div class="empty"><b>مفيش حد مطابق</b>جرب تشيل فلتر المنطقة أو تختار حرفة تانية.<a class="btn ghost" href="#/trades" style="display:inline-flex">كل الأقسام</a></div>';
      } else box.innerHTML = rows.map(ccardHTML).join("");
    }).catch(function () {
      box.innerHTML = '<div class="empty"><b>مش قادر أجيب النتايج</b>جرب تاني بعد لحظة.</div>';
    });
  }

  /* ---------------- كيف بيشتغل + أسئلة ---------------- */
  function viewHow() {
    document.title = "كيف بيشتغل — " + NAME;
    var free = (S.cfg && S.cfg.free_requests) ? nf(S.cfg.free_requests) : "3";
    var cp = (S.cfg && S.cfg.credit_qty && S.cfg.credit_price) ? (nf(S.cfg.credit_qty) + " طلبات بـ " + nf(S.cfg.credit_price) + " جنيه") : "";
    var fp = (S.cfg && S.cfg.featured_price) ? (nf(S.cfg.featured_price) + " جنيه في الشهر") : "";
    var html = '<div class="phead"><a class="back" href="#/">' + icon("back") + " الرئيسية</a><h1>كيف بيشتغل " + esc(NAME) + "</h1><p>من غير تعقيد: انت بتختار، والصنايعي بيتواصل.</p></div>" +
      '<div class="sec"><div class="steps">' +
      '<div class="step"><span class="n">1</span><div><b>اختار الحرفة</b><p>كل حرفة لها قسم وصفحة: نجار، سباك، كهربائي، نقاش، حداد، ميكانيكي… و' + nf(TRADES.length) + " حرفة.</p></div></div>" +
      '<div class="step"><span class="n">2</span><div><b>حدد منطقتك</b><p>تشوف الصنايعية اللي بيشتغلوا في منطقتك، بتقييماتهم وشغلهم اللي فات.</p></div></div>' +
      '<div class="step"><span class="n">3</span><div><b>ابعت الطلب</b><p>اكتب الشغل وامتى، ورقمك يوصل للصنايعي. السعر بيتفق عليه بينكم في الآخر.</p></div></div>' +
      "</div></div>" +
      '<div class="sec"><div class="sec-h"><h2>للصنايعية</h2></div>' +
      '<div class="price"><b>التسجيل والبروفايل</b><span>مجاني</span></div>' +
      '<div class="price"><b>' + free + " طلبات أول ما تنضم</b><span>مجانًا</span></div>" +
      (cp ? '<div class="price"><b>بعد كده رصيد طلبات</b><span>' + cp + "</span></div>" : "") +
      (fp ? '<div class="price"><b>ظهور مميّز في أول القسم</b><span>' + fp + "</span></div>" : "") +
      '<p class="hint">مفيش عمولة على الشغل نفسه — العميل بيدفع للصنايعي على طول.</p></div>' +
      '<div class="sec faq"><div class="sec-h"><h2>أسئلة متكررة</h2></div>' +
      '<details><summary>هل الدفع بيتم من الموقع؟</summary><p>لأ. الموقع بيوصّلك بالصنايعي، والدفع بيتم بينكم على طول بعد ما تتفقوا على السعر.</p></details>' +
      "<details><summary>إزاي أتأكد إن الصنايعي شاطر؟</summary><p>كل بروفايل فيه التقييمات، عدد الشغلانات اللي خلصها، وسنين الخبرة، وصور من شغله.</p></details>" +
      "<details><summary>أنا صنايعي، إزاي أنضم؟</summary><p>سجّل من صفحة «سجّل كصنايعي». بنراجع الحساب قبل ما يظهر عشان نضمن إن كل الصنايعية حقيقيين.</p></details>" +
      "<details><summary>الخدمة فين؟</summary><p>بنغطي القاهرة والجيزة والقليوبية دلوقتي، وبنكبر على محافظات تانية.</p></details>" +
      "</div>";
    render(html, { tab: "home" });
    loadConfig();
  }

  /* ---------------- نشر طلب (العميل) ---------------- */
  function whenChips(sel) {
    return ["النهاردة", "بكرة", "خلال الأسبوع", "مش مستعجل"].map(function (w, i) {
      return '<button type="button" class="chip' + ((sel ? sel === w : i === 0) ? " on" : "") + '" data-when="' + w + '">' + w + "</button>";
    }).join("");
  }

  function viewNew(P) {
    document.title = "انشر طلب شغل — " + NAME;
    var tsel = (P && P.get("trade")) || "";
    var signedIn = !!custTok();
    var html = '<div class="phead"><a class="back" href="#/">' + icon("back") + " الرئيسية</a>" +
      "<h1>انشر طلب شغل</h1><p>اكتب اللي محتاجه، والصنايعية في القسم يبعتوا لك عروض. رقمك مش بيظهر لحد.</p></div>" +
      '<div class="sec"><form id="new-form" class="pcard" style="margin:0">' +
      '<label class="field"><span>الحرفة</span><select name="trade" required>' + TRADES.map(function (t) {
        return '<option value="' + t.slug + '"' + (tsel === t.slug ? " selected" : "") + ">" + t.icon + " " + esc(t.name) + "</option>";
      }).join("") + "</select></label>" +
      '<label class="field"><span>المنطقة</span><select name="area" required>' + areaOptions("") + "</select></label>" +
      '<div class="field"><span style="display:block;font-size:13px;font-weight:800;margin-bottom:6px;color:#33475a">امتى؟</span>' +
      '<div class="chips" style="padding:0;gap:7px" id="when-chips">' + whenChips() + "</div></div>" +
      '<label class="field"><span>الميزانية (اختياري)</span><input name="budget" placeholder="مثال: لحد 2000 جنيه"></label>' +
      '<label class="field"><span>تفاصيل الشغل</span><textarea name="details" required placeholder="اكتب: ايه الشغل، المقاسات أو العدد، وأي حاجة مهمة"></textarea></label>' +
      (signedIn ? '<div class="note">الطلب هيتحط على حسابك، وتقدر تتابع العروض من «طلباتي».</div>' :
        '<label class="field"><span>اسمك (مش بيظهر للصنايعية)</span><input name="name" placeholder="اسمك الأول"></label>' +
        '<label class="field"><span>رقم موبايلك</span><input name="phone" required inputmode="tel" placeholder="01xxxxxxxxx"></label>') +
      '<label class="field"><span>رقم سري للطلب (٤ أرقام)</span><input name="pin" required inputmode="numeric" placeholder="بترجع بيه للطلب لو ضاع الكود"></label>' +
      '<div class="note">رقمك بيوصل للإدارة، وبيظهر بس للصنايعي اللي تختاره انت.</div>' +
      '<div id="new-err"></div>' +
      '<button class="btn" type="submit" style="margin-top:12px">انشر الطلب</button></form></div>';
    render(html, { noTabs: true });

    var when = "النهاردة";
    qa("#when-chips .chip").forEach(function (b) {
      b.addEventListener("click", function () {
        when = b.getAttribute("data-when");
        qa("#when-chips .chip").forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
      });
    });

    q("#new-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, btn = f.querySelector("button[type=submit]"), err = q("#new-err");
      var phone = f.phone ? f.phone.value.trim() : "", details = f.details.value.trim();
      if (!signedIn && !/^01[0125][0-9]{8}$/.test(phone)) { err.innerHTML = '<p class="err">رقم الموبايل مش مظبوط — 11 رقم يبدأ ب 010 أو 011 أو 012 أو 015</p>'; return; }
      if (details.length < 10) { err.innerHTML = '<p class="err">اكتب تفاصيل الشغل شوية أكتر</p>'; return; }
      if (!f.area.value || f.area.value === "أخرى") { err.innerHTML = '<p class="err">اختار المنطقة من القايمة</p>'; return; }
      err.innerHTML = ""; btn.disabled = true; btn.textContent = "بيتنشر…";
      var apin = (f.pin.value || "").trim();
      if (apin.length < 4) { err.innerHTML = '<p class="err">اختار رقم سري ٤ أرقام للطلب</p>'; return; }
      var postCall = custTok()
        ? rpc("san_post_request_cust", { p_token: custTok(), p_trade: f.trade.value, p_area: f.area.value, p_when: when, p_budget: f.budget.value.trim(), p_details: details, p_access_pin: apin })
        : rpc("san_post_request", { p_trade: f.trade.value, p_area: f.area.value, p_when: when, p_budget: f.budget.value.trim(), p_details: details, p_phone: phone, p_name: f.name.value.trim(), p_access_pin: apin });
      postCall.then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.error) || "fail");
        try { localStorage.setItem("san_my", JSON.stringify({ phone: phone, code: d.code })); } catch (x) { }
        notifyCraftsmen(d.code);
        render('<div class="ok-wrap"><div class="big">✓</div><h1>طلبك اتنشر</h1>' +
          "<p>الصنايعية في القسم هيشوفوا الطلب ويبعتوا عروض. احتفظ بالكود ده عشان تفتح الطلب وتشوف العروض.</p>" +
          '<div style="font-size:30px;font-weight:900;letter-spacing:5px;background:#fff;border:1.5px dashed #e3c9a8;border-radius:16px;padding:14px;margin:0 auto 16px;max-width:260px">' + esc(d.code) + "</div>" +
          '<a class="btn" href="' + (custTok() ? "#/account" : "#/my?code=" + esc(d.code) + "&phone=" + esc(phone)) + '" style="max-width:300px;margin:0 auto">شوف العروض</a>' +
          '<div style="height:10px"></div><a class="btn ghost" href="#/" style="max-width:300px;margin:0 auto">الرئيسية</a></div>', { noTabs: true });
      }).catch(function () {
        btn.disabled = false; btn.textContent = "انشر الطلب";
        err.innerHTML = '<p class="err">مش قادر أنشر الطلب. جرب تاني.</p>';
      });
    });
  }

  /* ---------------- طلبي: العميل يشوف العروض ---------------- */
  function viewMy(P) {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem("san_my") || "{}"); } catch (e) { }
    var code = (P && P.get("code")) || saved.code || "";
    var phone = (P && P.get("phone")) || saved.phone || "";
    document.title = "طلبي — " + NAME;

    if (!code || !phone) {
      render('<div class="phead"><a class="back" href="#/">' + icon("back") + " الرئيسية</a><h1>طلبي</h1><p>ادخل رقمك والكود اللي ظهر لك بعد نشر الطلب.</p></div>" +
        '<div class="sec"><form id="my-form" class="pcard" style="margin:0">' +
        '<label class="field"><span>رقم الموبايل</span><input name="phone" inputmode="tel" placeholder="01xxxxxxxxx"></label>' +
        '<label class="field"><span>كود الطلب</span><input name="code" placeholder="مثال: A1B2C3" style="letter-spacing:3px"></label>' +
        '<button class="btn" type="submit">افتح الطلب</button></form>' +
        '<div class="sec-h" style="margin-top:18px"><h2 style="font-size:15px">ضاع الكود؟</h2></div>' +
        '<form id="lost-form" class="pcard" style="margin:0">' +
        '<label class="field"><span>رقم موبايلك</span><input name="phone" inputmode="tel" placeholder="01xxxxxxxxx"></label>' +
        '<label class="field"><span>الرقم السري اللي حطيته للطلب</span><input name="pin" inputmode="numeric" placeholder="٤ أرقام"></label>' +
        '<div id="lost-err"></div><button class="btn ghost" type="submit">هات طلباتي</button></form>' +
        '<div id="lost-list" style="margin-top:12px"></div></div>', { noTabs: true });
      q("#lost-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var f = e.target, box = q("#lost-list");
        box.innerHTML = '<div class="skel" style="height:60px"></div>';
        rpc("san_requests_by_phone", { p_phone: f.phone.value.trim(), p_pin: f.pin.value.trim() }).then(function (d) {
          var rs = (d && d.requests) || [];
          if (!rs.length) { box.innerHTML = '<div class="empty"><b>مفيش طلبات بالرقم والرقم السري دول</b>جرب تتأكد منهم.</div>'; return; }
          box.innerHTML = '<div class="list">' + rs.map(function (r) {
            return '<a class="ccard" href="#/my?code=' + encodeURIComponent(r.code) + "&phone=" + encodeURIComponent(f.phone.value.trim()) + '">' +
              '<div class="body"><h3>' + tradeIcon(r.trade_slug) + " " + esc(tradeName(r.trade_slug)) + "</h3>" +
              '<div class="meta"><span>' + esc(r.area || "") + "</span><span class='dot'></span><span>" + ago(r.created_at) + "</span></div></div>" +
              '<span class="chip">' + esc(r.code) + "</span></a>";
          }).join("") + "</div>";
        }).catch(function () { box.innerHTML = '<div class="empty"><b>مش قادر أجيب الطلبات</b>جرب تاني.</div>'; });
      });
      q("#my-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var f = e.target;
        location.hash = "#/my?code=" + encodeURIComponent(f.code.value.trim()) + "&phone=" + encodeURIComponent(f.phone.value.trim());
      });
      return;
    }

    render('<div class="sec"><div class="skel" style="height:120px"></div></div>', { noTabs: true });
    rpc("san_my_request", { p_phone: phone, p_code: code }).then(function (d) {
      if (!d || !d.ok) {
        try { localStorage.removeItem("san_my"); } catch (e) { }
        render('<div class="phead"><a class="back" href="#/">' + icon("back") + " الرئيسية</a><h1>طلبي</h1>" +
          "<p>ادخل رقمك والكود اللي ظهر لك بعد نشر الطلب، أو استرجع طلباتك بالرقم السري.</p></div>" +
          '<div class="sec"><form id="my-form2" class="pcard" style="margin:0">' +
          '<label class="field"><span>رقم الموبايل</span><input name="phone" inputmode="tel" placeholder="01xxxxxxxxx"></label>' +
          '<label class="field"><span>كود الطلب</span><input name="code" placeholder="مثال: A1B2C3" style="letter-spacing:3px"></label>' +
          '<button class="btn" type="submit">افتح الطلب</button></form>' +
          '<div class="sec-h" style="margin-top:18px"><h2 style="font-size:15px">ضاع الكود؟</h2></div>' +
          '<form id="lost2" class="pcard" style="margin:0">' +
          '<label class="field"><span>رقم موبايلك</span><input name="phone" inputmode="tel" placeholder="01xxxxxxxxx"></label>' +
          '<label class="field"><span>الرقم السري اللي حطيته للطلب</span><input name="pin" inputmode="numeric" placeholder="٤ أرقام"></label>' +
          '<button class="btn ghost" type="submit">هات طلباتي</button></form>' +
          '<div id="lost-list2" style="margin-top:12px"></div></div>', { noTabs: true });
        q("#my-form2").addEventListener("submit", function (ev) {
          ev.preventDefault(); var f = ev.target;
          location.hash = "#/my?code=" + encodeURIComponent(f.code.value.trim()) + "&phone=" + encodeURIComponent(f.phone.value.trim());
        });
        q("#lost2").addEventListener("submit", function (ev) {
          ev.preventDefault(); var f = ev.target, box = q("#lost-list2");
          box.innerHTML = '<div class="skel" style="height:60px"></div>';
          rpc("san_requests_by_phone", { p_phone: f.phone.value.trim(), p_pin: f.pin.value.trim() }).then(function (dd) {
            var rs = (dd && dd.requests) || [];
            if (!rs.length) { box.innerHTML = '<div class="empty"><b>مفيش طلبات بالرقم والرقم السري دول</b></div>'; return; }
            box.innerHTML = '<div class="list">' + rs.map(function (r) {
              return '<a class="ccard" href="#/my?code=' + encodeURIComponent(r.code) + "&phone=" + encodeURIComponent(f.phone.value.trim()) + '">' +
                '<div class="body"><h3>' + tradeIcon(r.trade_slug) + " " + esc(tradeName(r.trade_slug)) + "</h3>" +
                '<div class="meta"><span>' + esc(r.area || "") + "</span></div></div>" +
                '<span class="chip">' + esc(r.code) + "</span></a>";
            }).join("") + "</div>";
          }).catch(function () { box.innerHTML = '<div class="empty"><b>مش قادر أجيب الطلبات</b></div>'; });
        });
        return;
      }
      try { localStorage.setItem("san_my", JSON.stringify({ phone: phone, code: code })); } catch (e) { }
      var r = d.request, offers = d.offers || [];
      var chosen = null;
      offers.forEach(function (o) { if (o.id === r.chosen_offer) chosen = o; });
      var body = '<div class="phead"><a class="back" href="#/">' + icon("back") + " الرئيسية</a>" +
        "<h1>" + tradeIcon(r.trade_slug) + " " + esc(tradeName(r.trade_slug)) + "</h1>" +
        "<p>" + esc(r.area || "") + " · " + esc(r.when_text || "") + (r.budget ? " · " + esc(r.budget) : "") + " · كود " + esc(code) + "</p></div>" +
        '<div class="sec"><div class="pcard" style="margin:0"><div class="bio">' + esc(r.details) + "</div></div></div>" +
        '<div class="sec"><div class="sec-h"><h2>العروض (' + nf(offers.length) + ")</h2></div>" +
        (offers.length ? '<div class="list">' + offers.map(function (o) {
          var isChosen = r.chosen_offer === o.id;
          return '<div class="acard' + (isChosen ? " feat" : "") + '"><div class="hd"><div><h4>' + esc(o.name) +
            (isChosen ? ' <span class="chip accent">اخترته</span>' : "") + "</h4>" +
            '<div class="sm">' + stars(o.rating, o.reviews_count) + " · " + esc(o.area || "") + (o.years ? " · " + nf(o.years) + " سنة خبرة" : "") + "</div>" +
            '<div class="sm" style="font-weight:900;color:#0e2230;font-size:15px;margin-top:5px">' + (o.price ? nf(o.price) + " جنيه" : "سعر بالاتفاق") + (o.when_text ? " · " + esc(o.when_text) : "") + "</div>" +
            (o.note ? '<div class="sm" style="margin-top:5px">' + esc(o.note) + "</div>" : "") +
            "</div></div>" +
            (r.chosen_offer === null ? '<div class="acts"><button class="btn sm dark" data-pick="' + o.id + '">اختار الصنايعي ده</button></div>' : "") +
            "</div>";
        }).join("") + "</div>" : '<div class="empty"><b>لسه مفيش عروض</b>الصنايعية بيشوفوا طلبك دلوقتي — افتح الصفحة تاني بعد شوية.</div>') + "</div>" +
        ((r.status === "open" || r.status === "offers") ? '<div class="sec"><button class="btn ghost" id="cancel-req">إلغاء الطلب</button></div>' : "") +
        (chosen ? '<div class="sec"><div class="pcard" style="margin:0"><div class="sec-h"><h2>بيانات التواصل</h2></div>' +
          '<p class="bio" style="margin:0 0 10px">' + esc(chosen.name) + " — " + (chosen.price ? nf(chosen.price) + " جنيه" : "سعر بالاتفاق") + "</p>" +
          '<div id="contact-box"></div>' +
          (r.status === "chosen" ? '<button class="btn ghost" id="done-btn" style="margin-top:10px">تم الشغل وخلص</button>' : "") +
          (r.status === "done" && !r.rating ? '<div style="margin-top:14px"><b>قيّم الصنايعي</b><div class="chips" id="rate-stars" style="padding:0;margin-top:8px">' +
            [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" class="chip" data-star="' + n + '">' + n + " ★</button>"; }).join("") + "</div>" +
            '<textarea id="rate-text" placeholder="اكتب رأيك في الشغل (اختياري)" style="margin-top:10px"></textarea>' +
            '<button class="btn" id="rate-btn" style="margin-top:10px">ابعت التقييم</button></div>' : "") +
          (r.rating ? '<p class="hint">تقييمك: ' + nf(r.rating) + " ★ — شكرًا" : "") +
          "</div></div>" : "") +
        '<div style="height:30px"></div>';
      render(body, { noTabs: true });

      if (chosen) {
        rpc("san_pick_offer", { p_phone: phone, p_code: code, p_offer: chosen.id }).then(function (pd) {
          var box = q("#contact-box");
          if (box && pd && pd.ok) {
            box.innerHTML = '<a class="btn" href="tel:' + esc(pd.phone) + '">اتصل: ' + esc(pd.phone) + "</a>" +
              '<a class="btn ghost" href="https://wa.me/2' + esc(String(pd.phone).replace(/^0/, "")) + '" target="_blank" rel="noopener" style="margin-top:8px">واتساب</a>';
          }
        });
      }

      qa("[data-pick]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (b.getAttribute("data-armed") !== "1") {
            b.setAttribute("data-armed", "1");
            b.textContent = "متأكد؟ دوس تاني";
            return;
          }
          rpc("san_pick_offer", { p_phone: phone, p_code: code, p_offer: b.getAttribute("data-pick") }).then(function (pd) {
            if (pd && pd.ok) { toast("اتختار — رقمه ظهر تحت"); viewMy(P); }
            else toast("مش قادر أختار، جرب تاني", true);
          });
        });
      });

      var cn = q("#cancel-req");
      if (cn) cn.addEventListener("click", function () {
        rpc("san_cancel_request", { p_phone: phone, p_code: code }).then(function (cd) {
          if (cd && cd.ok) { toast("اتلغى الطلب"); viewMy(P); } else toast("مش قادر ألغي", true);
        });
      });
      var doneBtn = q("#done-btn");
      if (doneBtn) doneBtn.addEventListener("click", function () {
        rpc("san_mark_done", { p_phone: phone, p_code: code }).then(function (dd) {
          if (dd && dd.ok) { toast("تم — قيّم الصنايعي دلوقتي"); viewMy(P); } else toast("مش قادر أسجل، جرب تاني", true);
        });
      });

      var starsVal = 0;
      qa("[data-star]").forEach(function (b) {
        b.addEventListener("click", function () {
          starsVal = parseInt(b.getAttribute("data-star"), 10);
          qa("[data-star]").forEach(function (x) { x.classList.remove("on"); });
          b.classList.add("on");
        });
      });
      var rateBtn = q("#rate-btn");
      if (rateBtn) rateBtn.addEventListener("click", function () {
        if (!starsVal) { toast("اختار عدد النجوم", true); return; }
        rpc("san_rate", { p_phone: phone, p_code: code, p_stars: starsVal, p_comment: (q("#rate-text") ? q("#rate-text").value.trim() : "") }).then(function (rd) {
          if (rd && rd.ok) { toast("شكرًا — تقييمك اتحفظ"); viewMy(P); } else toast("مش قادر أسجل التقييم", true);
        });
      });
    }).catch(function () {
      render('<div class="empty" style="margin:40px 16px"><b>مش قادر أفتح الطلب</b>جرب تاني.</div>', { noTabs: true });
    });
  }

  /* ---------------- حساب الصنايعي ---------------- */
  function tok() { return localStorage.getItem("san_tok") || ""; }

  function viewWork() {
    document.title = "حسابي — " + NAME;
    if (!tok()) return workLogin();
    render('<div class="sec"><div class="skel" style="height:120px"></div></div>', { noTabs: true });
    rpc("san_me", { p_token: tok() }).then(function (d) {
      if (!d || !d.ok) { localStorage.removeItem("san_tok"); return workLogin("الجلسة انتهت، ادخل تاني"); }
      workPanel(d);
    }).catch(function () { workLogin("مش قادر أتصل، جرب تاني"); });
  }

  function workLogin(msg) {
    render('<div class="pin-gate"><div class="mark">ص</div><h1>حساب الصنايعي</h1>' +
      "<p>ادخل برقم موبايلك والرقم السري اللي اخترته وقت التسجيل.</p>" +
      '<form id="wl"><input name="phone" inputmode="tel" placeholder="01xxxxxxxxx" style="text-align:center">' +
      '<div style="height:8px"></div><input name="pin" inputmode="numeric" placeholder="الرقم السري" style="text-align:center">' +
      '<div id="wl-err">' + (msg ? '<p class="err">' + esc(msg) + "</p>" : "") + "</div>" +
      '<button class="btn dark" type="submit" style="margin-top:12px">دخول</button></form>' +
      '<div style="height:10px"></div><a class="btn ghost" href="#/join">لسه مسجلتش؟ سجّل كصنايعي</a></div>', { noTabs: true });
    q("#wl").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, b = f.querySelector("button");
      b.disabled = true; b.textContent = "بيدخل…";
      rpc("san_login", { p_phone: f.phone.value.trim(), p_pin: f.pin.value.trim() }).then(function (d) {
        if (d && d.ok) { localStorage.setItem("san_tok", d.token); S.wtab = "req"; viewWork(); }
        else {
          b.disabled = false; b.textContent = "دخول";
          q("#wl-err").innerHTML = '<p class="err">' + (d && d.error === "banned" ? "الحساب موقوف" : "الرقم أو الرقم السري غلط") + "</p>";
        }
      }).catch(function () { b.disabled = false; b.textContent = "دخول"; q("#wl-err").innerHTML = '<p class="err">مش قادر أتصل</p>'; });
    });
  }

  function workPanel(me) {
    var tab = S.wtab || "req";
    var badge = me.status === "approved" ? '<span class="chip">موثّق</span>' : '<span class="chip accent">' + (me.status === "pending" ? "مستني موافقة الإدارة" : "موقوف") + "</span>";
    var head = '<div class="phead" style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">' +
      '<div><h1 style="font-size:20px">' + esc(me.name) + "</h1>" +
      "<p>" + tradeIcon(me.trade_slug) + " " + esc(tradeName(me.trade_slug)) + " · " + esc(me.area || "") + " " + badge + "</p></div>" +
      '<div style="display:flex;gap:6px"><a class="btn sm ghost" href="#/c/' + me.id + '">صفحتي</a>' +
      '<button class="btn sm ghost" id="lo">خروج</button></div></div>' +
      '<div class="statband" style="margin-top:4px"><div><b>' + nf(me.credits || 0) + "</b><span>رصيد عروض</span></div>" +
      "<div><b>" + (me.rating ? Number(me.rating).toFixed(1) : "—") + "</b><span>تقييمك</span></div>" +
      "<div><b>" + nf(me.reviews_count || 0) + "</b><span>عدد التقييمات</span></div></div>" +
      (("Notification" in window && Notification.permission === "default") ? '<div class="note" style="margin:10px 14px 0">عايز يوصلك تنبيه على الموبايل أول ما ينزل طلب جديد؟ <button class="btn sm" id="notif-on" style="margin-top:6px">شغّل التنبيهات</button></div>' : "") +
      (me.verified === false ? '<div class="note" style="margin:10px 14px 0">رقمك لسه متوثّقش. ابعت واتساب من رقمك على 01208485732 وفيه الكود: <b>' + esc(me.verify_code || "—") + '</b> — <a href="https://wa.me/201208485732?text=' + encodeURIComponent("كود توثيق حسابي في صنايعي: " + (me.verify_code || "")) + '" target="_blank" rel="noopener" style="font-weight:800">ابعت دلوقتي</a></div>' : "") +
      '<div class="abar">' + [["req", "طلبات مفتوحة"], ["offers", "عروضي"], ["credits", "الرصيد"], ["history", "سجلي"], ["edit", "بياناتي"]].map(function (t) {
        return '<button data-wt="' + t[0] + '" class="' + (tab === t[0] ? "on" : "") + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="sec" style="padding-top:6px" id="wt-body"><div class="skel" style="height:100px"></div></div>';
    render(head, { noTabs: true });

    if ("Notification" in window && Notification.permission === "granted") pushSetup();
    var nb = q("#notif-on");
    if (nb) nb.addEventListener("click", function () {
      try { Notification.requestPermission().then(function (r) { if (r === "granted") { toast("تمام — هنبّهك على الطلبات الجديدة"); pushSetup(); viewWork(); } }); } catch (e) { toast("مش قادر أشغل التنبيهات", true); }
    });
    q("#lo").addEventListener("click", function () {
      localStorage.removeItem("san_tok");
      viewWork();
    });
    qa("[data-wt]").forEach(function (b) {
      b.addEventListener("click", function () { S.wtab = b.getAttribute("data-wt"); workPanel(me); });
    });

    var body = q("#wt-body");
    if (tab === "req") {
      rpc("san_open_requests", { p_token: tok() }).then(function (d) {
        if (!d || !d.ok) {
          body.innerHTML = '<div class="empty"><b>' + (d && d.error === "not_approved" ? "حسابك لسه مستني موافقة الإدارة" : "مش قادر أجيب الطلبات") + "</b></div>";
          return;
        }
        var rs = d.requests || [];
        var lastSeen = Number(localStorage.getItem("san_seen_req") || 0);
        var fresh = rs.filter(function (r) { return new Date(r.created_at).getTime() > lastSeen; }).length;
        if (lastSeen && fresh) {
          toast("فيه " + nf(fresh) + " طلب جديد في قسمك");
          if ("Notification" in window && Notification.permission === "granted") {
            try { new Notification(NAME + " — طلبات جديدة", { body: nf(fresh) + " طلب شغل جديد في قسمك", icon: "./icon-192.png" }); } catch (e) { }
          }
        }
        localStorage.setItem("san_seen_req", String(Date.now()));
        if (!rs.length) { body.innerHTML = '<div class="empty"><b>مفيش طلبات مفتوحة في قسمك دلوقتي</b>أول ما حد ينشر طلب هيظهر هنا.</div>'; return; }
        body.innerHTML = rs.map(function (r) {
          return '<div class="acard"><div class="hd"><div><h4>' + esc(r.area || "") + " · " + esc(r.when_text || "") + "</h4>" +
            '<div class="sm">' + (r.budget ? "ميزانية: " + esc(r.budget) + " · " : "") + nf(r.offers_count) + " عرض · " + ago(r.created_at) + "</div></div>" +
            (r.mine ? '<span class="chip">بعتت عرض</span>' : "") + "</div>" +
            '<div class="sm" style="margin-top:8px;background:#fdf7ee;padding:9px;border-radius:11px">' + esc(r.details) + "</div>" +
            (r.mine ? "" : '<div class="acts"><button class="btn sm dark" data-offer="' + r.id + '">ابعت عرض (١ من رصيدك)</button></div>') +
            '<div class="offer-form" id="of-' + r.id + '" style="display:none;margin-top:10px">' +
            '<label class="field"><span>سعرك (جنيه)</span><input name="price" inputmode="numeric" placeholder="مثال: 1500"></label>' +
            '<label class="field"><span>امتى تقدر تبدأ؟</span><input name="when" placeholder="مثال: بكرة الصبح"></label>' +
            '<label class="field"><span>كلمة قصيرة للعميل</span><input name="note" placeholder="مثال: بمعاينة مجانية وبضمان"></label>' +
            '<button class="btn" data-send="' + r.id + '">ابعت العرض</button></div></div>';
        }).join("");
        qa("[data-offer]").forEach(function (b) {
          b.addEventListener("click", function () {
            var box = q("#of-" + b.getAttribute("data-offer"));
            box.style.display = box.style.display === "none" ? "block" : "none";
          });
        });
        qa("[data-send]").forEach(function (b) {
          b.addEventListener("click", function () {
            var rid = b.getAttribute("data-send");
            var box = q("#of-" + rid);
            var price = box.querySelector("[name=price]").value.trim();
            b.disabled = true; b.textContent = "بيبعت…";
            rpc("san_make_offer", { p_token: tok(), p_request: rid, p_price: parseInt(price, 10) || 0, p_when: box.querySelector("[name=when]").value.trim(), p_note: box.querySelector("[name=note]").value.trim() })
              .then(function (d) {
                if (d && d.ok) { toast("عرضك اتبعت — فاضل رصيدك: " + nf(d.credits)); S.wtab = "req"; viewWork(); }
                else {
                  b.disabled = false; b.textContent = "ابعت العرض";
                  toast(d && d.error === "no_credits" ? "رصيدك خلص — اشحنه من تبويب الرصيد" : "مش قادر أبعت العرض", true);
                  if (d && d.error === "no_credits") { S.wtab = "credits"; viewWork(); }
                }
              });
          });
        });
      });
    }

    if (tab === "offers") {
      var offs = me.offers || [];
      body.innerHTML = offs.length ? offs.map(function (o) {
        var st = o.status === "chosen" ? "اتختار ✓" : o.status === "rejected" ? "ماختارش" : o.status === "done" ? "خلص ✓" : "مستني";
        return '<div class="acard"><div class="hd"><div><h4>' + (o.price ? nf(o.price) + " جنيه" : "بالاتفاق") + " · " + esc(o.request_area || "") + "</h4>" +
          '<div class="sm">' + ago(o.created_at) + " · طلب: " + esc(String(o.request_details || "").slice(0, 60)) + "…</div></div>" +
          '<span class="chip' + (o.status === "chosen" || o.status === "done" ? " accent" : "") + '">' + st + "</span></div>" +
          (o.status === "chosen" ? '<div class="sm" style="margin-top:8px">العميل اختارك — هو معاه رقمك وهيكلمك.</div>' : "") +
          (o.status === "sent" ? '<div class="acts"><button class="btn sm ghost" data-withdraw="' + o.id + '">اسحب العرض وارجّع الرصيد</button></div>' : "") + "</div>";
      }).join("") : '<div class="empty"><b>لسه مبعتتش عروض</b>افتح «طلبات مفتوحة» وابعت أول عرض.</div>';
    }

    qa("[data-withdraw]").forEach(function (b) {
      b.addEventListener("click", function () {
        rpc("san_withdraw_offer", { p_token: tok(), p_offer: b.getAttribute("data-withdraw") }).then(function (d) {
          if (d && d.ok) { toast("اتسحب — رصيدك: " + nf(d.credits)); viewWork(); }
          else toast("مش قادر أسحب العرض", true);
        });
      });
    });

    if (tab === "edit") {
      body.innerHTML = '<div class="acard"><h4 style="margin:0 0 10px">بياناتي</h4>' +
        '<label class="field"><span>الاسم</span><input name="e_name" value="' + esc(me.name) + '"></label>' +
        '<label class="field"><span>المنطقة</span><select name="e_area">' + areaOptions(me.area || "") + "</select></label>" +
        '<label class="field"><span>سنين الخبرة</span><input name="e_years" inputmode="numeric" value="' + esc(me.years || me.years === 0 ? me.years : "") + '"></label>' +
        '<label class="field"><span>تكلم عن شغلك</span><textarea name="e_bio">' + esc(me.bio || "") + "</textarea></label>" +
        '<label class="field"><span>صور جديدة من شغلك (لحد 3)</span><input type="file" name="e_photos" accept="image/*" multiple></label>' +
        '<div class="note" style="margin-bottom:10px">تغيير الاسم أو الصور بيرجع حسابك للمراجعة قبل ما يظهر تاني.</div>' +
        '<button class="btn dark" id="save-profile">حفظ التعديلات</button></div>';
      q("#save-profile").addEventListener("click", function () {
        var nm = q("[name=e_name]").value.trim();
        var ar = q("[name=e_area]").value;
        var yr = parseInt(q("[name=e_years]").value || "0", 10) || 0;
        var bio = q("[name=e_bio]").value.trim();
        var files = Array.prototype.slice.call(q("[name=e_photos]").files || [], 0).slice(0, 3);
        var btn = q("#save-profile"); btn.disabled = true; btn.textContent = "بيتحفظ…";
        Promise.all(files.map(uploadPhoto)).then(function (urls) {
          var photos = urls.filter(Boolean);
          return rpc("san_update_profile", { p_token: tok(), p_name: nm, p_area: ar, p_bio: bio, p_years: yr, p_photos: photos });
        }).then(function (d) {
          if (d && d.ok) {
            toast(d.needs_review ? "اتحفظ — هيرجع للمراجعة قبل ما يظهر" : "اتحفظ");
            viewWork();
          } else { btn.disabled = false; btn.textContent = "حفظ التعديلات"; toast("مش قادر أحفظ", true); }
        }).catch(function () { btn.disabled = false; btn.textContent = "حفظ التعديلات"; toast("مش قادر أحفظ", true); });
      });
    }

    if (tab === "history") {
      rpc("san_credit_history", { p_token: tok() }).then(function (d) {
        if (!d || !d.ok) { body.innerHTML = '<div class="empty"><b>مش قادر أجيب السجل</b>جرب تاني.</div>'; return; }
        var os = d.orders || [];
        var st = { pending: "مستني تأكيد", confirmed: "متأكد", done: "متأكد", rejected: "مرفوض" };
        body.innerHTML = '<div class="acard"><h4 style="margin:0 0 6px">رصيدك دلوقتي: ' + nf(d.credits || 0) + ' عرض</h4>' +
          '<div class="sm">استخدمت ' + nf(d.spent || 0) + ' عرض في طلبات فعلية.</div></div>' +
          (os.length ? os.map(function (o) {
            return '<div class="acard"><div class="hd"><div><h4>' + (o.kind === "featured" ? "تمييز الحساب" : "شحن رصيد") + ' · ' + nf(o.qty || 0) + ' عرض</h4>' +
              '<div class="sm">' + ago(o.at) + (o.ref ? " · رقم العملية: " + esc(o.ref) : "") + '</div></div>' +
              '<span class="chip' + (o.status === "confirmed" || o.status === "done" ? '' : ' accent') + '">' + (st[o.status] || esc(o.status)) + '</span></div>' +
              '<div class="sm" style="margin-top:6px">المبلغ: ' + nf(o.amount || 0) + ' جنيه</div></div>';
          }).join("") : '<div class="note">لسه مفيش عمليات دفع. لما تشحن رصيد، العملية هتظهر هنا بحالتها.</div>');
      }).catch(function () { body.innerHTML = '<div class="empty"><b>مش قادر أجيب السجل</b>جرب تاني.</div>'; });
    }

    if (tab === "credits") {
      var cfg = S.cfg || {};
      body.innerHTML = '<div class="acard"><h4 style="margin:0 0 6px">رصيدك: ' + nf(me.credits || 0) + " عرض</h4>" +
        '<div class="sm">كل عرض بيخصم واحد من رصيدك. أول ٣ عروض مجانية.</div></div>' +
        '<div class="acard"><h4 style="margin:0 0 8px">اشحن رصيد</h4>' +
        '<div class="price"><b>' + nf(cfg.credit_qty || 10) + " عروض</b><span>" + nf(cfg.credit_price || 50) + " جنيه</span></div>" +
        '<div class="sm">حوّل على فودافون كاش: <b style="font-size:15px">' + esc(cfg.pay_number || "01208485732") + "</b><br>وبعد التحويل اكتب رقم العملية هنا، والإدارة بتأكدها ويتضاف الرصيد.</div>" +
        '<label class="field" style="margin-top:10px"><span>رقم عملية التحويل</span><input name="ref" placeholder="مثال: 123456789"></label>' +
        '<button class="btn" id="buy">تم التحويل — ابعت الطلب</button></div>';
      q("#buy").addEventListener("click", function () {
        var ref = q("[name=ref]").value.trim();
        if (ref.length < 4) { toast("اكتب رقم العملية", true); return; }
        rpc("san_buy_credits", { p_token: tok(), p_ref: ref }).then(function (d) {
          if (d && d.ok) toast("طلب الشحن وصل — هيتأكد ويتضاف الرصيد");
          else toast("مش قادر أبعت، جرب تاني", true);
        });
      });
    }
  }

  /* ---------------- الإبلاغ ---------------- */
  function openReport(type, id) {
    var wrap = document.createElement("div");
    wrap.style.cssText = "position:fixed;inset:0;background:rgba(14,34,48,.55);z-index:200;display:flex;align-items:flex-end";
    wrap.innerHTML = '<div style="background:#fff;width:100%;max-width:640px;margin:0 auto;border-radius:20px 20px 0 0;padding:16px">' +
      "<h3 style='margin:0 0 6px'>إبلاغ</h3><p class='hint' style='margin:0 0 10px'>قولنا المشكلة، والإدارة هتراجعها.</p>" +
      '<div class="chips" style="padding:0;gap:6px;flex-wrap:wrap" id="rp-reasons">' +
      ["بيطلب فلوس قبل الشغل", "شغل وحش أو نصب", "رقم غلط أو مش بيرد", "كلام غير مناسب", "حاجة تانية"].map(function (r) {
        return '<button type="button" class="chip" data-r="' + r + '">' + r + "</button>";
      }).join("") + "</div>" +
      '<textarea id="rp-details" placeholder="تفاصيل (اختياري)" style="margin-top:10px"></textarea>' +
      '<button class="btn" id="rp-send" style="margin-top:10px">ابعت الإبلاغ</button>' +
      '<button class="btn ghost" id="rp-cancel" style="margin-top:8px">إلغاء</button></div>';
    document.body.appendChild(wrap);
    var reason = "";
    qa("#rp-reasons .chip", wrap).forEach(function (b) {
      b.addEventListener("click", function () {
        reason = b.getAttribute("data-r");
        qa("#rp-reasons .chip", wrap).forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
      });
    });
    q("#rp-cancel", wrap).addEventListener("click", function () { wrap.remove(); });
    q("#rp-send", wrap).addEventListener("click", function () {
      if (!reason) { toast("اختار سبب الإبلاغ", true); return; }
      var det = q("#rp-details", wrap).value.trim();
      rpc("san_report", { p_type: type, p_target: id, p_reason: reason, p_details: det, p_phone: null }).then(function (d) {
        wrap.remove();
        toast(d && d.ok ? "وصلنا الإبلاغ — شكرًا" : "مش قادر أبعت الإبلاغ", !(d && d.ok));
      });
    });
  }

  /* ---------------- لوحة الإدارة ---------------- */
  function pinGate(msg) {
    document.title = "الإدارة — " + NAME;
    render('<div class="sec"><div class="skel" style="height:120px"></div></div>', { noTabs: true });
    loadConfig().then(function (cfg) {
      var isSet = !!(cfg && (cfg.pin_set === true || cfg.pin_set === "true"));
      if (isSet) pinLogin(msg); else pinCreate(msg);
    });
  }

  function pinLogin(msg) {
    render('<div class="pin-gate"><div class="mark">ص</div><h1>لوحة الإدارة</h1>' +
      "<p>ادخل الرقم السري بتاعك.</p>" +
      '<form id="pin-form"><input name="pin" inputmode="numeric" autocomplete="off" placeholder="••••••" style="text-align:center">' +
      '<div id="pin-err">' + (msg ? '<p class="err">' + esc(msg) + "</p>" : "") + "</div>" +
      '<button class="btn dark" type="submit" style="margin-top:12px">دخول</button></form>' +
      '<div style="height:12px"></div><a class="btn ghost" href="#/">رجوع للموقع</a></div>', { noTabs: true });
    q("#pin-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var pin = e.target.pin.value.trim();
      if (!pin) return;
      var btn = e.target.querySelector("button");
      btn.disabled = true; btn.textContent = "بيتحقق…";
      rpc("san_admin_login", { pin: pin }).then(function (d) {
        if (d && d.ok) {
          S.pin = pin; sessionStorage.setItem("san_pin", pin);
          loadAdmin();
        } else {
          btn.disabled = false; btn.textContent = "دخول";
          q("#pin-err").innerHTML = '<p class="err">الرقم غلط، جرب تاني</p>';
        }
      }).catch(function () {
        btn.disabled = false; btn.textContent = "دخول";
        q("#pin-err").innerHTML = '<p class="err">مش قادر أتصل بالسيرفر</p>';
      });
    });
  }

  function pinCreate(msg) {
    render('<div class="pin-gate"><div class="mark">ص</div><h1>اختار رقمك السري</h1>' +
      "<p>أول مرة تفتح الإدارة، حدد رقم سري ليك انت. مش بنخزنه زي ما هو، وبنقدر نغيره بعدين من الإعدادات.</p>" +
      '<form id="pin-new"><input name="pin" inputmode="numeric" autocomplete="off" placeholder="رقم سري جديد (٦ أرقام أو أكتر)" style="text-align:center">' +
      '<div style="height:8px"></div><input name="pin2" inputmode="numeric" autocomplete="off" placeholder="أكده تاني" style="text-align:center">' +
      '<div id="pin-err">' + (msg ? '<p class="err">' + esc(msg) + "</p>" : "") + "</div>" +
      '<button class="btn dark" type="submit" style="margin-top:12px">حفظ ودخول</button></form>' +
      '<div style="height:12px"></div><a class="btn ghost" href="#/">رجوع للموقع</a></div>', { noTabs: true });
    q("#pin-new").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, a = f.pin.value.trim(), b = f.pin2.value.trim(), btn = f.querySelector("button");
      if (a.length < 6) { q("#pin-err").innerHTML = '<p class="err">الرقم لازم ٦ أرقام على الأقل</p>'; return; }
      if (a !== b) { q("#pin-err").innerHTML = '<p class="err">الرقمين مش زي بعض</p>'; return; }
      btn.disabled = true; btn.textContent = "بيتحفظ…";
      rpc("san_admin_pin_set", { new_pin: a, old_pin: null }).then(function (d) {
        if (!d || !d.ok) { btn.disabled = false; btn.textContent = "حفظ ودخول"; q("#pin-err").innerHTML = '<p class="err">مش قادر أحفظ الرقم</p>'; return; }
        S.pin = a; sessionStorage.setItem("san_pin", a); S.cfg = null;
        try { localStorage.removeItem("san_cfg"); } catch (err) { }
        loadAdmin();
      }).catch(function () { btn.disabled = false; btn.textContent = "حفظ ودخول"; q("#pin-err").innerHTML = '<p class="err">مش قادر أحفظ الرقم</p>'; });
    });
  }

  function loadAdmin() {
    document.title = "الإدارة — " + NAME;
    render('<div class="sec"><div class="skel" style="height:120px"></div></div>', { noTabs: true });
    rpc("san_admin_data", { pin: S.pin }).then(function (d) {
      if (!d || !d.ok) { S.pin = ""; sessionStorage.removeItem("san_pin"); pinGate("الرقم اتغير، ادخل تاني"); return; }
      S.admin = d; renderAdmin();
    }).catch(function () {
      render('<div class="empty" style="margin:40px 16px"><b>مش قادر أجيب بيانات الإدارة</b>جرب تاني.<a class="btn ghost" href="#/admin" style="display:inline-flex">إعادة المحاولة</a></div>', { noTabs: true });
    });
  }

  function adminAct(fn, args, okMsg) {
    return rpc(fn, args).then(function (d) {
      if (!d || !d.ok) { toast(d && d.error === "pin" ? "الرقم السري غلط" : "العملية مامشيتش", true); return; }
      if (okMsg) toast(okMsg);
      return loadAdmin();
    }).catch(function () { toast("مش قادر أنفذ العملية", true); });
  }

  function renderAdmin() {
    var d = S.admin;
    var cs = d.craftsmen || [], rs = d.requests || [], os = d.orders || [];
    var pending = cs.filter(function (c) { return c.status === "pending"; });
    var approved = cs.filter(function (c) { return c.status === "approved"; });
    var newReq = rs.filter(function (r) { return r.status === "new"; });
    var reports = d.reports || [], offs = d.offers || [];
    var openReports = reports.filter(function (r) { return r.status === "new"; });
    var tabs = [["overview", "نظرة عامة"], ["craftsmen", "الصنايعية" + (pending.length ? " (" + nf(pending.length) + ")" : "")],
      ["requests", "الطلبات" + (newReq.length ? " (" + nf(newReq.length) + ")" : "")], ["offers", "العروض"],
      ["reports", "الإبلاغات" + (openReports.length ? " (" + nf(openReports.length) + ")" : "")],
      ["orders", "المدفوعات"], ["settings", "الإعدادات"]];

    var body = "";
    if (S.atab === "overview") {
      body = '<div class="kpis">' +
        '<div class="kpi"><b>' + nf(approved.length) + "</b><span>صنايعي ظاهر</span></div>" +
        '<div class="kpi"><b>' + nf(pending.length) + "</b><span>مستني موافقة</span></div>" +
        '<div class="kpi"><b>' + nf(rs.length) + "</b><span>طلب عميل</span></div>" +
        '<div class="kpi"><b>' + nf(newReq.length) + "</b><span>طلب جديد</span></div></div>" +
        '<div class="sec-h"><h2>الأرقام لكل حرفة</h2></div>' +
        '<table class="tbl"><tr><th>القسم</th><th>ظاهر</th><th>مستني</th><th>طلبات</th></tr>' +
        (d.counts || []).map(function (c) {
          return "<tr><td>" + c.icon + " " + esc(c.name) + "</td><td>" + nf(c.approved) + "</td><td>" + nf(c.pending) + "</td><td>" + nf(c.requests) + "</td></tr>";
        }).join("") + "</table>" +
        '<div style="height:12px"></div>' +
        '<button class="btn ghost" id="del-demo">حذف الحسابات التجريبية (' + nf(cs.filter(function (c) { return c.is_demo; }).length) + ")</button>" +
        '<div style="height:10px"></div>' +
        '<a class="btn dark" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent("صنايعي: فيه " + nf(rs.filter(function (r) { return r.status === "open" || r.status === "offers"; }).length) + " طلب شغل مفتوح دلوقتي. ادخل حسابك: https://abdallhnasser342-coder.github.io/sanaye3i/#/work") + '">إشعار الصنايعية بطلبات اليوم (واتساب)</a>';
    }

    if (S.atab === "craftsmen") {
      var filter = S.cfilter || "pending";
      var list = cs.filter(function (c) { return filter === "all" ? true : c.status === filter; });
      body = '<div class="abar">' + [["pending", "مستنيين (" + nf(pending.length) + ")"], ["approved", "ظاهرين (" + nf(approved.length) + ")"], ["rejected", "مرفوضين"], ["all", "الكل"]].map(function (f) {
        return '<button data-cf="' + f[0] + '" class="' + (filter === f[0] ? "on" : "") + '">' + f[1] + "</button>";
      }).join("") + "</div>";
      body += list.length ? list.map(function (c) {
        var feat = c.featured_until && new Date(c.featured_until) > new Date();
        return '<div class="acard"><div class="hd"><div><h4>' + esc(c.name) + (c.is_demo ? ' <span class="chip">تجريبي</span>' : "") + "</h4>" +
          '<div class="sm">' + tradeIcon(c.trade_slug) + " " + esc(tradeName(c.trade_slug)) + " · " + esc(c.area || "—") + "</div>" +
          '<div class="sm">' + (c.phone ? '<a href="tel:' + esc(c.phone) + '">' + esc(c.phone) + "</a>" : "من غير رقم") + " · " + ago(c.created_at) + "</div>" +
          '<div class="sm">رصيد: ' + nf(c.credits || 0) + " طلب" + (feat ? " · مميّز لحد " + new Date(c.featured_until).toLocaleDateString("ar-EG") : "") + "</div>" +
          (c.bio ? '<div class="sm" style="margin-top:5px">' + esc(String(c.bio).slice(0, 110)) + "</div>" : "") +
          ((c.photos && c.photos.length) ? '<div class="gallery" style="margin-top:8px">' + c.photos.map(function (u) {
            return '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="" loading="lazy"></a>';
          }).join("") + "</div>" : '<div class="sm" style="margin-top:6px">مفيش صور مرفوعة</div>') +
          "</div></div>" +
          '<div class="acts">' +
          (c.status !== "approved" ? '<button class="btn sm green" data-approve="' + c.id + '">موافقة</button>' : "") +
          (c.status !== "rejected" ? '<button class="btn sm ghost" data-reject="' + c.id + '">رفض</button>' : "") +
          (c.status === "approved" ? '<button class="btn sm flat" data-credits="' + c.id + '">+ رصيد</button>' : "") +
          (c.status === "approved" ? '<button class="btn sm flat" data-feature="' + c.id + '">' + (feat ? "شيل التمييز" : "تمييز شهر") + "</button>" : "") +
          '<button class="btn sm red" data-del="' + c.id + '">حذف</button>' +
          '<button class="btn sm ghost" data-ban="' + c.id + '" data-banned="' + (c.status === "banned" ? "1" : "0") + '">' + (c.status === "banned" ? "رجّع الحساب" : "إيقاف") + "</button>" +
          '<button class="btn sm flat" data-resetpin="' + c.id + '">رقم سري جديد</button>' +
          (c.verified ? "" : '<button class="btn sm green" data-verify="' + c.id + '">أكّد الرقم (' + esc(c.verify_code || "") + ')</button>') +
          "</div></div>";
      }).join("") : '<div class="empty"><b>مفيش حد هنا</b></div>';
    }

    if (S.atab === "requests") {
      body = rs.length ? rs.map(function (r) {
        var c = cs.filter(function (x) { return x.id === r.craftsman_id; })[0];
        return '<div class="acard"><div class="hd"><div><h4>' + esc(r.customer_name || "عميل") + "</h4>" +
          '<div class="sm"><a href="tel:' + esc(r.customer_phone || "") + '">' + esc(r.customer_phone || "") + "</a> · " + esc(r.area || "") + " · " + esc(r.when_text || "") + "</div>" +
          '<div class="sm">لـ ' + esc(c ? c.name : "—") + " · " + ago(r.created_at) + " · " + nf(offs.filter(function (o) { return o.request_id === r.id; }).length) + " عرض · كود " + esc(r.code || "—") + "</div></div>" +
          '<span class="chip' + (r.status === "new" ? " accent" : "") + '">' + (r.status === "new" ? "جديد" : r.status === "seen" ? "اتشاف" : "خلص") + "</span></div>" +
          '<div class="sm" style="margin-top:8px;background:#fdf7ee;padding:9px;border-radius:11px">' + esc(r.details || "") + "</div>" +
          '<div class="acts"><button class="btn sm ghost" data-rseen="' + r.id + '">اتشاف</button>' +
          '<button class="btn sm green" data-rdone="' + r.id + '">خلص</button></div></div>';
      }).join("") : '<div class="empty"><b>مفيش طلبات لسه</b>أول ما حد يبعت طلب هيظهر هنا.</div>';
    }

    if (S.atab === "offers") {
      body = offs.length ? offs.map(function (o) {
        var cc = cs.filter(function (x) { return x.id === o.craftsman_id; })[0];
        var rr = rs.filter(function (x) { return x.id === o.request_id; })[0];
        return '<div class="acard"><div class="hd"><div><h4>' + esc(cc ? cc.name : "—") + " — " + (o.price ? nf(o.price) + " جنيه" : "—") + "</h4>" +
          '<div class="sm">' + esc(rr ? (rr.trade_slug + " · " + (rr.area || "")) : "") + " · " + ago(o.created_at) + "</div></div>" +
          '<span class="chip' + (o.status === "chosen" ? " accent" : "") + '">' + esc(o.status) + "</span></div></div>";
      }).join("") : '<div class="empty"><b>مفيش عروض لسه</b></div>';
    }

    if (S.atab === "reports") {
      body = reports.length ? reports.map(function (r) {
        var cc = cs.filter(function (x) { return x.id === r.target_id; })[0];
        return '<div class="acard"><div class="hd"><div><h4>' + esc(r.reason || "إبلاغ") + "</h4>" +
          '<div class="sm">' + esc(cc ? cc.name : "—") + " · " + ago(r.created_at) + "</div>" +
          (r.details ? '<div class="sm" style="margin-top:6px">' + esc(r.details) + "</div>" : "") + "</div>" +
          '<span class="chip' + (r.status === "new" ? " accent" : "") + '">' + (r.status === "new" ? "جديد" : "اتشاف") + "</span></div>" +
          '<div class="acts">' + (cc && cc.status !== "banned" ? '<button class="btn sm red" data-ban="' + cc.id + '" data-banned="0">إيقاف الحساب</button>' : "") +
          "</div></div>";
      }).join("") : '<div class="empty"><b>مفيش إبلاغات</b>ده مؤشر كويس.</div>';
    }

    if (S.atab === "orders") {
      body = os.length ? os.map(function (o) {
        var c = cs.filter(function (x) { return x.id === o.craftsman_id; })[0];
        return '<div class="acard"><div class="hd"><div><h4>' + (o.kind === "featured" ? "تمييز شهر" : "رصيد طلبات") + " — " + nf(o.amount) + " جنيه</h4>" +
          '<div class="sm">' + esc(c ? c.name : "—") + " · رقم العملية: " + esc(o.ref || "—") + "</div>" +
          '<div class="sm">' + ago(o.created_at) + "</div></div>" +
          '<span class="chip' + (o.status === "confirmed" ? "" : " accent") + '">' + (o.status === "confirmed" ? "متأكد" : "مستني") + "</span></div>" +
          (o.status !== "confirmed" ? '<div class="acts"><button class="btn sm green" data-oconf="' + o.id + '">تأكيد الدفع</button></div>' : "") + "</div>";
      }).join("") : '<div class="empty"><b>مفيش مدفوعات</b>لما صنايعي يحوّل على فودافون كاش ويبعت رقم العملية، هتلاقيها هنا.</div>';
    }

    if (S.atab === "settings") {
      var st = d.settings || {};
      body = '<div class="acard"><h4 style="margin:0 0 10px">الأرقام</h4>' +
        [["free_requests", "طلبات مجانية لكل صنايعي جديد"], ["credit_qty", "عدد الطلبات في الرصيد"], ["credit_price", "سعر الرصيد (جنيه)"],
        ["featured_price", "سعر التمييز في الشهر (جنيه)"], ["featured_days", "مدة التمييز (يوم)"], ["pay_number", "رقم فودافون كاش"]].map(function (f) {
          return '<label class="field"><span>' + f[1] + '</span><input name="set_' + f[0] + '" value="' + esc(st[f[0]] || "") + '" inputmode="numeric"></label>';
        }).join("") +
        '<button class="btn dark" id="save-settings">حفظ الأرقام</button></div>' +
        '<div class="acard" style="margin-top:12px"><h4 style="margin:0 0 10px">الرقم السري</h4>' +
        '<label class="field"><span>الرقم الحالي</span><input name="pin_old" inputmode="numeric" autocomplete="off"></label>' +
        '<label class="field"><span>الرقم الجديد</span><input name="pin_new" inputmode="numeric" autocomplete="off"></label>' +
        '<button class="btn ghost" id="change-pin">تغيير الرقم السري</button></div>';
    }

    render('<div class="phead" style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
      '<div><h1 style="font-size:20px">لوحة الإدارة</h1><p>صنايعي — إدارة الصنايعية والطلبات</p></div>' +
      '<button class="btn sm ghost" id="logout">خروج</button></div>' +
      '<div class="abar">' + tabs.map(function (t) {
        return '<button data-atab="' + t[0] + '" class="' + (S.atab === t[0] ? "on" : "") + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="sec" style="padding-top:6px">' + body + "</div>", { noTabs: true });

    qa("[data-atab]").forEach(function (b) {
      b.addEventListener("click", function () { S.atab = b.getAttribute("data-atab"); renderAdmin(); });
    });
    qa("[data-cf]").forEach(function (b) {
      b.addEventListener("click", function () { S.cfilter = b.getAttribute("data-cf"); renderAdmin(); });
    });
    var lo = q("#logout"); if (lo) lo.addEventListener("click", function () {
      S.pin = ""; sessionStorage.removeItem("san_pin"); S.admin = null; pinGate();
    });
    var dd = q("#del-demo"); if (dd) dd.addEventListener("click", function () {
      if (!confirm("هتحذف كل الحسابات التجريبية؟ الحسابات الحقيقية مش هتتأثر.")) return;
      adminAct("san_admin_delete_demo", { pin: S.pin }, "اتحذفت الحسابات التجريبية");
    });
    qa("[data-approve]").forEach(function (b) {
      b.addEventListener("click", function () { adminAct("san_admin_set_status", { pin: S.pin, cid: b.getAttribute("data-approve"), st: "approved" }, "اتوافق عليه"); });
    });
    qa("[data-reject]").forEach(function (b) {
      b.addEventListener("click", function () { adminAct("san_admin_set_status", { pin: S.pin, cid: b.getAttribute("data-reject"), st: "rejected" }, "اترفض"); });
    });
    qa("[data-credits]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = prompt("كام طلب تزوده؟", (S.admin.settings && S.admin.settings.credit_qty) || "10");
        if (!n) return;
        adminAct("san_admin_add_credits", { pin: S.pin, cid: b.getAttribute("data-credits"), n: parseInt(n, 10) || 0 }, "الرصيد اتزود");
      });
    });
    qa("[data-feature]").forEach(function (b) {
      b.addEventListener("click", function () {
        var cid = b.getAttribute("data-feature");
        var c = cs.filter(function (x) { return x.id === cid; })[0];
        var feat = c && c.featured_until && new Date(c.featured_until) > new Date();
        adminAct("san_admin_feature", { pin: S.pin, cid: cid, days: feat ? 0 : null }, feat ? "اتشال التمييز" : "اتميّز");
      });
    });
    qa("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!confirm("تأكيد حذف الحساب؟")) return;
        adminAct("san_admin_delete_craftsman", { pin: S.pin, cid: b.getAttribute("data-del") }, "اتحذف");
      });
    });
    qa("[data-rseen]").forEach(function (b) {
      b.addEventListener("click", function () { adminAct("san_admin_req_status", { pin: S.pin, rid: b.getAttribute("data-rseen"), st: "seen" }, "اتعلّم اتشاف"); });
    });
    qa("[data-rdone]").forEach(function (b) {
      b.addEventListener("click", function () { adminAct("san_admin_req_status", { pin: S.pin, rid: b.getAttribute("data-rdone"), st: "done" }, "اتعلّم خلص"); });
    });
    qa("[data-oconf]").forEach(function (b) {
      b.addEventListener("click", function () { adminAct("san_admin_confirm_order", { pin: S.pin, oid: b.getAttribute("data-oconf") }, "اتأكد الدفع"); });
    });
    var cp = q("#change-pin"); if (cp) cp.addEventListener("click", function () {
      var o = q("[name=pin_old]").value.trim(), n = q("[name=pin_new]").value.trim();
      if (n.length < 6) { toast("الرقم الجديد لازم ٦ أرقام على الأقل", true); return; }
      rpc("san_admin_pin_set", { new_pin: n, old_pin: o }).then(function (d) {
        if (d && d.ok) { S.pin = n; sessionStorage.setItem("san_pin", n); toast("اتغير الرقم السري"); }
        else toast(d && d.error === "old_pin" ? "الرقم الحالي غلط" : "مش قادر أغيّر الرقم", true);
      }).catch(function () { toast("مش قادر أغيّر الرقم", true); });
    });
    qa("[data-ban]").forEach(function (b) {
      b.addEventListener("click", function () {
        var ban = b.getAttribute("data-banned") !== "1";
        if (ban && !confirm("توقف الحساب؟ هيختفي من الموقع ومش هيقدر يدخل.")) return;
        adminAct("san_admin_ban", { p_pin: S.pin, p_cid: b.getAttribute("data-ban"), p_ban: ban }, ban ? "اتوقف الحساب" : "اتفتح الحساب");
      });
    });
    qa("[data-verify]").forEach(function (b) {
      b.addEventListener("click", function () {
        adminAct("san_admin_verify", { p_pin: S.pin, p_cid: b.getAttribute("data-verify") }, "اتوثّق الرقم");
      });
    });
    qa("[data-resetpin]").forEach(function (b) {
      b.addEventListener("click", function () {
        var np = prompt("اكتب رقم سري جديد للصنايعي (٤ أرقام على الأقل)");
        if (!np || np.length < 4) return;
        adminAct("san_admin_reset_pin", { p_pin: S.pin, p_cid: b.getAttribute("data-resetpin"), p_new: np }, "اتغير الرقم السري");
      });
    });
    var ss = q("#save-settings"); if (ss) ss.addEventListener("click", function () {
      var keys = ["free_requests", "credit_qty", "credit_price", "featured_price", "featured_days", "pay_number"];
      var chain = Promise.resolve();
      keys.forEach(function (k) {
        var el = q('[name=set_' + k + ']');
        if (!el) return;
        chain = chain.then(function () { return rpc("san_admin_set_setting", { pin: S.pin, k: k, v: el.value.trim() }); });
      });
      ss.disabled = true; ss.textContent = "بيتحفظ…";
      chain.then(function () { toast("اتحفظت الأرقام"); loadAdmin(); })
        .catch(function () { ss.disabled = false; ss.textContent = "حفظ الأرقام"; toast("مش قادر أحفظ", true); });
    });
  }

  /* ---------------- تنبيهات Push ---------------- */
  var PUSH_PUB = "BAQaZeB2OCwkInwirxbRpGuowOiEckuVuMl432yhMWKwNBOoGZorB52t-Qshm9v8J7cTOpbx5MZh-lit1BkvNSI";
  function urlB64ToUint8Array(b64) {
    var pad = new Array(((4 - b64.length % 4) % 4) + 1).join("=");
    var s2 = (b64 + pad).replace(/-/g, "+").replace(/_/g, "/");
    var raw = atob(s2), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
    return out;
  }
  function pushSetup() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !tok()) return;
    navigator.serviceWorker.register("./sw-push.js").then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub) return sub;
        return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(PUSH_PUB) });
      });
    }).then(function (sub) {
      var j = sub.toJSON();
      return rpc("san_push_save", { p_token: tok(), p_endpoint: sub.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    }).catch(function () { });
  }
  function notifyCraftsmen(code) {
    if (!code) return;
    try {
      fetch(SB + "/functions/v1/san-push", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY },
        body: JSON.stringify({ code: code })
      }).catch(function () { });
    } catch (e) { }
  }

  /* ---------------- تثبيت التطبيق ---------------- */
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); window.__sanInstall = e;
    var b = q("#install-btn"); if (b) b.style.display = "inline-flex";
  });
  function installApp() {
    if (!window.__sanInstall) { toast("من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية»"); return; }
    window.__sanInstall.prompt();
    window.__sanInstall = null;
  }

  /* ---------------- الشروط والخصوصية ---------------- */
  function viewLegal(kind) {
    var terms = '<div class="phead"><a class="back" href="#/">' + icon("back") + ' الرئيسية</a><h1>الشروط والأحكام</h1></div>' +
      '<div class="sec"><div class="acard"><h4 style="margin:0 0 8px">الموقع دليل مش مقاول</h4>' +
      '<p class="sm">' + esc(NAME) + ' بيوصل العميل بالصنايعي. الاتفاق والفلوس بينك وبين الصنايعي مباشرة، والموقع مش طرف في الشغل ومش بياخد عمولة على أي شغلانة.</p></div>' +
      '<div class="acard"><h4 style="margin:0 0 8px">العروض والرصيد</h4>' +
      '<p class="sm">الصنايعي بيبعت عرض على الطلب وده بيستهلك واحد من رصيده. أول عروض مجانية على حساب الموقع، وبعدها الرصيد بيتشحن بتحويل فودافون كاش والإدارة بتأكد العملية. الرصيد المستخدم في عرض مش بيرجع.</p></div>' +
      '<div class="acard"><h4 style="margin:0 0 8px">الأمانة والتقييم</h4>' +
      '<p class="sm">التقييم بيتفتح بعد ما الشغل يخلص بس، وتقييم واحد لكل شغلانة. أي نصب أو سلوك غير لائق بيتبلغ عنه والإدارة بتراجع وبتوقف الحساب لو ثبت.</p></div>' +
      '<div class="acard"><h4 style="margin:0 0 8px">مسؤولية الأرقام</h4>' +
      '<p class="sm">اكتب رقمك صح. الرقم بيتستخدم لتأكيد حسابك وللتواصل بخصوص طلباتك، وتوثيق رقم الصنايعي بيتم على واتساب.</p></div></div>';
    var priv = '<div class="phead"><a class="back" href="#/">' + icon("back") + ' الرئيسية</a><h1>الخصوصية</h1></div>' +
      '<div class="sec"><div class="acard"><h4 style="margin:0 0 8px">بنجمع إيه</h4>' +
      '<p class="sm">الاسم، رقم الموبايل، المنطقة، الحرفة، والصور اللي انت بترفعها. بيانات الطلب: الحرفة والمنطقة والتفاصيل اللي بتكتبها.</p></div>' +
      '<div class="acard"><h4 style="margin:0 0 8px">مين بيشوف إيه</h4>' +
      '<p class="sm">الصنايعي بيشوف تفاصيل الطلب من غير اسمك أو رقمك. رقمك مش بيظهر لحد غير لما انت تختار عرض صنايعي، وساعتها رقمه هو اللي بيظهر لك.</p></div>' +
      '<div class="acard"><h4 style="margin:0 0 8px">مش بنبيع بياناتك</h4>' +
      '<p class="sm">مفيش بيع أو تأجير لبياناتك لأي حد. البيانات محفوظة عندنا على قاعدة بيانات مستضافة، والوصول ليها محدود.</p></div>' +
      '<div class="acard"><h4 style="margin:0 0 8px">حذف حسابك</h4>' +
      '<p class="sm">تقدر تطلب حذف حسابك وبياناتك في أي وقت من <a href="https://wa.me/201208485732" target="_blank" rel="noopener">واتساب</a> وهنشيلها.</p></div></div>';
    document.title = (kind === "privacy" ? "الخصوصية" : "الشروط والأحكام") + " — " + NAME;
    render(kind === "privacy" ? priv : terms, { noTabs: true });
  }

  /* ---------------- حساب العميل ---------------- */
  function custTok() { return localStorage.getItem("san_cust") || ""; }
  function custSet(t) { try { localStorage.setItem("san_cust", t); } catch (e) { } }

  function viewCustAuth(mode) {
    var isUp = mode === "signup";
    document.title = (isUp ? "حساب جديد" : "دخول") + " — " + NAME;
    render('<div class="phead"><a class="back" href="#/">' + icon("back") + ' الرئيسية</a><h1>' + (isUp ? "حساب جديد" : "دخول") + "</h1>" +
      "<p>" + (isUp ? "سجّل مرة واحدة، وبعدها كل طلباتك وعروضها في مكان واحد." : "ادخل برقمك والرقم السري.") + "</p></div>" +
      '<div class="sec"><form id="ca-form" class="pcard" style="margin:0">' +
      (isUp ? '<label class="field"><span>اسمك</span><input name="name" placeholder="مثال: أحمد"></label>' : "") +
      '<label class="field"><span>رقم الموبايل</span><input name="phone" inputmode="tel" placeholder="01xxxxxxxxx"></label>' +
      '<label class="field"><span>الرقم السري</span><input name="pin" type="password" inputmode="numeric" placeholder="٤ أرقام على الأقل"></label>' +
      '<div id="ca-err"></div><button class="btn" type="submit">' + (isUp ? "اعمل حساب" : "دخول") + "</button></form>" +
      '<p class="hint" style="text-align:center;margin-top:12px">' + (isUp ? 'عندك حساب؟ <a href="#/signin">ادخل</a>' : 'لسه جديد؟ <a href="#/signup">اعمل حساب</a>') + "</p>" +
      '<p class="hint" style="text-align:center">مش عايز حساب؟ <a href="#/new">انشر طلبك بالكود</a></p></div>', { noTabs: true });

    q("#ca-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, err = q("#ca-err"), btn = f.querySelector("button");
      var phone = f.phone.value.trim(), pin = f.pin.value.trim(), nm = isUp ? (f.name.value || "").trim() : "";
      if (!/^01[0125][0-9]{8}$/.test(phone)) { err.innerHTML = '<p class="err">رقم الموبايل مش مظبوط — 11 رقم يبدأ ب 010 أو 011 أو 012 أو 015</p>'; return; }
      if (pin.length < 4) { err.innerHTML = '<p class="err">الرقم السري ٤ أرقام على الأقل</p>'; return; }
      err.innerHTML = ""; btn.disabled = true; btn.textContent = "لحظة…";
      var call = isUp ? rpc("san_cust_register", { p_name: nm, p_phone: phone, p_pin: pin })
        : rpc("san_cust_login", { p_phone: phone, p_pin: pin });
      call.then(function (d) {
        btn.disabled = false; btn.textContent = isUp ? "اعمل حساب" : "دخول";
        if (!d || !d.ok) {
          var m = { exists: "الرقم ده معمول بيه حساب قبل كده — ادخل بدل ما تعمل حساب", no_user: "مفيش حساب بالرقم ده", pin: "الرقم السري غلط", phone: "الرقم مش مظبوط" };
          err.innerHTML = '<p class="err">' + (m[d && d.error] || "حصلت مشكلة، جرب تاني") + "</p>";
          return;
        }
        custSet(d.token);
        toast(isUp ? "أهلاً بيك" : "أهلاً بيك تاني");
        location.hash = "#/account";
      }).catch(function () {
        btn.disabled = false; btn.textContent = isUp ? "اعمل حساب" : "دخول";
        err.innerHTML = '<p class="err">مش قادر أتصل، جرب تاني</p>';
      });
    });
  }

  function viewAccount() {
    document.title = "طلباتي — " + NAME;
    if (!custTok()) { location.hash = "#/signin"; return; }
    render('<div class="sec"><div class="skel" style="height:120px"></div></div>', { noTabs: true });
    rpc("san_cust_me", { p_token: custTok() }).then(function (d) {
      if (!d || !d.ok) { localStorage.removeItem("san_cust"); location.hash = "#/signin"; return; }
      S.custPhone = d.phone;
      accountRender(d);
    }).catch(function () {
      render('<div class="empty" style="margin:40px 16px"><b>مش قادر أفتح حسابك</b>جرب تاني.</div>', { noTabs: true });
    });
  }

  function accountRequestCard(r) {
    var offers = r.offers || [];
    var chosen = null;
    offers.forEach(function (o) { if (o.id === r.chosen_offer) chosen = o; });
    var st = { open: "مفتوح", offers: "فيه عروض", chosen: "اتختار", done: "خلص", cancelled: "ملغي" };
    return '<div class="acard" data-req="' + esc(r.code) + '"><div class="hd"><div><h4>' + tradeIcon(r.trade_slug) + " " + esc(tradeName(r.trade_slug)) + " · " + esc(r.area || "") + "</h4>" +
      '<div class="sm">' + esc(r.when_text || "") + " · " + ago(r.created_at) + " · كود " + esc(r.code || "") + "</div></div>" +
      '<span class="chip' + (r.status === "open" || r.status === "offers" ? " accent" : "") + '">' + (st[r.status] || esc(r.status)) + "</span></div>" +
      '<div class="sm" style="margin-top:8px;background:#fdf7ee;padding:9px;border-radius:11px">' + esc(r.details || "") + "</div>" +
      '<div class="sm" style="margin-top:8px"><b>' + nf(offers.length) + "</b> عرض</div>" +
      (offers.length ? '<div style="margin-top:8px">' + offers.map(function (o) {
        var isChosen = r.chosen_offer === o.id;
        return '<div style="border:1px solid ' + (isChosen ? "#e5612a" : "#eee") + ';border-radius:12px;padding:9px;margin-top:7px">' +
          '<div class="sm" style="font-weight:800">' + esc(o.name) + (isChosen ? " ✓" : "") + "</div>" +
          '<div class="sm">' + stars(o.rating, o.reviews_count) + " · " + esc(o.area || "") + "</div>" +
          '<div class="sm" style="font-weight:900;color:#0e2230;margin-top:4px">' + (o.price ? nf(o.price) + " جنيه" : "سعر بالاتفاق") + (o.when_text ? " · " + esc(o.when_text) : "") + "</div>" +
          (o.note ? '<div class="sm" style="margin-top:4px">' + esc(o.note) + "</div>" : "") +
          (r.chosen_offer === null ? '<button class="btn sm dark" data-pick="' + o.id + '" data-code="' + esc(r.code) + '" style="margin-top:7px">اختار ده</button>' : "") +
          "</div>";
      }).join("") + "</div>" : "") +
      (chosen && chosen.phone ? '<div class="sm" style="margin-top:9px">رقم ' + esc(chosen.name) + ': <a href="tel:' + esc(chosen.phone) + '" style="font-weight:900">' + esc(chosen.phone) + "</a></div>" +
        '<div class="acts" style="margin-top:8px"><a class="btn sm green" href="https://wa.me/2' + esc(String(chosen.phone).replace(/^0/, "")) + '" target="_blank" rel="noopener">واتساب</a>' +
        (r.status === "chosen" ? '<button class="btn sm ghost" data-done="' + esc(r.code) + '">تم الشغل وخلص</button>' : "") + "</div>" : "") +
      (r.status === "done" && !r.rating ? '<div style="margin-top:10px"><div class="sm" style="font-weight:800">قيّم الشغل</div><div class="chips" style="padding:0;gap:6px;margin-top:6px">' +
        [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" class="chip" data-accstar="' + n + '" data-code="' + esc(r.code) + '">' + n + " ★</button>"; }).join("") + "</div>" +
        '<textarea data-acctext="' + esc(r.code) + '" placeholder="اكتب رأيك في الشغل (اختياري)" style="margin-top:8px"></textarea>' +
        '<button class="btn sm" data-accrate="' + esc(r.code) + '" style="margin-top:8px">ابعت التقييم</button></div>' : "") +
      (r.rating ? '<div class="sm" style="margin-top:8px">تقييمك: ★ ' + nf(r.rating) + (r.rating_comment ? " — " + esc(r.rating_comment) : "") + "</div>" : "") +
      ((r.status === "open" || r.status === "offers") ? '<div class="acts" style="margin-top:8px"><button class="btn sm ghost" data-cancel="' + esc(r.code) + '">إلغاء الطلب</button></div>' : "") +
      "</div>";
  }

  function accountRender(me) {
    var rs = me.requests || [];
    var html = '<div class="phead" style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">' +
      '<div><h1 style="font-size:20px">' + esc(me.name || "حسابي") + "</h1><p>" + esc(me.phone || "") + "</p></div>" +
      '<button class="btn sm ghost" id="cust-out">خروج</button></div>' +
      '<div class="sec" style="padding-top:6px"><a class="btn" href="#/new">اطلب شغل جديد</a></div>' +
      '<div class="sec"><div class="sec-h"><h2>طلباتي (' + nf(rs.length) + ")</h2></div>" +
      (rs.length ? rs.map(accountRequestCard).join("") :
        '<div class="empty"><b>لسه مفيش طلبات</b>اطلب شغل، وأول ما الصنايعية يبعتوا عروض هتلاقيها هنا.</div>') +
      "</div>" +
      '<div class="sec"><div class="sec-h"><h2>عندك طلب قديم بالكود؟</h2></div>' +
      '<form id="claim-form" class="pcard" style="margin:0">' +
      '<label class="field"><span>كود الطلب</span><input name="code" placeholder="مثال: A1B2C3" style="letter-spacing:3px"></label>' +
      '<label class="field"><span>الرقم السري بتاع الطلب</span><input name="pin" inputmode="numeric" placeholder="٤ أرقام"></label>' +
      '<div id="claim-err"></div><button class="btn ghost" type="submit">اربط الطلب بحسابي</button></form></div>' +
      '<div style="height:80px"></div>';
    render(html, { noTabs: true });

    q("#cust-out").addEventListener("click", function () {
      localStorage.removeItem("san_cust");
      toast("خرجت من حسابك");
      location.hash = "#/";
    });

    q("#claim-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target;
      rpc("san_cust_claim", { p_token: custTok(), p_code: f.code.value.trim(), p_access_pin: f.pin.value.trim() }).then(function (d) {
        if (d && d.ok) { toast("تم — الطلب بقى في حسابك"); viewAccount(); }
        else q("#claim-err").innerHTML = '<p class="err">' + (d && d.error === "pin" ? "الرقم السري غلط" : "مش لاقي طلب بالكود ده على رقمك") + "</p>";
      });
    });

    var starPick = {};
    qa("[data-accstar]").forEach(function (b) {
      b.addEventListener("click", function () {
        var code = b.getAttribute("data-code");
        starPick[code] = parseInt(b.getAttribute("data-accstar"), 10);
        qa('[data-accstar][data-code="' + code + '"]').forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
      });
    });
    qa("[data-accrate]").forEach(function (b) {
      b.addEventListener("click", function () {
        var code = b.getAttribute("data-accrate");
        if (!starPick[code]) { toast("اختار عدد النجوم الأول", true); return; }
        var ta = q('[data-acctext="' + code + '"]');
        rpc("san_rate", { p_phone: S.custPhone, p_code: code, p_stars: starPick[code], p_comment: ta ? ta.value.trim() : "" }).then(function (d) {
          if (d && d.ok) { toast("شكرًا — تقييمك اتحفظ"); viewAccount(); } else toast("مش قادر أسجل التقييم", true);
        });
      });
    });
    qa("[data-pick]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-armed") !== "1") { b.setAttribute("data-armed", "1"); b.textContent = "متأكد؟ دوس تاني"; return; }
        rpc("san_pick_offer", { p_phone: S.custPhone, p_code: b.getAttribute("data-code"), p_offer: b.getAttribute("data-pick") }).then(function (d) {
          if (d && d.ok) { toast("اتختار — رقم الصنايعي ظهر"); viewAccount(); } else toast("مش قادر أختار، جرب تاني", true);
        });
      });
    });
    qa("[data-done]").forEach(function (b) {
      b.addEventListener("click", function () {
        rpc("san_mark_done", { p_phone: S.custPhone, p_code: b.getAttribute("data-done") }).then(function (d) {
          if (d && d.ok) { toast("تم — قيّم الصنايعي دلوقتي"); viewAccount(); } else toast("مش قادر أسجل، جرب تاني", true);
        });
      });
    });
    qa("[data-cancel]").forEach(function (b) {
      b.addEventListener("click", function () {
        rpc("san_cancel_request", { p_phone: S.custPhone, p_code: b.getAttribute("data-cancel") }).then(function (d) {
          if (d && d.ok) { toast("اتلغى الطلب"); viewAccount(); } else toast("مش قادر ألغي", true);
        });
      });
    });
  }

  /* ---------------- الراوتر ---------------- */
  function route() {
    var h = location.hash.replace(/^#/, "") || "/";
    var qi = h.indexOf("?");
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var P = new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : "");
    var seg = path.split("/").filter(Boolean);
    if (!seg.length) return viewHome();
    switch (seg[0]) {
      case "t": return viewTrade(seg[1], seg[2] ? new URLSearchParams("area=" + decodeURIComponent(seg[2])) : P);
      case "c": return viewProfile(seg[1]);
      case "trades": return viewTrades();
      case "search": return viewSearch(P);
      case "join": return viewJoin();
      case "request": return viewRequest(seg[1]);
      case "how": return viewHow();
      case "new": return viewNew(P);
      case "my": return viewMy(P);
      case "work": return viewWork(P);
      case "admin": return S.pin ? loadAdmin() : pinGate();
      case "account": return viewAccount();
      case "signin": return viewCustAuth("signin");
      case "signup": return viewCustAuth("signup");
      case "terms": return viewLegal("terms");
      case "privacy": return viewLegal("privacy");
      default: return viewHome();
    }
  }

  /* ---------------- التشغيل ---------------- */
  loadConfig();
  route();
  window.addEventListener("hashchange", route);
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () { });
    });
  }
})();
