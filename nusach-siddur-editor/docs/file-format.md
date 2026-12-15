# Siddur Markdown file format

Status: **Draft**. This is the authoritative description of the proposed file contract. It distinguishes the working sketch’s behavior from decisions still to be implemented. The bundled default prayer names and hierarchy are defined in [default entities structure](../entities.md).

## Encoding and content

Use UTF-8 Markdown with the `.md` extension. Writers should use LF line endings; the current reader also accepts CRLF and removes a leading UTF-8 BOM. Hebrew letters, niqqud, punctuation, and other Unicode text belong directly in the file. Do not remove niqqud or normalize the whole document during import/export. The current niqqud picker normalizes the edited letter to NFC.

Font, size, theme, and right-to-left display are application preferences, not document content. The editor currently edits Markdown as text; it does not provide rich-text rendering.

## Document description

An optional top-level description follows the name metadata (and any document metadata comments), before the first prayer heading:

```text
DESCRIPTION
תיאור הנוסח, מקורותיו והיקפו.
END DESCRIPTION
```

The block is document metadata, independent of entities and conditional REMARK lines. Its body is edited as plain RTL multiline text. Markdown-looking headings inside it do not identify prayer sections. Missing blocks read as an empty description; editing creates the block, and clearing it leaves an empty block. Literal lines equal to END DESCRIPTION, optionally preceded by backslashes, gain one leading backslash on writing and lose it on reading. The closing delimiter itself is unescaped. This permits lossless description editing without accidentally ending the block.

## Headings and identity

The active entity structure is a tree. Its depth maps directly to Markdown headings: roots use `#`, children `##`, and so on through six levels (`######`). Each node is identified by its full ancestor-name path; siblings must have distinct names, while different branches may reuse a name. An item with children is a group; both groups and leaves may contain editable prayer text. Parent remarks belong to the shared entities structure, not to each nusach file.

Each node’s own prayer text follows its heading and ends at the next heading, before any children. Avoid extra Markdown headings inside prayer text: they end the editable body. Hash characters used as text must not form a heading. Fenced code blocks and the top-level DESCRIPTION block are excluded from heading discovery.

Existing two-level structures remain valid. Applying a new hierarchy preserves unknown/old headings and wording, and adds all missing paths. Moving or renaming an item changes its identity: prior wording stays at the old path rather than being guessed into a new location. Former leaf text remains editable if that item becomes a group. Reopening a file with custom hierarchy requires the same entities structure.

## Name metadata and filename

The current writer starts the file with an HTML comment whose value is a JSON string:

```markdown
<!-- nusach-name: "נוסח לדוגמה" -->
```

The writer escapes `<` in this value as a JSON Unicode escape. Keep the comment on its own first line. On opening, the current application strips this comment and uses the filename without `.md` or `.markdown` as the name field. On saving, it regenerates the comment from that field. Save updates the current file; first Save and Save As suggest `<name>.md`. Browsers without writable-file support download `<name>.md` instead. The metadata is therefore descriptive; it does not override the filename on import.

## Missing, unknown, and invalid content

The importer adds all missing structure paths with blank bodies. It retains existing ordering, unknown headings, preamble, and other text in the document. Unknown content is not independently editable in the navigation. Editing a known element replaces its body and standardizes the surrounding blank lines; byte-for-byte round trips are not promised.

The current sketch has no strict format-validation gate. Malformed headings can remain unknown text while missing headings from the active structure are added. Users should follow the heading convention above rather than rely on permissive parsing.

## Conditional prayer passages (current authoring format)

The app edits a nusach, not a calendar-driven prayer session. Conditional passages are mandatory whenever their conditions apply; they are not discretionary options. Conditions remain readable Hebrew descriptions. The editor displays all wording and validates the flow structure; it does not evaluate dates, resolve overlapping conditions, or select a branch automatically.

Control directives occupy complete lines. Keywords are uppercase English; Hebrew text remains RTL and right-aligned. Indentation extends from the right margin toward the left. Use four spaces per level and blank lines between branches for readability; indentation does not define scope. Matching END directives define scope. English keyword spans are isolated LTR segments. Ordinary prayer wording occupies other lines. To discuss a literal directive as content, use a fenced Markdown code block.

| Directive | Meaning |
| --- | --- |
| `IF תנאי` … `END IF` | Include the first branch when the condition holds; use ELSE when it does not. |
| `ELSE` | Optional alternative branch inside IF. Without ELSE, IF is a conditional addition. |
| `CHOICE` … `END CHOICE` | A group in which exactly one applicable alternative is intended. |
| `CASE תנאי` | Begin a conditional alternative within the nearest CHOICE. |
| `DEFAULT` | Optional fallback alternative, used when no CASE applies; must be last and occur at most once. |
| `REMARK "הסבר הנוגע לנוסח"` | Optional explanation of wording or applicability, not prayer-performance instructions. May appear anywhere in prayer text, inside or outside conditional structures. Uses JSON string escaping. |

A CASE or DEFAULT ends at the next sibling CASE/DEFAULT or END CHOICE. IF and CHOICE may nest. Shared wording belongs outside the inner choice so it is not duplicated. For example:

```text
IF חנוכה או פורים
    עַל הַנִּסִּים…

    CHOICE
        CASE חנוכה
            בִּימֵי מַתִּתְיָה…

        CASE פורים
            בִּימֵי מָרְדְּכַי וְאֶסְתֵּר…
    END CHOICE
END IF
```

The toolbar inserts IF and CHOICE templates and a REMARK line with the caret inside its quotes. Control lines are highlighted; malformed directives are underlined with an explanatory tooltip. The parser checks nesting, matching endings, branch placement, repeated CASE descriptions, DEFAULT ordering, and quoted remark syntax. This is structural validation, not a proof of logical exclusivity or calendar coverage. Malformed source remains editable and is preserved on save. Conditions and remarks are never used as Markdown headings.

### Shared scripture references

Scripture references remain unchanged: `{{scripture: תהילים 145:1-21}}`, optionally `{{scripture: "אשרי" | תהילים 145:1-21}}`. They can appear within conditional passage content. Settings edits a shared local JSON mapping from exact reference to Hebrew text; no corpus is bundled. Missing references are reported inline. Saving preserves references, not expanded verses; moving the scripture collection between devices is not yet implemented.

### Legacy bracket markers

Earlier `[text]`, `[[text]]` and quoted remark-first bracket forms remain readable and highlighted for compatibility, but are superseded for new conditional authoring by the flow directives above. In particular, the old prohibition on nesting no longer applies to flow structures. The app does not silently migrate existing documents; migration must identify additions, replacement alternatives and common passages explicitly.

## Compatibility and versioning

Existing files have no format-version marker. Keep them readable. A future incompatible change should introduce an explicit version marker and defined migration or rejection behavior before writers emit it. The marker syntax and handling of unsupported versions remain open; no version marker is implemented today.

Stable element IDs and richer annotations remain outside this draft. The markers above are preserved as ordinary source text by older versions, which do not interpret them.

## Example and verification

[Sample siddur](../examples/sample-siddur.md) contains every canonical section and element, with sample text in ברכת אבות and blank bodies elsewhere. It is a documentation fixture for future import/export checks; no automated fixture test is currently wired up.


## Runtime entity structures

The app ships `entities.md` and accepts a validated replacement through the Structure tab. This is an app-wide preference stored separately from siddur Markdown. Changing it preserves all existing document text and appends all missing structure paths. Removed or renamed names are retained in the file but are not offered in the navigation until restored in the active structure. Native structure-file Load and Save As are independent of the opened siddur’s file path. Siddur files do not embed a copy of the structure; reopening with the same custom navigation on another device requires loading the exported entities file there.

## Per-nusach support status

The shared entities tree defines the full structure for every document. New/Open/structure refresh create all missing paths. The former mandatory/optional distinction is retired. Legacy `[x]` and `[ ]` prefixes are accepted and stripped from names, but do not affect creation or support. New structures use plain list items.

Every selected node has a **נתמך בנוסח זה** checkbox. Unchecking writes a reserved local directive as the first nonblank line of that node's own body:

```text
## מודים דרבנן

UNSUPPORTED
```

This exact uppercase line is structural data, not a Hebrew display label and not prayer text. No document-level status metadata is written. A supported empty node shows טרם הוזן; a node with own wording shows יש תוכן. Remarks and flow control lines alone do not count as wording. Support status is never inferred from emptiness.

An unsupported parent makes its subtree effectively unsupported. All nodes remain visible and selectable; unsupported items are muted. Descendants show inherited status and their checkbox is disabled until the parent is supported again. Their own local directives are retained, so a child's explicit unsupported setting survives parent toggles. Existing wording is retained and remains editable; checking support removes only the node's own directive. Undo/redo includes status changes.

Processors of this format MUST treat UNSUPPORTED as a reserved directive and skip the unsupported node's entire subtree, including retained wording. It is recognized only as the first nonblank line of a node body, outside fences and conditional blocks. A later or parameterized UNSUPPORTED is reported invalid by the editor; it is not a support marker. Generic Markdown renderers do not interpret this custom format.

On loading older files, known nusach-excluded entries migrate to local UNSUPPORTED lines with text preserved. Unresolvable legacy keys are retained in the old comment to avoid silently losing their meaning. The app creates no new exclusion metadata.

## Nested entity groups and parent remarks

Use exactly two spaces per level, without skipping levels; at most six levels are supported to match Markdown headings. Use plain list items; support is specified per nusach, independently of this shared tree. A group is simply an item with children. A root without children is a valid prayer element.

```text
- תפילת שחרית
  REMARK "מבנה תפילת שחרית לפי נוסח זה"
  - תפילת העמידה
    - ברכת הודאה
      REMARK "כוללת את נוסח היחיד ואת נוסח מודים דרבנן"
      - מודים
      - מודים דרבנן
```

A group's optional REMARK immediately follows its item, indented two spaces beyond that item. Its JSON string may contain `\n` for multiple displayed lines. One remark per parent is allowed; remarks on leaves are rejected. Selecting a group in עריכה shows its own text editor, remark and links to its children; editing the remark is done in מבנה הסידור. Remarks are shared structure metadata and independent of the document DESCRIPTION and prayer-flow REMARKs.

The source editor edits hierarchy and parent remarks. Per-document support checkboxes are in עריכה, not in the shared structure editor.

IF supports one optional ELSE branch. The IF toolbar button inserts IF, ELSE and END IF, with the selected text in the first branch; delete ELSE and its content when no alternative is needed. There is no separate ELSE button. IF/CASE condition lines use Arial independently of the selected prayer font. ELSE belongs to the nearest open IF; duplicate ELSE or ELSE inside CHOICE is invalid. REMARK may appear anywhere in either branch or outside all branches. Legacy WHEN / END WHEN blocks remain recognized for compatibility, but new authoring uses IF / END IF.

Prayer-text REMARK lines are standalone explanations of the following passage and never affect inclusion. They are valid outside conditional blocks and after other text within a branch. `REMARK ""` is valid while editing. Each occupies its own line and is displayed in smaller Arial text; malformed quoting is still reported. This does not change the separate placement rules for parent remarks in `entities.md`.

## Editing a node heading

Editing the node-name field above the editor updates one list-item name in the active structure and one full-path-matched heading in the open nusach. Enter or blur commits; Escape cancels. Body text and all child headings remain byte-for-byte intact. Sibling-name collisions, duplicate old headings and already-existing destination headings reject the transaction. The new structure is persisted locally before updating UI state. Save persists the open document; Export persists the shared structure to another file.

There is no tree context-menu rename workflow, automatic history replay, or background migration of other nusach files. Previously exported nusach-renames comments are accepted but inert. Renaming requires resolving pending source edits first, so drafts are not silently overwritten.

CHOICE insertion starts with two CASE alternatives and an optional DEFAULT. To add another alternative, place the caret anywhere inside the intended CHOICE and press **CASE**. The new branch is inserted before DEFAULT (or END CHOICE), with its condition placeholder selected. Nested choices use the nearest enclosing CHOICE. Repeated insertion creates distinct placeholders; no existing prayer text is replaced.
