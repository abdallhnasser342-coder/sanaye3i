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
      '<a class="tb-btn solid" href="#/join">سجّل كصنايعي</a>' +
      "</div></header>";
  }
  function tabbarHTML(active) {
    var items = [
      ["#/", "home", "الرئيسية"],
      ["#/trades", "grid", "الأقسام"],
      ["#/search", "search", "ابحث"],
      ["#/join", "user", "سجّل"]
    ];
    return items.map(function (it) {
      return '<a href="' + it[0] + '" class="' + (active === it[1] ? "on" : "") + '">' + icon(it[1]) + "<span>" + it[2] + "</span></a>";
    }).join("");
  }
  function footer() {
    return '<div class="foot">' +
      '<div class="brandrow"><span class="mark" style="width:26px;height:26px;border-radius:9px;background:linear-gradient(135deg,#f0a03c,#e5612a);display:grid;place-items:center;color:#fff;font-size:14px;font-weight:900">ص</span>' + esc(NAME) + "</div>" +
      '<div style="margin-bottom:10px">دليل الصنايعية في مصر — شغل نضيف وسعر واضح</div>' +
      '<div><a href="#/how">كيف بيشتغل</a><a href="#/join">انضم كصنايعي</a><a href="#/admin">إدارة</a></div>' +
      "</div>";
  }
  function render(html, opts) {
    opts = opts || {};
    var app = q("#app");
    app.className = opts.noTabs ? "no-tabs" : "";
    app.innerHTML = (opts.bare ? "" : header()) + '<div class="wrap">' + html + "</div>" + (opts.bare ? "" : footer());
    q("#tabbar").innerHTML = opts.noTabs ? "" : tabbarHTML(opts.tab);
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
      "<p>اختار الحرفة والمنطقة، شوف الصنايعية وتقييماتهم، وابعت طلبك في دقيقة.</p></div>" +
      searchCard() +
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

    loadStats().then(function () { refreshTiles(); });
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
    document.title = t.name + " — " + NAME;
    var area = params.get("area") || "";
    var html = '<div class="phead"><a class="back" href="#/trades">' + icon("back") + " كل الأقسام</a>" +
      "<h1><span class=\"ic\">" + t.icon + "</span> " + esc(t.name) + "</h1>" +
      "<p>" + esc(t.blurb || "") + " · " + esc(catName(t.cat)) + "</p></div>" +
      '<div class="chips" id="area-chips"></div>' +
      '<div class="sec" style="padding-top:8px"><div class="sec-h"><h2 id="trade-count">الصنايعية</h2>' +
      '<a href="#/search?trade=' + t.slug + '">بحث متقدم</a></div>' +
      '<div class="list" id="trade-list"><div class="skel"></div><div class="skel"></div></div></div>' +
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
        location.hash = "#/t/" + t.slug + (a ? "?area=" + encodeURIComponent(a) : "");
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
        '<div class="sec"><div class="sec-h"><h2>اطلب منه شغل</h2></div>' +
        '<p class="lead">اكتب الشغل اللي محتاجه وامتى، وهو هيتواصل معاك. السعر بيتفق عليه بينكم.</p>' +
        '<a class="btn" href="#/request/' + c.id + '">ابعت طلب لـ' + esc(c.name.split(" ")[0]) + "</a></div>" +
        '<div style="height:80px"></div>' +
        '<div class="actionbar">' +
        '<a class="btn" href="#/request/' + c.id + '">اطلب صنايعي</a>' +
        (c.phone ? '<a class="iconbtn green" href="tel:' + esc(c.phone) + '" aria-label="اتصل">' + icon("phone") + "</a>" +
          '<a class="iconbtn green" href="https://wa.me/2' + esc(String(c.phone).replace(/^0/, "")) + '" target="_blank" rel="noopener" aria-label="واتساب">' + icon("wa") + "</a>" : "") +
        "</div>";
      render(html, { noTabs: true });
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
      var files = Array.prototype.slice.call(f.photos.files || []).slice(0, 3);
      Promise.all(files.map(uploadPhoto)).then(function (urls) {
        var photos = urls.filter(Boolean);
        return rest("/san_craftsmen", {
          method: "POST",
          body: {
            name: name, trade_slug: f.trade.value, area: area, phone: phone,
            years: years, bio: bio, photos: photos, status: "pending", is_demo: false
          }
        });
      }).then(function () {
        render('<div class="ok-wrap"><div class="big">✓</div><h1>طلبك وصل للإدارة</h1>' +
          "<p>هنراجع حسابك ونفعّله، وبعدها اسمك يظهر في قسم " + esc(tradeLabel) + ".</p>" +
          '<div class="note" style="text-align:right;max-width:320px;margin:0 auto 18px">هنكلمك على ' + esc(phone) + " لو محتاجين أي حاجة.</div>" +
          '<a class="btn" href="#/" style="max-width:280px;margin:0 auto">الرئيسية</a></div>', { noTabs: true });
      }).catch(function (ex) {
        btn.disabled = false; btn.textContent = "سجّل دلوقتي";
        err.innerHTML = '<p class="err">مش قادر أسجّل دلوقتي. جرب تاني — لو المشكلة كملت قولي.</p>';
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
    var tabs = [["overview", "نظرة عامة"], ["craftsmen", "الصنايعية" + (pending.length ? " (" + nf(pending.length) + ")" : "")],
      ["requests", "الطلبات" + (newReq.length ? " (" + nf(newReq.length) + ")" : "")], ["orders", "المدفوعات"], ["settings", "الإعدادات"]];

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
        '<button class="btn ghost" id="del-demo">حذف الحسابات التجريبية (' + nf(cs.filter(function (c) { return c.is_demo; }).length) + ")</button>";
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
          "</div></div>" +
          '<div class="acts">' +
          (c.status !== "approved" ? '<button class="btn sm green" data-approve="' + c.id + '">موافقة</button>' : "") +
          (c.status !== "rejected" ? '<button class="btn sm ghost" data-reject="' + c.id + '">رفض</button>' : "") +
          (c.status === "approved" ? '<button class="btn sm flat" data-credits="' + c.id + '">+ رصيد</button>' : "") +
          (c.status === "approved" ? '<button class="btn sm flat" data-feature="' + c.id + '">' + (feat ? "شيل التمييز" : "تمييز شهر") + "</button>" : "") +
          '<button class="btn sm red" data-del="' + c.id + '">حذف</button>' +
          "</div></div>";
      }).join("") : '<div class="empty"><b>مفيش حد هنا</b></div>';
    }

    if (S.atab === "requests") {
      body = rs.length ? rs.map(function (r) {
        var c = cs.filter(function (x) { return x.id === r.craftsman_id; })[0];
        return '<div class="acard"><div class="hd"><div><h4>' + esc(r.customer_name || "عميل") + "</h4>" +
          '<div class="sm"><a href="tel:' + esc(r.customer_phone || "") + '">' + esc(r.customer_phone || "") + "</a> · " + esc(r.area || "") + " · " + esc(r.when_text || "") + "</div>" +
          '<div class="sm">لـ ' + esc(c ? c.name : "—") + " · " + ago(r.created_at) + "</div></div>" +
          '<span class="chip' + (r.status === "new" ? " accent" : "") + '">' + (r.status === "new" ? "جديد" : r.status === "seen" ? "اتشاف" : "خلص") + "</span></div>" +
          '<div class="sm" style="margin-top:8px;background:#fdf7ee;padding:9px;border-radius:11px">' + esc(r.details || "") + "</div>" +
          '<div class="acts"><button class="btn sm ghost" data-rseen="' + r.id + '">اتشاف</button>' +
          '<button class="btn sm green" data-rdone="' + r.id + '">خلص</button></div></div>';
      }).join("") : '<div class="empty"><b>مفيش طلبات لسه</b>أول ما حد يبعت طلب هيظهر هنا.</div>';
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

  /* ---------------- الراوتر ---------------- */
  function route() {
    var h = location.hash.replace(/^#/, "") || "/";
    var qi = h.indexOf("?");
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var P = new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : "");
    var seg = path.split("/").filter(Boolean);
    if (!seg.length) return viewHome();
    switch (seg[0]) {
      case "t": return viewTrade(seg[1], P);
      case "c": return viewProfile(seg[1]);
      case "trades": return viewTrades();
      case "search": return viewSearch(P);
      case "join": return viewJoin();
      case "request": return viewRequest(seg[1]);
      case "how": return viewHow();
      case "admin": return S.pin ? loadAdmin() : pinGate();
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
