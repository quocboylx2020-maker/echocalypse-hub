# Global Server Sources, Top-Up Math & Anti-Mixing Rules

## 1. Strict Global vs SEA Server Separation
- **True Global Official Portal**: `https://echocalypseglobal.gtarcade.com/en/main/news` (footer points to `@Echocalypse_EN`, `facebook.com/EchocalypseTSC`, `discord.gg/V6sbeEctTR`, top-up `game_id=2013002`).
  - **CRITICAL**: Recent update announcements (`<v5.1.0>` through `<v5.3.0>`) embed patch details as **PNG images** inside the article body. Always instruct the `browser` subagent to visually read those PNG images when extracting maintenance times, banners, or compensation!
- **Shared English Portal Warning**: `https://echocalypse.gtarcade.com/en/main/news` links to `@Echocalypse_SEA` in its footer. Only accept posts explicitly tagged `[Echocalypse: The Scarlet Covenant]` or matching `echocalypseglobal` notices; tag any ambiguous guide with `"server_scope": "SEA_Warning"` and `"verified_status": "manual_check_needed"`.
- **Gift Code Filtering**: On `https://www.pocketgamer.com/echocalypse/codes/`, exclude any code tagged `(SEA server)` (e.g., `VIKA2024`).

## 2. Verified Global Top-Up Channels & Joint Bills Rules
- **GTarcade Official Web Top-Up** (`https://new-topup.gtarcade.com/`, `game_id=2013002`):
  - Grants **+10% Joint Bills** across all 7 USD tiers (`$0.99 -> 109 JB`, `$4.99 -> 549 JB`, `$8.99 -> 989 JB`, `$14.99 -> 1649 JB`, `$29.99 -> 3299 JB`, `$49.99 -> 5499 JB`, `$99.99 -> 10999 JB`).
  - **Cumulative Top-Up Rule (`news?id=7017412`)**: Buying `[Joint Bills]` on the website does **NOT** advance in-game Cumulative Top-Up progress. Progress only counts when `[Joint Bills]` are **spent inside the game** to buy paid packs.
- **GTarcade Official Web Shop** (`https://shop.gtarcade.com/en/game?game_id=2013002`):
  - Always remind the user to claim **0-cost Free / GT Points items** (`Desktop Newbie Giftpack`, `Nutrient Solution`, `Heterostructure Crystal Cell`, `Multicore Artifact Matrix`, `Tribute Points`) before spending real money.
- **Steam Client** (`https://store.steampowered.com/app/2917030/Echocalypse_The_Scarlet_Covenant/`, App ID `2917030`):
  - Linked to the same GTArcade account, so users playing on Steam + Android should still buy Joint Bills via GTarcade Web for the `+10%` bonus unless using deeply discounted (>12% off) Steam Wallet funds.

## 3. Source Accessibility Matrix (Do NOT Bypass Login/Cloudflare)
- **Publicly Accessible via `browser` subagent**:
  - `https://echocalypseglobal.gtarcade.com/en/main/news`
  - `https://new-topup.gtarcade.com/` (USD Joint Bill tiers visible prior to login)
  - `https://shop.gtarcade.com/en/game?game_id=2013002` (pack catalog visible prior to login)
  - `https://store.steampowered.com/app/2917030/Echocalypse_The_Scarlet_Covenant/`
  - `https://www.pocketgamer.com/echocalypse/codes/`
- **Login-Walled / Bot-Blocked (Never bypass; report transparently for manual user check)**:
  - `https://x.com/Echocalypse_EN` (X age-restricted login wall)
  - `https://www.reddit.com/r/Echocalypse/` (Reddit network security login block)
  - `https://www.gacha.gg/echocalypse/tier-list` & `https://echocalypse.fandom.com/` (Cloudflare 403 challenge)
  - `https://discord.gg/V6sbeEctTR` & `https://facebook.com/EchocalypseTSC` (Login required)
