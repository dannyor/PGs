# Siddur Markdown file format

Status: **Draft**. This is the authoritative description of the proposed file contract. It distinguishes the working sketch’s behavior from decisions still to be implemented. The bundled default prayer names and hierarchy are defined in [default entities structure](../entities.md).

## Encoding and content

Use UTF-8 Markdown with the `.md` extension. Writers should use LF line endings; the current reader also accepts CRLF and removes a leading UTF-8 BOM. Hebrew letters, niqqud, punctuation, and other Unicode text belong directly in the file. Do not remove niqqud or normalize the whole document during import/export. The current niqqud picker normalizes the edited letter to NFC.

Font, size, theme, and right-to-left display are application preferences, not document content. The editor currently edits Markdown as text; it does not provide rich-text rendering.

## Headings and identity

Use `# Section name` for each section and `## Prayer element name` for each element, using the exact names from the active app-wide entities structure. Together, the section name and element name identify an editable element. Include each section and element once. Sections group elements; their opening text is not separately editable.

Prayer text follows its element heading. Blank elements are allowed. Avoid additional Markdown headings inside prayer text: the current parser ends an editable body at the next heading of any level. Hash characters used as text must not form a heading. Headings inside fenced code blocks are ignored by the parser.

The current importer is more permissive about heading levels than this convention. It matches names and searches beneath the section heading. Duplicate names are ambiguous: the first matching heading wins. Strict hierarchy and duplicate validation are not yet implemented.

## Name metadata and filename

The current writer starts the file with an HTML comment whose value is a JSON string:

```markdown
<!-- nusach-name: "נוסח לדוגמה" -->
```

The writer escapes `<` in this value as a JSON Unicode escape. Keep the comment on its own first line. On opening, the current application strips this comment and uses the filename without `.md` or `.markdown` as the name field. On saving, it regenerates the comment from that field. Save updates the current file; first Save and Save As suggest `<name>.md`. Browsers without writable-file support download `<name>.md` instead. The metadata is therefore descriptive; it does not override the filename on import.

## Missing, unknown, and invalid content

The importer adds missing mandatory sections and completes elements in present sections with blank bodies. It retains existing ordering, unknown headings, preamble, and other text in the document. Unknown content is not independently editable in the navigation. Editing a known element replaces its body and standardizes the surrounding blank lines; byte-for-byte round trips are not promised.

The current sketch has no strict format-validation gate. Malformed headings can remain unknown text while missing headings from the active structure are added. Users should follow the heading convention above rather than rely on permissive parsing.

## Agreed scripture and variant notation

Status: **Implemented in the editor.** Markers remain editable source text. Variants have distinct visual styles; invalid nesting is underlined. Scripture references show resolved text inline, or an explicit missing-reference message. These conventions apply inside an element body; section and element headings remain unchanged.

### Shared scripture text

Reference scripture instead of repeating its text in each nusach:

```markdown
{{scripture: תהילים 145:1-21}}
```

The reference identifies a passage in a shared scripture collection. The intended editor displays the resolved Hebrew verses and their reference. Nusach files retain the reference rather than duplicate the verses. Shared text is maintained centrally so a correction can be reflected wherever that passage is referenced.

Settings → מאגר פסוקים משותף edits a JSON object mapping exact references to Hebrew text. It is stored locally, shared across nusachim, and starts empty; no scripture corpus is bundled. Reference matching is exact, with surrounding whitespace removed. Missing references remain in the document and are visibly reported. Saving a nusach preserves reference markers, not resolved text; transferring the shared collection between devices is not yet implemented. Spelling and niqqud follow the text supplied in the shared collection.

### Two independent kinds of variants

An optional passage is a variant. There are exactly two kinds, distinguished by their delimiters without labels, names, or conditions:

| Kind | Notation |
| --- | --- |
| First | `[טקסט חלופי]` |
| Second | `[[טקסט חלופי]]` |

```markdown
טקסט קבוע [וריאנט מסוג ראשון] המשך הטקסט [[וריאנט מסוג שני]].
```

Variants are **not nested**: neither kind may contain another variant of either kind. The two kinds do not represent levels or a parent/child relationship. No semantic difference beyond their distinct kind has been assigned yet. The earlier labeled block proposals (`optional`, `choice`, and `variant`) and the earlier nested-bracket example are superseded by this convention.

The editor distinguishes the kinds by background and border style, without labels. Each variant stays on one line. Backslash-escaped brackets and inline/reference Markdown links remain ordinary Markdown. Unclosed or nested variants are underlined as invalid and preserved as typed, rather than blocking saves. Scripture markers within a variant remain literal source in this initial implementation; use scripture references outside variants for resolution. Toolbar buttons wrap the selection or insert empty markers.

## Compatibility and versioning

Existing files have no format-version marker. Keep them readable. A future incompatible change should introduce an explicit version marker and defined migration or rejection behavior before writers emit it. The marker syntax and handling of unsupported versions remain open; no version marker is implemented today.

Stable element IDs and richer annotations remain outside this draft. The markers above are preserved as ordinary source text by older versions, which do not interpret them.

## Example and verification

[Sample siddur](../examples/sample-siddur.md) contains every canonical section and element, with sample text in ברכת אבות and blank bodies elsewhere. It is a documentation fixture for future import/export checks; no automated fixture test is currently wired up.


## Runtime entity structures

The app ships `entities.md` and accepts a validated replacement through the Structure tab. This is an app-wide preference stored separately from siddur Markdown. Changing it preserves all existing document text and appends missing mandatory sections and missing elements in present sections. Removed or renamed names are retained in the file but are not offered in the navigation until restored in the active structure. Native structure-file Load and Save As are independent of the opened siddur’s file path. Siddur files do not embed a copy of the structure; reopening with the same custom navigation on another device requires loading the exported entities file there.

## Mandatory and optional sections

In `entities.md`, `- [x] Section` is mandatory and `- [ ] Section` is optional. A legacy `- Section` is mandatory. All bundled sections are explicitly mandatory. Element lines remain indented plain list items. The Structure tab offers a חובה checkbox for each section; Apply validates and activates the edited list.

New documents include mandatory sections only. Open and structure refresh add missing mandatory sections and complete elements in optional sections already present. Optional sections have an inclusion checkbox in the document sidebar. Including one creates its headings if needed. Excluding one hides its editor and retains all text for later restoration. Mandatory sections cannot be excluded. Existing files containing optional-section headings include them unless explicitly excluded.

Explicit exclusions are stored in a `<!-- nusach-excluded: ["Section"] -->` comment within the document, after the name metadata. Excluded text remains in the saved file; this is an editable document, not a publication export that removes excluded material. Making a section mandatory overrides an old exclusion. Undo/redo includes inclusion changes.

## Optional marker remarks

All three marker kinds accept an optional quoted remark **before** the content, separated by `|`:

```markdown
["נאמר בעשרת ימי תשובה" | טקסט חלופי]
[["מנהג חלק מהקהילות" | טקסט חלופי]]
{{scripture: "אשרי" | תהילים 145:1-21}}
```

Markers without remarks remain valid. The quoted string uses JSON escaping (`\"` for a quote and `\\` for a backslash). Delimiters inside a quoted remark are ordinary remark characters. The remark does not change the variant kind or scripture lookup key. A remark is metadata, not prayer text. The source editor preserves it inside the marker and adds a clickable ⓘ indicator to display it; edit the quoted source to change it. Empty content after a remark or a malformed quoted prefix is marked invalid. Variants remain non-nested and single-line.

On Save and Save As, trailing whitespace is removed from each heading body, including trailing spaces, tabs and excess blank lines. Internal whitespace is retained. Standard blank lines separating Markdown headings remain. After a confirmed file write, the editor adopts the cleaned text; a cancelled or failed write leaves the editor unchanged.
