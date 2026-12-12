# Changelog

All notable changes to Feder are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.3.0] – 2026-12-12

### Added
- **Open Recent** in the main menu: the last eight opened or saved files. Files that no longer exist are hidden; if one disappears in the meantime, Feder says so and removes it from the list.
- **Restore the last document:** started without a file, Feder reopens the document that was open when it was closed, with the cursor in the same place. A file passed on the command line always wins; an unsaved new document is not restored.
- **Preferences** in the main menu (<kbd>Ctrl</kbd>+<kbd>,</kbd>).
- **Writing goal** (off by default): a word goal, 1,000 unless you set another, shown as “420 / 1,000 words” with a slim progress bar next to the statistics: muted red, yellow from 50 %, green when the goal is reached. It counts the whole document or only the words written in this session (since the document was opened, never below zero). A short note appears once when the goal is reached.
- **Auto-save** (on by default): a document that has a file is saved two seconds after you stop typing, and before opening another document or closing Feder. The subtitle briefly shows “Saved automatically”. Can be switched off in Preferences. New, never-saved documents are not auto-saved yet.
- **Roadmap** section in the READMEs.

### Changed
- The language setting moved from the main menu to Preferences.
- With auto-save on, Feder no longer asks “Save changes?” for documents that have a file: they are saved instead. If saving fails, it asks as before.

## [1.2.0] – 2026-12-06

### Added
- **Mermaid diagrams.** Code blocks with the language `mermaid` (or pandoc's `{.mermaid}`) are drawn as diagrams in the live preview: flowcharts, sequence, class, state and Gantt diagrams, pie charts, mind maps and every other Mermaid diagram type.
- Mermaid 12.4.1 is included in `data/mermaid/` (MIT license), so diagrams work offline and need no Node.js, browser or pandoc filter. It is only loaded when a document contains a diagram.
- **Diagrams in all exports:** HTML and PDF contain them as vector graphics (the HTML needs no JavaScript), Word and ODT as high-resolution PNG images. A diagram with an error stays a code block and Feder shows a notice.
- **Diagram button** in the insert group and shortcut <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>M</kbd>: inserts an example flowchart in the interface language or turns the selection into a diagram block.
- Calm typing: while a diagram is invalid, the last working version stays visible (faded) with Mermaid's error message below. Diagrams that were drawn before appear instantly from a cache.
- Diagram colors for light and dark mode, pie charts in the GNOME palette.
- Introduction texts and READMEs describe diagrams, new screenshots in both languages.
- Mermaid's license in the About dialog.

### Changed
- The preview script moved to `data/preview.js`.
- The Word/ODT export runs through a shared pandoc helper that also cleans up temporary diagram images.

## [1.1.0] – 2026-11-28

### Added
- **English user interface.** Feder now speaks English and German and follows the system language (German for German systems, English otherwise).
- **Language menu** in the main menu (System Default, Deutsch, English), takes effect after a restart.
- **Save button** at the top left, next to Open and New.
- Introduction text in English (`data/welcome.en.md`), German text unchanged (`data/welcome.de.md`).
- **Support for common distributions:** the installer detects Arch/Manjaro, Debian/Ubuntu/Linux Mint and Fedora and prints the matching package command if dependencies are missing. It also checks for libadwaita 1.4 or newer.
- Installer messages in English and German, app menu entry with German name and description.
- Translation workflow with gettext (`po/`, `locale/`, `tools/update-translations.sh`).
- English README (`README.md`) and German README (`README.de.md`) with screenshots in both languages.

### Changed
- Numbers, shortcut names (Ctrl/Strg, Shift/Umschalt) and placeholder texts follow the interface language.
- The “pandoc is missing” hint shows the install command for the detected distribution.
- Exported HTML files carry the interface language in their `lang` attribute.
- Preview style moved to `data/preview.css`, introduction texts to `data/`.

### Fixed
- Word count now uses the singular for one word (“1 word” / „1 Wort“).

## [1.0.0] – 2026-11-27

### Added
- First release: Markdown editor with syntax highlighting, live preview (editor, split, preview), focus mode, Hemingway mode, formatting bar, search, statistics, full screen, light and dark mode.
- Export to Markdown, HTML, Word (DOCX) and LibreOffice (ODT) via pandoc and to PDF via WebKit, without LaTeX.
- German user interface, installer for `~/.local`.

[1.3.0]: https://github.com/netlusche/Feder/releases/tag/v1.3.0
[1.2.0]: https://github.com/netlusche/Feder/releases/tag/v1.2.0
[1.1.0]: https://github.com/netlusche/Feder/releases/tag/v1.1.0
[1.0.0]: https://github.com/netlusche/Feder/releases/tag/v1.0.0
