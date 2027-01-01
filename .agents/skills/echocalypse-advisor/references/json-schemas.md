# Echocalypse Hub — JSON Data Schemas Reference

All 6 data files live in `public/data/*.json`. Every file MUST include:
- `schema_version`: `"1.0.0"`
- `last_updated`: ISO-8601 UTC timestamp (`"YYYY-MM-DDTHH:mm:ssZ"`)
- `data_origin`: `"verified_global"` | `"sample_placeholder"` | `"user_confirmed"`

## File Mapping per Command (Token-Saving Rule)
| Command | Allowed Files to Read | Allowed Files to Write (after `backup`) |
| :--- | :--- | :--- |
| `audit` | `account.json`, `roster.json` | `account.json`, `roster.json` |
| `team` | `roster.json`, `teams.json`, `meta_notes.json` | `teams.json`, `meta_notes.json` |
| `pack` | `account.json`, `roster.json`, `packs.json` | `packs.json` |
| `news` | `account.json` (`redeemed_codes`, `schedule_config`), `news.json` | `news.json` |
| `code` | `account.json` (`redeemed_codes`), `news.json` | `news.json` |
| `parse-img` | Only the target file matching the screenshot (`account` / `roster` / `teams` / `packs`) | Target file **ONLY AFTER** user replies `"OK"` |
| `parse-video` | `account.json`, `roster.json`, `teams.json`, `packs.json` (only screens shown in video) | Confirmed files **ONLY AFTER** user replies `"OK"` |

## Required Fields Summary
1. **`account.json`**: `server_region` (must be `"Global"`), `platform_list` (`["Android", "Steam"]`), `player_level`, `current_cp`, `spending_mode`, `exchange_rate_usd_vnd`, `budget_vnd_monthly`, `budget_vnd_event`, `spent_vnd_current_month`, `owned_joint_bills`, `priority_focus`, `redeemed_codes[]`, `action_checklists` (`daily`, `next_7_days`, `next_30_days`), `schedule_config`.
2. **`roster.json`**: `characters[]` (`id`, `name`, `faction`, `role`, `rarity`, `stars`, `level`, `augment_tier`, `ownership_status`, `vibration_arm_name`, `vibration_arm_owned`, `vibration_arm_stars`, `gear_summary`, `skill_tags[]`, `skill_notes`, `is_sample`), `subsystems[]` (9 Global CP categories), `screenshot_capture_guide[]`.
3. **`teams.json`**: `modes[]` (`pve`, `boss`, `pvp`, `tower_event`) with 6-slot `current_lineup` & `target_lineup` (`slot: 1..6`, `row: "front"|"back"`, `action_order: 1..6`, `character_name`, `recommended_stars`, `slot_duty`), `synergy_mechanics`, `weaknesses[]`, `substitutions[]`, `upgrade_steps[]`.
4. **`packs.json`**: `fx_reference_note`, `channels[]`, `packs[]` (every entry MUST include `verified_status`, `source_url`, `checked_at`, `roi_tier`, `missing_piece_tags[]`), `spending_history[]`.
5. **`news.json`**: `sources_matrix[]`, `items[]` (`id`, `title`, `category`, `platform_source`, `source_url`, `published_at`, `starts_at`, `ends_at`, `account_impact`, `gift_code`, `rewards_summary`, `server_scope` (`"Global"` | `"SEA_Warning"`), `verified_status`, `checked_at`).
6. **`meta_notes.json`**: `principles[]` (`id`, `title`, `tag`, `content`, `updated_at`).
