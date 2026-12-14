# עורך נוסחי התפילה

A Hebrew siddur editor intended for desktop and mobile use.

## Agreed direction

- Use React and TypeScript for the UI, with Tauri 2 as the agreed starting direction for desktop and mobile packaging.
- A siddur version contains all prayer elements listed in [the default entity structure](entities.md).
- Build a reusable component for editing one prayer element at a time. The component may use an existing, commonly used editor component as its foundation.
- Keep full-siddur navigation and version management outside the single-element editing component.

## Markdown input and output

The authoritative draft contract is [Siddur Markdown file format](docs/file-format.md), with a complete [sample file](examples/sample-siddur.md).

The editor reads and writes a Markdown file. Its headings match the names and hierarchy in [entities.md](entities.md): section headings contain the corresponding prayer-element headings and their text.

The single-element component edits the text belonging to the selected element. The containing application connects that edit to the corresponding part of the siddur Markdown file.

The draft contract documents heading levels, import/export behavior, current limitations, and open compatibility decisions.

## Agreed scripture and variant conventions

These conventions are implemented; markers remain editable in the source. See the [format contract](docs/file-format.md#agreed-scripture-and-variant-notation) for examples, limits, and remaining decisions.

- Shared scripture passages use references such as `{{scripture: תהילים 145:1-21}}` instead of duplicating verses in every nusach.
- Optional passages are variants. The two kinds use `[טקסט חלופי]` and `[[טקסט חלופי]]`, without labels or conditions.
- Variants are independent and never nested; neither kind may contain another variant. The toolbar inserts the markers, distinct styles identify each kind, and malformed variants are underlined. Settings includes an editable local shared scripture collection; unresolved references are explicitly shown.

## Single-element editor

- Edit Hebrew text with right-to-left layout.
- Support text selection, copy/paste, and undo/redo.
- Allow insertion and editing of niqqud (ניקוד).
- Offer niqqud choices in a scrollable vertical ruler on the right, highlighting the caret letter’s active marks.
- Preserve the target letter and editing position while using the ruler. Choosing a niqqud mark applies it to the target Hebrew letter and returns focus to the text.
- Receive the selected element's name and text, and report text changes to the containing application.

The first implementation's character picker covers niqqud, not punctuation. Cantillation marks and other special characters are outside this initial picker scope.

## Decisions still open

- How the niqqud popup opens.
- Which niqqud marks appear in the popup and their order.
- How the target letter is chosen, and how existing niqqud is replaced or removed.
- Which existing editor component, if any, forms the foundation.
- The detailed Markdown file contract and the component's public interface.

## Run the working sketch

```sh
npm install
npm run dev
```

Open the local URL printed by the development server. `npm run build` checks TypeScript and builds the app.

The app starts with no document open. New creates an empty siddur with its mandatory sections; Open loads an existing file. Use the section navigation to select any prayer element in the active structure (53 in the bundled default). Sections only group the listed elements. Place the caret on a letter and choose a mark from the right-side ruler. Active marks are highlighted; the others are dimmed. Vowels replace existing vowels; dagesh and shin/sin dots are handled separately. The ruler also offers removal of the letter's niqqud.

The layout adapts to narrow screens. The File menu provides New, Open, Save, and Save As. New creates mandatory sections and their elements from the active structure (bundled default: `entities.md`), with section headings at level 1 and element headings at level 2. Open accepts Markdown, fills in missing mandatory sections, and completes elements in included sections with blank text. Every listed prayer element can be edited independently. Section headings serve only to group elements. Additional headings and text are preserved on export. The navigation is available on desktop and mobile. Save writes back to the opened file in the desktop app and in browsers supporting File System Access. Save As chooses a new destination, suggesting the nusach name plus `.md`. Other browsers download a copy. New, Open, and Close offer Save / Discard / Cancel for unsaved changes; browser tab closure uses the browser’s own warning. A download does not mark the document saved because its completion cannot be verified.

The title contains an editable **שם הנוסח:** field. The name is stored in a Markdown comment (`nusach-name` with a JSON string value) and new-file/Save As dialogs suggest the name field followed by `.md`; opening a file sets the name from its filename without the `.md` (or `.markdown`) extension. The title shows the opened filename and a modified indicator. Editing the name field does not rename an existing file; use Save As to choose a new filename.

View → Settings opens System, Light, Dark, and Charcoal theme selection, plus prayer-text font and size controls with a pointed Hebrew preview. Font and size preferences persist on this device and do not change Markdown content. Font choices use Noto Serif Hebrew, Arial, or Times New Roman with fallbacks. The choice persists on this device. System follows the device appearance setting.

The File / Edit / View / Help menus, collapsible sidebar, and status bar follow a file-editor layout. Duplicate file toolbar buttons and the extra app title row are omitted. Text undo/redo includes niqqud operations and works across element switches. Common Cmd/Ctrl shortcuts are supported. Text edits remain in memory until saved. The popup trigger and letter-targeting interaction are provisional for evaluation.


## Desktop application

The Tauri 2 host lives in `src-tauri/`. Build prerequisites are Rust and the platform’s native build tools (Xcode Command Line Tools on macOS), plus the Node dependencies.

```sh
npm run desktop:dev
npm run desktop:build
```

The macOS build produces an `.app` and `.dmg` under `src-tauri/target/release/bundle/`. Desktop Open and Save As use native dialogs. Save updates the current file using a temporary file and atomic replacement. Window close and application quit request confirmation when modified. The current menus are inside the app window. Heebo and Noto Serif Hebrew are bundled locally with their OFL licenses, so the default typography works offline. Arial and Times New Roman use system fonts. Distribution signing/notarization remains separate work.

```sh
npm test
npm run build
```

The frontend build and 14 frontend tests pass. The release-mode native tests pass for UTF-8 Hebrew/niqqud file replacement and preservation of existing content on a failed save. The macOS Apple Silicon app and DMG have been built successfully. Native UI checks covered New, Save, saving back to the same file, reopening the saved Hebrew content, Save As, and unsaved-edit Cancel/Discard.

This session’s Rust toolchain is isolated in `/private/tmp/nusach-toolchain/`; no shell configuration was changed. To reuse it while it remains available:

```sh
PATH=/private/tmp/nusach-toolchain/cargo/bin:$PATH CARGO_HOME=/private/tmp/nusach-toolchain/cargo RUSTUP_HOME=/private/tmp/nusach-toolchain/rustup npm run desktop:build
```

For future builds, install Rust normally or use an equivalent isolated toolchain. Tauri CLI 2.13.0 is pinned in the project dependencies.


## Editable app-wide structure

The bundled default is [entities.md](entities.md). The earlier [prayer-elements-structure.md](prayer-elements-structure.md) is the original reference list; runtime navigation uses the active entities structure.

The **מבנה הסידור** tab directly edits the two-level Markdown list. Import applies a validated external list, Export writes the draft to a separate file, and Reset restores the bundled default. Apply / Refresh validates the edited draft before changing navigation. The adjacent **עריכה** tab edits prayer text. Switching tabs retains both editors; unapplied structure drafts are also remembered locally. A valid structure has one or more sections, each with one or more elements; section names are unique, element names are unique within their section, and section names cannot also be element names. Blank lines and Markdown headings are allowed; unsupported list nesting and other text produce a line-specific error.

The active structure is remembered app-wide on this device, independently of the current siddur file. New and Open use it without rebuilding the application. Changes update navigation immediately after applying. Existing siddur text and headings are preserved, including removed/renamed elements; they become visible again if the corresponding structure names are restored. Missing elements in present sections and missing mandatory sections are added blank. Adding elements to an open document marks it modified. Structure changes reset text undo/redo history so undo cannot restore a document incompatible with the new navigation. Loading/exporting structure files never changes the opened siddur’s save destination.

Native verification also covers applying a custom structure and restoring the default navigation. The native dialog library is pinned through Cargo.lock; its current release avoids the earlier macOS directory/filename mix-up. macOS application Quit is routed through the same unsaved-change decision as closing the window.

The status bar shows the opened siddur’s full native path (selectable, with a tooltip), or explicitly indicates that a new document has not been saved. Browser sessions that cannot reveal a full path say so rather than inventing one. The Structure tab shows the loaded source path when available and distinguish it from the active copy stored in app settings; export reports the destination path.


Prayer text editing uses CodeMirror 6 with fixed Hebrew direction, wrapping, and a drawn bidi-aware caret. This replaces the native WebKit textarea, whose cursor could appear on the left of a new empty Hebrew line despite a correct logical selection offset. Document text, including niqqud and final newlines, is preserved. The reported מוֹדֶה אֲנִי paragraph was checked in an isolated native app along with further typing/Enter, undo, and niqqud selection. The user’s open document was not changed during these checks.

The application shell stays within the window. Menus, tabs, document controls, and the status bar remain visible while long prayer text scrolls inside CodeMirror. The section navigation and structure source textarea scroll independently.

## Section requirements

The Structure tab edits section requirements using חובה checkboxes or Markdown: `- [x]` means mandatory, `- [ ]` means optional. Plain legacy section lines default to mandatory; all existing bundled sections are mandatory. Apply refreshes navigation. Optional sections can be included per nusach using sidebar checkboxes. Exclusion preserves their text and is saved in the nusach file; mandatory sections remain included. See the [format contract](docs/file-format.md#mandatory-and-optional-sections).

Markers also support optional remark-first syntax: `["הערה" | טקסט]`, `[["הערה" | טקסט]]`, and `{{scripture: "הערה" | תהילים 145:1-21}}`. Click the ⓘ indicator to read the remark; edit its quoted source to change it. Existing markers without remarks remain valid.

Settings → Font also offers **סת״ם ספרד · Stam Sefarad CLM**, bundled unmodified from the supplied archive. The font preview includes `אַל־תֵּֽפֶן` for checking vowel/meteg positioning. Arial is the default and is activated once for existing installations by the latest update. Subsequent font selections are retained.

Niqqud is edited using the persistent vertical ruler on the right of the prayer editor. Every niqqud button uses the caret’s letter; its active marks are highlighted and other marks are dimmed. Vowels are in the right ruler; combining companion marks (meteg, dagesh and shin/sin dots) are in the bottom ruler. Clicking a mark applies it; clicking an active mark removes it. Vowels replace other vowels, while dagesh, shin/sin dots and meteg are handled separately. The ruler scrolls independently and keeps the editor selection when clicked.

The prayer font selector now contains only **סת״ם ספרד עם ניקוד** (the supplied StamSefaradNikudPrototype.ttf) and **Arial**. Arial remains the default; obsolete stored font choices fall back to Arial. Both niqqud rulers use the selected prayer font. The modified font, copyright notice, and supplied rebuild-source archive are packaged locally for offline use.
