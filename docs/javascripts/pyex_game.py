"""Μικρή «μηχανή» για παιχνίδια μέσα στη σελίδα (μπλοκ ```game).

Όπως το pyex_runner.py, τρέχει ΚΑΙ στον browser (Pyodide, δες pyex.js) ΚΑΙ στο
build (hooks/exercises.py), όπου ελέγχει ότι η λύση κάθε άσκησης περνάει τους
ελέγχους της. Χρησιμοποιεί το explain() του pyex_runner.py.

Ο μαθητής γράφει κανονική Python. Του δίνουμε έτοιμες συναρτήσεις ζωγραφικής
(καμβάς 400 × 500, το (0, 0) πάνω αριστερά, το y μεγαλώνει προς τα ΚΑΤΩ):

    clear(χρώμα)                         γεμίζει όλο τον καμβά
    rect(x, y, πλάτος, ύψος, χρώμα)      ορθογώνιο· (x, y) = η πάνω αριστερή γωνία
    circle(x, y, ακτίνα, χρώμα)          κύκλος· (x, y) = το κέντρο
    text(μήνυμα, x, y, μέγεθος, χρώμα)   κείμενο· (x, y) = το κέντρο
    image(όνομα, x, y)                   έτοιμη εικόνα (IMAGES)· (x, y) = το κέντρο

Αν ο μαθητής ορίσει αυτές τις συναρτήσεις, τις καλούμε εμείς:

    update()     60 φορές το δευτερόλεπτο: αλλάζει τους αριθμούς
    draw()       αμέσως μετά: ζωγραφίζει το «καρέ»
    on_press()   σε κλικ / Space / ↑ πάνω στον καμβά

Αν δεν υπάρχει draw(), ό,τι ζωγραφίστηκε μία φορά στην αρχή μένει σταθερό
(έτσι ο 1ος κόσμος ζωγραφίζει χωρίς να ξέρει ακόμα τι είναι η def).

Οι ζωγραφιές δεν γίνονται εδώ: καταγράφονται ως λίστες (["rect", x, y, w, h,
χρώμα], …) και τις ζωγραφίζει το pyex.js σε έναν <canvas>.

Οι έλεγχοι (checks) μιας άσκησης είναι ένα μικρό Python script με assert:

    frames(30)                                   # τρέξε 30 καρέ
    assert g.y > 250, "Το δρακάκι δεν πέφτει."   # g.<όνομα> = μεταβλητή του μαθητή
    press()                                      # σαν να πάτησε Space
    assert shapes("rect"), "Δεν ζωγράφισες ορθογώνιο."

Το μήνυμα του assert είναι αυτό που βλέπει ο μαθητής. Δες τη CHECK_HELPERS.
"""

import builtins
import contextlib
import difflib
import io
import json
import random
import re
import traceback
import unicodedata
import warnings

try:
    explain  # στον browser τα δύο αρχεία τρέχουν στον ίδιο χώρο ονομάτων
except NameError:
    from pyex_runner import explain  # στο build (το hook το βάζει στο sys.modules)

WIDTH, HEIGHT = 400, 500
FILENAME = "<άσκηση>"

# Οι έτοιμες εικόνες και το μέγεθός τους στον καμβά (πλάτος, ύψος).
# Τα pixel τους είναι στο pyex.js (GAME_SPRITES).
IMAGES = {"dragon": (48, 39), "cloud": (60, 21), "star": (27, 21), "coin": (24, 24),
          "cube": (36, 36), "spike": (36, 30)}

# Ελληνικά ονόματα χρωμάτων (χωρίς τόνους / κεφαλαία) → χρώματα της παλέτας μας
GREEK = {
    "κοκκινο": "#E63946", "μπλε": "#2B6CD9", "γαλαζιο": "#7FD4F5",
    "πρασινο": "#5BBE5F", "κιτρινο": "#F9D649", "πορτοκαλι": "#FF9F1C",
    "μωβ": "#8B5CF6", "ροζ": "#F78FB3", "καφε": "#A9744F", "μαυρο": "#1A1530",
    "ασπρο": "#FFFFFF", "λευκο": "#FFFFFF", "γκρι": "#A7B0C2",
    "σκουρο μπλε": "#1E2A5E", "σκουρο πρασινο": "#2F8A3E",
    "σκουρο γκρι": "#6B7385", "χρυσο": "#F2B807",
}
CSS = set("""aliceblue antiquewhite aqua aquamarine azure beige bisque black
blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral
cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen
darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon
darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink
deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia
gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink
indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue
lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink
lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue
lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen
mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite
navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell
sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal
thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen""".split())

# πώς γράφεται κάθε συνάρτηση (για τα μηνύματα λάθους)
USAGE = {
    "clear": "clear(χρώμα)",
    "rect": "rect(x, y, πλάτος, ύψος, χρώμα)",
    "circle": "circle(x, y, ακτίνα, χρώμα)",
    "text": "text(μήνυμα, x, y, μέγεθος, χρώμα)",
    "image": 'image("dragon", x, y)',
}


class GameError(Exception):
    """Λάθος χρήση των συναρτήσεων ζωγραφικής· το μήνυμα είναι ήδη στα ελληνικά."""


# ---------------------------------------------------------------------------
# οι συναρτήσεις ζωγραφικής
# ---------------------------------------------------------------------------

_sink = []  # εδώ πάνε οι ζωγραφιές του τρέχοντος καρέ


def _plain(s):
    s = unicodedata.normalize("NFD", s.strip().lower())
    s = "".join(c for c in s if not unicodedata.combining(c)).replace("ς", "σ")
    return re.sub(r"\s+", " ", s)


def _color(c):
    if not isinstance(c, str):
        raise GameError(f'Το χρώμα γράφεται μέσα σε εισαγωγικά, π.χ. "κόκκινο" (και όχι {c!r}).')
    key = _plain(c)
    if key in GREEK:
        return GREEK[key]
    if re.fullmatch(r"#([0-9a-f]{3}|[0-9a-f]{6})", key) or key in CSS:
        return key
    near = difflib.get_close_matches(key, list(GREEK) + sorted(CSS), n=1, cutoff=0.6)
    hint = f" Μήπως εννοείς «{near[0]}»;" if near else ""
    raise GameError(f"Δεν ξέρω το χρώμα «{c}».{hint} Δοκίμασε π.χ. κόκκινο, μπλε, "
                    "γαλάζιο, πράσινο, κίτρινο, πορτοκαλί, μωβ, ροζ, καφέ, γκρι, μαύρο, άσπρο.")


def _num(v, what, func):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise GameError(f"Στο `{USAGE[func]}`, το {what} πρέπει να είναι αριθμός "
                        f"(χωρίς εισαγωγικά), όχι {v!r}.")
    return round(v, 2)


def _clear(color="γαλάζιο"):
    _sink.append(["clear", _color(color)])


def _rect(x, y, width, height, color):
    f = "rect"
    _sink.append(["rect", _num(x, "x", f), _num(y, "y", f), _num(width, "πλάτος", f),
                  _num(height, "ύψος", f), _color(color)])


def _circle(x, y, radius, color):
    f = "circle"
    _sink.append(["circle", _num(x, "x", f), _num(y, "y", f), _num(radius, "ακτίνα", f),
                  _color(color)])


def _text(message, x, y, size=32, color="άσπρο"):
    f = "text"
    _sink.append(["text", str(message), _num(x, "x", f), _num(y, "y", f),
                  _num(size, "μέγεθος", f), _color(color)])


def _image(name, x, y):
    if name not in IMAGES:
        names = ", ".join(f'"{n}"' for n in IMAGES)
        raise GameError(f"Δεν υπάρχει εικόνα με όνομα {name!r}. Υπάρχουν: {names}.")
    _sink.append(["image", name, _num(x, "x", "image"), _num(y, "y", "image")])


def _no_input(*args):
    raise GameError("Στα παιχνίδια δεν χρησιμοποιούμε input(): ο παίκτης «μιλάει» "
                    "με κλικ και πλήκτρα, μέσα από την on_press().")


API = {}
for _name, _fn in [("clear", _clear), ("rect", _rect), ("circle", _circle),
                   ("text", _text), ("image", _image), ("input", _no_input)]:
    _fn.__name__ = _fn.__qualname__ = _name  # για να λένε τα λάθη «rect()», όχι «_rect()»
    API[_name] = _fn


# ---------------------------------------------------------------------------
# ένα παιχνίδι που τρέχει
# ---------------------------------------------------------------------------

def _error(e):
    if isinstance(e, SyntaxError):
        return {"kind": type(e).__name__, "msg": e.msg or "", "line": e.lineno}
    line = None
    for frame in traceback.extract_tb(e.__traceback__):
        if frame.filename == FILENAME:
            line = frame.lineno
    kind = "GameError" if isinstance(e, GameError) else type(e).__name__
    return {"kind": kind, "msg": str(e), "line": line}


class Game:
    def __init__(self, code):
        self.code = code
        self.ns = None
        self.static = []  # ό,τι ζωγραφίστηκε στην αρχή (όταν δεν υπάρχει draw)
        self.cmds = []    # οι ζωγραφιές του τελευταίου καρέ
        self.out = io.StringIO()
        self.frame = 0

    def load(self):
        """Τρέχει τον κώδικα μία φορά (ορισμοί, αρχικές τιμές). Σφάλμα ή None."""
        global _sink
        random.seed(7)  # ίδια «τύχη» κάθε φορά: οι έλεγχοι βγαίνουν πάντα ίδιοι
        self.ns = {"__name__": "__main__", "__builtins__": builtins,
                   "WIDTH": WIDTH, "HEIGHT": HEIGHT, **API}
        _sink = self.static = []
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                compiled = compile(self.code, FILENAME, "exec")
            with contextlib.redirect_stdout(self.out):
                exec(compiled, self.ns)
        except Exception as e:  # noqa: BLE001 — θέλουμε κάθε λάθος του μαθητή
            return _error(e)
        self.cmds = self.static
        return None

    def func(self, name):
        f = self.ns.get(name)
        return f if callable(f) else None

    def step(self, presses=0):
        """Ένα καρέ: on_press (όσες φορές πατήθηκε), update, draw. Σφάλμα ή None."""
        global _sink
        self.frame += 1
        frame = _sink = []
        try:
            with contextlib.redirect_stdout(self.out):
                for _ in range(presses):
                    if self.func("on_press"):
                        self.ns["on_press"]()
                if self.func("update"):
                    self.ns["update"]()
                if self.func("draw"):
                    self.ns["draw"]()
        except Exception as e:  # noqa: BLE001
            return _error(e)
        self.cmds = frame if (frame or self.func("draw")) else self.static
        return None

    def take_output(self):
        text = self.out.getvalue()
        self.out.seek(0)
        self.out.truncate()
        return text


def explain_game(error, code):
    kind, msg, line = error["kind"], error.get("msg", ""), error.get("line")
    where = f" (γραμμή {line})" if line else ""
    if kind == "GameError":
        return (f"Γραμμή {line}: " if line else "") + msg
    if kind == "IndentationError" and "unexpected indent" in msg and "def " not in code:
        return (f"Λάθος στα κενά στην αρχή της γραμμής{where}. Αυτή η γραμμή ξεκινάει πιο "
                "δεξιά χωρίς λόγο. Πιο δεξιά πάνε μόνο οι γραμμές που ανήκουν μέσα σε μια "
                "συνάρτηση: από πάνω τους πρέπει να υπάρχει μια γραμμή `def όνομα():`."
                f"\n\nΗ Python είπε: {kind}: {msg}")
    if kind == "TypeError":
        m = re.match(r"(\w+)\(\) (missing|takes)", msg)
        if m and m.group(1) in USAGE:
            return (f"Λάθος πλήθος στοιχείων στο `{m.group(1)}`{where}. Γράφεται έτσι: "
                    f"`{USAGE[m.group(1)]}`, με κόμματα ανάμεσα." f"\n\nΗ Python είπε: {kind}: {msg}")
        if m and m.group(1) in ("update", "draw", "on_press"):
            return (f"Η `{m.group(1)}` γράφεται με άδειες παρενθέσεις: "
                    f"`def {m.group(1)}():`{where}." f"\n\nΗ Python είπε: {kind}: {msg}")
    return explain(error, code)


# ---------------------------------------------------------------------------
# έλεγχος μιας άσκησης
# ---------------------------------------------------------------------------

class CheckFail(Exception):
    """Ο έλεγχος απέτυχε· το μήνυμα είναι για τον μαθητή."""


class StudentError(Exception):
    def __init__(self, error):
        super().__init__(error.get("msg", ""))
        self.error = error


class Shape:
    """Μια ζωγραφιά του τελευταίου καρέ, με ονόματα αντί για θέσεις λίστας."""
    FIELDS = {"clear": ["color"], "rect": ["x", "y", "w", "h", "color"],
              "circle": ["x", "y", "r", "color"], "text": ["text", "x", "y", "size", "color"],
              "image": ["name", "x", "y"]}

    def __init__(self, cmd):
        self.kind = cmd[0]
        for k, v in zip(self.FIELDS[cmd[0]], cmd[1:]):
            setattr(self, k, v)

    def __repr__(self):
        return f"{self.kind}{vars(self)}"


class _Vars:
    """g.y → η μεταβλητή y του μαθητή (και g.y = 5 για να της αλλάξουμε τιμή)."""

    def __init__(self, box):
        object.__setattr__(self, "_box", box)

    def __getattr__(self, name):
        ns = self._box[0].ns
        if name not in ns:
            raise CheckFail(f"Δεν βρήκα τη μεταβλητή `{name}`. Την έχεις φτιάξει "
                            "(με `=`) και τη γράφεις ακριβώς έτσι;")
        return ns[name]

    def __setattr__(self, name, value):
        self._box[0].ns[name] = value


def check_helpers(code, box):
    """Οι συναρτήσεις που βλέπουν τα checks. box[0] = το τρέχον Game."""

    def game():
        return box[0]

    def frames(n=1):
        for _ in range(n):
            err = game().step()
            if err:
                raise StudentError(err)

    def need_func(name):
        if not game().func(name):
            raise CheckFail(f"Δεν βρήκα τη συνάρτηση `{name}`. Γράψε `def {name}():` "
                            "(τέρμα αριστερά, με άνω-κάτω τελεία στο τέλος).")

    def press():
        need_func("on_press")
        try:
            with contextlib.redirect_stdout(game().out):
                game().ns["on_press"]()
        except Exception as e:  # noqa: BLE001
            raise StudentError(_error(e)) from None

    def shapes(kind=None):
        return [Shape(c) for c in game().cmds if kind is None or c[0] == kind]

    def restart():
        box[0] = Game(code)
        err = box[0].load()
        if err:
            raise StudentError(err)

    def printed():
        return game().out.getvalue()

    return {"g": _Vars(box), "frames": frames, "press": press, "shapes": shapes,
            "need_func": need_func, "restart": restart, "printed": printed,
            "color": _color, "WIDTH": WIDTH, "HEIGHT": HEIGHT}


def check_game(code, checks, need=(), ban=()):
    """Επιστρέφει {ok, message} — όπως το check() του pyex_runner."""
    if not code.strip():
        return {"ok": False, "message": "Γράψε πρώτα τον κώδικά σου στο κουτί."}
    if "___" in code:
        return {"ok": False, "message": "Συμπλήρωσε πρώτα όλα τα `___`."}

    box = [Game(code)]
    err = box[0].load() or box[0].step()
    if err:
        return {"ok": False, "message": explain_game(err, code)}

    box[0] = Game(code)
    box[0].load()
    scope = check_helpers(code, box)
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            exec(compile(checks or "", "<έλεγχοι>", "exec"), scope)
    except (CheckFail, AssertionError) as e:
        return {"ok": False, "message": str(e) or "Κάτι δεν δουλεύει όπως ζητάει η άσκηση."}
    except StudentError as e:
        return {"ok": False, "message": explain_game(e.error, code)}

    for item in need:
        if item not in code:
            return {"ok": False, "message": f"Δουλεύει, αλλά η άσκηση ζητάει να "
                    f"χρησιμοποιήσεις το `{item}` στον κώδικά σου."}
    for item in ban:
        if item in code:
            return {"ok": False, "message": f"Δουλεύει, αλλά η άσκηση ζητάει να ΜΗΝ "
                    f"γράψεις `{item}` στον κώδικα."}
    return {"ok": True, "message": "Σωστό!"}


def snapshot(code, frames=1):
    """Οι ζωγραφιές μετά από `frames` καρέ (για την εικόνα «Στόχος» στο build)."""
    g = Game(code)
    err = g.load()
    for _ in range(frames):
        err = err or g.step()
    return None if err else g.cmds


# ---------------------------------------------------------------------------
# η είσοδος από τον browser (όλα επιστρέφουν JSON)
# ---------------------------------------------------------------------------

_live = None


def game_check_json(code, spec_json):
    spec = json.loads(spec_json)
    return json.dumps(check_game(code, spec.get("checks", ""), spec.get("need", ()),
                                 spec.get("ban", ())))


def game_start(code):
    global _live
    _live = Game(code)
    err = _live.load()
    if err:
        _live = None
        return json.dumps({"error": explain_game(err, code)})
    return json.dumps({"error": None})


def game_frame(presses):
    global _live
    if _live is None:
        return json.dumps({"cmds": [], "out": "", "stopped": True})
    err = _live.step(presses)
    out = _live.take_output()
    if err:
        msg = explain_game(err, _live.code)
        _live = None
        return json.dumps({"error": msg, "out": out})
    return json.dumps({"cmds": _live.cmds, "out": out})


def game_stop():
    global _live
    _live = None
