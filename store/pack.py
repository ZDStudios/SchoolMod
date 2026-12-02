"""Build the Chrome Web Store zip: store/schoolmod-extension-<version>.zip.

Packs the extension/ folder (manifest.json at the top of the zip), leaving out
README files, the Mathspace dev pages and the held-back Education Perfect
module: the same set CI packages.
Run from anywhere:  python store/pack.py
"""
import json
import pathlib
import zipfile

root = pathlib.Path(__file__).resolve().parent.parent
ext = root / 'extension'
version = json.loads((ext / 'manifest.json').read_text(encoding='utf-8'))['version']
out = root / 'store' / f'schoolmod-extension-{version}.zip'

# Mathspace dev pages never ship. Education Perfect (BetterEP+) is held back
# until it's ready (SM.FEATURES.educationPerfect in shared/settings.js).
skip_dirs = {ext / 'sites' / 'mathspace' / 'dev', ext / 'sites' / 'educationperfect'}
files = sorted(
    p for p in ext.rglob('*')
    if p.is_file()
    and p.suffix.lower() != '.md'
    and not any(d in p.parents for d in skip_dirs)
)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in files:
        z.write(p, p.relative_to(ext).as_posix())
print(f'{out.relative_to(root)}  ({len(files)} files, {out.stat().st_size // 1024} KB)')
