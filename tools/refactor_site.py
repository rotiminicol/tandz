#!/usr/bin/env python3
"""Split the exported Webflow pages into editable source fragments."""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"

PAGE_LABELS = {
    "home": "Home",
    "studio": "Studio",
    "process": "Process",
    "projects": "Projects",
    "project-enquiry": "Project Enquiry",
    "contact": "Contact",
}


def slug_for(route: Path) -> str:
    parts = route.parent.relative_to(ROOT).parts
    if not parts:
        return "home"
    if parts[0] == "projects":
        return "projects/" + parts[1]
    return parts[0]


def section_name(slug: str, node, index: int) -> str:
    classes = node.get("class", [])
    cls = " ".join(classes).lower()
    if slug == "home":
        names = ["hero", "studio-intro", "about", "featured-works", "approach", "client-words"]
        return names[index - 1] if index <= len(names) else f"section-{index}"
    if slug == "studio":
        names = ["hero", "building-design", "values", "director", "recognition"]
        return names[index - 1] if index <= len(names) else f"section-{index}"
    if slug == "process":
        return "intro" if index == 1 else "steps"
    if slug == "project":
        return "project-list"
    if slug == "project-enquiry":
        return "enquiry-form"
    if slug == "contact":
        return "contact-details"
    if slug.startswith("projects/"):
        return "project-details"
    return re.sub(r"[^a-z0-9]+", "-", cls).strip("-") or f"section-{index}"


def read_head(raw: str) -> str:
    match = re.search(r"<head\b[^>]*>(.*?)</head>", raw, flags=re.I | re.S)
    if not match:
        raise RuntimeError("Could not find <head>")
    return match.group(1).strip() + "\n"


def document_prefix(raw: str) -> tuple[str, str]:
    head = re.search(r"<head\b[^>]*>", raw, flags=re.I)
    head_close = re.search(r"</head>", raw, flags=re.I)
    body = re.search(r"<body\b[^>]*>", raw, flags=re.I)
    if not head or not head_close or not body:
        raise RuntimeError("Could not find document wrapper tags")
    prefix = raw[:head.start()] + head.group(0) + "\n"
    body_open = raw[head_close.end():body.end()] + "\n"
    return prefix, body_open


def outer(node) -> str:
    return str(node).strip() + "\n"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def main() -> None:
    if SRC.exists():
        shutil.rmtree(SRC)
    (SRC / "shared").mkdir(parents=True)
    (SRC / "pages").mkdir(parents=True)

    html_pages = sorted(ROOT.glob("**/index.html"))
    html_pages = [p for p in html_pages if ".git" not in p.parts and "src" not in p.parts]
    shared_global = None

    for route in html_pages:
        slug = slug_for(route)
        page_dir = SRC / "pages" / slug
        page_dir.mkdir(parents=True, exist_ok=True)
        raw = route.read_text(encoding="utf-8", errors="ignore")
        soup = BeautifulSoup(raw, "html.parser")
        wrapper = soup.select_one(".page-wrapper")
        if wrapper is None:
            raise RuntimeError(f"No .page-wrapper in {route}")
        nav = wrapper.find("nav", recursive=False)
        main = wrapper.find("main", recursive=False)
        footer = main.find("footer", recursive=False) if main else None
        global_styles = wrapper.find(class_="global-styles", recursive=False)
        if not nav or not main or not footer:
            raise RuntimeError(f"Missing layout element in {route}")
        if shared_global is None:
            shared_global = outer(global_styles)
        elif outer(global_styles) != shared_global:
            raise RuntimeError(f"Global styles differ in {route}")

        layout = page_dir / "layout"
        sections = page_dir / "sections"
        layout.mkdir(parents=True, exist_ok=True)
        sections.mkdir(parents=True, exist_ok=True)

        # Preserve the exact head per route because titles and inline page CSS differ.
        write(page_dir / "head.html", read_head(raw))
        prefix, body_open = document_prefix(raw)
        write(page_dir / "document-prefix.html", prefix)
        write(page_dir / "body-open.html", body_open)
        write(layout / "navbar.html", outer(nav))
        write(layout / "footer.html", outer(footer))
        write(layout / "wrapper.html", f'<div class="{ " ".join(wrapper.get("class", [])) }">\n')
        write(layout / "main-open.html", str(main).split("</main>", 1)[0].split(">", 1)[0] + ">\n")

        # Keep page-specific pre-content such as page CSS and preloaders in source order.
        chrome = []
        for child in wrapper.find_all(recursive=False):
            if child is global_styles or child is nav or child is main:
                continue
            chrome.append(outer(child))
        write(layout / "chrome.html", "\n".join(chrome))

        content_index = 0
        for child in main.find_all(recursive=False):
            if child is footer:
                continue
            content_index += 1
            name = f"{content_index:02d}-{section_name(slug, child, content_index)}.html"
            write(sections / name, outer(child))

        # Preserve Webflow/runtime scripts that sit after .page-wrapper in the body.
        body_children = soup.body.find_all(recursive=False)
        wrapper_index = next(i for i, child in enumerate(body_children) if child is wrapper)
        runtime = "\n".join(outer(child) for child in body_children[wrapper_index + 1:])
        write(layout / "runtime.html", runtime)

        output = "/" if slug == "home" else f"/{slug}/"
        metadata = {
            "name": PAGE_LABELS.get(slug, slug.split("/")[-1].replace("-", " ").title()),
            "source": slug,
            "output": output,
            "sectionCount": content_index,
        }
        write(page_dir / "page.json", json.dumps(metadata, indent=2) + "\n")

    write(SRC / "shared" / "global-styles.html", shared_global or "")
    print(f"Refactored {len(html_pages)} pages into {SRC}")


if __name__ == "__main__":
    main()
