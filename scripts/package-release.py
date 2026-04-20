"""Package snapshots under releases/ into drop-in ZIPs for GitHub Releases.

Run from the repo root:
    python scripts/package-release.py              # packs every releases/vX.Y.Z
    python scripts/package-release.py v2.0.1       # packs only that one
    python scripts/package-release.py extension    # packs current HEAD as 'dev'

The ZIPs are written to dist/ (gitignored). Each ZIP contains the extension
files at the root (manifest.json next to popup.html etc.), so a user can
unzip → chrome://extensions → Load unpacked → pick the folder.

Upload the resulting file as an asset on the matching GitHub Release.
"""
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RELEASES = os.path.join(ROOT, "releases")
DIST = os.path.join(ROOT, "dist")
os.makedirs(DIST, exist_ok=True)


def pack(src_dir: str, label: str) -> str:
    """Zip src_dir into dist/m-code-formatierer-<label>.zip, flat at root."""
    if not os.path.isdir(src_dir):
        raise SystemExit(f"not a directory: {src_dir}")
    out = os.path.join(DIST, f"m-code-formatierer-{label}.zip")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        for dirpath, _, files in os.walk(src_dir):
            for f in sorted(files):
                abs_p = os.path.join(dirpath, f)
                rel_p = os.path.relpath(abs_p, src_dir)
                zf.write(abs_p, rel_p)
    size_kb = os.path.getsize(out) / 1024
    print(f"wrote {out} ({size_kb:.1f} KB)")
    return out


def main(argv: list[str]) -> None:
    targets = argv[1:]
    if not targets:
        # default: every releases/vX.Y.Z/
        targets = sorted(
            v for v in os.listdir(RELEASES)
            if re.match(r"^v\d+\.\d+\.\d+$", v)
        )
        if not targets:
            raise SystemExit("no releases/vX.Y.Z folders found")

    for t in targets:
        if t == "extension":
            pack(os.path.join(ROOT, "extension"), "dev")
        elif re.match(r"^v\d+\.\d+\.\d+$", t):
            pack(os.path.join(RELEASES, t), t)
        else:
            print(f"skip: {t} (not 'extension' or 'vX.Y.Z')")


if __name__ == "__main__":
    main(sys.argv)
