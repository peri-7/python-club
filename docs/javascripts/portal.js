/* Portal: οι σελίδες «Βήμα-βήμα» γίνονται παιχνίδι σε όλη την οθόνη.
 *
 * Όταν ανοίγει η σελίδα, κρύβεται το υπόλοιπο site (μενού, πλαϊνές στήλες) και
 * το περιεχόμενο του άρθρου μοιράζεται σε «οθόνες», μία τη φορά:
 *
 *   χάρτης (αρχική) → κόσμος → οθόνη θεωρίας → οθόνη άσκησης → … → χάρτης
 *
 * Οι κόσμοι δηλώνονται στο Markdown, πάνω στις επικεφαλίδες h2:
 *
 *     ## Μέρος 1: Οι επτά τελεστές { data-world="forest" data-name="Το Δάσος των Τελεστών" }
 *
 * Το data-world διαλέγει εικονίδιο (SPRITES) και χρώματα φόντου (THEMES):
 * forest, tower, chest, key, book, dragon, egg, hourglass, wings, sword, trophy,
 * cube, spike, arrow, flag.
 * Πώς χωρίζονται οι οθόνες μέσα σε έναν κόσμο (δες buildSlides):
 *   - κάθε ### ξεκινάει νέα οθόνη θεωρίας,
 *   - κάθε άσκηση (!!! example με ```exercise / ```quiz / ```game) είναι δική
 *     της οθόνη (φαρδύτερη αν έχει καμβά παιχνιδιού),
 *     μαζί με τις «??? Βοήθεια» που ακολουθούν,
 *   - ένα μικρό κομμάτι (επικεφαλίδα + μία παράγραφος/κουτάκι) πριν από μια
 *     άσκηση κολλάει πάνω της, αντί να γίνει μια σχεδόν άδεια οθόνη.
 * Ό,τι είναι πριν από τον πρώτο κόσμο ΔΕΝ εμφανίζεται στο παιχνίδι (μόνο στη
 * σελίδα χωρίς JavaScript).
 *
 * Κλείδωμα: αν η σελίδα έχει τεστάκια («??? checkpoint») ή κωδικούς προόδου
 * (data-code), καμία άσκηση δεν παραλείπεται. Το «Συνέχεια» μένει κλειδωμένο
 * ώσπου να λυθεί η άσκηση της οθόνης, και κάθε κόσμος ανοίγει μόνο όταν
 * τελειώσουν όλοι οι προηγούμενοι, ή με τεστάκι / κωδικό. Σελίδες χωρίς κανένα
 * από τα δύο κρατάνε το «Παράλειψη».
 *
 * Συνέχεια από την προηγούμενη φορά (η πρόοδος μένει μόνο στον browser), δύο τρόποι:
 *   - Τεστάκι: ένα «??? checkpoint» μέσα σε έναν κόσμο (σύντομα ```quiz) δεν
 *     γίνεται οθόνη του κόσμου. Όποιος πατήσει έναν κλειδωμένο κόσμο, παίρνει ΕΝΑ
 *     τεστάκι με τα checkpoint όλων των ατέλειωτων κόσμων πριν από αυτόν. Κάθε
 *     κομμάτι που λύνει, του δίνει εκείνον τον κόσμο ως λυμένο· όταν τα λύσει
 *     όλα, ο κόσμος που ήθελε ξεκλειδώνει.
 *   - Κωδικός προόδου: data-code="WING-41" στο h2 του κόσμου. Όποιος τελειώσει
 *     τον κόσμο, βλέπει τον κωδικό (στο εφέ και στον χάρτη). Όποιος τον γράψει
 *     στον χάρτη, παίρνει ως λυμένους όλους τους κόσμους ως και αυτόν, με τον
 *     ΑΡΧΙΚΟ κώδικα (τα χρώματα κλπ ξαναγίνονται τα default).
 *
 * Χωρίς JavaScript η σελίδα μένει μια κανονική, μεγάλη σελίδα.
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
    egg: [
      "....kkkk....",
      "...knnnnk...",
      "..knngnnnk..",
      "..knggnnnk..",
      ".knnnnnngnk.",
      ".knnnnnnggk.",
      ".kngnnnnnnk.",
      ".knggnnnnnk.",
      ".knnnnngnNk.",
      "..kNnnnggNk.",
      "...kNNNNk...",
      "....kkkk....",
    ],
    hourglass: [
      "BBBBBBBBBB",
      ".k......k.",
      ".kyyyyyyk.",
      "..kyyyyk..",
      "...kyyk...",
      "....kk....",
      "...k.yk...",
      "..k..y.k..",
      ".k..yyy.k.",
      ".kyyyyyyk.",
      "BBBBBBBBBB",
    ],
    wings: [
      "...kk......nn...",
      "..kppk....kkkk..",
      "..kpppk..kggggk.",
      "...kpppkkgggwkgk",
      "....kpppkgggwwgk",
      "....kppkgggggggk",
      "...kggggggggGGk.",
      "k.kggggggggggk..",
      "kgkggyyyyyggk...",
      ".kggyyyyyygk....",
      "..kkyyyyyyk.....",
      "...kGk..kGk.....",
      "...kk...kk......",
    ],
    trophy: [
      ".yyyyyyyy.",
      "oyyyyyyyyo",
      "o.yysyyy.o",
      "o.yyyyyy.o",
      ".oyyyyyyo.",
      "..oyyyyo..",
      "....yy....",
      "....yy....",
      "...yyyy...",
      "..BBBBBB..",
      "..BBBBBB..",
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
    cube: [
      "kkkkkkkkkkkk",
      "khhhhhhhhhok",
      "khyyyyyyyyok",
      "khykkyykkyok",
      "khykwyykwyok",
      "khyyyyyyyyok",
      "khyyyyyyyyok",
      "khykyyyykyok",
      "khyykkkkyyok",
      "khyyyyyyyyok",
      "kooooooooook",
      "kkkkkkkkkkkk",
    ],
    spike: [
      ".....kk.....",
      ".....kk.....",
      "....kwtk....",
      "....kwtk....",
      "...kwttTk...",
      "...kwttTk...",
      "..kwtttTTk..",
      "..kwtttTTk..",
      ".kwttttTTTk.",
      "kkkkkkkkkkkk",
    ],
    arrow: [
      "....kk....",
      "...kcck...",
      "..kcccck..",
      ".kccccCck.",
      "kcccccCCck",
      "kkkkccCkkk",
      "...kcCk...",
      "...kcCk...",
      "...kcCk...",
      "...kkkk...",
    ],
    flag: [
      "Bkkkkkkkkkkk",
      "Bkwwkkwwkkwk",
      "Bkwwkkwwkkwk",
      "Bkkkwwkkwwkk",
      "Bkkkwwkkwwkk",
      "Bkwwkkwwkkwk",
      "Bkkkkkkkkkkk",
      "B...........",
      "B...........",
      "B...........",
      "B...........",
      "BB..........",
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
     Χρώματα φόντου ανά κόσμο: ουρανός (3 χρώματα) + λόφοι (2)
     ====================================================================== */

  var THEMES = {
    map:    ["#0B1026", "#1E2A5E", "#43307A", "#2A2F63", "#161B3D"],
    forest: ["#06141A", "#123B2A", "#2E6B45", "#1B4A2C", "#0C2716"],
    tower:  ["#140B2B", "#3B2470", "#7A4FA3", "#2A1F4F", "#160F2E"],
    chest:  ["#140D07", "#3A2614", "#7A5230", "#2B1D12", "#140C06"],
    key:    ["#06152A", "#123E70", "#2E6FC4", "#0E2D52", "#06172B"],
    book:   ["#1A1002", "#55380C", "#A8701F", "#3D2808", "#1C1203"],
    dragon: ["#160303", "#5A0B0B", "#B8401A", "#3A0A0A", "#1A0303"],
    egg:       ["#1B0E2E", "#5B2A6E", "#D9707E", "#3A1E4F", "#1F1030"],
    hourglass: ["#041A1C", "#0E4A4E", "#2B8C8A", "#0B3436", "#041C1E"],
    wings:     ["#0A2A52", "#2C6EB5", "#8CC8F0", "#2F7A4A", "#1B4D2E"],
    sword:     ["#0D1117", "#2A3445", "#58657E", "#1E2532", "#0E1218"],
    trophy:    ["#1A1002", "#5C3D07", "#C9952A", "#3D2808", "#1C1203"],
    cube:      ["#0A0620", "#2A0F5C", "#7A2FB8", "#3A1670", "#1A0A3A"],
    arrow:     ["#03141F", "#0B3A5C", "#1F8FB8", "#0C4A66", "#052433"],
    spike:     ["#12060A", "#3D0F1E", "#8A2440", "#2A0B16", "#14050B"],
    flag:      ["#04140A", "#0E3D22", "#2F8A4E", "#145C2E", "#082E16"],
  };

  var SAY = {
    map: "Διάλεξε κόσμο! Αν είναι η πρώτη σου φορά, ξεκίνα από τον Κόσμο 1.",
    mapLocked: "Ξεκίνα από τον Κόσμο 1! Κάθε κόσμος ανοίγει όταν τελειώσεις τον προηγούμενο, ή με ένα γρήγορο τεστάκι.",
    mapCodes: "Ξεκίνα από τον Κόσμο 1! Κάθε κόσμος ανοίγει όταν τελειώσεις τον προηγούμενο, ή με τον κωδικό προόδου.",
    locked: "Λύσε πρώτα την άσκηση για να προχωρήσεις. Κόλλησες; Άνοιξε τη Βοήθεια.",
    theory: [
      "Διάβασε με την ησυχία σου και πάτα «Συνέχεια».",
      "Δοκίμασε το παράδειγμα στο μυαλό σου πριν προχωρήσεις!",
      "Λίγη θεωρία και μετά μάχη!",
      "Κράτα το αυτό, θα το χρειαστείς αμέσως μετά.",
    ],
    code: "Η σειρά σου! Γράψε στο κουτί και πάτα ▶ Τρέξε & έλεγξε.",
    game: "Γράψε στο κουτί, πάτα ▶ Τρέξε & έλεγξε και δες το παιχνίδι σου δεξιά!",
    play: "Παιδική χαρά! Άλλαξε ό,τι θέλεις και πάτα ▶ Τρέξε. Εδώ δεν υπάρχει λάθος.",
    quiz: "Σκέψου τι θα τυπώσει, γράψε την απάντηση και πάτα Enter.",
    solved: ["Μπράβο! Πάτα «Συνέχεια ▶».", "Τέλεια! Πάμε παρακάτω!", "Ουάου! +10 XP!", "Έτσι μπράβο! Συνέχεια!"],
    wrong: ["Σχεδόν! Διάβασε το μήνυμα κάτω από τον κώδικα.", "Δεν πειράζει! Ξαναδοκίμασε.",
            "Κόλλησες; Άνοιξε τη Βοήθεια από κάτω.", "Τα λάθη είναι μέρος της μάθησης!"],
    end: "Τέλος του κόσμου! Πάτα «Συνέχεια» για τον χάρτη.",
  };

  /* ======================================================================
     Κατάσταση
     ====================================================================== */

  var KEY = "pc-game:" + location.pathname;
  var worlds = [];       // {key, name, title, slides:[], widgets:[], card}
  var widgets = [];
  var tests = [];        // οι ασκήσεις των τεστ (δεν μετράνε στο σύνολο)
  var locked = false;    // καμία παράλειψη (η σελίδα έχει τεστάκια ή κωδικούς)
  var hasTests = false;  // ξεκλείδωμα με τεστάκι (αλλιώς μόνο με κωδικό)
  var testView;          // η οθόνη του τεστακιού: {el, widgets, target, need}
  var game, screen, mapView, slideHost, ui = {};
  var pos = null;        // null = χάρτης, αλλιώς {w, s} ή {w, test: true}
  var memory = load();   // {last: {w,s}, at: {w: s}}

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { at: {} }; } catch (e) { return { at: {} }; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* ιδιωτική περιήγηση */ }
  }

  function count(list) {
    return list.filter(function (w) { return w.done; }).length;
  }
  function pick(list, n) { return list[Math.abs(n) % list.length]; }

  /* ======================================================================
     Χωρισμός του άρθρου σε οθόνες
     ====================================================================== */

  function isExercise(n) {
    return n.classList && n.classList.contains("admonition") && n.querySelector(".pyex, .pyquiz");
  }
  function isHeading(n) { return /^H[1-6]$/.test(n.tagName); }
  function content(buf) { return buf.filter(function (n) { return !isHeading(n); }).length; }

  function buildSlides(article) {
    var intro = [];
    var cur = null, buf = [], last = null;

    function slide(type, nodes) {
      var el = document.createElement("div");
      el.className = "pc-slide md-typeset pc-off pc-slide--" + type;
      nodes.forEach(function (n) { el.appendChild(n); });
      // κώδικας + καμβάς δίπλα-δίπλα: χρειάζονται φαρδύτερη κάρτα
      if (el.querySelector(".pyplay")) el.classList.add("pc-slide--wide");
      var sl = { type: type, el: el, world: cur, index: cur.slides.length };
      cur.slides.push(sl);
      last = sl;
      return sl;
    }
    function flush() {
      if (buf.length) slide("theory", buf);
      buf = [];
    }

    Array.prototype.slice.call(article.children).forEach(function (n) {
      if (n.tagName === "H1") return;
      if (n.matches("h2[data-world]")) {
        if (cur) flush();
        cur = {
          key: n.dataset.world, index: worlds.length,
          name: n.dataset.name || n.textContent,
          code: n.dataset.code || "",
          title: n.textContent.replace(/^.*?:\s*/, ""),
          slides: [], widgets: [],
        };
        worlds.push(cur);
        last = null;
        buf = [n];
        return;
      }
      if (!cur) { intro.push(n); return; }
      if (n.classList && n.classList.contains("checkpoint")) {
        cur.test = testSlide(n, cur);
        return;
      }
      if (isHeading(n)) {
        // η σύντομη εισαγωγή ενός κόσμου (h2 + μία παράγραφος) πάει με το 1ο βήμα
        var shortIntro = buf.length && buf[0].tagName === "H2" && content(buf) <= 1;
        if (content(buf) && !shortIntro) flush();
        buf.push(n);
        return;
      }
      if (isExercise(n)) {
        var pre = buf;
        if (content(buf) > 1) { flush(); pre = []; }
        buf = [];
        slide("exercise", pre.concat([n]));
        return;
      }
      // «??? Βοήθεια» / «??? Ψάξε μόνος σου» αμέσως μετά από μια οθόνη: πάνε μαζί της
      if (n.tagName === "DETAILS" && !buf.length && last) {
        last.el.appendChild(n);
        return;
      }
      buf.push(n);
    });
    if (cur) flush();

    worlds.forEach(function (wd) {
      wd.slides.forEach(function (sl) {
        sl.widgets = widgets.filter(function (w) { return sl.el.contains(w.box); });
        sl.widgets.forEach(function (w) { w.world = wd; w.slide = sl; });
        wd.widgets = wd.widgets.concat(sl.widgets);
      });
      if (wd.test) {
        wd.test.widgets = tests.filter(function (w) { return wd.test.el.contains(w.box); });
        wd.test.widgets.forEach(function (w) { w.world = wd; w.slide = wd.test; });
        if (!wd.test.widgets.length) wd.test = null;
      }
    });
    return intro;
  }

  // Το «??? checkpoint» ενός κόσμου γίνεται ένα κομμάτι του τεστακιού (openTest)
  function testSlide(details, wd) {
    var part = el("div", "pc-testpart");
    part.appendChild(el("h3", null, "Κόσμος " + (wd.index + 1) + " · " + wd.name));
    Array.prototype.slice.call(details.childNodes).forEach(function (c) {
      if (c.tagName !== "SUMMARY") part.appendChild(c);
    });
    details.remove();
    return { el: part, world: wd, widgets: [] };
  }

  /* ======================================================================
     Σκηνικό: ουρανός, αστέρια, φεγγάρι, λόφοι, κάρβουνα (μόνο στον δράκο)
     ====================================================================== */

  function buildBackground() {
    var bg = el("div", "pc-bg");
    var rand = rng(11);
    for (var i = 0; i < 48; i++) {
      var star = el("span", "pc-star" + (rand() < 0.25 ? " pc-star--big" : ""));
      star.style.left = (rand() * 100).toFixed(1) + "%";
      star.style.top = (rand() * 55).toFixed(1) + "%";
      star.style.animationDelay = (-rand() * 4).toFixed(2) + "s";
      bg.appendChild(star);
    }
    for (var j = 0; j < 18; j++) {
      var ember = el("span", "pc-ember");
      ember.style.left = (rand() * 100).toFixed(1) + "%";
      ember.style.animationDelay = (-rand() * 6).toFixed(2) + "s";
      ember.style.animationDuration = (4 + rand() * 4).toFixed(2) + "s";
      bg.appendChild(ember);
    }
    var moon = el("div", "pc-bg__moon");
    moon.appendChild(sprite([
      "...nnnn...", "..nnnnnn..", ".nnNnnnnn.", "nnnnnnNnnn", "nnNNnnnnnn",
      "nnNNnnnNnn", "nnnnnnnnnn", ".nnnnNnnn.", "..nnnnnn..", "...nnnn...",
    ], 5));
    bg.appendChild(moon);
    bg.appendChild(hills(200, 40));
    return bg;
  }

  function theme(key) {
    var t = THEMES[key] || THEMES.map;
    ["--sky1", "--sky2", "--sky3", "--hill0", "--hill1"].forEach(function (v, i) {
      game.style.setProperty(v, t[i]);
    });
    game.dataset.theme = key;
  }

  /* ======================================================================
     Ο χάρτης (αρχική οθόνη)
     ====================================================================== */

  function buildMap(title) {
    var view = el("div", "pc-mapview");
    view.appendChild(el("h1", "pc-mapview__title", title));
    var dragon = worlds.some(function (wd) { return wd.key === "dragon"; }) || /δρακ/i.test(title);
    view.appendChild(el("p", "pc-mapview__sub", "Η αποστολή σου: " + widgets.length +
      " ασκήσεις, " + worlds.length + " κόσμοι" + (dragon ? ", ένας δράκος." : ".")));

    var stage = el("div", "pc-stage");
    var torch = el("div", "pc-stage__torch");
    torch.appendChild(sprite(SPRITES.torch, 4));
    var gate = el("div", "pc-stage__portal");
    gate.appendChild(portal(16, 24, 5));
    var snake = el("div", "pc-stage__snake");
    snake.appendChild(sprite(SPRITES.snake, 4));
    stage.appendChild(torch);
    stage.appendChild(gate);
    stage.appendChild(snake);
    stage.appendChild(torch.cloneNode(true));
    view.appendChild(stage);

    var go = el("button", "pc-btn pc-btn--big pc-mapview__go");
    go.addEventListener("click", function () {
      var l = memory.last;
      if (l && worlds[l.w]) open(l.w, l.s); else open(firstOpenWorld(), null);
    });
    ui.go = go;
    view.appendChild(go);

    var grid = el("div", "pc-worlds");
    worlds.forEach(function (wd, i) {
      var card = el("button", "pc-card");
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
      card.appendChild(el("div", "pc-card__lock", "🔒"));
      card.addEventListener("click", function () { open(i, null); });
      wd.card = card;
      var cell = el("div", "pc-cell");
      cell.appendChild(card);
      if (hasTests) {  // και στον 1ο (πάντα κρυφό), για να έχουν όλες οι κάρτες ίδιο ύψος
        var quick = el("button", "pc-btn pc-cell__test", "⚡ Ξεκλείδωσε με τεστάκι");
        quick.title = "Λίγες γρήγορες ερωτήσεις για τους κόσμους που παραλείπεις";
        quick.addEventListener("click", function () { openTest(i); });
        wd.testBtn = quick;
        cell.appendChild(quick);
      }
      grid.appendChild(cell);
    });
    view.appendChild(grid);

    if (worlds.some(function (wd) { return wd.code; })) view.appendChild(buildCodeBox());

    var links = el("div", "pc-links");
    var carry = el("button", "pc-btn pc-links__save", "💾 Πάρε την πρόοδό σου σε άλλον υπολογιστή");
    carry.addEventListener("click", progressDialog);
    links.appendChild(carry);
    view.appendChild(links);

    var reset = el("button", "pc-link", "μηδένισε την πρόοδο");
    reset.addEventListener("click", function () {
      if (window.confirm("Να σβηστούν οι λυμένες ασκήσεις ΚΑΙ ο κώδικάς σου σε αυτή τη σελίδα;")) {
        try { localStorage.removeItem(KEY); } catch (e) { /* */ }
        window.pyex.reset();
      }
    });
    view.appendChild(reset);
    return view;
  }

  function firstOpenWorld() {
    for (var i = 0; i < worlds.length; i++) {
      if (count(worlds[i].widgets) < worlds[i].widgets.length) return i;
    }
    return 0;
  }

  /* ======================================================================
     Το «κέλυφος» του παιχνιδιού: πάνω μπάρα, οθόνη, κάτω μπάρα, ήρωας
     ====================================================================== */

  function buildShell(exitHref) {
    game = el("div", "pc-game");
    game.appendChild(buildBackground());

    var top = el("header", "pc-top");
    var home = el("button", "pc-btn pc-top__home", "⌂ Χάρτης");
    home.title = "Πίσω στον χάρτη (Esc)";
    home.addEventListener("click", showMap);
    var where = el("div", "pc-top__where");
    ui.whereIcon = el("div", "pc-top__icon");
    ui.whereText = el("div", "pc-top__text");
    ui.whereNum = el("div", "pc-top__num");
    ui.whereName = el("div", "pc-top__name");
    ui.whereText.appendChild(ui.whereNum);
    ui.whereText.appendChild(ui.whereName);
    where.appendChild(ui.whereIcon);
    where.appendChild(ui.whereText);
    ui.segs = el("div", "pc-segs");
    var stats = el("div", "pc-stats");
    stats.innerHTML = '<span class="pc-stats__lv">LV <b></b></span>' +
                      '<span class="pc-stats__xp"><b></b> XP</span>' +
                      '<span class="pc-stats__count"></span>' +
                      '<span class="pc-stats__py" title="Python">●</span>';
    ui.lv = stats.querySelector(".pc-stats__lv b");
    ui.xp = stats.querySelector(".pc-stats__xp b");
    ui.count = stats.querySelector(".pc-stats__count");
    ui.py = stats.querySelector(".pc-stats__py");
    var exit = el("a", "pc-btn pc-top__exit", "✕");
    exit.href = exitHref;
    exit.title = "Έξοδος από το παιχνίδι";
    top.appendChild(home);
    top.appendChild(where);
    top.appendChild(ui.segs);
    top.appendChild(stats);
    top.appendChild(exit);
    ui.home = home;
    game.appendChild(top);

    screen = el("main", "pc-screen");
    slideHost = el("div", "pc-slides");
    screen.appendChild(slideHost);
    game.appendChild(screen);

    var bottom = el("footer", "pc-bottom");
    ui.back = el("button", "pc-btn pc-bottom__back", "◀ Πίσω");
    ui.back.addEventListener("click", back);
    ui.next = el("button", "pc-btn pc-bottom__next");
    ui.next.addEventListener("click", next);
    // ο ήρωας κάθεται στην κάτω μπάρα και μιλάει: έτσι δεν σκεπάζει ποτέ την άσκηση
    var buddy = el("div", "pc-buddy");
    buddy.appendChild(sprite(SPRITES.snake, 3));
    ui.bubble = el("div", "pc-buddy__bubble");
    ui.bubble.setAttribute("aria-live", "polite");
    buddy.appendChild(ui.bubble);
    bottom.appendChild(ui.back);
    bottom.appendChild(buddy);
    bottom.appendChild(ui.next);
    game.appendChild(bottom);

    document.body.appendChild(game);
  }

  var sayTimer;
  function say(text) {
    clearInterval(sayTimer);
    if (reduceMotion) { ui.bubble.textContent = text; return; }
    var i = 0;
    ui.bubble.textContent = "";
    sayTimer = setInterval(function () {
      i += 2;
      ui.bubble.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(sayTimer);
    }, 25);
  }

  /* ======================================================================
     Πλοήγηση
     ====================================================================== */

  function current() {
    if (!pos) return null;
    return pos.test ? testView : worlds[pos.w].slides[pos.s];
  }

  // κρύβει την προηγούμενη οθόνη και δείχνει τη sl (του κόσμου wd)
  function enter(wd, sl, dir, label) {
    var old = current();
    if (old) old.el.classList.add("pc-off");
    mapView.classList.add("pc-off");
    game.classList.remove("is-map");
    sl.el.classList.remove("pc-off", "pc-enter", "pc-enter--back");
    if (!reduceMotion) {
      void sl.el.offsetWidth;  // ξαναξεκινάει το animation
      sl.el.classList.add(dir === -1 ? "pc-enter--back" : "pc-enter");
    }
    theme(wd.key);
    screen.scrollTop = 0;
    ui.whereIcon.innerHTML = "";
    ui.whereIcon.appendChild(sprite(SPRITES[wd.key] || SPRITES.star, 2));
    ui.whereNum.textContent = "ΚΟΣΜΟΣ " + (wd.index + 1) + (label || "");
    ui.whereName.textContent = wd.name;
  }

  function showMap() {
    var sl = current();
    if (sl) sl.el.classList.add("pc-off");
    pos = null;
    game.classList.add("is-map");
    mapView.classList.remove("pc-off");
    theme("map");
    screen.scrollTop = 0;
    say(!locked ? SAY.map : hasTests ? SAY.mapLocked : SAY.mapCodes);
    update();
  }

  // s === null: συνέχισε από εκεί που έμεινε σε αυτόν τον κόσμο
  function open(w, s, dir) {
    if (!unlocked(w)) { openTest(w); return; }
    if (s == null) s = memory.at[w] || 0;
    var wd = worlds[w];
    s = Math.max(0, Math.min(s, wd.slides.length - 1, frontier(wd)));
    var sl = wd.slides[s];
    enter(wd, sl, dir);
    pos = { w: w, s: s };
    memory.last = pos;
    memory.at[w] = s;
    save();

    // τα παιχνίδια φέρνουν τον κώδικα του μαθητή από το προηγούμενο βήμα (pyex.js)
    sl.el.querySelectorAll(".pyplay").forEach(function (b) { if (b.pyexPrepare) b.pyexPrepare(); });
    buildSegments(wd);

    var unsolved = sl.widgets.filter(function (x) { return !x.done; })[0];
    if (unsolved) {
      say(SAY[unsolved.kind] || SAY.code);
      // ο κέρσορας μπαίνει κατευθείαν στο κουτί: γράφουν χωρίς να κάνουν κλικ
      setTimeout(function () { unsolved.input.focus({ preventScroll: true }); }, 50);
    } else if (sl.widgets.length) {
      say(pick(SAY.solved, s));
    } else if (sl.el.querySelector(".pyplay")) {
      say(SAY.play);
    } else if (s === wd.slides.length - 1) {
      say(SAY.end);
    } else {
      say(pick(SAY.theory, s));
    }
    update();
  }

  function complete(wd) {
    return count(wd.widgets) === wd.widgets.length;
  }

  // ανοιχτός κόσμος: χωρίς κλείδωμα πάντα· αλλιώς όταν έχουν τελειώσει οι προηγούμενοι
  function unlocked(w) {
    return !locked || worlds.slice(0, w).every(complete);
  }

  // ως πού μπορεί να πάει μέσα σε έναν κόσμο: ως την πρώτη οθόνη με άλυτη άσκηση
  function frontier(wd) {
    if (!locked) return wd.slides.length - 1;
    for (var i = 0; i < wd.slides.length; i++) {
      if (wd.slides[i].widgets.some(function (w) { return !w.done; })) return i;
    }
    return wd.slides.length - 1;
  }

  // οι κόσμοι που πρέπει να «περάσει» με τεστάκι για να ανοίξει ο target
  function needFor(target) {
    return worlds.slice(0, target).filter(function (wd) { return !complete(wd); });
  }

  // Το τεστάκι για να ξεκλειδώσει ο κόσμος target: ένα κομμάτι για κάθε
  // ατέλειωτο κόσμο πριν από αυτόν. Δεν αλλάζει το «Συνέχισε» ώσπου να περάσει.
  function openTest(target) {
    var need = needFor(target);
    if (!need.length) { open(target, null); return; }
    var missing = need.filter(function (wd) { return !wd.test; })[0];
    if (missing) {
      var input = document.getElementById("pc-code-input");
      say("🔒 Ο Κόσμος " + (target + 1) + " είναι κλειδωμένος. Τελείωσε πρώτα τον Κόσμο " +
          (missing.index + 1) + (input ? ", ή γράψε τον κωδικό προόδου πιο κάτω." : "."));
      if (input) {
        input.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
        setTimeout(function () { input.focus({ preventScroll: true }); }, 300);
      }
      return;
    }
    var v = testView;
    while (v.el.firstChild) v.el.removeChild(v.el.firstChild);
    v.el.appendChild(el("h2", null, "🔒 Ξεκλείδωσε τον Κόσμο " + (target + 1)));
    v.el.appendChild(el("p", null, "Ένα γρήγορο τεστάκι για " +
      (need.length === 1 ? "τον κόσμο που παραλείπεις" : "τους κόσμους που παραλείπεις") +
      ": γράψε την απάντηση και πάτα Enter."));
    v.widgets = [];
    need.forEach(function (wd) {
      v.el.appendChild(wd.test.el);
      v.widgets = v.widgets.concat(wd.test.widgets);
    });
    v.target = target;
    enter(worlds[target], v, 1, " · ΤΕΣΤΑΚΙ");
    pos = { w: target, test: true };
    ui.segs.innerHTML = "";
    v.widgets.forEach(function (x) {
      x.seg = el("span", "pc-seg pc-seg--exercise");
      ui.segs.appendChild(x.seg);
    });
    // κομμάτια που τα είχε λύσει από πριν (π.χ. μετά μπήκαν νέες ασκήσεις)
    need.forEach(function (wd) { if (passed(wd)) passWorld(wd); });
    if (!needFor(target).length) {
      unlock(target);
    } else {
      say("Λύσε τα και ο Κόσμος " + (target + 1) + " ανοίγει! Αν δεν θυμάσαι, γύρνα στον χάρτη (◀ Πίσω).");
      var first = v.widgets.filter(function (x) { return !x.done; })[0];
      setTimeout(function () { first.input.focus({ preventScroll: true }); }, 50);
    }
    update();
  }

  function passed(wd) {
    return wd.test && wd.test.widgets.every(function (w) { return w.done; });
  }

  // όλες οι ασκήσεις του κόσμου → λυμένες. true αν άλλαξε κάτι.
  function grant(wd) {
    var changed = false;
    wd.widgets.forEach(function (w) {
      if (!w.done) {
        if (w.resetCode) w.resetCode();  // ο αρχικός κώδικας, όχι μισογραμμένος
        window.pyex.complete(w);
        changed = true;
      }
      markQuest(w);
    });
    return changed;
  }

  // πέρασε το κομμάτι ενός κόσμου: ο κόσμος είναι λυμένος
  function passWorld(wd) {
    if (!grant(wd)) return false;
    memory.at[wd.index] = 0;
    save();
    return true;
  }

  // πέρασε όλο το τεστάκι: ο target ανοίγει και το «Συνέχισε» πάει εκεί
  function unlock(target) {
    memory.last = { w: target, s: memory.at[target] || 0 };
    save();
    say("Ο Κόσμος " + (target + 1) + " ξεκλείδωσε! Πάτα «Κόσμος " + (target + 1) + " ▶».");
  }

  function next() {
    if (!pos) return;
    if (pos.test) {
      if (!needFor(pos.w).length) open(pos.w, null, 1);
      return;
    }
    var wd = worlds[pos.w];
    // κλείδωμα: δεν προχωράμε με άλυτη άσκηση
    if (locked && current().widgets.some(function (w) { return !w.done; })) {
      say(SAY.locked);
      return;
    }
    if (pos.s < wd.slides.length - 1) open(pos.w, pos.s + 1, 1);
    else {
      memory.at[pos.w] = 0;
      memory.last = pos.w + 1 < worlds.length ? { w: pos.w + 1, s: memory.at[pos.w + 1] || 0 } : null;
      save();
      showMap();
    }
  }

  function back() {
    if (!pos) return;
    if (pos.test) showMap();
    else if (pos.s > 0) open(pos.w, pos.s - 1, -1);
    else showMap();
  }

  function buildSegments(wd) {
    ui.segs.innerHTML = "";
    wd.slides.forEach(function (sl, i) {
      var seg = el("button", "pc-seg pc-seg--" + sl.type);
      seg.title = sl.type === "exercise" ? "Άσκηση" : "Θεωρία";
      seg.addEventListener("click", function () { open(wd.index, i, i < pos.s ? -1 : 1); });
      sl.seg = seg;
      ui.segs.appendChild(seg);
    });
  }

  /* ======================================================================
     Ενημέρωση ενδείξεων
     ====================================================================== */

  function update() {
    var done = count(widgets), all = widgets.length;
    ui.lv.textContent = Math.floor(done / PER_LEVEL) + 1;
    ui.xp.textContent = done * XP_PER;
    ui.count.innerHTML = '<span class="pc-glyph">★</span> ' + done + "/" + all;
    game.classList.toggle("is-all-done", done === all);

    var cur = firstOpenWorld();
    worlds.forEach(function (wd, i) {
      var d = count(wd.widgets), n = wd.widgets.length;
      wd.card.classList.toggle("is-started", d > 0);
      wd.card.classList.toggle("is-complete", n > 0 && d === n);
      wd.card.classList.toggle("is-current", i === cur && done < all);
      wd.card.querySelector(".pc-card__bar i").style.width = (n ? 100 * d / n : 0) + "%";
      wd.card.querySelector(".pc-card__count").textContent = d + "/" + n;
      var closed = !unlocked(i);
      wd.card.classList.toggle("is-locked", closed);
      // κρυφό (όχι display: none), ώστε οι κάρτες της ίδιας σειράς να μένουν ίσες
      if (wd.testBtn) wd.testBtn.style.visibility = closed ? "" : "hidden";
    });
    var l = memory.last;
    ui.go.textContent = l && worlds[l.w] ? "▶ Συνέχισε: Κόσμος " + (l.w + 1) : "▶ Ξεκίνα την περιπέτεια";
    showMyCode();

    if (!pos) return;
    var wd = worlds[pos.w], sl = current();
    if (pos.test) {
      var ok = !needFor(pos.w).length;
      sl.widgets.forEach(function (x) { x.seg.classList.toggle("is-done", x.done); });
      ui.next.textContent = ok ? "Κόσμος " + (pos.w + 1) + " ▶" : "🔒 Λύσε το τεστάκι";
      ui.next.disabled = !ok;
      ui.next.classList.toggle("is-skip", false);
      ui.next.classList.toggle("is-ready", ok);
      return;
    }
    var edge = frontier(wd);
    wd.slides.forEach(function (x, i) {
      x.seg.classList.toggle("is-done", x.widgets.length > 0 && x.widgets.every(function (w) { return w.done; }));
      x.seg.classList.toggle("is-seen", i < pos.s);
      x.seg.classList.toggle("is-here", i === pos.s);
      x.seg.classList.toggle("is-locked", i > edge);
    });
    var pending = sl.widgets.some(function (w) { return !w.done; });
    var lastSlide = pos.s === wd.slides.length - 1;
    ui.next.textContent = pending ? (locked ? "🔒 Λύσε την άσκηση" : "Παράλειψη ▶") :
      lastSlide ? "Στον χάρτη ▶" : "Συνέχεια ▶";
    ui.next.disabled = locked && pending;
    ui.next.classList.toggle("is-skip", pending && !locked);
    ui.next.classList.toggle("is-ready", !pending && sl.widgets.length > 0);
  }

  /* ======================================================================
     Εφέ
     ====================================================================== */

  function burst(anchor, noXp) {
    if (reduceMotion || !anchor) return;
    var r = anchor.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (var i = 0; i < 14; i++) {
      var p = el("div", "pc-particle");
      p.appendChild(sprite(i % 3 ? SPRITES.sparkle : SPRITES.coin, i % 3 ? 2 : 3));
      var a = (i / 14) * 2 * Math.PI + Math.random() * 0.4;
      var dist = 60 + Math.random() * 60;
      p.style.left = x + "px";
      p.style.top = y + "px";
      p.style.setProperty("--dx", Math.cos(a) * dist + "px");
      p.style.setProperty("--dy", Math.sin(a) * dist - 30 + "px");
      document.body.appendChild(p);
      setTimeout(p.remove.bind(p), 1000);
    }
    if (noXp) return;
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
     Μεταφορά προόδου σε άλλον υπολογιστή. Η πρόοδος μένει στο localStorage
     ΑΥΤΟΥ του browser. Εδώ τη «συσκευάζουμε» σε έναν κωδικό (κείμενο):
       PYCLUB1.<base64 από συμπιεσμένο JSON>
     που τον παίρνουν μαζί τους ως αρχείο ή με αντιγραφή-επικόλληση.
     ====================================================================== */

  var PACK = "PYCLUB1.", PLAIN = "PYCLUB0.";

  function toB64(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }
  function fromB64(text) {
    return Uint8Array.from(atob(text), function (c) { return c.charCodeAt(0); });
  }
  function squeeze(bytes, how) {
    var stream = new Blob([bytes]).stream().pipeThrough(
      how === "pack" ? new CompressionStream("deflate-raw") : new DecompressionStream("deflate-raw"));
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  function exportCode() {
    var json = JSON.stringify({
      v: 1, page: location.pathname, title: document.title,
      data: window.pyex.snapshot(), game: memory,
    });
    var bytes = new TextEncoder().encode(json);
    if (!window.CompressionStream) return Promise.resolve(PLAIN + toB64(bytes));
    return squeeze(bytes, "pack").then(function (z) { return PACK + toB64(z); });
  }

  function importCode(text) {
    text = text.replace(/\s+/g, "");
    var packed = text.indexOf(PACK) === 0;
    if (!packed && text.indexOf(PLAIN) !== 0) return Promise.reject(new Error("bad"));
    var bytes = fromB64(text.slice(PACK.length));
    return (packed ? squeeze(bytes, "unpack") : Promise.resolve(bytes)).then(function (b) {
      return JSON.parse(new TextDecoder().decode(b));
    });
  }

  function progressDialog() {
    var old = document.querySelector(".pc-dialog");
    if (old) old.remove();
    var d = el("dialog", "pc-dialog md-typeset");
    d.innerHTML =
      '<h2>Η πρόοδός σου</h2>' +
      '<p>Η πρόοδος (λυμένες ασκήσεις και ο κώδικάς σου) μένει <b>μόνο σε αυτόν τον ' +
      'browser</b>. Για να συνεχίσεις σε άλλον υπολογιστή:</p>' +
      '<h3>1. Εδώ: πάρ\' την μαζί σου</h3>' +
      '<div class="pc-dialog__row">' +
      '<button class="md-button md-button--primary" data-act="file">⬇ Κατέβασε αρχείο</button>' +
      '<button class="md-button" data-act="copy">📋 Αντίγραψε κωδικό</button></div>' +
      '<p class="pc-dialog__small">Στείλε το αρχείο (ή τον κωδικό) στον εαυτό σου με ' +
      'email, ή βάλ\' το σε ένα USB.</p>' +
      '<h3>2. Στον άλλον υπολογιστή: φέρ\' την εδώ</h3>' +
      '<div class="pc-dialog__row">' +
      '<label class="md-button md-button--primary">📂 Άνοιξε αρχείο' +
      '<input type="file" accept=".txt,text/plain" hidden></label></div>' +
      '<textarea rows="3" placeholder="…ή επικόλλησε εδώ τον κωδικό (ξεκινάει με PYCLUB)"></textarea>' +
      '<div class="pc-dialog__row"><button class="md-button" data-act="load">Φόρτωσε τον κωδικό</button></div>' +
      '<p class="pc-dialog__msg" role="status"></p>' +
      '<button class="pc-dialog__close" data-act="close" title="Κλείσιμο">✕</button>';
    document.body.appendChild(d);
    var msg = d.querySelector(".pc-dialog__msg");
    var box = d.querySelector("textarea");
    function tell(text, ok) {
      msg.textContent = text;
      msg.className = "pc-dialog__msg " + (ok ? "is-ok" : "is-bad");
    }

    function load(text) {
      importCode(text).then(function (obj) {
        if (obj.page !== location.pathname) {
          tell("Αυτός ο κωδικός είναι για άλλη σελίδα: «" + obj.title + "». Άνοιξε εκείνη τη σελίδα και φόρτωσέ τον εκεί.");
          return;
        }
        if (!window.confirm("Να φορτωθεί η πρόοδος; Ό,τι έχεις κάνει σε αυτόν τον υπολογιστή στις ίδιες ασκήσεις θα αντικατασταθεί.")) return;
        var n = window.pyex.restore(obj.data || {});
        if (obj.game) { memory = obj.game; memory.at = memory.at || {}; save(); }
        tell("Έτοιμο! Φορτώθηκαν " + n + " αποθηκευμένα κομμάτια. Η σελίδα ξαναφορτώνει…", true);
        setTimeout(function () { location.reload(); }, 900);
      }).catch(function () {
        tell("Αυτό δεν μοιάζει με κωδικό προόδου. Αντέγραψέ τον ολόκληρο (ξεκινάει με PYCLUB).");
      });
    }

    d.addEventListener("click", function (e) {
      var act = e.target.dataset && e.target.dataset.act;
      if (e.target === d || act === "close") { d.close(); d.remove(); return; }
      if (act === "file") {
        exportCode().then(function (code) {
          var a = el("a");
          a.href = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
          a.download = "πρόοδος-" + location.pathname.split("/").filter(Boolean).pop() + ".txt";
          document.body.appendChild(a);
          a.click();
          a.remove();
          tell("Το αρχείο κατέβηκε (κοίτα στα «Λήψεις»).", true);
        });
      } else if (act === "copy") {
        exportCode().then(function (code) {
          box.value = code;
          box.select();
          return navigator.clipboard.writeText(code).then(function () {
            tell("Ο κωδικός αντιγράφηκε! Επικόλλησέ τον κάπου (π.χ. σε ένα email προς τον εαυτό σου).", true);
          });
        }).catch(function () {
          tell("Δεν μπόρεσα να τον αντιγράψω μόνος μου: είναι επιλεγμένος στο κουτί, πάτα Ctrl + C.", true);
        });
      } else if (act === "load") {
        if (!box.value.trim()) { tell("Επικόλλησε πρώτα τον κωδικό στο κουτί."); return; }
        load(box.value);
      }
    });
    d.querySelector("input[type=file]").addEventListener("change", function (e) {
      var f = e.target.files[0];
      if (f) f.text().then(load);
    });
    d.showModal();
  }

  /* ======================================================================
     Κωδικός προόδου (data-code στο h2 κάθε κόσμου). Όποιος τελειώσει έναν
     κόσμο, βλέπει τον κωδικό του· ο καθηγητής τον σημειώνει, και την επόμενη
     φορά ο μαθητής τον γράφει στον χάρτη και παίρνει ως λυμένους όλους τους
     κόσμους ως και αυτόν. Δεν είναι «μυστικός»: απλώς σύντομος για να λέγεται.
     ====================================================================== */

  // ίδιο πλήκτρο στο ελληνικό πληκτρολόγιο → ίδιο λατινικό γράμμα, ώστε να
  // δουλεύει και όταν ο μαθητής ξέχασε το πληκτρολόγιο στα ελληνικά
  var GREEK_KEYS = {
    "α": "a", "β": "b", "ψ": "c", "δ": "d", "ε": "e", "φ": "f", "γ": "g", "η": "h",
    "ι": "i", "ξ": "j", "κ": "k", "λ": "l", "μ": "m", "ν": "n", "ο": "o", "π": "p",
    ";": "q", "ρ": "r", "σ": "s", "τ": "t", "θ": "u", "ω": "v", "ς": "w", "χ": "x",
    "υ": "y", "ζ": "z",
  };
  function normCode(text) {
    // γράμμα-γράμμα: το toLowerCase() σε όλη τη λέξη κάνει το τελικό Σ «ς» (= W)
    return (text || "").normalize("NFD").split("").map(function (c) {
      c = c.toLowerCase();
      return GREEK_KEYS[c] || c;
    }).join("").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  // ο τελευταίος (πιο προχωρημένος) κόσμος με κωδικό που έχει τελειώσει
  function myCodeWorld() {
    var best = null;
    worlds.forEach(function (wd) {
      if (wd.code && wd.widgets.length && count(wd.widgets) === wd.widgets.length) best = wd;
    });
    return best;
  }

  function buildCodeBox() {
    var box = el("div", "pc-code");
    box.appendChild(el("div", "pc-code__title", "🔑 Κωδικός προόδου"));
    ui.codeMine = el("div", "pc-code__mine");
    box.appendChild(ui.codeMine);
    var form = el("form", "pc-code__form");
    var label = el("label", null, "Έχεις κωδικό από την προηγούμενη φορά;");
    var input = el("input");
    input.type = "text";
    input.placeholder = "π.χ. ABC-12";
    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocapitalize", "characters");
    input.spellcheck = false;
    input.id = "pc-code-input";
    label.htmlFor = input.id;
    form.appendChild(label);
    form.appendChild(input);
    form.appendChild(el("button", "pc-btn", "Φόρτωσε ▶"));
    ui.codeMsg = el("div", "pc-code__msg");
    ui.codeMsg.setAttribute("role", "status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      useCode(input.value);
    });
    box.appendChild(form);
    box.appendChild(ui.codeMsg);
    return box;
  }

  function showMyCode() {
    if (!ui.codeMine) return;
    var wd = myCodeWorld();
    ui.codeMine.innerHTML = "";
    if (!wd) {
      ui.codeMine.textContent = "Τελείωσε όλες τις ασκήσεις ενός κόσμου και θα πάρεις τον κωδικό του.";
      return;
    }
    ui.codeMine.appendChild(document.createTextNode("Ο κωδικός σου: "));
    ui.codeMine.appendChild(el("b", "pc-code__val", wd.code));
    ui.codeMine.appendChild(el("span", "pc-code__note",
      "τελείωσες τον Κόσμο " + (wd.index + 1) + " · σημείωσέ τον!"));
  }

  function useCode(text) {
    var msg = ui.codeMsg;
    function tell(t, ok) { msg.textContent = t; msg.className = "pc-code__msg " + (ok ? "is-ok" : "is-bad"); }
    var c = normCode(text);
    if (!c) { tell("Γράψε πρώτα τον κωδικό."); return; }
    var k = -1;
    worlds.forEach(function (wd, i) { if (wd.code && normCode(wd.code) === c) k = i; });
    if (k < 0) { tell("Δεν τον αναγνωρίζω. Έλεγξε ότι τον έγραψες σωστά, γράμματα και αριθμούς."); return; }
    for (var i = 0; i <= k; i++) grant(worlds[i]);
    if (k + 1 < worlds.length && (!memory.last || memory.last.w <= k)) {
      memory.last = { w: k + 1, s: memory.at[k + 1] || 0 };
    }
    save();
    update();
    var range = k === 0 ? "Ο Κόσμος 1 σημειώθηκε" : "Οι Κόσμοι 1–" + (k + 1) + " σημειώθηκαν";
    if (k + 1 < worlds.length) {
      tell(range + " ως λυμένοι. Πάτα «▶ Συνέχισε: Κόσμος " + (k + 2) + "» πιο πάνω.", true);
      toast(SPRITES.key, "Καλώς ήρθες πίσω!", "Συνεχίζεις από τον Κόσμο " + (k + 2) + ".");
    } else {
      tell(range + " ως λυμένοι. Έχεις τελειώσει όλη τη σελίδα!", true);
    }
  }

  /* ======================================================================
     Πληκτρολόγιο: ← → Enter Esc. Δεν αφήνουμε τα πλήκτρα του Material
     (n/p = άλλη σελίδα, s = αναζήτηση) να μας βγάλουν από το παιχνίδι.
     ====================================================================== */

  function editable(t) {
    return t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable);
  }

  function keys(e) {
    if (e.target && e.target.closest && e.target.closest(".pc-dialog")) return;
    // πάνω στον καμβά ενός παιχνιδιού: τα πλήκτρα είναι του παιχνιδιού (pyex.js)
    if (e.target && e.target.classList && e.target.classList.contains("pyplay__canvas")) return;
    if (editable(e.target)) {
      if (e.key === "Escape") e.target.blur();
      return;
    }
    e.stopPropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
    else if (e.key === "Escape") { showMap(); }
  }

  /* ======================================================================
     Εκκίνηση
     ====================================================================== */

  var ready = false;

  function start(list) {
    if (ready) return;
    var article = document.querySelector(".md-content article");
    if (!article || !article.querySelector("h2[data-world]")) return;
    ready = true;
    widgets = list;
    tests = (window.pyex && window.pyex.tests) || [];

    var h1 = article.querySelector("h1");
    var title = h1 ? h1.textContent.replace(/,.*$/, "") : document.title;
    var tab = document.querySelector(".md-tabs__item--active a, .md-tabs__link--active");
    var exitHref = tab ? tab.href : "../../";

    buildSlides(article);
    hasTests = worlds.some(function (wd) { return wd.test; });
    locked = hasTests || worlds.some(function (wd) { return wd.code; });
    buildShell(exitHref);
    mapView = buildMap(title);
    slideHost.appendChild(mapView);
    worlds.forEach(function (wd) {
      wd.slides.forEach(function (sl) { slideHost.appendChild(sl.el); });
    });
    testView = { type: "test", el: el("div", "pc-slide md-typeset pc-off pc-slide--test"), widgets: [] };
    slideHost.appendChild(testView.el);

    // από εδώ και πέρα: κρύβεται το site, φωτεινό θέμα στις κάρτες (ευανάγνωστο στην τάξη)
    document.body.classList.add("pc-game-on");
    document.body.setAttribute("data-md-color-scheme", "default");
    swordIcon();
    widgets.forEach(function (w) { if (w.done) markQuest(w); });
    pyStatus(window.pyex && window.pyex.python);
    window.addEventListener("keydown", keys, true);
    showMap();

    document.addEventListener("pyex:solved", function (e) {
      var w = e.detail.widget;
      if (!e.detail.fresh) return;
      if (w.test) { testSolved(w); return; }
      var wasLevel = ui.lv.textContent;
      var wd = w.world;
      var wasComplete = wd && wd.card.classList.contains("is-complete");
      markQuest(w);
      update();
      burst(w.anchor);
      say(pick(SAY.solved, count(widgets)));
      // Enter = συνέχεια, χωρίς να ψάχνουν το κουμπί. Όχι στα παιχνίδια: εκεί το
      // Space/Enter είναι για να παίζουν (και θα τους πετούσε στην επόμενη οθόνη)
      if (w.kind !== "game") setTimeout(function () { ui.next.focus({ preventScroll: true }); }, 60);
      if (count(widgets) === widgets.length) {
        toast(SPRITES.trophy, "Τα κατάφερες! 🏆",
              "Έλυσες ΟΛΕΣ τις ασκήσεις αυτής της σελίδας.", true);
      } else if (wd && !wasComplete && wd.card.classList.contains("is-complete")) {
        if (wd.code) {
          toast(SPRITES.key, "Κόσμος " + (wd.index + 1) + " ✔", "Ο κωδικός σου: " + wd.code +
                " · σημείωσέ τον! (Τον βλέπεις και στον χάρτη.)", true);
        } else {
          toast(SPRITES.chest, "Κόσμος " + (wd.index + 1) + " ✔", "«" + wd.name + "»: όλες οι αποστολές έγιναν!");
        }
      } else if (ui.lv.textContent !== wasLevel) {
        toast(SPRITES.star, "Νέο επίπεδο: LV " + ui.lv.textContent, "Συνέχισε έτσι!");
      }
    });
    document.addEventListener("pyex:wrong", function (e) {
      say(pick(SAY.wrong, Math.floor(Math.random() * 4)));
    });
  }

  // λύθηκε μια ερώτηση του τεστακιού: κάθε κομμάτι που τελειώνει δίνει τον κόσμο
  // του, και όταν τελειώσουν όλα, ξεκλειδώνει ο κόσμος που ζήτησε
  function testSolved(w) {
    var wd = w.world, v = testView;
    burst(w.anchor, true);  // τα τεστάκια δεν δίνουν XP: τα δίνει ο κόσμος που περνάς
    markQuest(w);
    if (passed(wd) && passWorld(wd)) {
      toast(SPRITES.chest, "Κόσμος " + (wd.index + 1) + " ✔", "«" + wd.name + "» είναι λυμένος!");
    }
    if (!pos || !pos.test) { update(); return; }
    if (!needFor(pos.w).length) {
      unlock(pos.w);
      update();
      if (count(widgets) === widgets.length) {
        toast(SPRITES.trophy, "Τα κατάφερες! 🏆", "Όλες οι ασκήσεις αυτής της σελίδας είναι λυμένες.", true);
      }
      setTimeout(function () { ui.next.focus({ preventScroll: true }); }, 60);
      return;
    }
    update();
    say(pick(["Σωστό! Πάμε στην επόμενη.", "Τέλεια! Συνέχισε από κάτω.", "Μπράβο! Άλλη μία."], count(v.widgets)));
    var nxt = v.widgets.filter(function (x) { return !x.done; })[0];
    if (nxt) setTimeout(function () {
      nxt.input.focus({ preventScroll: true });
      nxt.box.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
    }, 350);
  }

  // πράσινη τελίτσα = η Python είναι έτοιμη, κίτρινη = φορτώνει, κόκκινη = πρόβλημα
  function pyStatus(text) {
    if (!ui.py || !text) return;
    ui.py.title = "Python: " + text;
    ui.py.dataset.state = /έτοιμη/.test(text) ? "ok" : /φορτώνει/.test(text) ? "wait" : "bad";
  }
  document.addEventListener("pyex:python", function (e) { pyStatus(e.detail.status); });
  document.addEventListener("pyex:ready", function (e) { start(e.detail.widgets); });
  if (window.pyex) start(window.pyex.widgets);
})();
