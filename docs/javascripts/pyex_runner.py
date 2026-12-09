"""Ελεγκτής ασκήσεων: τρέχει τον κώδικα του μαθητή και τον συγκρίνει με τα tests.

Ο ΙΔΙΟΣ κώδικας τρέχει σε δύο μέρη:
  - στον browser (Pyodide), όταν ο μαθητής πατάει «Τρέξε & έλεγξε» (δες pyex.js),
  - στο build (hooks/exercises.py), για να ελέγξει ότι η λύση κάθε άσκησης περνάει
    τα δικά της tests. Έτσι μια λάθος άσκηση κόβει το `mkdocs build --strict`.

Ένα test είναι η αναμενόμενη έξοδος, με ό,τι πληκτρολογεί ο χρήστης μέσα σε {{ }},
ακριβώς όπως στα ```screen μπλοκ:

    ηλικία: {{16}}
    σε 10 χρόνια θα είσαι 26

Τα {{ }} δίνονται με τη σειρά στα input() του προγράμματος. Οι γραμμές με είσοδο
(δηλαδή το μήνυμα του input) ΔΕΝ ελέγχονται: δεν θέλουμε να κοπεί μια σωστή λύση
επειδή έγραψε «Ηλικία;» αντί για «ηλικία: ». Ελέγχεται μόνο ό,τι τυπώνει η print,
χωρίς διάκριση πεζών/κεφαλαίων και τόνων, και χωρίς να μετράνε τα κενά.
"""

import builtins
import contextlib
import io
import json
import re
import traceback
import unicodedata
import warnings

INPUT = re.compile(r"\{\{(.*?)\}\}")
FILENAME = "<άσκηση>"


class _NoMoreInput(Exception):
    pass


# ---------------------------------------------------------------------------
# εκτέλεση
# ---------------------------------------------------------------------------

def run(code, inputs):
    """Τρέχει τον κώδικα με τις δοσμένες εισόδους.

    Επιστρέφει (transcript, πόσες φορές κλήθηκε το input, σφάλμα ή None).
    Στο transcript η είσοδος του χρήστη είναι μέσα σε {{ }}, όπως στα tests.
    """
    out = io.StringIO()
    used = 0

    def fake_input(prompt=""):
        nonlocal used
        if used >= len(inputs):
            raise _NoMoreInput()
        value = inputs[used]
        used += 1
        out.write(str(prompt) + "{{" + value + "}}\n")
        return value

    scope = {"__name__": "__main__", "__builtins__": builtins, "input": fake_input}
    error = None
    with contextlib.redirect_stdout(out):
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                compiled = compile(code, FILENAME, "exec")
            exec(compiled, scope)
        except _NoMoreInput:
            error = {"kind": "more-input"}
        except SyntaxError as e:
            error = {"kind": type(e).__name__, "msg": e.msg or "", "line": e.lineno}
        except Exception as e:  # noqa: BLE001 — θέλουμε κάθε λάθος του μαθητή
            line = None
            for frame in traceback.extract_tb(e.__traceback__):
                if frame.filename == FILENAME:
                    line = frame.lineno
            error = {"kind": type(e).__name__, "msg": str(e), "line": line}
    return out.getvalue(), used, error


# ---------------------------------------------------------------------------
# σύγκριση
# ---------------------------------------------------------------------------

def norm(line):
    s = unicodedata.normalize("NFD", line.lower())
    s = "".join(c for c in s if not unicodedata.combining(c)).replace("ς", "σ")
    s = re.sub(r"\s*([:,;.!?=;])\s*", r"\1", s)
    return re.sub(r"\s+", " ", s).strip()


def printed_lines(transcript):
    """Οι γραμμές που τύπωσε η print: χωρίς τις γραμμές εισόδου και τις κενές."""
    return [l for l in transcript.split("\n") if "{{" not in l and l.strip()]


def plain(line):
    return line.strip()


def compare(expected, actual):
    """None αν ταιριάζουν, αλλιώς μήνυμα (στα ελληνικά) για την πρώτη διαφορά."""
    exp, act = printed_lines(expected), printed_lines(actual)
    for i, e in enumerate(exp):
        if i >= len(act):
            if not act:
                return "Το πρόγραμμά σου δεν τύπωσε τίποτα. Μήπως ξέχασες την `print`;"
            return f"Λείπει μια γραμμή. Περιμέναμε να τυπωθεί και το «{plain(e)}»."
        a = act[i]
        if norm(e) != norm(a):
            msg = f"Περιμέναμε «{plain(e)}», αλλά τυπώθηκε «{plain(a)}»."
            return msg + _hint(e, a)
    if len(act) > len(exp):
        return f"Το πρόγραμμά σου τύπωσε μια γραμμή παραπάνω: «{plain(act[len(exp)])}»."
    return None


def _hint(expected, actual):
    """Ένα μικρό «σχεδόν!» για τα πιο συνηθισμένα λάθη."""
    strip0 = lambda s: re.sub(r"(\d)\.0\b", r"\1", norm(s))
    if strip0(expected) == strip0(actual):
        if ".0" in actual and ".0" not in expected:
            return (" Σχεδόν! Βγήκε δεκαδικός αριθμός (με .0). Ποιος τελεστής "
                    "δίνει ακέραιο; Ή μήπως χρειάζεται int αντί για float;")
        return (" Σχεδόν! Περιμέναμε δεκαδικό αριθμό (με .0). Ποιος τελεστής "
                "δίνει πάντα δεκαδικό; Ή μήπως χρειάζεται float αντί για int;")
    if re.search(r"\d\.\d{5,}", actual) and not re.search(r"\d\.\d{5,}", expected):
        return " Πολλά δεκαδικά! Μήπως χρειάζεται round();"
    return ""


# ---------------------------------------------------------------------------
# εξήγηση σφαλμάτων
# ---------------------------------------------------------------------------

def explain(error, code):
    kind, msg, line = error["kind"], error.get("msg", ""), error.get("line")
    where = f" (γραμμή {line})" if line else ""
    raw = f"\n\nΗ Python είπε: {kind}: {msg}" if msg else ""

    if kind == "more-input":
        return ("Το πρόγραμμα ζήτησε περισσότερες εισόδους (input) απ' όσες "
                "χρειάζεται η άσκηση.")
    if kind in ("IndentationError", "TabError"):
        blocks = re.search(r"^\s*(def|if|elif|else|for|while)\b", code, re.MULTILINE)
        if not blocks:
            return (f"Υπάρχουν κενά στην αρχή μιας γραμμής{where}. Στα προγράμματα "
                    "αυτού του μαθήματος, κάθε γραμμή ξεκινάει τέρμα αριστερά." + raw)
        if "expected an indented block" in msg:
            why = ("Μετά από μια γραμμή που τελειώνει σε `:` (π.χ. `def …():` ή `if …:`), "
                   "οι γραμμές που ανήκουν μέσα της ξεκινάνε με 4 κενά πιο δεξιά (πάτα Tab).")
        elif "unexpected indent" in msg:
            why = ("Αυτή η γραμμή ξεκινάει πιο δεξιά χωρίς λόγο. Πιο δεξιά πάνε μόνο οι "
                   "γραμμές που ανήκουν μέσα σε μια `def` ή ένα `if`.")
        else:
            why = ("Οι γραμμές που ανήκουν στην ίδια `def` / στο ίδιο `if` πρέπει να "
                   "ξεκινάνε ακριβώς στην ίδια στήλη (ίδια κενά στην αρχή).")
        return f"Λάθος στα κενά στην αρχή της γραμμής{where}. {why}" + raw
    if kind == "SyntaxError":
        m = msg.lower()
        if re.search(r"\b\d+\s*[xχ]\s*\d+", code):
            why = "Ο πολλαπλασιασμός γράφεται με `*`, όχι με `x`."
        elif "never closed" in m or "was not closed" in m:
            why = "Άνοιξες μια παρένθεση και δεν την έκλεισες."
        elif "unmatched" in m or "does not match" in m:
            why = "Έκλεισες μια παρένθεση που δεν είχες ανοίξει."
        elif "unterminated string" in m or "eol while scanning" in m:
            why = "Άνοιξες εισαγωγικά και δεν τα έκλεισες."
        elif "invalid character" in m and any(q in msg for q in "“”‘’«»"):
            why = ("Αυτά τα εισαγωγικά δεν τα καταλαβαίνει η Python. Γράψε τα "
                   "απλά εισαγωγικά \" ή ' από το πληκτρολόγιο.")
        elif "invalid character" in m:
            why = "Υπάρχει ένα σύμβολο που η Python δεν καταλαβαίνει."
        elif "expected ':'" in m:
            why = ("Λείπει η άνω-κάτω τελεία `:` στο τέλος της γραμμής. Τη θέλουν οι "
                   "γραμμές που ξεκινάνε με `def`, `if`, `elif` και `else`.")
        elif "maybe you meant '=='" in m:
            why = ("Για να ΣΥΓΚΡΙΝΟΥΜΕ γράφουμε `==` (δύο ίσον). Το `=` (ένα) δίνει "
                   "τιμή σε μεταβλητή.")
        elif "'return' outside function" in m:
            why = "Το `return` μπαίνει μόνο μέσα σε μια `def` (με κενά στην αρχή)."
        elif "forgot a comma" in m:
            why = "Μήπως λείπει ένα κόμμα ή ένας τελεστής (π.χ. `*`) ανάμεσα σε δύο πράγματα;"
        elif "cannot assign" in m or "assign to" in m:
            why = ("Αριστερά από το `=` πρέπει να είναι ΜΟΝΟ το όνομα της μεταβλητής, "
                   "π.χ. `total = a + b`, όχι `a + b = total`.")
        else:
            why = "Η Python δεν καταλαβαίνει αυτή τη γραμμή. Έλεγξε παρενθέσεις, εισαγωγικά και τελεστές."
        return f"Λάθος σύνταξης{where}. {why}" + raw
    if kind == "UnboundLocalError":
        name = re.search(r"'(.+?)'", msg)
        name = name.group(1) if name else "τη μεταβλητή"
        return (f"Μέσα σε μια `def` αλλάζεις τη μεταβλητή `{name}`{where}, αλλά δεν "
                f"έγραψες `global {name}` στην αρχή της. Χωρίς αυτό, η Python νομίζει "
                "ότι μιλάς για μια καινούργια μεταβλητή που ζει μόνο μέσα στη συνάρτηση." + raw)
    if kind == "NameError":
        name = re.search(r"'(.+?)'", msg)
        name = name.group(1) if name else "αυτό το όνομα"
        if name == "random":
            return (f"Η Python δεν ξέρει ακόμα το `random`{where}. Γράψε `import random` "
                    "στην πρώτη γραμμή του προγράμματος." + raw)
        if name in ("true", "false"):
            return (f"Το `{name}` γράφεται με κεφαλαίο: `{name.title()}`{where}." + raw)
        return (f"Η Python δεν ξέρει τι είναι το `{name}`{where}. Αν είναι κείμενο, "
                "βάλ' το σε εισαγωγικά. Αν είναι μεταβλητή, έλεγξε ότι τη γράφεις "
                "ακριβώς ίδια παντού και ότι της έδωσες τιμή πιο πάνω." + raw)
    if kind == "TypeError":
        if "can only concatenate str" in msg or ("unsupported operand" in msg and "'str'" in msg):
            why = "Κάνεις πράξη ανάμεσα σε κείμενο (string) και αριθμό."
            if "input(" in code:
                why += " Μήπως ξέχασες το int() ή το float() γύρω από το input();"
            if "text(" in code:
                why += (" Για να κολλήσεις αριθμό σε κείμενο, κάν' τον πρώτα κείμενο "
                        "με str(), π.χ. `\"Σκορ: \" + str(score)`.")
            else:
                why += (" Αν θέλεις να τυπώσεις κείμενο μαζί με αριθμό, χώρισέ τα με "
                        "κόμμα μέσα στην print.")
        elif "can't multiply sequence" in msg:
            why = "Ένα κείμενο πολλαπλασιάζεται μόνο με ακέραιο. Μήπως ξέχασες το int();"
        elif "not callable" in msg:
            why = ("Μήπως ξέχασες έναν τελεστή πριν από μια παρένθεση; Η Python "
                   "θέλει `2 * (3 + 4)`, όχι `2(3 + 4)`.")
        else:
            why = "Η πράξη δεν γίνεται με αυτούς τους τύπους δεδομένων."
        return f"Λάθος τύπου{where}. {why}" + raw
    if kind == "ValueError" and "invalid literal for int()" in msg:
        if re.search(r"'\s*-?\d+[.,]\d+\s*'", msg):
            why = "Το int() πήρε δεκαδικό αριθμό. Για δεκαδικούς χρησιμοποιούμε float()."
        else:
            why = "Το int() μετατρέπει μόνο κείμενο που είναι ακέραιος αριθμός."
        return f"Λάθος τιμής{where}. {why}" + raw
    if kind == "ValueError" and "could not convert string to float" in msg:
        return (f"Λάθος τιμής{where}. Το float() μετατρέπει μόνο κείμενο που είναι "
                "αριθμός. Μήπως χρειάζεται τελεία αντί για κόμμα;" + raw)
    if kind == "AttributeError" and "module 'random'" in msg:
        return (f"Το `random` δεν έχει κάτι με αυτό το όνομα{where}. Έλεγξε τα γράμματα: "
                "`random.randint(a, b)`, όλα μικρά." + raw)
    if kind == "ZeroDivisionError":
        return f"Διαίρεση με το μηδέν{where}! Όπως στα μαθηματικά, δεν γίνεται." + raw
    return f"Το πρόγραμμα σταμάτησε με λάθος{where}." + raw


# ---------------------------------------------------------------------------
# ο έλεγχος μιας άσκησης
# ---------------------------------------------------------------------------

def check(code, tests, need=(), ban=()):
    """Ελέγχει τον κώδικα. Επιστρέφει dict:
        ok      — True/False
        message — τι να δει ο μαθητής
        screen  — το transcript (με {{ }}) του test που δείχνουμε, ή None
    """
    if not code.strip():
        return {"ok": False, "message": "Γράψε πρώτα τον κώδικά σου στο κουτί.", "screen": None}
    if "___" in code:
        return {"ok": False, "message": "Συμπλήρωσε πρώτα όλα τα `___`.", "screen": None}

    first_screen = None
    for n, expected in enumerate(tests):
        inputs = INPUT.findall(expected)
        transcript, used, error = run(code, inputs)
        if first_screen is None:
            first_screen = transcript
        if error:
            return {"ok": False, "message": explain(error, code), "screen": transcript}
        if used < len(inputs):
            return {"ok": False, "screen": transcript, "message":
                    f"Το πρόγραμμα ζήτησε {used} φορές input(), ενώ η άσκηση "
                    f"θέλει {len(inputs)}."}
        problem = compare(expected, transcript)
        if problem:
            numeric = inputs and all(re.fullmatch(r"-?\d+(\.\d+)?", i) for i in inputs)
            if numeric and not re.search(r"\b(int|float)\(", code):
                problem += " Μήπως ξέχασες το int() γύρω από το input();"
            if n > 0:
                given = ", ".join(inputs)
                problem = (f"Με το παράδειγμα της άσκησης δουλεύει, αλλά δοκιμάσαμε "
                           f"και με είσοδο {given}. " + problem)
            return {"ok": False, "message": problem, "screen": transcript}

    for item in need:
        if item not in code:
            return {"ok": False, "screen": first_screen, "message":
                    f"Η έξοδος είναι σωστή, αλλά η άσκηση ζητάει να χρησιμοποιήσεις "
                    f"το `{item}` στον κώδικά σου."}
    for item in ban:
        if item in code:
            return {"ok": False, "screen": first_screen, "message":
                    f"Η έξοδος είναι σωστή, αλλά η άσκηση ζητάει να ΜΗΝ γράψεις "
                    f"`{item}` στον κώδικα. Βάλε την Python να το υπολογίσει!"}
    return {"ok": True, "message": "Σωστό!", "screen": first_screen}


def check_json(code, spec_json):
    """Η είσοδος από τον browser: ο κώδικας + το spec της άσκησης σε JSON."""
    spec = json.loads(spec_json)
    return json.dumps(check(code, spec["tests"], spec.get("need", ()), spec.get("ban", ())))
