# Haven Survey Assistant

A baseline multi-server Discord bot for No Man's Sky communities using Haven public API tools.

## What works now

No Haven API key required:

- `/stats` - Haven public stats
- `/search` - search systems by name/glyph/galaxy/description
- `/recent` - recent systems
- `/validate-glyph` - validate a 12-character glyph code
- `/decode-glyph` - decode glyph code to coordinate data
- `/format-system` - create a Discord-ready system entry
- `/format-planet` - create a Discord-ready planet/moon entry
- `/setup` - per-server community defaults
- `/settings` - view server defaults

Optional API key:

- `/check-duplicate` - checks if a system glyph is already charted or pending

## Setup

```bash
npm install
cp .env.example .env
# edit .env
npm run deploy
npm start
```

## Multi-server design

Each Discord server can set its own defaults:

```text
/setup community_tag:DOS default_galaxy:Euclid default_reality:Normal announcement_channel:#survey-log
```

Settings are stored in `data/guilds.json` for now. Later this can be moved to SQLite/Postgres.

## Notes

- Haven wants 12-character hex glyph codes, not glyph icons.
- Submission commands are intentionally not included yet. Build/read/test first, then add `/submit-system` after getting approval/key access.
