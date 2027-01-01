#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');
const DATA_DIR = path.join(PROJECT_ROOT, 'public', 'data');
const BACKUP_DIR = path.join(PROJECT_ROOT, 'backups');

const FILES = ['account', 'roster', 'teams', 'packs', 'news', 'meta_notes'];
const VALID_VERIFIED = new Set([
  'verified',
  'unverified',
  'expired',
  'manual_check_needed',
]);
const VALID_OWNERSHIP = new Set(['in_use', 'benched', 'unowned']);
const VALID_SERVER_SCOPES = new Set(['Global', 'SEA_Warning']);

function isIsoDate(str) {
  if (typeof str !== 'string' || str.trim().length < 10) return false;
  return !Number.isNaN(Date.parse(str));
}

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function isRecord(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isFiniteNonNeg(val) {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

export function validateFileObject(name, obj) {
  const errs = [];
  if (!isRecord(obj)) {
    return [`${name}.json: Root must be a JSON object`];
  }
  if (!isNonEmptyString(obj.schema_version)) {
    errs.push(`${name}.json: Missing string "schema_version"`);
  }
  if (!isIsoDate(obj.last_updated)) {
    errs.push(`${name}.json: Invalid ISO-8601 "last_updated"`);
  }

  if (name === 'account') {
    if (obj.server_region !== 'Global') {
      errs.push('account.json: "server_region" must be locked to "Global"');
    }
    if (
      !Array.isArray(obj.platform_list) ||
      !obj.platform_list.every((p) => typeof p === 'string')
    ) {
      errs.push('account.json: "platform_list" must be an array of strings');
    }
    if (!isFiniteNonNeg(obj.budget_vnd_monthly)) {
      errs.push('account.json: "budget_vnd_monthly" must be a number >= 0');
    }
    if (!isFiniteNonNeg(obj.budget_vnd_event)) {
      errs.push('account.json: "budget_vnd_event" must be a number >= 0');
    }
    if (!isFiniteNonNeg(obj.spent_vnd_current_month)) {
      errs.push('account.json: "spent_vnd_current_month" must be a number >= 0');
    }
    if (
      typeof obj.exchange_rate_usd_vnd !== 'number' ||
      !Number.isFinite(obj.exchange_rate_usd_vnd) ||
      obj.exchange_rate_usd_vnd <= 0
    ) {
      errs.push('account.json: "exchange_rate_usd_vnd" must be a positive number');
    }
    if (!isFiniteNonNeg(obj.owned_joint_bills)) {
      errs.push('account.json: "owned_joint_bills" must be a number >= 0');
    }
    if (
      !Array.isArray(obj.redeemed_codes) ||
      !obj.redeemed_codes.every((c) => typeof c === 'string')
    ) {
      errs.push('account.json: "redeemed_codes" must be an array of strings');
    }
    if (
      !isRecord(obj.action_checklists) ||
      !Array.isArray(obj.action_checklists.daily) ||
      !Array.isArray(obj.action_checklists.next_7_days) ||
      !Array.isArray(obj.action_checklists.next_30_days)
    ) {
      errs.push(
        'account.json: "action_checklists" must include daily, next_7_days, next_30_days arrays'
      );
    }
    if (
      !isRecord(obj.schedule_config) ||
      !isNonEmptyString(obj.schedule_config.cron_expression) ||
      typeof obj.schedule_config.news_lookback_days !== 'number'
    ) {
      errs.push(
        'account.json: Missing valid "schedule_config" (cron_expression, news_lookback_days)'
      );
    }
  } else if (name === 'roster') {
    if (!Array.isArray(obj.characters)) {
      errs.push('roster.json: Must include "characters" array');
    } else {
      obj.characters.forEach((ch, idx) => {
        if (
          !isRecord(ch) ||
          !isNonEmptyString(ch.id) ||
          !isNonEmptyString(ch.name) ||
          !VALID_OWNERSHIP.has(String(ch.ownership_status)) ||
          typeof ch.stars !== 'number' ||
          typeof ch.level !== 'number'
        ) {
          errs.push(`roster.json: characters[${idx}] missing valid id/name/ownership_status/stars/level`);
        }
      });
    }
    if (!Array.isArray(obj.subsystems)) {
      errs.push('roster.json: Must include "subsystems" array');
    } else {
      obj.subsystems.forEach((sub, idx) => {
        if (
          !isRecord(sub) ||
          !isNonEmptyString(sub.id) ||
          !isNonEmptyString(sub.global_term) ||
          !isNonEmptyString(sub.vn_label) ||
          typeof sub.completion_percent !== 'number' ||
          sub.completion_percent < 0 ||
          sub.completion_percent > 100
        ) {
          errs.push(`roster.json: subsystems[${idx}] missing valid id/global_term/vn_label/completion_percent`);
        }
      });
    }
    if (!Array.isArray(obj.screenshot_capture_guide)) {
      errs.push('roster.json: Must include "screenshot_capture_guide" array');
    }
  } else if (name === 'teams') {
    if (!Array.isArray(obj.modes) || obj.modes.length === 0) {
      errs.push('teams.json: Must include non-empty "modes" array');
    } else {
      obj.modes.forEach((mode, idx) => {
        if (
          !isRecord(mode) ||
          !isNonEmptyString(mode.mode) ||
          !isNonEmptyString(mode.mode_label) ||
          !Array.isArray(mode.active_relics) ||
          !Array.isArray(mode.current_lineup) ||
          !Array.isArray(mode.target_lineup) ||
          !Array.isArray(mode.weaknesses) ||
          !Array.isArray(mode.substitutions) ||
          !Array.isArray(mode.upgrade_steps)
        ) {
          errs.push(`teams.json: modes[${idx}] missing required arrays/fields`);
        }
      });
    }
  } else if (name === 'packs') {
    if (!Array.isArray(obj.channels) || !Array.isArray(obj.packs)) {
      errs.push('packs.json: Must include "channels" and "packs" arrays');
    } else {
      obj.channels.forEach((ch, idx) => {
        if (
          !isRecord(ch) ||
          !isNonEmptyString(ch.id) ||
          !isNonEmptyString(ch.name) ||
          !VALID_VERIFIED.has(String(ch.verified_status)) ||
          !isNonEmptyString(ch.source_url) ||
          !isIsoDate(ch.checked_at)
        ) {
          errs.push(`packs.json: channels[${idx}] missing id/name/verified_status/source_url/checked_at`);
        }
      });
      obj.packs.forEach((pack, idx) => {
        if (
          !isRecord(pack) ||
          !isNonEmptyString(pack.id) ||
          !isNonEmptyString(pack.name) ||
          typeof pack.price_original !== 'number' ||
          !Array.isArray(pack.items_received) ||
          !Array.isArray(pack.missing_piece_tags) ||
          !VALID_VERIFIED.has(String(pack.verified_status)) ||
          !isNonEmptyString(pack.source_url) ||
          !isIsoDate(pack.checked_at)
        ) {
          errs.push(`packs.json: packs[${idx}] missing required provenance or pricing fields`);
        }
      });
    }
    if (!Array.isArray(obj.spending_history)) {
      errs.push('packs.json: Must include "spending_history" array');
    }
  } else if (name === 'news') {
    if (!Array.isArray(obj.sources_matrix)) {
      errs.push('news.json: Must include "sources_matrix" array');
    }
    if (!Array.isArray(obj.items)) {
      errs.push('news.json: Must include "items" array');
    } else {
      obj.items.forEach((item, idx) => {
        if (
          !isRecord(item) ||
          !isNonEmptyString(item.id) ||
          !isNonEmptyString(item.title) ||
          !isNonEmptyString(item.category) ||
          !isNonEmptyString(item.source_url) ||
          !isNonEmptyString(item.account_impact) ||
          !VALID_SERVER_SCOPES.has(String(item.server_scope)) ||
          !VALID_VERIFIED.has(String(item.verified_status)) ||
          !isIsoDate(item.checked_at)
        ) {
          errs.push(`news.json: items[${idx}] missing required fields or invalid server_scope/verified_status`);
        }
      });
    }
  } else if (name === 'meta_notes') {
    if (!Array.isArray(obj.principles)) {
      errs.push('meta_notes.json: Must include "principles" array');
    } else {
      obj.principles.forEach((note, idx) => {
        if (
          !isRecord(note) ||
          !isNonEmptyString(note.id) ||
          !isNonEmptyString(note.title) ||
          !isNonEmptyString(note.content)
        ) {
          errs.push(`meta_notes.json: principles[${idx}] missing id/title/content`);
        }
      });
    }
  }
  return errs;
}

function readDataFile(name) {
  const filePath = path.join(DATA_DIR, `${name}.json`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing data file: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  return { filePath, raw, parsed: JSON.parse(raw) };
}

function stamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}_${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

function backupTarget(target) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const targets = target === 'all' ? FILES : [target.replace(/\.json$/, '')];
  const ts = stamp();
  for (const name of targets) {
    if (!FILES.includes(name)) {
      throw new Error(`Unknown JSON target "${name}". Allowed: ${FILES.join(', ')}`);
    }
    const { filePath } = readDataFile(name);
    const dest = path.join(BACKUP_DIR, `${ts}_${name}.json`);
    fs.copyFileSync(filePath, dest);
    console.log(`[BACKUP OK] ${name}.json -> backups/${path.basename(dest)}`);
  }
}

function validateTargets(targets) {
  let allErrors = [];
  for (const name of targets) {
    try {
      const { parsed } = readDataFile(name);
      const errs = validateFileObject(name, parsed);
      if (errs.length === 0) {
        console.log(
          `[VALID] public/data/${name}.json (v${parsed.schema_version}, updated ${parsed.last_updated})`
        );
      } else {
        allErrors = allErrors.concat(errs);
      }
    } catch (e) {
      allErrors.push(`${name}.json: ${e.message}`);
    }
  }
  if (allErrors.length > 0) {
    console.error('[SCHEMA VALIDATION FAILED]');
    for (const err of allErrors) console.error(` - ${err}`);
    process.exit(1);
  }
}

const isCliEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCliEntry) {
  const [, , cmd, arg] = process.argv;

  if (cmd === 'backup') {
    backupTarget(arg || 'all');
  } else if (cmd === 'validate') {
    const name = (arg || '').replace(/\.json$/, '');
    if (!FILES.includes(name)) {
      console.error(`Usage: data_guard.mjs validate <${FILES.join('|')}>`);
      process.exit(1);
    }
    validateTargets([name]);
  } else if (cmd === 'validate-all') {
    validateTargets(FILES);
  } else if (cmd === 'summary') {
    const acc = readDataFile('account').parsed;
    const ros = readDataFile('roster').parsed;
    const nws = readDataFile('news').parsed;
    const pks = readDataFile('packs').parsed;
    const activeCodes = nws.items.filter(
      (n) =>
        n.category === 'Gift Code' &&
        n.gift_code &&
        n.server_scope === 'Global' &&
        n.verified_status !== 'expired'
    );
    const unredeemedCodes = activeCodes
      .map((n) => n.gift_code)
      .filter((code) => !acc.redeemed_codes.includes(code));

    console.log(
      JSON.stringify(
        {
          server: acc.server_region,
          data_origin: acc.data_origin,
          level: acc.player_level,
          cp: acc.current_cp,
          priority_focus: acc.priority_focus,
          budget_remaining_vnd: Math.max(
            0,
            acc.budget_vnd_monthly - acc.spent_vnd_current_month
          ),
          owned_joint_bills: acc.owned_joint_bills,
          active_cases: ros.characters.filter(
            (c) => c.ownership_status === 'in_use'
          ).length,
          unredeemed_global_codes: unredeemedCodes,
          unverified_packs_count: pks.packs.filter(
            (p) => p.verified_status === 'unverified'
          ).length,
          news_items_count: nws.items.length,
          schedule_enabled: acc.schedule_config?.enabled,
        },
        null,
        2
      )
    );
  } else {
    console.log(
      'Usage: node data_guard.mjs <backup [file|all] | validate <file> | validate-all | summary>'
    );
  }
}
