/* Ασκήσεις με αυτόματο έλεγχο (σελίδες «Βήμα-βήμα»).
 *
 * Το hooks/exercises.py αφήνει στη σελίδα <span class="pyex" data-ex="…"> και
 * <span class="pyquiz" data-ex="…">. Εδώ τα κάνουμε κουτιά με κώδικα / απάντηση.
 * Η Python τρέχει στον browser με Pyodide, και ο έλεγχος γίνεται από το
 * pyex_runner.py — τον ίδιο κώδικα που ελέγχει τις λύσεις στο build.
 *
 * Ό,τι γράφει ο μαθητής και ό,τι έχει λύσει μένει στο localStorage του browser.
 */
(function () {
  "use strict";

  var PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
  var RUNNER = new URL("pyex_runner.py", document.currentScript.src).href;
  var CHEERS = ["Σωστό! 🎉", "Τέλεια! ✨", "Μπράβο! 💪", "Ακριβώς! 🐍", "Πέτυχε! 🚀"];

  var py = null;
  var widgets = [];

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
            return fetch(RUNNER).then(function (r) { return r.text(); }).then(function (src) {
              pyodide.runPython(src);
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

  // αντικαθιστά το <p> που περιέχει μόνο το placeholder
  function mount(span, box) {
    var p = span.parentElement;
    if (p && p.tagName === "P" && p.textContent.trim() === "") p.replaceWith(box);
    else span.replaceWith(box);
  }

  function solved(w, yes) {
    w.done = yes;
    w.box.classList.toggle("is-solved", yes);
    store("pyex:done:" + w.id, yes ? "1" : null);
    updateProgress();
  }

  /* ---------- άσκηση κώδικα ---------- */

  function exercise(span) {
    var spec = decode(span.dataset.ex);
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

    var w = { id: spec.id, box: box, done: false };
    widgets.push(w);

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

    if (recall("pyex:done:" + spec.id)) solved(w, true);
  }

  /* ---------- «μάντεψε τι θα τυπώσει» ---------- */

  function normAnswer(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
            .replace(/ς/g, "σ").replace(/["'«»]/g, "").replace(/\s+/g, "");
  }

  function quiz(span) {
    var spec = decode(span.dataset.ex);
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

    var w = { id: spec.id, box: box, done: false };
    widgets.push(w);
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
      }
    }

    btn.addEventListener("click", check);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); check(); }
    });

    if (recall("pyex:done:" + spec.id)) {
      input.value = recall("pyquiz:answer:" + spec.id) || "";
      solved(w, true);
    }
  }

  /* ---------- πρόοδος ---------- */

  var progress, pyStatus, floating;

  function setPyStatus(text) {
    if (pyStatus) pyStatus.textContent = "Python: " + text;
  }

  function updateProgress() {
    if (!progress) return;
    var done = widgets.filter(function (w) { return w.done; }).length;
    var all = widgets.length;
    progress.querySelector(".pyex-progress__count").textContent = done + " / " + all;
    progress.querySelector(".pyex-progress__fill").style.width = (all ? 100 * done / all : 0) + "%";
    progress.classList.toggle("is-complete", done === all);
    floating.textContent = (done === all ? "🏆 " : "🐍 ") + done + " / " + all;
    floating.classList.toggle("is-complete", done === all);
  }

  function buildProgress() {
    progress = el("div", "pyex-progress");
    progress.innerHTML =
      '<div class="pyex-progress__top">' +
        '<span>Πρόοδος: <strong class="pyex-progress__count"></strong> ασκήσεις</span>' +
        '<span class="pyex-progress__py"></span>' +
      "</div>" +
      '<div class="pyex-progress__bar"><div class="pyex-progress__fill"></div></div>' +
      '<div class="pyex-progress__done">🏆 Τις έλυσες όλες! Είσαι έτοιμος/η για το φυλλάδιο ασκήσεων.</div>' +
      '<button class="pyex-progress__reset">μηδένισε την πρόοδο</button>';
    pyStatus = progress.querySelector(".pyex-progress__py");
    progress.querySelector(".pyex-progress__reset").addEventListener("click", function () {
      if (!window.confirm("Να σβηστούν οι λυμένες ασκήσεις ΚΑΙ ο κώδικάς σου σε αυτή τη σελίδα;")) return;
      widgets.forEach(function (w) {
        store("pyex:done:" + w.id, null);
        store("pyex:code:" + w.id, null);
        store("pyquiz:answer:" + w.id, null);
      });
      location.reload();
    });
    var h1 = document.querySelector(".md-content article h1");
    if (h1) h1.after(progress); else document.querySelector(".md-content article").prepend(progress);

    floating = el("a", "pyex-floating");
    floating.href = "#";
    floating.title = "Πρόοδος — πάτα για να πας στην κορυφή";
    floating.addEventListener("click", function (e) {
      e.preventDefault();
      progress.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    document.body.appendChild(floating);
  }

  /* ---------- εκκίνηση ---------- */

  function init() {
    var exs = document.querySelectorAll("span.pyex[data-ex]");
    var qs = document.querySelectorAll("span.pyquiz[data-ex]");
    if (!exs.length && !qs.length) return;
    buildProgress();
    // πρώτα οι quiz/ασκήσεις με τη σειρά που εμφανίζονται στη σελίδα
    document.querySelectorAll("span.pyex[data-ex], span.pyquiz[data-ex]").forEach(function (s) {
      if (s.classList.contains("pyex")) exercise(s); else quiz(s);
    });
    updateProgress();
    if (exs.length) loadPython();  // ξεκινάμε να φορτώνουμε από τώρα, για να μην περιμένουν
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
