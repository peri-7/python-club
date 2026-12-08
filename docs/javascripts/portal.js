/* Portal: η εμφάνιση των σελίδων «Βήμα-βήμα» σαν παιχνίδι με pixel art.
 *
 *   - σκηνή στην κορυφή (νυχτερινός ουρανός, πύλη, ο ήρωας-φίδι) με XP / επίπεδο
 *   - χάρτης με τους «κόσμους» της σελίδας και την πρόοδο του καθενός
 *   - banner πριν από κάθε κόσμο, εφέ όταν λύνεται μια άσκηση ή ένας κόσμος
 *
 * Οι κόσμοι δηλώνονται στο Markdown, πάνω στις επικεφαλίδες h2:
 *
 *     ## Μέρος 1: Οι επτά τελεστές { data-world="forest" data-name="Το Δάσος των Τελεστών" }
 *
 * Το data-world διαλέγει εικονίδιο από τα SPRITES παρακάτω. Ό,τι υπάρχει ανάμεσα
 * σε δύο τέτοιες επικεφαλίδες ανήκει στον ίδιο κόσμο.
 *
 * Οι ασκήσεις και η αποθήκευση είναι στο pyex.js· εδώ μόνο ακούμε τα συμβάντα του.
 * Όλα τα animations σταματάνε με prefers-reduced-motion (δες extra.css).
 */
(function () {
  "use strict";

  var XP_PER = 10;          // XP ανά άσκηση
  var PER_LEVEL = 8;        // ασκήσεις ανά επίπεδο
  var SVGNS = "http://www.w3.org/2000/svg";

  /* ======================================================================
     Pixel art. Κάθε γράμμα = ένα χρώμα της PALETTE, «.» = διάφανο.
     Τα γράμματα στο ANIM παίρνουν και μια CSS κλάση (για κίνηση).
     ====================================================================== */

  var PALETTE = {
    k: "#1A1530", w: "#FFFFFF",
    y: "#F9D649", o: "#D9A514",
    p: "#8B5CF6", q: "#5B3BB0", s: "#FFE680",
    r: "#E8559A",
    g: "#5BBE5F", G: "#2F8A3E",
    b: "#A9744F", B: "#6B4430",
    t: "#A7B0C2", T: "#6B7385",
    n: "#FFF4D6", N: "#E2CFA0",
    F: "#E63946", D: "#9D0208", f: "#FF9F1C", h: "#FFE066",
    c: "#7FDBFF", C: "#2B6CD9",
  };

  var ANIM = { r: "pc-tongue", h: "pc-flame", f: "pc-flame", s: "pc-glint" };

  var SPRITES = {
    snake: [
      "........q.......",
      ".......qpq......",
      "......qpspq.....",
      ".....qpppppq....",
      "....qqqqqqqqq...",
      ".....kyyyyyk....",
      "....kyyyyyyyk...",
      "....kywyyywyk...",
      "r...kykyyykyk...",
      ".rrrkyyyyyyyk...",
      "r....kyyyyyk..k.",
      "......kyyyk..kyk",
      "...kkkyyyyykkkyk",
      "..kyyyoyyyyyoyyk",
      "..kyyyyyyoyyyyk.",
      "...kkkkkkkkkkk..",
    ],
    forest: [
      "....gGGg....",
      "..ggggggGg..",
      ".gggGggggggG",
      ".ggggggGgggg",
      "gggGgggggggG",
      "gGgggggGgggg",
      ".ggggGgggggG",
      "..gGggggGgg.",
      "....bBbb....",
      ".....bB.....",
      ".....bB.....",
      "...BBBBBB...",
    ],
    tower: [
      "......FFF...",
      "......FF....",
      "......k.....",
      "..tt.tt.tt..",
      "..tttttttt..",
      "...tTtttt...",
      "...ttsstt...",
      "...ttsstt...",
      "...tttTtt...",
      "...tTtttt...",
      "...ttttTt...",
      "...ttBBtt...",
      "...ttBBtt...",
      "..TTTTTTTT..",
    ],
    chest: [
      "..BBBBBBBB..",
      ".BbbbbbbbbB.",
      ".BbbbbbbbbB.",
      ".BooooooooB.",
      ".BbbbsybbbB.",
      ".BbbbyybbbB.",
      ".BbbbbbbbbB.",
      ".BooooooooB.",
      ".BBBBBBBBBB.",
    ],
    key: [
      "..ooo.......",
      ".oyyyo......",
      "oyy.yyo.....",
      "oy...yoooooo",
      "oyy.yyyyyyyo",
      ".oyyyo.oyoyo",
      "..ooo..o.o.o",
    ],
    book: [
      ".nnnn..nnnn.",
      "BnkknBBnkknB",
      "BnnnnBBnnnnB",
      "BnkknBBnkknB",
      "BnnnnBBnnnnB",
      "BnkknBBnkknB",
      "BNNNNBBNNNNB",
      "BBBBBBBBBBBB",
      ".....BB.....",
    ],
    dragon: [
      "..D.......D...",
      "..DD.....DD...",
      "...FFFFFFF....",
      "..FFFFFFFFF...",
      ".FFwkFFFwkFF..",
      ".FFFFFFFFFFF..",
      "..FFFFFFFFF...",
      "...FwFwFwF....",
      "....FFFFF.....",
    ],
    coin: [
      "..oooo..",
      ".oyyyyo.",
      "oyywyyyo",
      "oywyyyyo",
      "oyyyyyyo",
      "oyyyyyyo",
      ".oyyyyo.",
      "..oooo..",
    ],
    sparkle: [
      "...s...",
      "...s...",
      "..sws..",
      "sswwwss",
      "..sws..",
      "...s...",
      "...s...",
    ],
    torch: [
      "..h...",
      ".hfh..",
      ".hffh.",
      "hfsfh.",
      ".fffF.",
      "..fF..",
      ".BBBB.",
      "..Bb..",
      "..Bb..",
      "..Bb..",
      "..Bb..",
    ],
    sword: [
      ".............tt",
      "............ttt",
      "...........ttT.",
      "..........ttT..",
      ".........ttT...",
      "........ttT....",
      ".......ttT.....",
      "..o...ttT......",
      "...o.ttT.......",
      "....oyT........",
      ".....oy........",
      "....BBoy.......",
      "...BB..o.......",
      "..BB...........",
      ".oo............",
    ],
    star: [
      "....y....",
      "...yhy...",
      "yyyyhyyyy",
      ".yhhhhhy.",
      "..yhhhy..",
      ".yhy.yhy.",
      "yy.....yy",
    ],
  };

  function svg(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  /* Πλέγμα → <svg>. Διαδοχικά pixel ίδιου χρώματος γίνονται ένα <rect>. */
  function sprite(rows, scale, cls, palette) {
    palette = palette || PALETTE;
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    var h = rows.length;
    var el = svg("svg", {
      viewBox: "0 0 " + w + " " + h, width: w * scale, height: h * scale,
      "shape-rendering": "crispEdges", "aria-hidden": "true",
      class: "pc-sprite " + (cls || ""),
    });
    rows.forEach(function (row, y) {
      var x = 0;
      while (x < row.length) {
        var c = row[x], len = 1;
        while (row[x + len] === c) len++;
        if (c !== "." && c !== " ") {
          var a = { x: x, y: y, width: len, height: 1 };
          if (palette[c]) a.fill = palette[c];
          if (ANIM[c] || palette[c] === undefined) a.class = ANIM[c] || "pc-px-" + c;
          el.appendChild(svg("rect", a));
        }
        x += len;
      }
    });
    return el;
  }

  /* Η πύλη: έλλειψη με πέτρινο πλαίσιο και σπείρα μέσα. Τα τρία «χέρια» της
     σπείρας (κλάσεις pc-sw0..2) αλλάζουν χρώμα με διαφορά φάσης στο CSS, οπότε
     η σπείρα μοιάζει να γυρίζει. */
  function portal(w, h, scale) {
    var rows = [];
    for (var y = 0; y < h; y++) {
      var row = "";
      for (var x = 0; x < w; x++) {
        var dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2);
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > 1) row += ".";
        else if (d > 0.8) row += (x + y) % 3 ? "t" : "T";
        else {
          var angle = Math.atan2(dy, dx) / (2 * Math.PI);
          row += "abc"[(((Math.floor(d * 5 + angle * 3)) % 3) + 3) % 3];
        }
      }
      rows.push(row);
    }
    var pal = Object.assign({}, PALETTE);
    delete pal.a; delete pal.b; delete pal.c;
    var el = sprite(rows, scale, "pc-portal", pal);
    el.querySelectorAll(".pc-px-a").forEach(function (r) { r.setAttribute("class", "pc-sw0"); });
    el.querySelectorAll(".pc-px-b").forEach(function (r) { r.setAttribute("class", "pc-sw1"); });
    el.querySelectorAll(".pc-px-c").forEach(function (r) { r.setAttribute("class", "pc-sw2"); });
    return el;
  }

  /* Λόφοι: σιλουέτα σε pixel, με σταθερό «τυχαίο» σχήμα. */
  function hills(w, h) {
    var el = svg("svg", {
      viewBox: "0 0 " + w + " " + h, preserveAspectRatio: "xMidYMax slice",
      "shape-rendering": "crispEdges", class: "pc-hills", "aria-hidden": "true",
    });
    for (var layer = 0; layer < 2; layer++) {
      for (var x = 0; x < w; x++) {
        var top = layer === 0
          ? h * 0.45 + 5 * Math.sin(x / 9) + 3 * Math.sin(x / 4.3 + 1)
          : h * 0.7 + 3 * Math.sin(x / 6 + 2) + 2 * Math.sin(x / 2.7);
        top = Math.round(top);
        el.appendChild(svg("rect", { x: x, y: top, width: 1, height: h - top, class: "pc-hill" + layer }));
      }
    }
    return el;
  }

  /* ======================================================================
     Βοηθητικά
     ====================================================================== */

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // σταθερή «τυχαιότητα»: τα αστέρια μένουν στη θέση τους σε κάθε ανανέωση
  function rng(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ======================================================================
     Κόσμοι
     ====================================================================== */

  var worlds = [];   // {h2, key, name, title, widgets, card, banner}
  var widgets = [];
  var hud = {};

  function collectWorlds() {
    var heads = Array.prototype.slice.call(document.querySelectorAll(".md-content article h2[data-world]"));
    worlds = heads.map(function (h2, i) {
      return {
        h2: h2, index: i,
        key: h2.dataset.world,
        name: h2.dataset.name || h2.textContent,
        title: h2.textContent.replace(/^.*?:\s*/, ""),
        widgets: [],
      };
    });
    widgets.forEach(function (w) {
      for (var i = worlds.length - 1; i >= 0; i--) {
        // η άσκηση είναι ΜΕΤΑ από την επικεφαλίδα του κόσμου;
        if (worlds[i].h2.compareDocumentPosition(w.box) & Node.DOCUMENT_POSITION_FOLLOWING) {
          worlds[i].widgets.push(w);
          w.world = worlds[i];
          return;
        }
      }
    });
  }

  function count(list) {
    return list.filter(function (w) { return w.done; }).length;
  }

  /* ---------- σκηνή ---------- */

  function buildHero(article) {
    var hero = el("div", "pc-hero");
    var sky = el("div", "pc-hero__sky");
    var rand = rng(7);
    for (var i = 0; i < 34; i++) {
      var star = el("span", "pc-star" + (rand() < 0.3 ? " pc-star--big" : ""));
      star.style.left = (rand() * 100).toFixed(1) + "%";
      star.style.top = (rand() * 60).toFixed(1) + "%";
      star.style.animationDelay = (-rand() * 4).toFixed(2) + "s";
      sky.appendChild(star);
    }
    hero.appendChild(sky);

    var moon = el("div", "pc-hero__moon");
    moon.appendChild(sprite([
      "...nnnn...", "..nnnnnn..", ".nnNnnnnn.", "nnnnnnNnnn", "nnNNnnnnnn",
      "nnNNnnnNnn", "nnnnnnnnnn", ".nnnnNnnn.", "..nnnnnn..", "...nnnn...",
    ], 4));
    hero.appendChild(moon);

    hero.appendChild(hills(160, 40));

    var stage = el("div", "pc-hero__stage");
    var torchL = el("div", "pc-hero__torch");
    torchL.appendChild(sprite(SPRITES.torch, 4));
    var gate = el("div", "pc-hero__portal");
    gate.appendChild(portal(16, 24, 6));
    var hero1 = el("div", "pc-hero__snake");
    hero1.appendChild(sprite(SPRITES.snake, 5));
    var torchR = torchL.cloneNode(true);
    stage.appendChild(torchL);
    stage.appendChild(gate);
    stage.appendChild(hero1);
    stage.appendChild(torchR);
    hero.appendChild(stage);

    // HUD: επίπεδο, XP, πρόοδος
    var box = el("div", "pc-hud");
    box.innerHTML =
      '<div class="pc-hud__row">' +
        '<span class="pc-hud__lv">LV <b></b></span>' +
        '<span class="pc-hud__xp"><b></b> XP</span>' +
        '<span class="pc-hud__count"></span>' +
      "</div>" +
      '<div class="pc-hud__bar"><i></i></div>' +
      '<div class="pc-hud__py"></div>';
    hero.appendChild(box);
    hud.lv = box.querySelector(".pc-hud__lv b");
    hud.xp = box.querySelector(".pc-hud__xp b");
    hud.count = box.querySelector(".pc-hud__count");
    hud.bar = box.querySelector(".pc-hud__bar i");
    hud.py = box.querySelector(".pc-hud__py");

    var h1 = article.querySelector("h1");
    if (h1) h1.after(hero); else article.prepend(hero);
    return hero;
  }

  /* ---------- χάρτης ---------- */

  function buildMap(after) {
    var map = el("nav", "pc-map");
    map.setAttribute("aria-label", "Χάρτης κόσμων");
    worlds.forEach(function (wd, i) {
      var card = el("a", "pc-card");
      card.href = "#" + (wd.h2.id || "");
      var art = el("div", "pc-card__art");
      art.appendChild(portal(14, 19, 4));
      var icon = el("div", "pc-card__icon");
      icon.appendChild(sprite(SPRITES[wd.key] || SPRITES.star, 3));
      art.appendChild(icon);
      var marker = el("div", "pc-card__marker");
      marker.appendChild(sprite(SPRITES.snake, 2));
      art.appendChild(marker);
      card.appendChild(art);
      card.appendChild(el("div", "pc-card__num", "ΚΟΣΜΟΣ " + (i + 1)));
      card.appendChild(el("div", "pc-card__name", wd.name));
      card.appendChild(el("div", "pc-card__title", wd.title));
      var bar = el("div", "pc-card__bar");
      bar.appendChild(el("i"));
      card.appendChild(bar);
      card.appendChild(el("div", "pc-card__count"));
      card.addEventListener("click", function (e) {
        e.preventDefault();
        wd.banner.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      });
      wd.card = card;
      map.appendChild(card);
    });
    after.after(map);

    var reset = el("button", "pc-reset", "μηδένισε την πρόοδο");
    reset.addEventListener("click", function () {
      if (window.confirm("Να σβηστούν οι λυμένες ασκήσεις ΚΑΙ ο κώδικάς σου σε αυτή τη σελίδα;")) {
        window.pyex.reset();
      }
    });
    map.after(reset);
  }

  /* ---------- banner κάθε κόσμου ---------- */

  function buildBanners() {
    worlds.forEach(function (wd, i) {
      var b = el("div", "pc-banner");
      b.id = "kosmos-" + (i + 1);
      var t1 = el("div", "pc-banner__torch");
      t1.appendChild(sprite(SPRITES.torch, 3));
      var icon = el("div", "pc-banner__icon");
      icon.appendChild(sprite(SPRITES[wd.key] || SPRITES.star, 4));
      var text = el("div", "pc-banner__text");
      text.appendChild(el("div", "pc-banner__num", "ΚΟΣΜΟΣ " + (i + 1)));
      text.appendChild(el("div", "pc-banner__name", wd.name));
      var cnt = el("div", "pc-banner__count");
      var t2 = t1.cloneNode(true);
      b.appendChild(t1);
      b.appendChild(icon);
      b.appendChild(text);
      b.appendChild(cnt);
      b.appendChild(t2);
      wd.h2.before(b);
      wd.banner = b;
      wd.bannerCount = cnt;
    });
  }

  /* ---------- ενημέρωση ---------- */

  function update() {
    var done = count(widgets), all = widgets.length;
    hud.lv.textContent = Math.floor(done / PER_LEVEL) + 1;
    hud.xp.textContent = done * XP_PER;
    hud.count.innerHTML = '<span class="pc-glyph">★</span> ' + done + "/" + all;
    hud.bar.style.width = (all ? 100 * done / all : 0) + "%";

    var current = null;
    worlds.forEach(function (wd) {
      var d = count(wd.widgets), n = wd.widgets.length;
      var complete = n > 0 && d === n;
      wd.card.classList.toggle("is-started", d > 0);
      wd.card.classList.toggle("is-complete", complete);
      wd.card.classList.remove("is-current");
      wd.card.querySelector(".pc-card__bar i").style.width = (n ? 100 * d / n : 0) + "%";
      wd.card.querySelector(".pc-card__count").textContent = d + "/" + n;
      wd.banner.classList.toggle("is-complete", complete);
      wd.bannerCount.innerHTML = '<span class="pc-glyph">' + (complete ? "✔" : "★") + "</span> " + d + "/" + n;
      if (!complete && !current) current = wd;
    });
    (current || worlds[worlds.length - 1]).card.classList.add("is-current");

    floating.querySelector("b").textContent = done + "/" + all;
    floating.classList.toggle("is-complete", done === all);
    document.body.classList.toggle("pc-all-done", done === all);
  }

  /* ---------- εφέ ---------- */

  function burst(anchor) {
    if (reduceMotion || !anchor) return;
    var r = anchor.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (var i = 0; i < 12; i++) {
      var p = el("div", "pc-particle");
      p.appendChild(sprite(i % 3 ? SPRITES.sparkle : SPRITES.coin, i % 3 ? 2 : 3));
      var a = (i / 12) * 2 * Math.PI + Math.random() * 0.4;
      var dist = 50 + Math.random() * 50;
      p.style.left = x + "px";
      p.style.top = y + "px";
      p.style.setProperty("--dx", Math.cos(a) * dist + "px");
      p.style.setProperty("--dy", Math.sin(a) * dist - 30 + "px");
      document.body.appendChild(p);
      setTimeout(p.remove.bind(p), 1000);
    }
    var xp = el("div", "pc-xp-float", "+" + XP_PER + " XP");
    xp.style.left = x + "px";
    xp.style.top = y + "px";
    document.body.appendChild(xp);
    setTimeout(xp.remove.bind(xp), 1300);
  }

  var toastTimer;
  function toast(spriteRows, title, text, big) {
    var old = document.querySelector(".pc-toast");
    if (old) old.remove();
    var t = el("div", "pc-toast" + (big ? " pc-toast--big" : ""));
    t.setAttribute("role", "status");
    var art = el("div", "pc-toast__art");
    art.appendChild(sprite(spriteRows, big ? 6 : 4));
    t.appendChild(art);
    var body = el("div", "pc-toast__body");
    body.appendChild(el("div", "pc-toast__title", title));
    body.appendChild(el("div", "pc-toast__text", text));
    t.appendChild(body);
    t.addEventListener("click", function () { t.remove(); });
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add("is-leaving"); }, big ? 6000 : 3800);
    setTimeout(function () { t.remove(); }, big ? 6600 : 4400);
  }

  var floating;
  function buildFloating(target) {
    floating = el("a", "pc-floating");
    floating.href = "#";
    floating.title = "Πρόοδος — πάτα για τον χάρτη";
    floating.appendChild(sprite(SPRITES.snake, 2));
    floating.appendChild(el("b"));
    floating.addEventListener("click", function (e) {
      e.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    });
    document.body.appendChild(floating);
  }

  // οι αποστολές (admonitions) γίνονται χρυσές όταν λυθεί η άσκησή τους
  function markQuest(w) {
    var adm = w.box.closest(".admonition");
    if (adm) adm.classList.add("is-quest-done");
  }

  function swordIcon() {
    var s = sprite(SPRITES.sword, 1);
    s.querySelectorAll("rect").forEach(function (r) { r.setAttribute("fill", "#000"); });
    s.setAttribute("xmlns", SVGNS);
    var url = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(s.outerHTML) + "\")";
    document.body.style.setProperty("--md-admonition-icon--example", url);
  }

  /* ======================================================================
     Εκκίνηση
     ====================================================================== */

  var ready = false;

  function start(list) {
    if (ready) return;
    var article = document.querySelector(".md-content article");
    if (!article || !document.querySelector("h2[data-world]")) return;
    ready = true;
    widgets = list;
    document.body.classList.add("pc-portal");
    swordIcon();
    collectWorlds();
    var hero = buildHero(article);
    buildMap(hero);
    buildBanners();
    buildFloating(hero);
    widgets.forEach(function (w) { if (w.done) markQuest(w); });
    hud.py.textContent = window.pyex && window.pyex.python ? "Python: " + window.pyex.python : "";
    update();

    document.addEventListener("pyex:solved", function (e) {
      var w = e.detail.widget;
      if (!e.detail.fresh) return;
      var wasLevel = hud.lv.textContent;
      var wd = w.world;
      var wasComplete = wd && wd.card.classList.contains("is-complete");
      markQuest(w);
      update();
      burst(w.anchor);
      var all = count(widgets) === widgets.length;
      if (all) {
        toast(SPRITES.dragon, "Νίκησες τον δράκο! 🏆",
              "Έλυσες ΟΛΕΣ τις ασκήσεις. Είσαι έτοιμος/η για το φυλλάδιο.", true);
      } else if (wd && !wasComplete && wd.card.classList.contains("is-complete")) {
        toast(SPRITES.chest, "Κόσμος " + (wd.index + 1) + " ✔", "«" + wd.name + "»: όλες οι αποστολές έγιναν!");
      } else if (hud.lv.textContent !== wasLevel) {
        toast(SPRITES.star, "LEVEL UP! → LV " + hud.lv.textContent, "Συνέχισε έτσι!");
      }
    });
  }

  document.addEventListener("pyex:python", function (e) {
    if (hud.py) hud.py.textContent = "Python: " + e.detail.status;
  });
  document.addEventListener("pyex:ready", function (e) { start(e.detail.widgets); });
  if (window.pyex) start(window.pyex.widgets);
})();
