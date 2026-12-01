"""Build the submission ZIP files in deliverables/.

    python tools/package.py
"""
import pathlib
import subprocess
import sys
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "deliverables"
OUT.mkdir(exist_ok=True)

# Make sure the website embeds the current interpreter sources.
subprocess.run([sys.executable, str(ROOT / "tools" / "build_templates.py")], check=True)

SKIP_DIRS = {"deliverables", "__pycache__", "node_modules", ".git"}


def add_tree(zf, folder, prefix):
    for path in sorted(folder.rglob("*")):
        rel = path.relative_to(folder)
        if path.is_file() and not SKIP_DIRS.intersection(rel.parts) and path.suffix != ".pdf":
            zf.write(path, f"{prefix}/{rel.as_posix()}")


with zipfile.ZipFile(OUT / "website.zip", "w", zipfile.ZIP_DEFLATED) as zf:
    add_tree(zf, ROOT / "website", "website")

with zipfile.ZipFile(OUT / "CMPSC460_Language_Creator_AI_submission.zip", "w", zipfile.ZIP_DEFLATED) as zf:
    add_tree(zf, ROOT, "CMPSC460_Language_Creator_AI")

with zipfile.ZipFile(OUT / "screenshots.zip", "w", zipfile.ZIP_DEFLATED) as zf:
    for p in sorted((ROOT / "screenshots").glob("*.png")):
        zf.write(p, f"screenshots/{p.name}")

for z in sorted(OUT.glob("*.zip")):
    print(f"{z.relative_to(ROOT)}  {z.stat().st_size // 1024} KB")
