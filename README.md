# Tandz site

This repository contains the static export of the Tandz / BCG Building Design site. The original Webflow export was split into an editable source tree so developers can work on one page section at a time instead of editing 25 large generated HTML files.

## Source layout

```text
src/
├── shared/
│   └── global-styles.html          # Shared Webflow global styles
└── pages/
    ├── home/
    │   ├── head.html               # Page title, metadata and page CSS
    │   ├── layout/
    │   │   ├── navbar.html
    │   │   ├── footer.html
    │   │   ├── chrome.html         # Preloader and page-specific chrome
    │   │   └── runtime.html        # Page scripts after the main wrapper
    │   └── sections/
    │       ├── 01-hero.html
    │       ├── 02-studio-intro.html
    │       ├── 03-about.html
    │       ├── 04-featured-works.html
    │       ├── 05-approach.html
    │       └── 06-client-words.html
    ├── studio/sections/
    ├── process/sections/
    ├── project/sections/
    ├── project-enquiry/sections/
    ├── contact/sections/
    └── projects/<project-slug>/sections/
```

Each page has its own `page.json` describing the output route. Project detail pages live under `src/pages/projects/<project-slug>/`, which keeps each project’s metadata and gallery markup together.

## Editing workflow

1. Edit the relevant file in `src/pages/<page>/sections/` or `src/pages/<page>/layout/`.
2. Run:

   ```bash
   python3 tools/build_site.py
   ```

3. Preview the generated site with:

   ```bash
   python3 server.py 8090
   ```

The generated public files remain at their existing paths (`/`, `/studio/`, `/process/`, `/project/`, `/projects/<slug>/`, and so on), so existing links do not need to change.

## Important

Treat `src/` as the source of truth. The root `index.html` files are generated output and should not be edited directly. The split preserves the existing Webflow classes, assets, page metadata, and runtime scripts; this refactor changes the file organization, not the site design.

The extraction utility is kept at `tools/refactor_site.py` for rebuilding the source tree from a clean original export. It is normally a one-time migration tool; day-to-day work should use `tools/build_site.py`.
