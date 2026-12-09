"""Ασκήσεις με αυτόματο έλεγχο, μέσα στη σελίδα (σελίδες «Βήμα-βήμα»).

Ο μαθητής γράφει κώδικα σε ένα κουτί, πατάει «Τρέξε & έλεγξε», και η Python τρέχει
μέσα στον browser (Pyodide). Η λύση δεν εμφανίζεται ποτέ στη σελίδα.

Δύο είδη μπλοκ, γραμμένα σε YAML:

    ```exercise
    id: arith-54                 # ΥΠΟΧΡΕΩΤΙΚΟ, μοναδικό σε όλο το site. Με αυτό
                                 # θυμάται ο browser την πρόοδο: ΜΗΝ το αλλάζεις
                                 # (αλλάζεις ελεύθερα ό,τι άλλο θέλεις)
    code: |                      # ο αρχικός κώδικας στο κουτί (προαιρετικό)
      age = ___
      print("σε 10 χρόνια θα είσαι", ___)
    tests:                       # η αναμενόμενη έξοδος, όπως στα ```screen μπλοκ
      - |                        # το 1ο εμφανίζεται ως «Επιθυμητή έξοδος»
        ηλικία: {{16}}
        σε 10 χρόνια θα είσαι 26
      - |                        # τα υπόλοιπα είναι κρυφά: πιάνουν όποιον
        ηλικία: {{3}}            # γράψει print(26) αντί για πράξη
        σε 10 χρόνια θα είσαι 13
    solution: |                  # ΥΠΟΧΡΕΩΤΙΚΟ. Δεν φτάνει ποτέ στη σελίδα· το
      age = int(input("ηλικία: "))   # build ελέγχει ότι περνάει τα tests.
      print("σε 10 χρόνια θα είσαι", age + 10)
    need: ["+"]                  # ο κώδικας πρέπει να περιέχει… (προαιρετικό)
    ban: ["26"]                  # …και να ΜΗΝ περιέχει (προαιρετικό)
    show: false                  # μην εμφανίσεις «Επιθυμητή έξοδο» (προαιρετικό)
    ```

    ```quiz
    code: |                      # εμφανίζεται· ο μαθητής μαντεύει τι θα τυπώσει.
      print(2 * 3 ** 2)          # Η σωστή απάντηση βγαίνει τρέχοντάς τον στο build.
    answer: "18"                 # ή γράψ' την εσύ (π.χ. όταν δεν υπάρχει code)
    hint: "Πρώτα η δύναμη."      # φαίνεται μετά από λάθος απάντηση (προαιρετικό)
    ask: "Τι θα τυπώσει;"        # η ερώτηση δίπλα στο κουτί (προαιρετικό)
    ```

    ```game
    id: dragon-05
    continue: dragon-04          # το βήμα συνεχίζει το ```game με αυτό το id: ο code
                                 # είναι η solution εκείνου + αλλαγές. Τότε ο μαθητής
                                 # βλέπει τον ΔΙΚΟ του κώδικα από εκείνο το βήμα,
                                 # με τις ίδιες αλλαγές από πάνω. Αν δεν ταιριάζουν
                                 # (άλλαξε πολλά), βλέπει απλώς τον code.
    code: |                      # ο αρχικός κώδικας (π.χ. το παιχνίδι ως τώρα + ___)
      clear(___)
    checks: |                    # Python με assert· το μήνυμα το βλέπει ο μαθητής.
      frames(1)                  # Οι βοηθητικές (frames, press, shapes, g.<όνομα>…)
      assert shapes("clear"), "Δεν έβαψες τον ουρανό."   # είναι στο pyex_game.py
    solution: |                  # ΥΠΟΧΡΕΩΤΙΚΟ, όπως στο ```exercise
      clear("γαλάζιο")
    preview: 1                   # δείξε την εικόνα «Στόχος»: η λύση μετά από
                                 # τόσα καρέ (προαιρετικό)
    need: […]  ban: […]          # όπως στο ```exercise (προαιρετικά)
    free: true                   # «παιδική χαρά»: χωρίς έλεγχο, δεν μετράει ως
    ```                          # άσκηση (τότε δεν χρειάζονται checks/solution)

Βάζε πάντα εισαγωγικά στα μονογραμμικά tests/answers ("8.0", όχι 8.0).

Ο ελεγκτής (σύγκριση εξόδου, εξήγηση λαθών στα ελληνικά) είναι στο
docs/javascripts/pyex_runner.py, και η «μηχανή» των παιχνιδιών στο
docs/javascripts/pyex_game.py. Τρέχουν ίδια στο build και στον browser.
"""

import base64
import difflib
import hashlib
import importlib.util
import json
import logging
import os
import re
import sys

import yaml

log = logging.getLogger("mkdocs.hooks.exercises")

FENCE = re.compile(
    r"^(?P<indent>[ \t]*)```(?P<kind>exercise|quiz|game)[ \t]*\n(?P<body>.*?)^(?P=indent)```[ \t]*$",
    re.MULTILINE | re.DOTALL,
)

runner = None
game = None


def _load(config, name):
    path = os.path.join(config["docs_dir"], "javascripts", name + ".py")
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module  # το pyex_game κάνει import το pyex_runner
    spec.loader.exec_module(module)
    return module


seen_ids = {}  # id → πού βρέθηκε (για διπλά id σε όλο το site)


def on_config(config, **kwargs):
    global runner, game
    runner = _load(config, "pyex_runner")
    game = _load(config, "pyex_game")


def on_pre_build(config, **kwargs):
    seen_ids.clear()


# ---------------------------------------------------------------------------
# «συνέχισε τον δικό σου κώδικα»: μπάλωμα από τη λύση του προηγούμενου βήματος
# στον αρχικό κώδικα αυτού του βήματος. Το pyex.js (applyPatch) το εφαρμόζει
# στον κώδικα του μαθητή. Η apply_patch εδώ είναι ακριβές αντίγραφό της, για
# να ελέγχουμε στο build ότι το μπάλωμα δουλεύει.
# ---------------------------------------------------------------------------

def make_patch(old, new):
    a, b = old.split("\n"), new.split("\n")
    hunks = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag != "equal":
            hunks.append({"at": i1, "old": a[i1:i2], "new": b[j1:j2],
                          "before": a[max(0, i1 - 3):i1], "after": a[i2:i2 + 3]})
    return {"n": len(a), "hunks": hunks}


def apply_patch(text, patch):
    """Βρίσκει πού πάει κάθε αλλαγή με βάση τις γύρω γραμμές. Αν ο μαθητής έχει
    όσες γραμμές είχε η λύση (άλλαξε μόνο ΜΕΣΑ στις γραμμές), όταν οι γύρω
    γραμμές δεν βοηθάνε, πάμε με τη θέση. None = δεν ταιριάζει."""
    u = text.rstrip().split("\n")
    norm = str.rstrip
    aligned = len(u) == patch["n"]
    cur = shift = 0
    for h in patch["hunks"]:
        old = h["old"]

        def fits(p):
            return 0 <= p <= len(u) - len(old) and all(
                norm(u[p + k]) == norm(old[k]) for k in range(len(old)))

        best, best_score, best_dist, tie = -1, -1, 0, False
        for p in range(cur, len(u) - len(old) + 1):
            if not fits(p):
                continue
            score = 0
            for k in range(1, len(h["before"]) + 1):
                if p - k >= 0 and norm(u[p - k]) == norm(h["before"][-k]):
                    score += 1
            for k, line in enumerate(h["after"]):
                q = p + len(old) + k
                if q < len(u) and norm(u[q]) == norm(line):
                    score += 1
            # ισοπαλία: κερδίζει η θέση πιο κοντά εκεί που «θα έπρεπε» να είναι
            dist = abs(p - (h["at"] + shift))
            if score > best_score or (score == best_score and dist < best_dist):
                best, best_score, best_dist, tie = p, score, dist, False
            elif score == best_score and dist == best_dist:
                tie = True
        if best < 0 or tie or (not old and best_score == 0):
            best = _locate(u, h, cur, shift, aligned)
            if best is None:
                return None
        new = _keep_mine(u[best:best + len(old)], old, h["new"])
        u[best:best + len(old)] = new
        cur = best + len(new)
        shift += len(new) - len(old)
    return "\n".join(u)


def _locate(u, h, cur, shift, aligned):
    """Ο μαθητής άλλαξε γραμμές μέσα στην αλλαγή (π.χ. ένα χρώμα): τη βρίσκουμε
    από τις γύρω γραμμές (πρέπει να ταιριάζουν ΟΛΕΣ, σε μία μόνο θέση), ή, αν
    έχει όσες γραμμές είχε η λύση, από τη θέση της."""
    norm = str.rstrip
    old, before, after = h["old"], h["before"], h["after"]
    if before or after:
        found = [p for p in range(cur, len(u) - len(old) + 1)
                 if p >= len(before)
                 and p + len(old) + len(after) <= len(u)
                 and all(norm(u[p - len(before) + k]) == norm(x) for k, x in enumerate(before))
                 and all(norm(u[p + len(old) + k]) == norm(x) for k, x in enumerate(after))]
        if len(found) == 1:
            return found[0]
    p = h["at"] + shift
    if aligned and cur <= p <= len(u) - len(old):
        return p
    return None


def _keep_mine(mine, old, new):
    """Οι νέες γραμμές, αλλά όσες είναι ίδιες με μια παλιά (εκτός από την εσοχή,
    π.χ. μπήκαν μέσα σε μια def) παίρνουν τη γραμμή ΤΟΥ ΜΑΘΗΤΗ, με τη νέα εσοχή."""
    out, j = [], 0
    for line in new:
        s = line.strip()
        k = j
        while s and k < len(old) and old[k].strip() != s:
            k += 1
        if s and k < len(old) and k < len(mine):
            out.append(line[:len(line) - len(line.lstrip())] + mine[k].strip())
            j = k + 1
        else:
            out.append(line)
    return out


def _data(obj):
    raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    return base64.b64encode(raw).decode("ascii")


def _indent(text, indent):
    return "\n".join(indent + line if line.strip() else "" for line in text.split("\n"))


def on_page_markdown(markdown, page, **kwargs):
    src = page.file.src_uri
    games = {}  # id → solution, για τα ```game αυτής της σελίδας (για το continue)

    def replace(m):
        indent, kind = m.group("indent"), m.group("kind")
        body = "\n".join(l[len(indent):] for l in m.group("body").split("\n"))
        line = markdown[: m.start()].count("\n") + 1
        where = f"{src}:{line}"
        try:
            spec = yaml.safe_load(body) or {}
        except yaml.YAMLError as e:
            log.warning(f"{where}: ```{kind} με λάθος YAML: {e}")
            return m.group(0)
        # Παλιά, το id ήταν το hash του μπλοκ (και άλλαζε σε κάθε διόρθωση). Το
        # στέλνουμε ως legacy, για να μεταφέρει ο browser την παλιά πρόοδο.
        legacy_body = re.sub(r"\Aid:.*\n", "", body)
        legacy = hashlib.sha1(f"{src}\n{legacy_body}".encode("utf-8")).hexdigest()[:10]
        uid = str(spec.get("id") or "")
        if not uid:
            log.warning(f"{where}: ```{kind} χωρίς id. Γράψε στην πρώτη γραμμή π.χ. "
                        f"«id: {os.path.splitext(os.path.basename(src))[0]}-{line}»: "
                        "με αυτό θυμάται ο browser την πρόοδο του μαθητή.")
            uid = legacy
        elif uid in seen_ids:
            log.warning(f"{where}: το id «{uid}» υπάρχει ήδη στο {seen_ids[uid]}")
        seen_ids[uid] = where
        ids = {"id": uid, "legacy": legacy}
        if kind == "exercise":
            return _exercise(spec, ids, indent, where)
        if kind == "game":
            return _game(spec, ids, indent, where, games)
        return _quiz(spec, ids, indent, where)

    return FENCE.sub(replace, markdown)


def _exercise(spec, ids, indent, where):
    tests = [t if isinstance(t, str) else str(t) for t in spec.get("tests") or []]
    tests = [t.rstrip("\n") for t in tests]
    code = (spec.get("code") or "").rstrip("\n")
    need, ban = spec.get("need") or [], spec.get("ban") or []

    if not tests:
        log.warning(f"{where}: ```exercise χωρίς tests")
        return ""
    solution = spec.get("solution")
    if not solution:
        log.warning(f"{where}: ```exercise χωρίς solution (χρειάζεται για να ελεγχθούν τα tests)")
    else:
        result = runner.check(solution, tests, need, ban)
        if not result["ok"]:
            log.warning(f"{where}: η solution ΔΕΝ περνάει τα tests: {result['message']}")
    has_input = ["{{" in t for t in tests]
    if any(has_input) and not all(has_input):
        log.warning(f"{where}: μερικά tests έχουν είσοδο {{{{ }}}} και άλλα όχι")

    out = []
    if spec.get("show", True):
        flag = "" if has_input[0] else "no-input "
        out += [f'```screen {flag}title="Επιθυμητή έξοδος"', tests[0], "```", ""]
    data = dict(ids, code=code, tests=tests, need=need, ban=ban)
    out.append(f'<span class="pyex" data-ex="{_data(data)}"></span>')
    return _indent("\n".join(out), indent)


def _quiz(spec, ids, indent, where):
    code = (spec.get("code") or "").rstrip("\n")
    answer = spec.get("answer")
    if answer is None:
        if not code:
            log.warning(f"{where}: ```quiz χωρίς code και χωρίς answer")
            return ""
        transcript, _, error = runner.run(code, [])
        if error:
            log.warning(f"{where}: ο κώδικας του quiz βγάζει λάθος ({error}) — δώσε answer")
            return ""
        answer = transcript.strip()
    answer = str(answer)
    if "\n" in answer:
        log.warning(f"{where}: το quiz έχει απάντηση σε πολλές γραμμές — κράτα μία print")

    out = []
    if code:
        out += ["```python", code, "```", ""]
    data = {
        **ids,
        "answers": [answer] + [str(a) for a in spec.get("accept") or []],
        "hint": spec.get("hint") or "",
        "ask": spec.get("ask") or "Τι θα τυπώσει;",
    }
    out.append(f'<span class="pyquiz" data-ex="{_data(data)}"></span>')
    return _indent("\n".join(out), indent)


def _game(spec, ids, indent, where, games):
    code = (spec.get("code") or "").rstrip("\n")
    data = dict(ids, code=code, free=bool(spec.get("free")))
    base = spec.get("continue")
    if base:
        if base not in games:
            log.warning(f"{where}: continue: {base}, αλλά δεν υπάρχει πιο πάνω ```game "
                        "με αυτό το id (και με solution)")
        else:
            patch = make_patch(games[base], code)
            if apply_patch(games[base], patch) != code:
                log.warning(f"{where}: continue: {base}, αλλά το μπάλωμα από τη solution "
                            "εκείνου δεν βγάζει αυτόν τον code")
            else:
                data.update(prev=base, patch=patch)
    if not data["free"]:
        checks = spec.get("checks") or ""
        need, ban = spec.get("need") or [], spec.get("ban") or []
        solution = spec.get("solution")
        if not checks.strip():
            log.warning(f"{where}: ```game χωρίς checks (ή γράψε free: true)")
        if not solution:
            log.warning(f"{where}: ```game χωρίς solution (χρειάζεται για να ελεγχθούν τα checks)")
        else:
            result = game.check_game(solution, checks, need, ban)
            if not result["ok"]:
                log.warning(f"{where}: η solution ΔΕΝ περνάει τα checks: {result['message']}")
            if spec.get("preview"):
                data["target"] = game.snapshot(solution, int(spec["preview"]))
            games[ids["id"]] = solution.rstrip("\n")
        data.update({"checks": checks, "need": need, "ban": ban})
    return _indent(f'<span class="pyplay" data-ex="{_data(data)}"></span>', indent)
