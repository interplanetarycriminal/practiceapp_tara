"""The Build bench's Python side. One file, used twice: the browser worker runs it inside
Pyodide, and check.py runs it in ordinary CPython, so an exercise that passes there behaves
the same way here.

run(exercise, code) -> a plain dict (JSON-safe). Nothing in it raises for a learner's mistake.
"""
import ast
import builtins
import io
import json
import math
import re
import sys
import traceback
from contextlib import redirect_stdout, redirect_stderr
from types import SimpleNamespace

import numpy as np

YOURS = "<yours>"
MAX_CELLS = 60000
MAX_OUT = 4000


class _Out(io.StringIO):
    """stdout that stops growing, so a print inside a long loop cannot fill the page."""

    def write(self, s):
        if self.tell() < MAX_OUT:
            super().write(s[: MAX_OUT - self.tell()])
        return len(s)


def _src(x):
    return "\n".join(x) if isinstance(x, list) else (x or "")


def _space(ex, code, name, extra=None):
    """A fresh namespace: setup, then the code. Fresh every time, so one check cannot
    spoil the arrays another check is about to use."""
    np.random.seed(0)
    ns = {"__name__": "bench", "np": np}
    exec(compile(_src(ex.get("setup")), "<setup>", "exec"), ns)
    if extra:
        ns.update(extra)
    if code is not None:
        exec(code if not isinstance(code, str) else compile(code, name, "exec"), ns)
    return ns


# ---- errors, the way a friend would say them ------------------------------------------------

def _plain(kind, msg, text=""):
    m = msg
    if kind == "IndentationError":
        return "Python reads the spaces at the start of a line. This one is not lined up with its neighbours."
    if kind == "SyntaxError":
        if "never closed" in m:
            return "A bracket was opened and not closed."
        if "expected ':'" in m:
            return "This line needs a colon at the end."
        return "Python could not read this line. Look for a missing bracket, comma or colon, here or just above."
    if "could not be broadcast" in m:
        s = re.findall(r"\([\d, ]*\)", m)
        if len(s) >= 2:
            return f"These two shapes do not line up: {s[0]} and {s[1]}. Compare them from the right-hand end; each pair must match or be 1."
        return "Two shapes do not line up. Compare them from the right-hand end."
    if "matmul" in m and "mismatch" in m:
        return "In a @ b, the last axis of a has to match the second-to-last axis of b."
    if "einstein sum" in m or ("operand" in m and "subscripts" in m):
        return "The einsum letters do not fit the shapes: one letter per axis, and the same letter always means the same length."
    if kind == "NameError":
        n = re.findall(r"'([^']+)'", m)
        return f"Python has not met the name {n[0]} yet. A typo, or used before it was made?" if n else m
    if "NoneType" in m or "ellipsis" in m:
        return "Something here is still empty. Has every ... been replaced, and does the function return?"
    if kind == "AxisError":
        return "That axis does not exist. Count axes from 0, or from the end with -1."
    if kind == "IndexError":
        return "An index went past the end, or there are more indices than axes."
    if "reshape" in m:
        return "A reshape has to keep the same number of cells."
    if kind == "EinopsError":
        return "The einops pattern and the shape disagree. Name every axis on the left; use the same names on the right."
    if kind == "TypeError" and "positional argument" in m:
        return "The function is being called with a different number of inputs than its def line lists. Keep the def line as it was."
    if kind == "ZeroDivisionError":
        return "Something is being divided by zero."
    if kind == "SystemExit":
        return "This asks Python to quit. Nothing here needs that."
    if kind == "MemoryError" or "array is too big" in m or "allocate" in m:
        return "That array would be far too big. Check the shape you asked for."
    if kind == "RecursionError":
        return "The function keeps calling itself and never stops."
    return ""


def _error(e):
    kind, msg, line, text = type(e).__name__, str(e), None, ""
    if isinstance(e, SyntaxError):
        line, text = e.lineno, (e.text or "").strip()
        msg = e.msg
    else:
        for fr in traceback.extract_tb(e.__traceback__):
            if fr.filename == YOURS:
                line = fr.lineno
    msg = msg.strip().split("\n")[0][:300]
    return {"kind": kind, "msg": msg, "line": line, "plain": _plain(kind, msg, text)}


# ---- values the page can draw ---------------------------------------------------------------

def _num(v):
    v = float(v)
    if math.isnan(v):
        return "nan"
    if math.isinf(v):
        return "inf" if v > 0 else "-inf"
    return float(f"{v:.6g}")


def _array(a):
    a = np.asarray(a)
    if a.dtype == object:
        raise TypeError("the rows have different lengths, so this is not one tidy array")
    if np.iscomplexobj(a):
        a = np.abs(a)
    out = {"t": "array", "shape": list(a.shape)}
    if a.size > MAX_CELLS:
        return {**out, "big": True, "data": []}
    if a.dtype.kind in "US":
        return {**out, "t": "text", "data": [str(s) for s in a.ravel()]}
    return {**out, "data": [_num(v) for v in a.ravel()]}


def _pack(v, kind):
    if v is None or v is Ellipsis:
        return {"t": "none"}
    if kind == "text":
        if isinstance(v, (list, tuple)):
            return {"t": "text", "data": [str(s) for s in v]}
        if isinstance(v, np.ndarray) and v.ndim:
            return {"t": "text", "data": [str(s) for s in v.ravel().tolist()]}
        return {"t": "text", "data": [str(v)]}
    if kind == "plane":
        if not isinstance(v, dict):
            v = {"path": v}
        return {"t": "plane", "parts": {k: (_array(x) if x is not None else None) for k, x in v.items()}}
    if isinstance(v, dict) and "data" in v:
        return {**_array(v["data"]), **{k: [str(s) for s in v[k]] for k in ("rows", "cols") if v.get(k) is not None}}
    return _array(v)


def _show(ns, expr, kind):
    try:
        return _pack(eval(expr, dict(ns)), kind)
    except (Exception, SystemExit) as e:  # noqa: BLE001
        return {"t": "error", "error": _error(e)}


# ---- the run --------------------------------------------------------------------------------

def _has_blank(tree):
    """is there still a bare ... in the learner's code?"""
    return any(isinstance(n, ast.Constant) and n.value is Ellipsis and True for n in ast.walk(tree)
               ) and any(isinstance(n, (ast.Expr, ast.Assign, ast.Return)) and
                         isinstance(getattr(n, "value", None), ast.Constant) and n.value.value is Ellipsis
                         for n in ast.walk(tree))


def reference(ex):
    return SimpleNamespace(**{k: v for k, v in _space(ex, _src(ex["solution"]), "<reference>").items()
                              if not k.startswith("__")})


def wants(ex):
    """the target pictures and the given ones; needs no learner code"""
    out = []
    for s in ex.get("shows", []):
        kind = s.get("kind", "heat")
        with np.errstate(all="ignore"), redirect_stdout(_Out()):
            ns = _space(ex, _src(ex["solution"]), "<reference>")
            out.append(_show(ns, s["given"] if "given" in s else s["want"], kind))
    return out


def run(ex, code):
    out = _Out()
    res = {"ok": False, "out": "", "error": None, "blank": False, "checks": [], "shows": [], "want": []}
    compiled = None
    try:
        tree = ast.parse(code, YOURS)
        res["blank"] = _has_blank(tree)
        compiled = compile(code, YOURS, "exec")
    except (SyntaxError, ValueError) as e:
        res["error"] = _error(e)

    with np.errstate(all="ignore"):
        res["want"] = wants(ex)
        first = None
        if compiled is not None:
            try:
                with redirect_stdout(out), redirect_stderr(out):
                    _space(ex, compiled, YOURS)
            except (Exception, SystemExit) as e:  # noqa: BLE001
                res["error"], compiled = _error(e), None

        if compiled is not None:
            for i, s in enumerate(ex.get("shows", [])):
                if "given" in s:
                    res["shows"].append(None)
                    continue
                with redirect_stdout(out if first is None else _Out()), redirect_stderr(_Out()):
                    ns = _space(ex, compiled, YOURS)
                    # what the function prints is only worth hearing once
                    v = _show(ns, s["mine"], s.get("kind", "heat"))
                first = first or v
                res["shows"].append(v)
                if v.get("t") == "error" and res["error"] is None:
                    res["error"] = v["error"]
        else:
            res["shows"] = [None for _ in ex.get("shows", [])]

        ref = reference(ex)
        for c in ex.get("checks", []):
            r = {"ok": False, "say": "", "error": None}
            if compiled is not None:
                try:
                    with redirect_stdout(_Out()), redirect_stderr(_Out()):
                        ns = _space(ex, compiled, YOURS, None)
                        ns["ref"] = ref
                        exec(compile(_src(c["code"]), "<check>", "exec"), ns)
                    r["ok"] = True
                except AssertionError as e:
                    said = str(e).strip()
                    # numpy's own mismatch report is a wall of digits; the picture says it better
                    r["say"] = "" if said.startswith(("Not equal", "Arrays are not", "Items are not", "x and y")) else said[:300]
                except (Exception, SystemExit) as e:  # noqa: BLE001
                    r["error"] = _error(e)
                    # the first dark lamp speaks; a crash further along can wait its turn
                    if res["error"] is None and r["error"]["line"] and all(c["ok"] for c in res["checks"]):
                        res["error"] = r["error"]
            res["checks"].append(r)
    res["out"] = out.getvalue()
    res["ok"] = bool(res["checks"]) and all(c["ok"] for c in res["checks"])
    return res


def run_json(ex_json, code):
    return json.dumps(run(json.loads(ex_json), code))
