# Feder Roadmap

This is the plan for the next versions of Feder: what each release contains, how it will work and what still needs deciding. It is a plan, not a promise. Details change as the work shows what fits, and this file changes with them.

Suggestions are welcome as an [issue](https://github.com/netlusche/Feder/issues).

**Status:** 📝 Planned · 🚧 In progress · ✅ Done

## Overview

| Version | Theme | Status | Main points |
|---|---|---|---|
| [1.4.0](#140--tidy-code-formatted-editor) | Tidy code, formatted editor | 📝 Planned | Code split into modules, formatted Markdown in the editor, hidden markup in focus and Hemingway mode |
| [1.5.0](#150--overview-and-safety) | Overview and safety | 📝 Planned | Outline, drafts for new documents, cursor position per file, clear Open Recent |
| [1.6.0](#160--language-and-export) | Language and export | 📝 Planned | Spell checking, custom templates for Word and ODT |
| [Later](#later) | Ideas | 💭 | Project or book mode |

The order is deliberate. 1.4.0 splits the code into modules, so every later feature gets its own place instead of growing one large file. The Markdown parser from 1.4.0 is also the base for the outline (1.5.0) and for skipping code and links in the spell checker (1.6.0).

---

## 1.4.0 – Tidy code, formatted editor

**Goal:** the code becomes a package of small modules without changing anything for users. Then the editor learns to show Markdown formatting directly: bold looks bold, headings are larger, and the Markdown characters fade into the background. In focus and Hemingway mode they disappear completely, except on the line you are writing.

The work has two phases. **Phase 1 is finished and checked before phase 2 starts.**

### Phase 1: Modules (internal, no new behavior)

`feder.py` (about 2,000 lines) becomes a package. The app must behave exactly as before.

#### Structure

`feder.py` stays as a **slim launcher**: shebang, `gi.require_version`, the real program folder added to `sys.path`, import of the package, `main()`. This keeps `install.sh`, the `~/.local/bin/feder` symlink, the `.desktop` file (`Exec=…/feder.py %F`) and starting from the repository working.

The package is called **`federapp/`**, not `feder/`, which would clash with `feder.py` on import.

| Module | Responsibility | GTK |
|---|---|---|
| `__init__.py` | `APP_ID`, `APP_NAME`, `VERSION` (the one place to bump the version) | no |
| `textutil.py` | `count_words`, `sentence_bounds`, `title_from_markdown` | no |
| `mermaid.py` | `mermaid_blocks`, `has_mermaid_html` | no |
| `i18n.py` | `_`, `ngettext`, `N_`, `system_language`, `translation_for`, `setup_language`, `num` | GLib only |
| `system.py` | `os_release`, `install_command` | no |
| `config.py` | `CONFIG_PATH`, `load_config`, `save_config` | GLib only |
| `resources.py` | `HERE`, `data_file`, `read_data`, `welcome_text`, `preview_script`, preview CSS/JS, HTML template, Mermaid constants | GLib only |
| `render.py` | `Renderer` (pandoc, python-markdown, plain text) | Gio |
| `editor.py` | `Editor` (formatting, smart lists, focus mode, Hemingway blocking) | yes |
| `preview.py` | `Preview` (WebKit view) | yes |
| `export.py` | `print_to_pdf`, `run_hidden_js`, pandoc call, standalone HTML, replacing Mermaid blocks with images | yes |
| `preferences.py` | `show_preferences(window)` | yes |
| `window.py` | `FederWindow`, window CSS, file dialogs, toasts | yes |
| `app.py` | `FederApp`, `main()` | yes |

Imports only go one way. Each arrow points from a group to the groups that import it:

```mermaid
flowchart BT
    base["__init__ · textutil · mermaid"] --> core["i18n · config · system · resources"]
    core --> parts["render · editor · preview · export"]
    parts --> prefs["preferences"]
    prefs --> win["window"]
    win --> app["app"]
    app --> launcher["feder.py"]
```

#### Rules

- **No circular imports.** Modules without GTK (`textutil`, `mermaid`, later `inline_markup`) import nothing from `gi`, so they can be tested without a display.
- **Language is read at runtime.** `setup_language()` sets the interface language after the modules are imported. Other modules must never copy it with `from .i18n import LANG`, because they would keep `"en"` forever. They call `i18n.lang()` instead.
- **`num()` moves to `i18n`**, because the number format depends on the language. `textutil` stays free of dependencies.
- **`HERE` points to the program folder**, the parent of `federapp/`, so `data/`, `icons/` and `locale/` are found. That stays true when Feder is started through the symlink.
- **Export:** the actual work (pandoc, PDF printing, drawing diagrams) moves to `export.py` as functions with parameters. File dialogs and toasts stay in the window.
- Code style and comments as before, no new dependencies.

#### Tools

- **`install.sh`** also copies `federapp/`, without `__pycache__`. `--uninstall` already removes the whole program folder. Older installations are updated without special handling.
- **`tools/update-translations.sh`** scans `feder.py` and every file in `federapp/`, and reads `VERSION` from `federapp/__init__.py`. In `po/feder.pot` only file references and the order of entries may change. Comparing the sorted message IDs before and after must show no difference.
- `.gitignore` already ignores `__pycache__/`.

#### Acceptance

1. `python -m compileall feder.py federapp` runs without errors.
2. Smoke tests in `tests/` (only `unittest`, no GTK) for `count_words`, `sentence_bounds`, `title_from_markdown` and `mermaid_blocks`.
3. `./install.sh` into a temporary `HOME` and `XDG_DATA_HOME`: every file in the right place, `--uninstall` removes everything.
4. A manual checklist confirms that nothing changed: start with and without a file, Open, Open Recent, restoring the last document, Save, auto-save, every formatting button, preview including Mermaid, focus mode, Hemingway mode, writing goal, Preferences, language, every export, light and dark.

### Phase 2: Formatted and hidden markup

**Display only.** File contents, saving, auto-save, export, undo, search and statistics stay as they are.

#### Stage 1: Formatted markup (all modes)

- Markdown characters appear faded: `**`, `__`, `*`, `_`, `~~`, `` ` `` around inline code, the `#` of headings, and `[`, `](url)` of links.
- The text in between is formatted:
  - bold, italic, strikethrough
  - inline code in monospace with a subtle background
  - headings H1 to H3 larger (scale 1.6, 1.35, 1.15) and bold, H4 to H6 bold only
- Colors for light and dark mode, updated in `update_scheme()` like the existing focus dimming.

#### Stage 2: Hidden markup (focus and Hemingway mode only)

- The faded characters become invisible (`invisible` property of `GtkTextTag`), similar to Obsidian's live preview.
- **The line with the cursor always shows its Markdown**, faded as in stage 1, and hides it again when the cursor leaves. With a selection, every selected line shows its Markdown.
- Outside the cursor line, links show only their text.
- The focus dimming (current sentence bright, the rest dimmed) keeps working as before and keeps the highest priority. Typewriter scrolling stays correct.
- Hemingway mode keeps blocking deletion. Invisible characters can never be deleted or changed by any route, and the formatting buttons keep working correctly.

#### Left as they are

Always visible, no special formatting: list markers (`-`, `*`, `1.`, `- [ ]`), quote `>`, tables, fenced code blocks including Mermaid, footnotes, HTML, images `![…](…)`, front matter. Inside code blocks and inline code no other markup is recognized. Escapes like `\*` are not markup.

#### Preferences

A new group **Editor** with two switches, both taking effect at once:

| Setting | Config key | Default |
|---|---|---|
| Show formatting in the editor | `inline_format` | on |
| Hide Markdown characters in focus and Hemingway mode | `hide_markup` | on, only available when the first switch is on |

Missing keys in existing configurations count as the default.

#### Technical design

- **Parser without GTK** in `federapp/inline_markup.py`: `inline_spans(text) -> list[(start, end, kind)]` with kinds such as `marker`, `bold`, `italic`, `strike`, `code`, `h1` … `h6`, `link_text`, `link_url`.
  - Offsets count characters, not bytes, so they fit `get_iter_at_offset` (umlauts and emoji).
  - Bold and italic follow a simplified version of the CommonMark rules for delimiter runs, so that `***bold italic***`, nested `**bold _italic_**` and `snake_case_word` (not italic) come out right.
  - Unfinished markup while typing (`**bold` without an end) is not formatted.
- **Tags** in `federapp/markup_tags.py`, all prefixed `feder-`. Priority: format tags < marker and hide tags < focus dimming.
- **GtkSourceView highlighting stays.** Its tags have a lower priority, so the new formatting wins where both apply. Marker colors are set explicitly so the two don't fight.
- **Performance**, goal: smooth typing at 20,000+ words.
  - When a file is loaded, the whole document is tagged once.
  - After an edit, only the affected paragraphs are tagged again, debounced like the focus update.
  - Fences are the exception: typing ```` ``` ```` changes how the whole rest of the document is read. So a fast line scan finds all code blocks first, and the whole document is tagged again only if the code blocks changed.
  - When the cursor moves in stage 2, only the old and the new cursor line are switched.
- **Checkpoint for invisible text:** before building stage 2 out, a small prototype checks how GtkTextView behaves with invisible text: arrow keys, Home and End, mouse click, double-click to select a word, wrapping, cursor positions set by code (session restore, search). If the cursor can end up inside hidden text, the problem and a proposed solution come first, before any larger rework.

#### Translations and documentation

- All new interface texts use `_()`, German translations in `po/de.po`, compiled `.mo`.
- `CHANGELOG.md`: section `[Unreleased]` with Added and Changed, the modules listed under Changed as internal.
- `README.md` and `README.de.md`: Writing, Focus and Hemingway features, project structure, known limitations.

#### Tests

1. Unit tests for `inline_spans()` (only `unittest`, no GTK), at least:
   - bold, italic with `*` and `_`, `***`, nesting, strikethrough
   - inline code containing `**`
   - headings H1 to H6, `#` without a space (not a heading)
   - links, images (ignored), escapes
   - code blocks including Mermaid (ignored)
   - unfinished markup
   - umlauts and emoji (offsets)
   - `snake_case_word` (not italic)
2. `python -m compileall feder.py federapp` and all tests pass.
3. Manual checklist:
   - normal, focus and Hemingway mode, light and dark, both switches on and off
   - cursor navigation, selection, formatting buttons, undo, search
   - auto-save, a large document, exports unchanged

---

## 1.5.0 – Overview and safety

**Goal:** finding your way in long documents, and losing nothing, not even in a document that was never saved.

### Outline

- A button in the header bar opens a **popover with all headings**, indented by level. A popover keeps the window calm, where a fixed sidebar would compete with the split view.
- A click moves the cursor to the heading, scrolls it into view, and the preview follows through the existing scroll sync.
- The heading at the cursor is highlighted.
- Uses the heading recognition from 1.4.0, so headings inside code blocks are ignored.
- **Open:** keyboard shortcut (Ctrl+Shift+O is already the task list); whether Setext headings (text underlined with `===` or `---`) are included.

### Drafts for new documents

- With auto-save on, a document that was **never saved** is kept as a draft two seconds after you stop typing, in `~/.local/share/feder/drafts/`.
- Closing Feder no longer asks “Save changes?” for it: the draft is kept, and the next start opens it again with the cursor where it was.
- Saving it for the first time turns it into a normal file and removes the draft. An empty document leaves no draft. The introduction text is never a draft.
- With auto-save off, nothing changes: Feder asks as before.
- Works together with session restore: the last session is either a file or a draft, never both.
- **Open:** what happens with “New” or “Open” while a draft has content. Proposal: one draft at a time, Feder asks before replacing it. Alternatively several drafts with a small list.

### Cursor position per file

- Every file in Open Recent reopens where you left it, not only the last one.
- Config key `cursors`: file path → character offset, saved when switching documents and when closing.
- Only kept for files in the Open Recent list, so it doesn't grow forever.
- Replaces `last_cursor`. Old configurations are taken over.

### Clear list for Open Recent

- A **Clear List** entry at the end of the Open Recent submenu.
- Clears Feder's own list and the stored cursor positions. The system-wide recent files (GTK's recent manager) are not touched.
- No confirmation, since nothing is deleted except the list itself.

---

## 1.6.0 – Language and export

**Goal:** Feder points out typos, and Word and ODT exports can use your own layout.

### Spell checking

- Based on **libspelling**, the spell checker for GTK 4 and GtkSourceView 5. gspell only exists for GTK 3.
- **Optional dependency.** libspelling is missing on Ubuntu 24.04 and Linux Mint 22. Without it, Feder works as before, without spell checking, just as Word and ODT export without pandoc.
  - Packages: Arch/Manjaro `libspelling`, Debian 13 and Ubuntu 24.10+ `gir1.2-spelling-1`, Fedora `libspelling`.
  - Dictionaries come from the system (hunspell, through enchant). `install.sh` mentions what is missing.
- Misspelled words are underlined, the context menu offers suggestions.
- **Not checked:** code blocks, inline code, URLs and Markdown characters, using the regions from 1.4.0.
- Preferences: spell checking on or off (default on, if available) and the language (default: the interface language).
- Hemingway mode: replacing a word with a suggestion would delete text, so it stays blocked.
- **Open:** whether the language can be set per document.

### Custom templates for Word and ODT

- Preferences get an **Export** group with one template file each for Word (`.docx`) and ODT (`.odt`), with a button to go back to the default.
- Feder passes the template to pandoc as `--reference-doc`.
- If the template file is missing, Feder exports without it and says so.
- The READMEs explain how to start a template: `pandoc -o template.docx --print-default-data-file reference.docx`
- **Open:** a button that creates such a starting template directly.

---

## Later

Ideas without a version yet:

- **Project or book mode:** several Markdown files as chapters of one work, with an order, an overview across all chapters and a combined export. Builds on the modules (1.4.0) and the outline (1.5.0).

---

## How a release is made

1. A branch per release, for example `release/v1.5.0`, or `feature/…` for larger work.
2. Small commits with clear messages, `CHANGELOG.md` under `[Unreleased]`.
3. Before the release: version in `federapp/__init__.py`, translations updated, READMEs and screenshots, the changelog section gets its version and date.
4. Pull request to `main`, then the tag `vX.Y.Z` on the merge commit.
5. GitHub release “Feder X.Y.Z” with an introduction, ✨ Highlights, 📦 Update, 📝 Notes and a link to the changelog.
6. This roadmap gets its status updated.
