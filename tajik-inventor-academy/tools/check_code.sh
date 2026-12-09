#!/bin/sh
# Санҷиши синтаксиси ҳамаи кодҳо: C++ (g++ бо stub-ҳои Arduino) ва MicroPython (py_compile).
set -e
D=$(cd "$(dirname "$0")" && pwd); T=$(mktemp -d)
node "$D/extract_code.mjs" "$T" > /dev/null
fails=0
for f in "$T"/*.ino; do printf '#include "Arduino.h"\n' > "$T/_t.cpp"; cat "$f" >> "$T/_t.cpp"
  if g++ -std=gnu++17 -fsyntax-only -Wall -Wno-unused -I "$D/arduino_stubs" "$T/_t.cpp" 2> "$T/err"; then echo "✔ $(basename "$f")"; else echo "✗ $(basename "$f")"; cat "$T/err"; fails=$((fails+1)); fi; done
for f in "$T"/*.py; do python3 -m py_compile "$f" && echo "✔ $(basename "$f")" || fails=$((fails+1)); done
rm -rf "$T"; echo "Хатоҳо: $fails"; [ "$fails" -eq 0 ]
