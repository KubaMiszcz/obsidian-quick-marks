# Quick Marks

Quick priority switching, configurable tag toggles and bulk tag management for Obsidian.

Quick Marks works on Markdown checklist items in the editor. It uses the same five priority markers as the Tasks plugin but does not require Tasks or any other plugin. All changes are stored directly in Markdown.

## Features

- Five priority commands: Highest (🔺), High (⏫), Medium (🔼), Low (🔽), Lowest (⏬). Press the same command again to remove the priority, or choose another to replace it.
- Five configurable quick tag slots. Each provides a toggle command and a separate vault-wide clear command.
- Apply toggles to the current task or a multiline selection.
- Bulk clear previews the number of affected tasks and notes, requires confirmation, and only removes the selected tag from checklist items. Other tags, dates and task statuses are preserved.
- Works with the command palette, native Obsidian hotkeys, and tools such as Commander that surface registered commands.

## Setup

1. Open **Settings → Quick Marks** and set the five quick tag slots.
2. Open **Settings → Hotkeys**, search for **Quick Marks**, and assign the commands you want.
3. Put the cursor on a Markdown checklist item or select several lines.

Example setup:

| Command | Suggested hotkey | Value |
| --- | --- | --- |
| Priority: Highest | Alt+1 | 🔺 |
| Priority: High | Alt+2 | ⏫ |
| Priority: Medium | Alt+3 | 🔼 |
| Priority: Low | Alt+4 | 🔽 |
| Priority: Lowest | Alt+5 | ⏬ |
| Quick Tag 1 (toggle) | Alt+` | #today |
| Quick Tag 2 (toggle) | Alt+A | Any tag you choose |

Hotkeys are optional and configured by the user. Default quick tags are `#tag1` through `#tag5`.

### Bulk clearing

Run a **Quick Tag N (clear all)** command from the command palette or bind it to a button/shortcut. Review the affected task count before proceeding. This operation edits multiple notes and is not a single undoable editor action; keep a backup when using bulk operations.

### Manual installation

Download `main.js` and `manifest.json` from the latest GitHub release, place them in `<vault>/.obsidian/plugins/quick-marks/`, and enable Quick Marks in Community plugins.

## Privacy

The plugin runs locally, makes no network requests, and stores its settings in Obsidian's plugin data. It enumerates and reads Markdown files only when the user explicitly runs a vault-wide bulk-clear command. No files are modified until the user confirms the preview; other files are not changed.

## Development

No build step or external runtime dependency is required. The readable source is `main.js`. Run tests with Node.js 18 or newer:

```sh
node --test tests/quick-marks.test.js
```

CI checks JavaScript syntax and runs the regression suite on pushes and pull requests. Releases are published by GitHub Actions from the reviewed source, with GitHub build provenance attestations for the exact release assets. To publish a subsequent version, update manifest.json and versions.json, merge the changes and push the matching numeric version tag.

Verify release provenance with GitHub CLI:

```sh
gh attestation verify main.js --repo KubaMiszcz/obsidian-quick-marks
gh attestation verify manifest.json --repo KubaMiszcz/obsidian-quick-marks
```

## License

MIT
