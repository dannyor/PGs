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

The current importer adds missing sections and elements with blank bodies. It retains existing ordering, unknown headings, preamble, and other text in the document. Unknown content is not independently editable in the navigation. Editing a known element replaces its body and standardizes the surrounding blank lines; byte-for-byte round trips are not promised.

The current sketch has no strict format-validation gate. Malformed headings can remain unknown text while missing headings from the active structure are added. Users should follow the heading convention above rather than rely on permissive parsing.

## Agreed scripture and variant notation

Status: **Agreed notation; not yet implemented.** The current editor treats these markers as literal text. It does not yet resolve scripture references, validate variants, or display marked regions differently. These conventions apply inside an element body; section and element headings remain unchanged.

### Shared scripture text

Reference scripture instead of repeating its text in each nusach:

```markdown
{{scripture: תהילים 145:1-21}}
```

The reference identifies a passage in a shared scripture collection. The intended editor displays the resolved Hebrew verses and their reference. Nusach files retain the reference rather than duplicate the verses. Shared text is maintained centrally so a correction can be reflected wherever that passage is referenced.

The shared collection, canonical book names, supported reference forms, spelling/niqqud policy, unavailable-reference handling, and standalone export behavior remain to be defined. This example establishes the marker, not a complete reference grammar or an existing scripture database.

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

The intended editor distinguishes the two kinds visually without adding labels. Literal-bracket escaping, interaction with Markdown links, multiline boundaries, malformed-marker handling, and scripture references within variants remain to be specified before implementing the parser.

## Compatibility and versioning

Existing files have no format-version marker. Keep them readable. A future incompatible change should introduce an explicit version marker and defined migration or rejection behavior before writers emit it. The marker syntax and handling of unsupported versions remain open; no version marker is implemented today.

Stable element IDs and richer annotations remain outside this draft. Scripture and variant notation is agreed above, but its parsing and compatibility behavior must be defined before implementation.

## Example and verification

[Sample siddur](../examples/sample-siddur.md) contains every canonical section and element, with sample text in ברכת אבות and blank bodies elsewhere. It is a documentation fixture for future import/export checks; no automated fixture test is currently wired up.


## Runtime entity structures

The app ships `entities.md` and accepts a validated replacement through the Structure tab. This is an app-wide preference stored separately from siddur Markdown. Changing it preserves all existing document text and appends missing section/element headings. Removed or renamed names are retained in the file but are not offered in the navigation until restored in the active structure. Native structure-file Load and Save As are independent of the opened siddur’s file path. Siddur files do not embed a copy of the structure; reopening with the same custom navigation on another device requires loading the exported entities file there.
