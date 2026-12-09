"""Ασκήσεις με αυτόματο έλεγχο, μέσα στη σελίδα (σελίδες «Βήμα-βήμα»).

Ο μαθητής γράφει κώδικα σε ένα κουτί, πατάει «Τρέξε & έλεγξε», και η Python τρέχει
μέσα στον browser (Pyodide). Η λύση δεν εμφανίζεται ποτέ στη σελίδα.

Δύο είδη μπλοκ, γραμμένα σε YAML:

    ```exercise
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


def on_config(config, **kwargs):
    global runner, game
    runner = _load(config, "pyex_runner")
    game = _load(config, "pyex_game")


def _data(obj):
    raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    return base64.b64encode(raw).decode("ascii")


def _indent(text, indent):
    return "\n".join(indent + line if line.strip() else "" for line in text.split("\n"))


def on_page_markdown(markdown, page, **kwargs):
    src = page.file.src_uri

    def replace(m):
        indent, kind = m.group("indent"), m.group("kind")
        body = "\n".join(l[len(indent):] for l in m.group("body").split("\n"))
        line = markdown[: m.start()].count("\n") + 1
        where = f"{src}:{line}"
        uid = hashlib.sha1(f"{src}\n{body}".encode("utf-8")).hexdigest()[:10]
        try:
            spec = yaml.safe_load(body) or {}
        except yaml.YAMLError as e:
            log.warning(f"{where}: ```{kind} με λάθος YAML: {e}")
            return m.group(0)
        if kind == "exercise":
            return _exercise(spec, uid, indent, where)
        if kind == "game":
            return _game(spec, uid, indent, where)
        return _quiz(spec, uid, indent, where)

    return FENCE.sub(replace, markdown)


def _exercise(spec, uid, indent, where):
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
    data = {"id": uid, "code": code, "tests": tests, "need": need, "ban": ban}
    out.append(f'<span class="pyex" data-ex="{_data(data)}"></span>')
    return _indent("\n".join(out), indent)


def _quiz(spec, uid, indent, where):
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
        "id": uid,
        "answers": [answer] + [str(a) for a in spec.get("accept") or []],
        "hint": spec.get("hint") or "",
        "ask": spec.get("ask") or "Τι θα τυπώσει;",
    }
    out.append(f'<span class="pyquiz" data-ex="{_data(data)}"></span>')
    return _indent("\n".join(out), indent)


def _game(spec, uid, indent, where):
    code = (spec.get("code") or "").rstrip("\n")
    data = {"id": uid, "code": code, "free": bool(spec.get("free"))}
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
        data.update({"checks": checks, "need": need, "ban": ban})
    return _indent(f'<span class="pyplay" data-ex="{_data(data)}"></span>', indent)
