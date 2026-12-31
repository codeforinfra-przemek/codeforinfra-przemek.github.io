"""Check simple source permalinks and a local Jekyll build with Python 3."""
import re
import sys
import xml.etree.ElementTree as ET
from html import unescape
from pathlib import Path
from collections import defaultdict

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "_site"
paths = defaultdict(list)

for p in root.rglob("*"):
    rel = p.relative_to(root)
    if any(x.startswith(("_", ".")) or x in ("node_modules", "vendor") for x in rel.parts):
        continue
    if not p.is_file() or p.suffix not in {".md", ".html", ".xml"}:
        continue
    text = p.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        continue
    header = text.split("\n---", 1)[0].splitlines()
    fields = dict(line.split(":", 1) for line in header if ":" in line and not line.startswith(("#", " ")))
    if fields.get("published", "").strip() == "false":
        continue
    default = "/" + rel.with_suffix(".html" if p.suffix == ".md" else p.suffix).as_posix()
    url = fields.get("permalink", default).strip().strip('"\'')
    dest = url.removeprefix("/") + ("index.html" if url.endswith("/") else "")
    paths[dest].append(str(rel))

issues = []
for dest, sources in paths.items():
    if len(sources) > 1:
        issues.append(f"{dest} used by {sources}")
    if not (output / dest).is_file():
        issues.append(f"Missing build output for {dest}")
for filename, needle in (
    ("ansible-quick-guide.html", "{{ inventory_hostname }}"),
    ("django-k8s-helm.html", "{{ .Values.image.repository }}:{{ .Values.image.tag }}"),
):
    body = (output / filename).read_text(encoding="utf-8")
    if needle not in unescape(re.sub("<[^>]+>", "", body)):
        issues.append(f"Missing template expression in {filename}")
index = (output / "index.html").read_text(encoding="utf-8")
groups = re.findall(r'<article class="entry" data-topics="([^"]*)"', index)
old = ["old" in tags.split("|") for tags in groups]
if old != sorted(old) or not old:
    issues.append("Article order is incorrect")
if (output / "_study").exists():
    issues.append("Study notes leaked into the public build")
ET.parse(output / "feed.xml")
if issues:
    raise SystemExit("\n".join(issues))
print(f"Checked {len(paths)} page and feed destinations, {len(groups)} articles, templates and feed")
