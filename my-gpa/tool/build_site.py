"""Prepares the installable web version for GitHub Pages.

    flutter build web --release --no-web-resources-cdn --pwa-strategy=none --base-href /huquq/my-gpa/
    python3 tool/build_site.py

Copies build/web to site/, drops the files that are never requested and writes
the offline file list into sw.js.
"""
import hashlib
import json
import pathlib
import shutil

root = pathlib.Path(__file__).resolve().parent.parent
source, site = root / "build/web", root / "site"
shutil.rmtree(site, ignore_errors=True)
shutil.copytree(source, site)

unused = [
    "canvaskit/chromium", "canvaskit/experimental_webparagraph", "canvaskit/skwasm.js",
    "canvaskit/skwasm.wasm", "canvaskit/skwasm_heavy.js", "canvaskit/skwasm_heavy.wasm",
    "flutter_service_worker.js", ".last_build_id", "flutter.js",
]
for name in unused:
    path = site / name
    if path.is_dir():
        shutil.rmtree(path)
    else:
        path.unlink(missing_ok=True)
for path in [*site.rglob("*.symbols"), *site.rglob("*.map")]:
    path.unlink()

skip = {"sw.js", "download.html"}
files, digest = [], hashlib.sha256()
for path in sorted(p for p in site.rglob("*") if p.is_file()):
    name = path.relative_to(site).as_posix()
    if name in skip or name.startswith("qr/"):
        continue
    files.append(name)
    digest.update(name.encode() + b"\0" + path.read_bytes())
worker = (site / "sw.js").read_text(encoding="utf-8")
worker = worker.replace("__VERSION__", digest.hexdigest()[:12])
worker = worker.replace("__FILES__", json.dumps(["./", *files], indent=2))
(site / "sw.js").write_text(worker, encoding="utf-8")
size = sum((site / f).stat().st_size for f in files)
print(f"{len(files)} files, {size / 1e6:.1f} MB")
for f in sorted(files, key=lambda f: -(site / f).stat().st_size)[:8]:
    print(f"  {(site / f).stat().st_size / 1e6:6.2f}  {f}")
