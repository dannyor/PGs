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

## Conditional prayer text

Use English flow directives on their own lines: **IF / END IF**, **CHOICE / END CHOICE**, **CASE**, optional **DEFAULT**, and standalone **REMARK "…"** anywhere in prayer text. Hebrew conditions and wording stay RTL and right-aligned. Four-space indentation and blank lines make the source readable; explicit END directives define scope. English keywords are isolated LTR spans.

These passages are mandatory when applicable. They support nested structures: for example, IF Hanukkah or Purim contains shared על הניסים text followed by a CHOICE of the two holiday passages. Remarks explain the nusach or its applicability; they do not control inclusion or describe prayer performance. A choice is intended to yield exactly one wording; DEFAULT is the last fallback branch. The editor validates structure and displays all alternatives, without evaluating calendar conditions.

The toolbar inserts flow templates; highlighted directive lines and error tooltips help edit them. This replaces the earlier single/double bracket conventions for new authoring. Existing bracket forms remain supported as legacy text. Scripture references remain `{{scripture: תהילים 145:1-21}}`. See the authoritative [format contract](docs/file-format.md#conditional-prayer-passages-current-authoring-format) for grammar, examples and compatibility.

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

The app starts with no document open. New creates an empty siddur with its complete structure; Open loads an existing file. Use the section navigation to select any prayer element in the active structure (53 in the bundled default). Parents and leaves may each contain their own text. Place the caret on a letter and choose a mark from the right-side ruler. Active marks are highlighted; the others are dimmed. Vowels replace existing vowels; dagesh and shin/sin dots are handled separately. The ruler also offers removal of the letter's niqqud.

The layout adapts to narrow screens. The File menu provides New, Open, Save, and Save As. New creates all structure nodes from the active structure (bundled default: `entities.md`), with section headings at level 1 and element headings at level 2. Open accepts Markdown, fills in all missing structure nodes with blank text. Every listed prayer element can be edited independently. Each heading may have its own text as well as children. Additional headings and text are preserved on export. The navigation is available on desktop and mobile. Save writes back to the opened file in the desktop app and in browsers supporting File System Access. Save As chooses a new destination, suggesting the nusach name plus `.md`. Other browsers download a copy. New, Open, and Close offer Save / Discard / Cancel for unsaved changes; browser tab closure uses the browser’s own warning. A download does not mark the document saved because its completion cannot be verified.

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

The **מבנה הסידור** tab directly edits the nested Markdown list. Import applies a validated external list, Export writes the draft to a separate file, and Reset restores the bundled default. Apply / Refresh validates the edited draft before changing navigation. The adjacent **עריכה** tab edits prayer text. Switching tabs retains both editors; unapplied structure drafts are also remembered locally. A valid structure has one or more items, up to six levels deep, indented two spaces per level. Names are unique among siblings. Items with children are groups; both groups and leaves may hold prayer text. Parent REMARK strings are supported. Invalid nesting and other unsupported text produce line-specific errors.

The active structure is remembered app-wide on this device, independently of the current siddur file. New and Open use it without rebuilding the application. Changes update navigation immediately after applying. Existing siddur text and headings are preserved, including removed/renamed elements; they become visible again if the corresponding structure names are restored. All missing structure nodes are added blank. Adding elements to an open document marks it modified. Structure changes reset text undo/redo history so undo cannot restore a document incompatible with the new navigation. Loading/exporting structure files never changes the opened siddur’s save destination.

Native verification also covers applying a custom structure and restoring the default navigation. The native dialog library is pinned through Cargo.lock; its current release avoids the earlier macOS directory/filename mix-up. macOS application Quit is routed through the same unsaved-change decision as closing the window.

The status bar shows the opened siddur’s full native path (selectable, with a tooltip), or explicitly indicates that a new document has not been saved. Browser sessions that cannot reveal a full path say so rather than inventing one. The Structure tab shows the loaded source path when available and distinguish it from the active copy stored in app settings; export reports the destination path.


Prayer text editing uses CodeMirror 6 with fixed Hebrew direction, wrapping, and a drawn bidi-aware caret. This replaces the native WebKit textarea, whose cursor could appear on the left of a new empty Hebrew line despite a correct logical selection offset. Document text, including niqqud and final newlines, is preserved. The reported מוֹדֶה אֲנִי paragraph was checked in an isolated native app along with further typing/Enter, undo, and niqqud selection. The user’s open document was not changed during these checks.

The application shell stays within the window. Menus, tabs, document controls, and the status bar remain visible while long prayer text scrolls inside CodeMirror. The section navigation and structure source textarea scroll independently.

## Per-document support

Every nusach uses the full shared structure. The **נתמך בנוסח זה** checkbox on the selected node inserts/removes a leading `UNSUPPORTED` line in that node's content. Unsupported parents apply to their subtree; all nodes remain visible and their text is retained. Supported empty nodes show **טרם הוזן**; nodes with wording show **יש תוכן**. The directive is structural and processors must skip unsupported subtrees, rather than treating it or retained text as prayer content. No new document-level support metadata is used. See the [format contract](docs/file-format.md#per-nusach-support-status).

## Document description and remarks

**תיאור הנוסח** is a fixed entry at the top of the עריכה sidebar, above prayer sections and independent of `entities.md`. It opens a plain RTL multiline editor without niqqud rulers or flow controls; שם הנוסח stays above it. Its optional text is saved in a top-level `DESCRIPTION` / `END DESCRIPTION` block after the name metadata and before prayer headings. Existing documents without this block have an empty description. Description edits participate in document saving, dirty-state protection, and undo/redo.

The prayer toolbar includes **REMARK**, which inserts `REMARK ""` on its own line with the caret between the quotes (or wraps selected text). It is standalone and may appear anywhere in prayer text, including outside conditions.

The structure source editor uses the same RTL CodeMirror surface and drawn caret as prayer text, with independent local undo/redo and scrolling. This avoids the native WebKit textarea caret-placement issue on empty or mixed-direction lines.

## Nested groups

The sidebar follows the full hierarchy of `entities.md` (up to six Markdown heading levels). Every item opens its own prayer-text editor. Selecting a parent also shows its optional structure remark and links to its children. Add a quoted `REMARK "…"` immediately below a parent, indented two spaces further; use `\n` inside the string for multiline comments. Edit these shared remarks in מבנה הסידור. They are separate from document descriptions and conditional-passage remarks.

Existing two-level structures remain supported. Unsupported parents affect their entire subtree; wording remains saved and all nodes remain visible. Paths, rather than names alone, distinguish repeated names across different branches. Renamed or moved paths retain their old text in the file instead of automatically assigning it to a new location.

IF supports one optional ELSE branch. The IF toolbar button inserts IF, ELSE and END IF, with the selected text in the first branch; delete ELSE and its content when no alternative is needed. There is no separate ELSE button. IF/CASE condition lines use Arial independently of the selected prayer font. ELSE belongs to the nearest open IF; duplicate ELSE or ELSE inside CHOICE is invalid. REMARK may appear anywhere in either branch or outside all branches. Legacy WHEN / END WHEN blocks remain recognized for compatibility, but new authoring uses IF / END IF.

Prayer-text REMARK lines are standalone explanations of the following passage and never affect inclusion. They are valid outside conditional blocks and after other text within a branch. `REMARK ""` is valid while editing. Each occupies its own line and is displayed in smaller Arial text; malformed quoting is still reported. This does not change the separate placement rules for parent remarks in `entities.md`.

## Rename the selected node

The node name directly above the prayer editor is editable. Press Enter or leave the field to apply; Escape cancels the edit. It updates the active shared structure and the matching heading in the open document, preserving text, descendants, remarks and support status. Duplicate sibling names and ambiguous document headings are rejected. Save the nusach to persist the changed heading, and export the structure when needed. Apply or cancel pending raw structure edits before renaming.

The previous graphical rename menu and automatic rename-history replay have been removed. Other documents are not renamed automatically. Existing history comments are tolerated as inert legacy data; no new rename history or IDs are generated.

CHOICE insertion starts with two CASE alternatives and an optional DEFAULT. To add another alternative, place the caret anywhere inside the intended CHOICE and press **CASE**. The new branch is inserted before DEFAULT (or END CHOICE), with its condition placeholder selected. Nested choices use the nearest enclosing CHOICE. Repeated insertion creates distinct placeholders; no existing prayer text is replaced.
