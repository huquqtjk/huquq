"""Finds texts that are used but not translated, and texts nobody uses.

Run from the project folder: python3 tool/check_strings.py
"""
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
table = (root / "lib/core/l10n/strings.dart").read_text(encoding="utf-8")
defined = set(re.findall(r"^  '([A-Za-z0-9.]+)': \[", table, re.M))
code = "\n".join(
    p.read_text(encoding="utf-8")
    for p in (root / "lib").rglob("*.dart")
    if p.name != "strings.dart"
)
literals = set(re.findall(r"'([a-zA-Z]+(?:\.[A-Za-z0-9]+)+)'", code))
prefixes = {k.split(".")[0] for k in defined}
used = {s for s in literals if s.split(".")[0] in prefixes and not s.endswith(".dart")}
for name in ("calc", "whatif", "goal", "reports", "backup"):
    used |= {f"{name}.title", f"{name}.about"}
for name in ("offline", "gpa", "scale", "unofficial"):
    used |= {f"about.{name}.title", f"about.{name}.text"}
    used.discard(f"about.{name}")
used |= {"method.letter.about", "method.linear.about"}
missing, unused = sorted(used - defined), sorted(defined - used)
print("missing:", missing)
print("unused:", unused)
sys.exit(1 if missing else 0)
