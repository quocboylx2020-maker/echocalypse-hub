# Workspace Rules — Echocalypse: The Scarlet Covenant (Global) Hub

1. **Command Routing**: When the user sends short commands (`audit`, `audit team`, `team`, `pack`, `tối ưu nạp`, `news`, `quét tin`, `code`, `parse-img`, `parse-video`) or asks about their Echocalypse account, activate the `echocalypse-advisor` skill immediately.
2. **Token Optimization**: For data updates and advisor queries, ONLY read/write the required JSON files in `/home/antigravity/echocalypse-hub/public/data/*.json`. Do NOT scan `src/`, `node_modules/`, or `dist/` unless the user explicitly asks to change Web App UI/code.
3. **Data Integrity & Global Lock**:
   - Lock all game analysis to **Global Server** (`Echocalypse: The Scarlet Covenant`, `echocalypseglobal.gtarcade.com`, Steam App `2917030`). Flag any potential SEA/JP/CN differences explicitly.
   - Run `node /home/antigravity/echocalypse-hub/.agents/skills/echocalypse-advisor/scripts/data_guard.mjs backup <file>` before overwriting `public/data/*.json` and `validate-all` afterward.
   - Never fabricate unverified prices, stats, maintenance schedules, or gift codes.
