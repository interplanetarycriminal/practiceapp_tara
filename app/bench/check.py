#!/usr/bin/env python3
"""Runs every bench exercise in ordinary Python and says what is off.

    pip install "numpy==2.2.5" einops
    python3 app/bench/check.py                 # all of them
    python3 app/bench/check.py lora gae        # just these ids
    python3 app/bench/check.py --week 5        # just this week
    python3 app/bench/check.py --bake          # also write want/<id>.json, the target
                                               # pictures the page shows while Python loads
"""
import json
import pathlib
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harness  # noqa: E402

NEED = ["id", "idea", "also", "week", "section", "minutes", "title", "brief", "why", "setup",
        "starter", "solution", "checks", "shows", "hints", "torch", "then"]
KINDS = {"heat", "bars", "line", "image", "text", "plane"}


def close(a, b):
    if type(a) is not type(b) and not (isinstance(a, (int, float)) and isinstance(b, (int, float))):
        return False
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(close(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(close(x, y) for x, y in zip(a, b))
    if isinstance(a, float) or isinstance(b, float):
        return abs(a - b) <= 1e-4 * max(1, abs(a), abs(b))
    return a == b


def check(path, bake):
    bad, soft = [], []
    ex = json.loads(path.read_text("utf-8"))
    bad += [f"missing field: {k}" for k in NEED if k not in ex]
    if bad:
        return bad, soft, 0
    if ex["id"] != path.stem:
        bad.append(f"id {ex['id']} is not the file name")
    for t in "123":
        n = len(ex["brief"].get(t, "").split())
        if not n:
            bad.append(f"brief {t} is empty")
        elif n > 50:
            soft.append(f"brief {t} is {n} words")
    if len(ex["hints"]) != 3:
        soft.append(f"{len(ex['hints'])} hints (3 is the house number)")
    for c in ex["checks"]:
        if not all(c.get(k) for k in ("name", "code", "hint")):
            bad.append(f"check needs name, code and hint: {c.get('name')}")
    for s in ex["shows"]:
        if s.get("kind") not in KINDS:
            bad.append(f"show kind {s.get('kind')!r}")
        if not ("given" in s or ("mine" in s and "want" in s)):
            bad.append(f"show {s.get('title')} needs mine+want, or given")
    if bad:
        return bad, soft, 0

    t0 = time.perf_counter()
    good = harness.run(ex, harness._src(ex["solution"]))
    took = time.perf_counter() - t0
    again = harness.run(ex, harness._src(ex["solution"]))
    if good["error"]:
        bad.append(f"solution error: {good['error']}")
    for c, r in zip(ex["checks"], good["checks"]):
        if not r["ok"]:
            bad.append(f"solution does not light '{c['name']}': {r['say'] or r['error']}")
    if json.dumps(good) != json.dumps(again):
        bad.append("not the same twice: seed the randomness in setup")
    if took > 1:
        bad.append(f"slow: {took:.2f}s")
    for s, m, w in zip(ex["shows"], good["shows"], good["want"]):
        if w["t"] in ("error", "none"):
            bad.append(f"show '{s['title']}' target: {w}")
            continue
        if m is not None and not close(m, w):
            bad.append(f"show '{s['title']}': the solution's picture is not the target")
        if w.get("big"):
            bad.append(f"show '{s['title']}' is too big to draw: {w['shape']}")
        if w["t"] == "array" and s["kind"] == "heat":
            sh = w["shape"]
            if len(sh) > 2:
                bad.append(f"show '{s['title']}': a heat map needs 1 or 2 axes, got {sh}")
            r, c = (1, sh[0]) if len(sh) == 1 else (sh + [1, 1])[:2]
            for lab, n in (("rows", r), ("cols", c)):
                if s.get(lab) and len(s[lab]) != n:
                    bad.append(f"show '{s['title']}': {len(s[lab])} {lab} labels for {n}")

    start = harness.run(ex, harness._src(ex["starter"]))
    if start["error"] and start["error"]["kind"] in ("SyntaxError", "IndentationError"):
        bad.append(f"starter does not parse: {start['error']}")
    if start["ok"]:
        bad.append("the starter already lights every lamp")
    lit = [c["name"] for c, r in zip(ex["checks"], start["checks"]) if r["ok"]]
    if lit:
        soft.append(f"lit before any work: {lit}")

    if bake and not bad:
        (HERE / "want").mkdir(exist_ok=True)
        (HERE / "want" / path.name).write_text(json.dumps(good["want"], separators=(",", ":")) + "\n", "utf-8")
    return bad, soft, took


def main(argv):
    bake = "--bake" in argv
    week = int(argv[argv.index("--week") + 1]) if "--week" in argv else None
    ids = [a for i, a in enumerate(argv) if a and not a.startswith("--") and argv[i - 1] != "--week"]
    paths = sorted((HERE / "ex").glob("*.json"))
    fails = n = 0
    for p in paths:
        if ids and p.stem not in ids:
            continue
        try:
            if week is not None and json.loads(p.read_text("utf-8")).get("week") != week:
                continue
            bad, soft, took = check(p, bake)
        except json.JSONDecodeError as e:
            bad, soft, took = [f"not valid JSON: {e}"], [], 0
        n += 1
        fails += bool(bad)
        print(("FIX " if bad else "ok  ") + f"{p.stem:34s} {took * 1000:5.0f} ms")
        for b in bad:
            print("      - " + str(b))
        for s in soft:
            print("      ~ " + s)
    print(f"{n} exercises, {fails} to fix")
    return 1 if fails or not n else 0


if __name__ == "__main__":
    sys.exit(main(["" ] + sys.argv[1:]))
