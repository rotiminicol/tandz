#!/usr/bin/env python3
"""Build the public static pages from src/pages fragments."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.exists() else ""


def output_path(page_dir: Path, metadata: dict) -> Path:
    output = metadata["output"].strip("/")
    return ROOT / ("index.html" if not output else Path(output) / "index.html")


def build_page(page_dir: Path) -> tuple[Path, int]:
    metadata = json.loads(read(page_dir / "page.json"))
    layout = page_dir / "layout"
    parts = [read(page_dir / "document-prefix.html"), read(page_dir / "head.html"), "</head>\n", read(page_dir / "body-open.html")]
    parts += [read(layout / "wrapper.html"), read(SRC / "shared" / "global-styles.html"), read(layout / "chrome.html"), read(layout / "navbar.html")]
    parts.append(read(layout / "main-open.html"))
    section_files = sorted((page_dir / "sections").glob("*.html"))
    for section_file in section_files:
        parts.append(read(section_file))
    parts += [read(layout / "footer.html"), "</main>\n</div>\n", read(layout / "runtime.html"), "</body>\n</html>\n"]
    target = output_path(page_dir, metadata)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text("".join(parts), encoding="utf-8")
    return target, len(section_files)


def main() -> None:
    pages = sorted(SRC.glob("pages/**/page.json"))
    if not pages:
        raise SystemExit("No src/pages/*/page.json files found")
    built = []
    for metadata_file in pages:
        target, count = build_page(metadata_file.parent)
        built.append((target, count))
    print(f"Built {len(built)} pages from src/")
    for target, count in built:
        print(f"  {target.relative_to(ROOT)} ({count} sections)")


if __name__ == "__main__":
    main()
