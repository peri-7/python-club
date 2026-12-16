/* Ασκήσεις με αυτόματο έλεγχο (σελίδες «Βήμα-βήμα»).
 *
 * Το hooks/exercises.py αφήνει στη σελίδα <span class="pyex" data-ex="…"> και
 * <span class="pyquiz" data-ex="…">. Εδώ τα κάνουμε κουτιά με κώδικα / απάντηση.
 * Η Python τρέχει στον browser με Pyodide, και ο έλεγχος γίνεται από το
 * pyex_runner.py — τον ίδιο κώδικα που ελέγχει τις λύσεις στο build.
 *
 * Ό,τι γράφει ο μαθητής και ό,τι έχει λύσει μένει στο localStorage του browser.
 *
 * Η εμφάνιση της προόδου (χάρτης, XP, εφέ) είναι στο portal.js. Επικοινωνούμε με
 * συμβάντα στο document:
 *   pyex:ready   {widgets}            — φτιάχτηκαν όλα τα κουτιά
 *   pyex:solved  {widget, fresh}      — λύθηκε μια άσκηση (fresh: μόλις τώρα, όχι
 *                                       από αποθηκευμένη πρόοδο)
 *   pyex:wrong   {widget}             — λάθος απάντηση
 *   pyex:python  {status}             — άλλαξε η κατάσταση της Python
 * και με το window.pyex = {widgets, tests, python, reset(), complete(w), …}.
 *
 * Οι ασκήσεις μέσα σε ένα «??? checkpoint» (τα μικρά τεστ στην αρχή κάθε κόσμου)
 * μπαίνουν στη λίστα tests, όχι στη widgets: δεν μετράνε στις ασκήσεις της
 * σελίδας. Όποιος περάσει το τεστ, παίρνει όλο τον κόσμο ως λυμένο (portal.js).
 *
 * Τρία είδη κουτιών (w.kind): "code" (```exercise), "quiz" (```quiz) και "game"
 * (```game: κώδικας + καμβάς, με τη «μηχανή» του pyex_game.py). Οι «παιδικές
 * χαρές» (```game με free: true) δεν μπαίνουν στη λίστα widgets: δεν μετράνε.
 */
(function () {
  "use strict";

  var PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
  var RUNNER = new URL("pyex_runner.py", document.currentScript.src).href;
  var GAME = new URL("pyex_game.py", document.currentScript.src).href;
  var CHEERS = ["Σωστό! 🎉", "Τέλεια! ✨", "Μπράβο! 💪", "Ακριβώς! 🐍", "Πέτυχε! 🚀"];

  var py = null;
  var widgets = [];
  var extras = [];  // οι «παιδικές χαρές»: δεν μετράνε ως ασκήσεις
  var tests = [];   // οι ασκήσεις των τεστ (??? checkpoint): ούτε αυτές μετράνε

  /* ---------- Python ---------- */

  function loadPython() {
    if (py) return py;
    setPyStatus("φορτώνει…");
    py = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = PYODIDE + "pyodide.js";
      s.onerror = reject;
      s.onload = function () {
        window.loadPyodide({ indexURL: PYODIDE })
          .then(function (pyodide) {
            var get = function (url) { return fetch(url).then(function (r) { return r.text(); }); };
            return Promise.all([get(RUNNER), get(GAME)]).then(function (src) {
              pyodide.runPython(src[0]);  // ο ελεγκτής πρώτα: το pyex_game χρησιμοποιεί το explain()
              pyodide.runPython(src[1]);
              resolve(pyodide);
            });
          })
          .catch(reject);
      };
      document.head.appendChild(s);
    });
    py.then(function () { setPyStatus("έτοιμη ✔"); },
            function () { setPyStatus("δεν φόρτωσε ✘ — έλεγξε το internet και ανανέωσε τη σελίδα"); });
    return py;
  }

  /* ---------- βοηθητικά ---------- */

  function decode(b64) {
    var bytes = Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); });
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // `κώδικας` → <code>, αλλαγή γραμμής → <br>
  function richText(s) {
    return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\n/g, "<br>");
  }

  // ίδιο στυλ με τα ```screen μπλοκ: {{…}} = ό,τι πληκτρολόγησε ο χρήστης
  function screenHTML(s) {
    return esc(s.replace(/\n+$/, "")).replace(/\{\{(.*?)\}\}/g, '<span class="screen-in">$1</span>');
  }

  function store(key, value) {
    try {
      if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    } catch (e) { /* ιδιωτική περιήγηση κλπ — απλώς δεν θυμόμαστε */ }
  }

  function recall(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  // Τα κλειδιά του localStorage για κάθε άσκηση (το id μπαίνει στο τέλος):
  //   done = λύθηκε, code = ό,τι έγραψε, answer = η απάντηση του quiz,
  //   pass = ο τελευταίος κώδικας που πέρασε τον έλεγχο (για το «συνέχισε»),
  //   nocarry = πάτησε «από την αρχή»: μην ξαναφέρεις τον κώδικα του προηγούμενου
  var KEYS = ["pyex:done:", "pyex:code:", "pyquiz:answer:", "pyex:pass:", "pyex:nocarry:"];

  // Παλιά, το id μιας άσκησης ήταν ένα hash του περιεχομένου της (legacy). Αν
  // βρούμε πρόοδο με το παλιό id, τη μεταφέρουμε στο νέο, μία φορά.
  function load(span) {
    var spec = decode(span.dataset.ex);
    if (spec.legacy && spec.legacy !== spec.id &&
        KEYS.every(function (k) { return recall(k + spec.id) == null; })) {
      KEYS.forEach(function (k) {
        var v = recall(k + spec.legacy);
        if (v != null) { store(k + spec.id, v); store(k + spec.legacy, null); }
      });
    }
    return spec;
  }

  // αντικαθιστά το <p> που περιέχει μόνο το placeholder
  function mount(span, box) {
    var p = span.parentElement;
    if (p && p.tagName === "P" && p.textContent.trim() === "") p.replaceWith(box);
    else span.replaceWith(box);
  }

  // σε ποια λίστα πάει ένα κουτί: τεστ ή κανονική άσκηση (πριν από το mount!)
  function listFor(span) {
    return span.closest(".checkpoint") ? tests : widgets;
  }

  function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail: detail }));
  }

  function solved(w, fresh) {
    w.done = true;
    w.box.classList.add("is-solved");
    store("pyex:done:" + w.id, "1");
    emit("pyex:solved", { widget: w, fresh: fresh });
  }

  /* ---------- άσκηση κώδικα ---------- */

  function exercise(span) {
    var spec = load(span);
    var list = listFor(span);
    var box = el("div", "pyex");
    var head = el("div", "pyex__head");
    head.appendChild(el("span", "pyex__label", "Ο κώδικάς σου"));
    head.appendChild(el("span", "pyex__badge", "✔ Λυμένη"));
    var code = el("textarea", "pyex__code");
    code.spellcheck = false;
    code.setAttribute("autocapitalize", "off");
    code.setAttribute("autocomplete", "off");
    code.setAttribute("aria-label", "Ο κώδικάς σου");
    code.value = recall("pyex:code:" + spec.id) || spec.code;

    var buttons = el("div", "pyex__buttons");
    var run = el("button", "md-button pyex__run", "▶ Τρέξε & έλεγξε");
    var reset = el("button", "pyex__reset", "↺ από την αρχή");
    reset.title = "Ξαναβάζει τον αρχικό κώδικα της άσκησης";
    buttons.appendChild(run);
    buttons.appendChild(el("span", "pyex__kbd", "ή Ctrl + Enter"));
    buttons.appendChild(reset);

    var result = el("div", "pyex__result");
    result.hidden = true;

    box.appendChild(head);
    box.appendChild(code);
    box.appendChild(buttons);
    box.appendChild(result);
    mount(span, box);

    var w = { id: spec.id, box: box, anchor: run, input: code, kind: "code", done: false,
              test: list === tests };
    list.push(w);

    function fit() {
      code.rows = Math.max(3, code.value.split("\n").length + 1);
    }
    fit();

    code.addEventListener("input", function () {
      fit();
      store("pyex:code:" + spec.id, code.value === spec.code ? null : code.value);
    });

    code.addEventListener("keydown", function (e) {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        code.setRangeText("    ", code.selectionStart, code.selectionEnd, "end");
        code.dispatchEvent(new Event("input"));
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        go();
      }
    });

    reset.addEventListener("click", function () {
      code.value = spec.code;
      code.dispatchEvent(new Event("input"));
      result.hidden = true;
      code.focus();
    });

    // ξανά ο αρχικός κώδικας, χωρίς τίποτα αποθηκευμένο (ξεκλείδωμα με τεστάκι/κωδικό)
    w.resetCode = function () {
      code.value = spec.code;
      store("pyex:code:" + spec.id, null);
      result.hidden = true;
      fit();
    };

    run.addEventListener("click", go);

    function show(ok, message, screen) {
      result.hidden = false;
      result.className = "pyex__result " + (ok ? "is-ok" : "is-wrong");
      var html = "";
      if (screen != null) {
        html += '<div class="pyex__out-label">Η έξοδος του προγράμματός σου:</div>';
        html += '<div class="screen pyex__screen"><pre><code>' +
                (screen.trim() ? screenHTML(screen) : "<em>(δεν τύπωσε τίποτα)</em>") +
                "</code></pre></div>";
      }
      // η εξήγηση στα ελληνικά έντονα· το αυθεντικό μήνυμα της Python πιο διακριτικά
      var parts = message.split("\n\nΗ Python είπε: ");
      html += '<div class="pyex__msg">' + richText(parts[0]) + "</div>";
      if (parts[1]) html += '<div class="pyex__raw">Η Python είπε: <code>' + esc(parts[1]) + "</code></div>";
      result.innerHTML = html;
    }

    function go() {
      run.disabled = true;
      var label = run.textContent;
      run.textContent = "⏳ Φορτώνει η Python…";
      loadPython().then(function (pyodide) {
        run.textContent = "⏳ Τρέχει…";
        // ένα «ανάσα» για να ζωγραφιστεί το κουμπί πριν τρέξει η Python
        return new Promise(function (r) { setTimeout(r, 20); }).then(function () {
          var fn = pyodide.globals.get("check_json");
          var res = JSON.parse(fn(code.value, JSON.stringify(spec)));
          fn.destroy();
          if (res.ok) {
            show(true, CHEERS[Math.floor(Math.random() * CHEERS.length)], res.screen);
            solved(w, true);
          } else {
            show(false, res.message, res.screen);
            emit("pyex:wrong", { widget: w });
          }
        });
      }).catch(function (err) {
        console.error(err);
        show(false, "Δεν μπόρεσε να φορτώσει η Python. Έλεγξε ότι έχεις internet και ανανέωσε τη σελίδα.", null);
      }).then(function () {
        run.disabled = false;
        run.textContent = label;
      });
    }

    if (recall("pyex:done:" + spec.id)) solved(w, false);
  }

  /* ---------- «μάντεψε τι θα τυπώσει» ---------- */

  function normAnswer(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
            .replace(/ς/g, "σ").replace(/["'«»]/g, "").replace(/\s+/g, "");
  }

  function quiz(span) {
    var spec = load(span);
    var list = listFor(span);
    var box = el("div", "pyquiz");
    var label = el("label", "pyquiz__ask", spec.ask);
    var input = el("input", "pyquiz__input");
    input.type = "text";
    input.spellcheck = false;
    input.setAttribute("autocomplete", "off");
    input.setAttribute("aria-label", spec.ask);
    var btn = el("button", "md-button pyquiz__btn", "Έλεγχος");
    var badge = el("span", "pyex__badge", "✔");
    var msg = el("div", "pyquiz__msg");
    var row = el("div", "pyquiz__row");
    row.appendChild(label);
    row.appendChild(input);
    row.appendChild(btn);
    row.appendChild(badge);
    box.appendChild(row);
    box.appendChild(msg);
    mount(span, box);

    var w = { id: spec.id, box: box, anchor: btn, input: input, kind: "quiz", done: false,
              test: list === tests };
    list.push(w);
    var answers = spec.answers.map(normAnswer);

    function check() {
      var given = input.value.trim();
      if (!given) { msg.textContent = "Γράψε πρώτα την απάντησή σου."; msg.className = "pyquiz__msg"; return; }
      if (answers.indexOf(normAnswer(given)) >= 0) {
        msg.textContent = CHEERS[Math.floor(Math.random() * CHEERS.length)];
        msg.className = "pyquiz__msg is-ok";
        store("pyquiz:answer:" + spec.id, given);
        solved(w, true);
      } else {
        var text = "Όχι ακριβώς. Ξαναδοκίμασε!";
        if (answers.indexOf(normAnswer(given.replace(/,/g, "."))) >= 0) {
          text = "Σχεδόν! Η Python γράφει τους δεκαδικούς με τελεία, όχι με κόμμα.";
        } else if (spec.hint) {
          text += " Βοήθεια: " + spec.hint;
        }
        msg.innerHTML = richText(text);
        msg.className = "pyquiz__msg is-wrong";
        emit("pyex:wrong", { widget: w });
      }
    }

    btn.addEventListener("click", check);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); check(); }
    });

    if (recall("pyex:done:" + spec.id)) {
      input.value = recall("pyquiz:answer:" + spec.id) || "";
      solved(w, false);
    }
  }

  /* ---------- παιχνίδι σε καμβά (```game) ----------
   * Η Python (pyex_game.py) τρέχει update/draw και μας δίνει τις ζωγραφιές κάθε
   * καρέ ως λίστες: ["rect", x, y, w, h, χρώμα], … Εδώ τις ζωγραφίζουμε.
   * Τρέχουμε πάντα 60 καρέ το δευτερόλεπτο, όποια κι αν είναι η οθόνη (120 Hz κλπ).
   */

  var GW = 400, GH = 500, STEP = 1000 / 60;
  var GAME_PALETTE = {
    k: "#1A1530", w: "#FFFFFF", y: "#F9D649", o: "#D9A514", p: "#8B5CF6",
    g: "#5BBE5F", G: "#2F8A3E", n: "#FFF4D6", h: "#FFE066", c: "#BFE9FF",
    t: "#D5DBE6", T: "#8A93A8",
  };
  // ίδια μεγέθη με το IMAGES του pyex_game.py (× 3 pixel)
  var GAME_SPRITES = {
    dragon: [[
      "...kk......nn...", "..kppk....kkkk..", "..kpppk..kggggk.", "...kpppkkgggwkgk",
      "....kpppkgggwwgk", "....kppkgggggggk", "...kggggggggGGk.", "k.kggggggggggk..",
      "kgkggyyyyyggk...", ".kggyyyyyygk....", "..kkyyyyyyk.....", "...kGk..kGk.....",
      "...kk...kk......",
    ], [
      "...........nn...", "..........kkkk..", ".........kggggk.", "........kgggwkgk",
      "........kgggwwgk", "....kkkkgggggggk", "...kggggggggGGk.", "k.kgkkkkkggggk..",
      "kgkgkpppkyyk....", ".kggykppkyygk...", "..kkyykpkyyk....", "...kGk.kkGk.....",
      "...kk...kk......",
    ]],
    cloud: [[
      "......wwww..........", "....wwwwwwww........", "...wwwwwwwwwww.www..",
      ".wwwwwwwwwwwwwwwwwww", "wwwwwwwwwwwwwwwwwwww", "wwwwwwwwwwwwwwwwwwww",
      ".cccccccccccccccccc.",
    ]],
    star: [[
      "....y....", "...yhy...", "yyyyhyyyy", ".yhhhhhy.", "..yhhhy..", ".yhy.yhy.", "yy.....yy",
    ]],
    coin: [[
      "..oooo..", ".oyyyyo.", "oyywyyyo", "oywyyyyo", "oyyyyyyo", "oyyyyyyo", ".oyyyyo.", "..oooo..",
    ]],
    cube: [[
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
    ]],
    spike: [[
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
    ]],
  };
  var spriteCache = {};

  function spriteFrames(name) {
    if (spriteCache[name]) return spriteCache[name];
    spriteCache[name] = (GAME_SPRITES[name] || []).map(function (rows) {
      var c = document.createElement("canvas");
      c.width = rows[0].length;
      c.height = rows.length;
      var ctx = c.getContext("2d");
      rows.forEach(function (row, y) {
        for (var x = 0; x < row.length; x++) {
          if (GAME_PALETTE[row[x]]) { ctx.fillStyle = GAME_PALETTE[row[x]]; ctx.fillRect(x, y, 1, 1); }
        }
      });
      return c;
    });
    return spriteCache[name];
  }

  function paint(ctx, cmds, t) {
    ctx.save();
    ctx.setTransform(ctx.canvas.width / GW, 0, 0, ctx.canvas.height / GH, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#1A1530";
    ctx.fillRect(0, 0, GW, GH);
    (cmds || []).forEach(function (c) {
      var k = c[0];
      if (k === "clear") {
        ctx.fillStyle = c[1];
        ctx.fillRect(0, 0, GW, GH);
      } else if (k === "rect") {
        ctx.fillStyle = c[5];
        ctx.fillRect(c[1], c[2], c[3], c[4]);
        // ένα σκούρο περίγραμμα: όλα μοιάζουν λίγο με pixel art
        ctx.strokeStyle = "rgba(0, 0, 0, .28)";
        ctx.lineWidth = 3;
        ctx.strokeRect(c[1] + 1.5, c[2] + 1.5, Math.max(0, c[3] - 3), Math.max(0, c[4] - 3));
      } else if (k === "circle") {
        ctx.beginPath();
        ctx.arc(c[1], c[2], Math.max(0, c[3]), 0, 2 * Math.PI);
        ctx.fillStyle = c[4];
        ctx.fill();
        ctx.strokeStyle = "rgba(0, 0, 0, .28)";
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (k === "text") {
        ctx.font = "700 " + c[4] + "px Comfortaa, Nunito, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(3, c[4] / 6);
        ctx.strokeStyle = "rgba(26, 21, 48, .75)";
        ctx.strokeText(c[1], c[2], c[3]);
        ctx.fillStyle = c[5];
        ctx.fillText(c[1], c[2], c[3]);
      } else if (k === "image") {
        var frames = spriteFrames(c[1]);
        if (!frames.length) return;
        var img = frames[Math.floor(t / 8) % frames.length];
        ctx.drawImage(img, Math.round(c[2] - img.width * 1.5), Math.round(c[3] - img.height * 1.5),
                      img.width * 3, img.height * 3);
      }
    });
    ctx.restore();
  }

  function paintGrid(ctx) {
    ctx.save();
    ctx.setTransform(ctx.canvas.width / GW, 0, 0, ctx.canvas.height / GH, 0, 0);
    ctx.font = "700 11px Nunito, sans-serif";
    ctx.textBaseline = "top";
    for (var x = 0; x <= GW; x += 50) {
      ctx.fillStyle = x % 100 ? "rgba(255,255,255,.25)" : "rgba(255,255,255,.55)";
      ctx.fillRect(x - 0.5, 0, 1, GH);
      if (x % 100 === 0 && x < GW) { ctx.fillStyle = "#fff"; ctx.fillText(x, x + 3, 3); }
    }
    for (var y = 0; y <= GH; y += 50) {
      ctx.fillStyle = y % 100 ? "rgba(255,255,255,.25)" : "rgba(255,255,255,.55)";
      ctx.fillRect(0, y - 0.5, GW, 1);
      if (y % 100 === 0 && y > 0) { ctx.fillStyle = "#fff"; ctx.fillText(y, 3, y + 3); }
    }
    ctx.restore();
  }

  function paintMessage(ctx, lines) {
    ctx.save();
    ctx.setTransform(ctx.canvas.width / GW, 0, 0, ctx.canvas.height / GH, 0, 0);
    ctx.fillStyle = "rgba(26, 21, 48, .72)";
    ctx.fillRect(0, GH / 2 - 50, GW, 100);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    lines.forEach(function (l, i) {
      ctx.font = (i ? "700 15px" : "700 22px") + " Comfortaa, Nunito, sans-serif";
      ctx.fillText(l, GW / 2, GH / 2 + (i - (lines.length - 1) / 2) * 30);
    });
    ctx.restore();
  }

  /* «Συνέχισε τον δικό σου κώδικα»: το hook δίνει ένα μπάλωμα από τη λύση του
   * προηγούμενου βήματος στον αρχικό κώδικα αυτού. Το εφαρμόζουμε στον κώδικα του
   * μαθητή (αυτόν που πέρασε τον έλεγχο), ώστε να κρατήσει τις δικές του αλλαγές.
   * ΙΔΙΟΣ αλγόριθμος με το apply_patch() του hooks/exercises.py. null = δεν ταιριάζει.
   */
  function applyPatch(text, patch) {
    var u = text.replace(/\s+$/, "").split("\n");
    var norm = function (x) { return x.replace(/\s+$/, ""); };
    var aligned = u.length === patch.n;
    var cur = 0, shift = 0;
    for (var i = 0; i < patch.hunks.length; i++) {
      var h = patch.hunks[i], old = h.old;
      var fits = function (p) {
        if (p < 0 || p > u.length - old.length) return false;
        for (var k = 0; k < old.length; k++) if (norm(u[p + k]) !== norm(old[k])) return false;
        return true;
      };
      var best = -1, bestScore = -1, bestDist = 0, tie = false;
      for (var p = cur; p <= u.length - old.length; p++) {
        if (!fits(p)) continue;
        var score = 0, k;
        for (k = 1; k <= h.before.length; k++) {
          if (p - k >= 0 && norm(u[p - k]) === norm(h.before[h.before.length - k])) score++;
        }
        for (k = 0; k < h.after.length; k++) {
          var q = p + old.length + k;
          if (q < u.length && norm(u[q]) === norm(h.after[k])) score++;
        }
        var dist = Math.abs(p - (h.at + shift));
        if (score > bestScore || (score === bestScore && dist < bestDist)) {
          best = p; bestScore = score; bestDist = dist; tie = false;
        } else if (score === bestScore && dist === bestDist) {
          tie = true;
        }
      }
      if (best < 0 || tie || (!old.length && bestScore === 0)) {
        best = locate(u, h, cur, shift, aligned);
        if (best == null) return null;
      }
      var neu = keepMine(u.slice(best, best + old.length), old, h.new);
      Array.prototype.splice.apply(u, [best, old.length].concat(neu));
      cur = best + neu.length;
      shift += neu.length - old.length;
    }
    return u.join("\n");
  }

  // Ο μαθητής άλλαξε γραμμές μέσα στην αλλαγή (π.χ. ένα χρώμα): τη βρίσκουμε από
  // τις γύρω γραμμές (πρέπει να ταιριάζουν ΟΛΕΣ, σε μία μόνο θέση), ή, αν έχει όσες
  // γραμμές είχε η λύση, από τη θέση της. (= _locate του hooks/exercises.py)
  function locate(u, h, cur, shift, aligned) {
    var norm = function (x) { return x.replace(/\s+$/, ""); };
    var old = h.old, before = h.before, after = h.after, k;
    if (before.length || after.length) {
      var found = [];
      for (var p = cur; p <= u.length - old.length; p++) {
        if (p < before.length || p + old.length + after.length > u.length) continue;
        var ok = true;
        for (k = 0; ok && k < before.length; k++) ok = norm(u[p - before.length + k]) === norm(before[k]);
        for (k = 0; ok && k < after.length; k++) ok = norm(u[p + old.length + k]) === norm(after[k]);
        if (ok) found.push(p);
      }
      if (found.length === 1) return found[0];
    }
    var q = h.at + shift;
    if (aligned && cur <= q && q <= u.length - old.length) return q;
    return null;
  }

  // Οι νέες γραμμές, αλλά όσες είναι ίδιες με μια παλιά (εκτός από την εσοχή, π.χ.
  // μπήκαν μέσα σε μια def) παίρνουν τη γραμμή ΤΟΥ ΜΑΘΗΤΗ, με τη νέα εσοχή.
  // (= _keep_mine του hooks/exercises.py)
  function keepMine(mine, old, neu) {
    var out = [], j = 0;
    neu.forEach(function (line) {
      var s = line.trim(), k = j;
      while (s && k < old.length && old[k].trim() !== s) k++;
      if (s && k < old.length && k < mine.length) {
        out.push(line.match(/^\s*/)[0] + mine[k].trim());
        j = k + 1;
      } else {
        out.push(line);
      }
    });
    return out;
  }

  var live = null;  // το παιχνίδι που τρέχει τώρα (ένα τη φορά σε όλη τη σελίδα)

  function stopGame() {
    if (!live) return;
    cancelAnimationFrame(live.raf);
    live.w.box.classList.remove("is-running");
    live.frameFn.destroy();
    live = null;
    py.then(function (p) { var f = p.globals.get("game_stop"); f(); f.destroy(); });
  }

  function game(span) {
    var spec = load(span);
    var list = listFor(span);
    var free = spec.free;
    var box = el("div", free ? "pyplay pyplay--free" : "pyex pyplay");
    var head = el("div", "pyex__head");
    head.appendChild(el("span", "pyex__label", free ? "Παιδική χαρά: άλλαξε ό,τι θέλεις!" : "Ο κώδικάς σου"));
    head.appendChild(el("span", "pyex__badge", "✔ Λυμένη"));

    var grid = el("div", "pyplay__grid");
    var left = el("div", "pyplay__left");
    var code = el("textarea", "pyex__code");
    code.spellcheck = false;
    code.setAttribute("autocapitalize", "off");
    code.setAttribute("autocomplete", "off");
    code.setAttribute("aria-label", "Ο κώδικάς σου");
    code.value = recall("pyex:code:" + spec.id) || spec.code;

    var buttons = el("div", "pyex__buttons");
    var run = el("button", "md-button pyex__run", free ? "▶ Τρέξε" : "▶ Τρέξε & έλεγξε");
    var reset = el("button", "pyex__reset", "↺ από την αρχή");
    reset.title = "Ξαναβάζει τον αρχικό κώδικα της άσκησης";
    buttons.appendChild(run);
    buttons.appendChild(el("span", "pyex__kbd", "ή Ctrl + Enter"));
    buttons.appendChild(reset);
    var result = el("div", "pyex__result");
    result.hidden = true;
    left.appendChild(code);
    left.appendChild(buttons);
    left.appendChild(result);

    var stage = el("div", "pyplay__stage");
    var canvas = el("canvas", "pyplay__canvas");
    canvas.width = GW * 2;
    canvas.height = GH * 2;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Το παιχνίδι σου. Κλικ ή Space = on_press()");
    var ctx = canvas.getContext("2d");
    var bar = el("div", "pyplay__bar");
    var coords = el("span", "pyplay__coords", "x — · y —");
    var gridBtn = el("button", "pyplay__tool", "▦ συντεταγμένες");
    gridBtn.title = "Δείξε / κρύψε το πλέγμα με τις συντεταγμένες";
    bar.appendChild(coords);
    bar.appendChild(gridBtn);
    var targetBtn = null;
    if (spec.target) {
      targetBtn = el("button", "pyplay__tool", "◎ στόχος");
      targetBtn.title = "Δείξε πώς πρέπει να δείχνει (σταματάει το παιχνίδι)";
      bar.appendChild(targetBtn);
    }
    var out = el("pre", "pyplay__out");
    out.hidden = true;
    stage.appendChild(canvas);
    stage.appendChild(el("div", "pyplay__hint", "Κλικ ή Space πάνω στο παιχνίδι = on_press()"));
    stage.appendChild(bar);
    stage.appendChild(out);

    grid.appendChild(left);
    grid.appendChild(stage);
    var note = el("div", "pyplay__note",
      "✨ Συνεχίζεις τον δικό σου κώδικα από το προηγούμενο βήμα, με τις αλλαγές σου. " +
      "(Το «↺ από την αρχή» φέρνει τον κώδικα της άσκησης.)");
    note.hidden = true;
    box.appendChild(head);
    box.appendChild(note);
    box.appendChild(grid);
    mount(span, box);

    var w = { id: spec.id, box: box, anchor: run, input: code, kind: "game", done: false,
              test: !free && list === tests };
    (free ? extras : list).push(w);
    w.canvas = canvas;

    var showGrid = false, cmds = null, t = 0, lines = [];

    function redraw(extra) {
      paint(ctx, cmds || spec.target || [], t);
      if (showGrid) paintGrid(ctx);
      if (extra) paintMessage(ctx, extra);
    }
    function idle() {
      cmds = null;
      if (spec.target) redraw(["ΣΤΟΧΟΣ", "έτσι πρέπει να δείχνει · πάτα ▶"]);
      else redraw(["▶", "Πάτα «" + run.textContent.replace("▶ ", "") + "»"]);
    }
    idle();

    function fit() {
      code.rows = Math.max(6, code.value.split("\n").length + 1);
    }
    fit();

    code.addEventListener("input", function () {
      fit();
      store("pyex:code:" + spec.id, code.value === spec.code ? null : code.value);
    });
    code.addEventListener("keydown", function (e) {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        code.setRangeText("    ", code.selectionStart, code.selectionEnd, "end");
        code.dispatchEvent(new Event("input"));
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        go();
      } else if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
        // νέα γραμμή με την ίδια εσοχή (+4 μετά από «:»): λιγότερα λάθη στα κενά
        var before = code.value.slice(0, code.selectionStart);
        var line = before.slice(before.lastIndexOf("\n") + 1);
        var pad = line.match(/^ */)[0];
        if (/:\s*$/.test(line)) pad += "    ";
        e.preventDefault();
        code.setRangeText("\n" + pad, code.selectionStart, code.selectionEnd, "end");
        code.dispatchEvent(new Event("input"));
      } else if (e.key === "Backspace" && code.selectionStart === code.selectionEnd) {
        // το Backspace σβήνει 4 κενά μαζί, αν είμαστε σε εσοχή
        var b = code.value.slice(0, code.selectionStart);
        var l = b.slice(b.lastIndexOf("\n") + 1);
        if (l.length >= 4 && /^ +$/.test(l) && l.length % 4 === 0) {
          e.preventDefault();
          code.setRangeText("", code.selectionStart - 4, code.selectionStart, "end");
          code.dispatchEvent(new Event("input"));
        }
      }
    });

    reset.addEventListener("click", function () {
      if (live && live.w === w) stopGame();
      code.value = spec.code;
      code.dispatchEvent(new Event("input"));
      if (spec.patch) store("pyex:nocarry:" + spec.id, "1");
      note.hidden = true;
      result.hidden = true;
      idle();
      code.focus();
    });
    run.addEventListener("click", go);

    // Ξεκλείδωμα με κωδικό: τα χρώματα κλπ ξαναγίνονται τα αρχικά. Σβήνουμε και
    // το «pass», ώστε το επόμενο βήμα να ξεκινήσει από τον αρχικό του κώδικα.
    w.resetCode = function () {
      if (live && live.w === w) stopGame();
      code.value = spec.code;
      ["pyex:code:", "pyex:pass:", "pyex:nocarry:"].forEach(function (k) { store(k + spec.id, null); });
      note.hidden = true;
      result.hidden = true;
      idle();
      fit();
    };

    // Φέρνει τον κώδικα του μαθητή από το προηγούμενο βήμα, αν δεν έχει γράψει
    // ακόμα τίποτα εδώ. Το καλεί το portal.js κάθε φορά που ανοίγει η οθόνη (ο
    // μαθητής μπορεί μόλις να έλυσε το προηγούμενο βήμα).
    function prepare() {
      if (!spec.patch || recall("pyex:code:" + spec.id) != null ||
          recall("pyex:nocarry:" + spec.id)) return;
      var base = recall("pyex:pass:" + spec.prev);
      // λύθηκε πριν υπάρξει το «pass»: παίρνουμε ό,τι έγραψε τελευταίο εκεί
      if (base == null && recall("pyex:done:" + spec.prev)) base = recall("pyex:code:" + spec.prev);
      var mine = base != null ? applyPatch(base, spec.patch) : null;
      code.value = mine != null ? mine : spec.code;
      note.hidden = mine == null || mine === spec.code;
      fit();
    }
    box.pyexPrepare = prepare;
    prepare();

    gridBtn.addEventListener("click", function () {
      showGrid = !showGrid;
      gridBtn.classList.toggle("is-on", showGrid);
      if (!(live && live.w === w)) redraw();
    });
    if (targetBtn) targetBtn.addEventListener("click", function () {
      if (live && live.w === w) stopGame();
      cmds = null;
      redraw(["ΣΤΟΧΟΣ", "πάτα ▶ για να ξαναπαίξεις"]);
    });

    canvas.addEventListener("mousemove", function (e) {
      var r = canvas.getBoundingClientRect();
      var x = Math.round((e.clientX - r.left) / r.width * GW);
      var y = Math.round((e.clientY - r.top) / r.height * GH);
      coords.textContent = "x " + x + " · y " + y;
    });
    canvas.addEventListener("mouseleave", function () { coords.textContent = "x — · y —"; });

    function press() {
      if (live && live.w === w) live.presses++;
    }
    canvas.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      press();
    });
    canvas.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // μένουμε μέσα στο παιχνίδι: τα πλήκτρα δεν πάνε στο site
      e.stopPropagation();
      if (e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) press();
      } else if (e.key === "Escape") {
        canvas.blur();
      }
    });

    function show(ok, message) {
      result.hidden = false;
      result.className = "pyex__result " + (ok ? "is-ok" : "is-wrong");
      var parts = message.split("\n\nΗ Python είπε: ");
      var html = '<div class="pyex__msg">' + richText(parts[0]) + "</div>";
      if (parts[1]) html += '<div class="pyex__raw">Η Python είπε: <code>' + esc(parts[1]) + "</code></div>";
      result.innerHTML = html;
    }

    function print(text) {
      if (!text) return;
      lines = lines.concat(text.replace(/\n$/, "").split("\n")).slice(-6);
      out.hidden = false;
      out.textContent = "print:\n" + lines.join("\n");
    }

    function loop(pyodide) {
      var frameFn = pyodide.globals.get("game_frame");
      live = { w: w, presses: 0, acc: 0, last: performance.now(), raf: 0, frameFn: frameFn };
      box.classList.add("is-running");
      var me = live;
      function tick(now) {
        if (live !== me) return;
        // η οθόνη του παιχνιδιού κρύφτηκε (άλλη οθόνη στο portal): σταματάμε
        if (!canvas.isConnected || canvas.offsetParent === null) { stopGame(); return; }
        me.acc += Math.min(now - me.last, 100);
        me.last = now;
        var n = 0;
        while (me.acc >= STEP && n < 4) {
          me.acc -= STEP;
          n++;
          var res = JSON.parse(frameFn(me.presses));
          me.presses = 0;
          t++;
          print(res.out);
          if (res.error) {
            stopGame();
            show(false, res.error);
            redraw(["✘ Λάθος", "διάβασε το μήνυμα αριστερά"]);
            if (!w.done) emit("pyex:wrong", { widget: w });
            return;
          }
          cmds = res.cmds;
        }
        if (n) redraw();
        me.raf = requestAnimationFrame(tick);
      }
      me.raf = requestAnimationFrame(tick);
    }

    function go() {
      stopGame();
      run.disabled = true;
      var label = run.textContent;
      run.textContent = "⏳ Φορτώνει η Python…";
      loadPython().then(function (pyodide) {
        run.textContent = "⏳ Τρέχει…";
        return new Promise(function (r) { setTimeout(r, 20); }).then(function () {
          lines = [];
          out.hidden = true;
          t = 0;
          if (!free) {
            var fn = pyodide.globals.get("game_check_json");
            var res = JSON.parse(fn(code.value, JSON.stringify(spec)));
            fn.destroy();
            if (res.ok) {
              show(true, CHEERS[Math.floor(Math.random() * CHEERS.length)] +
                   " Παίξε λίγο με το παιχνίδι σου και μετά πάτα «Συνέχεια».");
              store("pyex:pass:" + spec.id, code.value);
              solved(w, true);
            } else {
              show(false, res.message);
              emit("pyex:wrong", { widget: w });
            }
          } else {
            result.hidden = true;
          }
          var start = pyodide.globals.get("game_start");
          var st = JSON.parse(start(code.value));
          start.destroy();
          if (st.error) {
            if (free) show(false, st.error);
            redraw(["✘ Λάθος", "διάβασε το μήνυμα αριστερά"]);
            return;
          }
          loop(pyodide);
          if (/def\s+on_press\s*\(/.test(code.value)) canvas.focus({ preventScroll: true });
        });
      }).catch(function (err) {
        console.error(err);
        show(false, "Δεν μπόρεσε να φορτώσει η Python. Έλεγξε ότι έχεις internet και ανανέωσε τη σελίδα.");
      }).then(function () {
        run.disabled = false;
        run.textContent = label;
      });
    }

    if (!free && recall("pyex:done:" + spec.id)) solved(w, false);
  }

  /* ---------- κατάσταση & εκκίνηση ---------- */

  var api = { widgets: widgets, tests: tests, python: "", reset: reset,
              snapshot: snapshot, restore: restore, complete: complete };

  function all() { return widgets.concat(extras, tests); }

  // σημειώνει μια άσκηση ως λυμένη χωρίς να τη λύσει ο μαθητής εδώ: πέρασε το
  // τεστ του κόσμου ή έδωσε κωδικό προόδου (portal.js)
  function complete(w) {
    if (!w.done) solved(w, false);
  }

  // όλη η πρόοδος αυτής της σελίδας, για να μεταφερθεί σε άλλον υπολογιστή (portal.js)
  function snapshot() {
    var out = {};
    all().forEach(function (w) {
      KEYS.forEach(function (k) {
        var v = recall(k + w.id);
        if (v != null) out[k + w.id] = v;
      });
    });
    return out;
  }

  // γράφει πρόοδο από άλλον υπολογιστή· ό,τι δεν έχει μέσα μένει όπως είναι
  function restore(data) {
    var ids = {};
    all().forEach(function (w) { ids[w.id] = true; });
    var n = 0;
    Object.keys(data).forEach(function (key) {
      var k = KEYS.filter(function (p) { return key.indexOf(p) === 0; })[0];
      if (k && ids[key.slice(k.length)]) { store(key, String(data[key])); n++; }
    });
    return n;
  }

  function setPyStatus(text) {
    api.python = text;
    emit("pyex:python", { status: text });
  }

  // σβήνει λυμένες ασκήσεις ΚΑΙ κώδικα αυτής της σελίδας
  function reset() {
    all().forEach(function (w) {
      KEYS.forEach(function (k) { store(k + w.id, null); });
    });
    location.reload();
  }

  function init() {
    var spans = document.querySelectorAll("span.pyex[data-ex], span.pyquiz[data-ex], span.pyplay[data-ex]");
    if (!spans.length) return;
    window.pyex = api;
    spans.forEach(function (s) {
      if (s.classList.contains("pyex")) exercise(s);
      else if (s.classList.contains("pyplay")) game(s);
      else quiz(s);
    });
    // ξεκινάμε να φορτώνουμε από τώρα, για να μην περιμένουν στο πρώτο «Τρέξε»
    if (document.querySelector(".pyex, .pyplay")) loadPython();
    emit("pyex:ready", { widgets: widgets });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
