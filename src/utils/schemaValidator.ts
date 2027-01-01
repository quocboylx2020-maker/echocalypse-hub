import type {
  AllHubData,
  DataFileName,
  NewsEntry,
} from '../types/schemas';

export const DATA_FILES: DataFileName[] = [
  'account',
  'roster',
  'teams',
  'packs',
  'news',
  'meta_notes',
];

const VALID_VERIFIED = new Set([
  'verified',
  'unverified',
  'expired',
  'manual_check_needed',
]);

const VALID_OWNERSHIP = new Set(['in_use', 'benched', 'unowned']);
const VALID_SERVER_SCOPES = new Set(['Global', 'SEA_Warning']);

export interface ValidationResult {
  valid: boolean;
  kind: 'single' | 'bundle' | 'news_patch' | 'unknown';
  targetFile?: DataFileName;
  errors: string[];
  parsed?: unknown;
}

export function sanitizeJsonInput(rawText: string): string {
  let cleaned = rawText.replace(/^\uFEFF/, '').trim();
  const fenceMatch = cleaned.match(/^```(?:json|JSON)?\s*([\s\S]*?)\s*```$/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  return cleaned;
}

function isIsoDateLike(val: unknown): boolean {
  if (typeof val !== 'string' || val.trim().length < 8) return false;
  return !Number.isNaN(Date.parse(val));
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function isFiniteNonNegative(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

export function validateSingleFileSchema(
  fileName: DataFileName,
  obj: unknown
): string[] {
  const errors: string[] = [];
  if (!isRecord(obj)) {
    return [`File ${fileName}.json phải là một đối tượng JSON (Object).`];
  }
  if (!isNonEmptyString(obj.schema_version)) {
    errors.push(`Thiếu trường bắt buộc "schema_version" trong ${fileName}.json.`);
  }
  if (!isIsoDateLike(obj.last_updated)) {
    errors.push(
      `Trường "last_updated" trong ${fileName}.json phải theo chuẩn ISO-8601 (VD: 2026-12-31T14:30:00Z).`
    );
  }

  switch (fileName) {
    case 'account': {
      if (obj.server_region !== 'Global') {
        errors.push('account.json: "server_region" bắt buộc phải là "Global".');
      }
      if (
        !Array.isArray(obj.platform_list) ||
        !obj.platform_list.every((p) => typeof p === 'string')
      ) {
        errors.push('account.json: "platform_list" phải là mảng chuỗi.');
      }
      if (!isFiniteNonNegative(obj.budget_vnd_monthly)) {
        errors.push('account.json: "budget_vnd_monthly" phải là số >= 0 (VNĐ).');
      }
      if (!isFiniteNonNegative(obj.budget_vnd_event)) {
        errors.push('account.json: "budget_vnd_event" phải là số >= 0 (VNĐ).');
      }
      if (!isFiniteNonNegative(obj.spent_vnd_current_month)) {
        errors.push('account.json: "spent_vnd_current_month" phải là số >= 0.');
      }
      if (
        typeof obj.exchange_rate_usd_vnd !== 'number' ||
        !Number.isFinite(obj.exchange_rate_usd_vnd) ||
        obj.exchange_rate_usd_vnd <= 0
      ) {
        errors.push('account.json: "exchange_rate_usd_vnd" phải là số > 0.');
      }
      if (!isFiniteNonNegative(obj.owned_joint_bills)) {
        errors.push('account.json: "owned_joint_bills" phải là số >= 0.');
      }
      if (
        !Array.isArray(obj.redeemed_codes) ||
        !obj.redeemed_codes.every((c) => typeof c === 'string')
      ) {
        errors.push('account.json: "redeemed_codes" phải là mảng chuỗi.');
      }
      if (
        !isRecord(obj.action_checklists) ||
        !Array.isArray(obj.action_checklists.daily) ||
        !Array.isArray(obj.action_checklists.next_7_days) ||
        !Array.isArray(obj.action_checklists.next_30_days)
      ) {
        errors.push(
          'account.json: "action_checklists" phải có đủ 3 mảng daily, next_7_days, next_30_days.'
        );
      }
      if (
        !isRecord(obj.schedule_config) ||
        !isNonEmptyString(obj.schedule_config.cron_expression) ||
        typeof obj.schedule_config.news_lookback_days !== 'number'
      ) {
        errors.push(
          'account.json: Thiếu "schedule_config" hợp lệ (cron_expression, news_lookback_days).'
        );
      }
      break;
    }
    case 'roster': {
      if (!Array.isArray(obj.characters)) {
        errors.push('roster.json: "characters" phải là danh sách nhân vật.');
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
            errors.push(
              `roster.json: characters[${idx}] thiếu id, name, ownership_status, stars hoặc level hợp lệ.`
            );
          }
        });
      }
      if (!Array.isArray(obj.subsystems)) {
        errors.push('roster.json: "subsystems" phải là danh sách hệ thống tăng CP.');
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
            errors.push(
              `roster.json: subsystems[${idx}] thiếu id/global_term/vn_label hoặc completion_percent ngoài khoảng 0–100.`
            );
          }
        });
      }
      if (!Array.isArray(obj.screenshot_capture_guide)) {
        errors.push(
          'roster.json: Thiếu mảng "screenshot_capture_guide".'
        );
      }
      break;
    }
    case 'teams': {
      if (!Array.isArray(obj.modes) || obj.modes.length === 0) {
        errors.push('teams.json: "modes" phải là mảng có ít nhất 1 chế độ đội hình.');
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
            errors.push(
              `teams.json: modes[${idx}] thiếu trường bắt buộc (mode, current_lineup, target_lineup, active_relics...).`
            );
          }
        });
      }
      break;
    }
    case 'packs': {
      if (!Array.isArray(obj.channels) || !Array.isArray(obj.packs)) {
        errors.push('packs.json: Phải có đủ mảng "channels" và "packs".');
      } else {
        obj.channels.forEach((ch, idx) => {
          if (
            !isRecord(ch) ||
            !isNonEmptyString(ch.id) ||
            !isNonEmptyString(ch.name) ||
            !VALID_VERIFIED.has(String(ch.verified_status)) ||
            !isNonEmptyString(ch.source_url) ||
            !isIsoDateLike(ch.checked_at)
          ) {
            errors.push(
              `packs.json: channels[${idx}] thiếu id, name, verified_status, source_url hoặc checked_at.`
            );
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
            !isIsoDateLike(pack.checked_at)
          ) {
            errors.push(
              `packs.json: packs[${idx}] thiếu id, name, price_original, items_received, verified_status, source_url hoặc checked_at.`
            );
          }
        });
      }
      if (!Array.isArray(obj.spending_history)) {
        errors.push('packs.json: Thiếu mảng "spending_history".');
      }
      break;
    }
    case 'news': {
      if (!Array.isArray(obj.sources_matrix)) {
        errors.push('news.json: Thiếu mảng "sources_matrix".');
      }
      if (!Array.isArray(obj.items)) {
        errors.push('news.json: Phải có mảng "items".');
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
            !isIsoDateLike(item.checked_at)
          ) {
            errors.push(
              `news.json: items[${idx}] thiếu trường bắt buộc (id, title, category, source_url, account_impact, server_scope, verified_status, checked_at).`
            );
          }
        });
      }
      break;
    }
    case 'meta_notes': {
      if (!Array.isArray(obj.principles)) {
        errors.push('meta_notes.json: Phải có mảng "principles".');
      } else {
        obj.principles.forEach((note, idx) => {
          if (
            !isRecord(note) ||
            !isNonEmptyString(note.id) ||
            !isNonEmptyString(note.title) ||
            !isNonEmptyString(note.content)
          ) {
            errors.push(
              `meta_notes.json: principles[${idx}] thiếu id, title hoặc content.`
            );
          }
        });
      }
      break;
    }
  }

  return errors;
}

function validateNewsPatchArray(items: unknown[]): string[] {
  if (items.length === 0) {
    return ['Danh sách bản tin dán vào đang rỗng (0 mục).'];
  }
  const errors: string[] = [];
  items.forEach((item, idx) => {
    if (
      !isRecord(item) ||
      !isNonEmptyString((item as unknown as NewsEntry).id) ||
      !isNonEmptyString((item as unknown as NewsEntry).title) ||
      !isNonEmptyString((item as unknown as NewsEntry).category)
    ) {
      errors.push(
        `Mục bản tin [${idx}] thiếu trường bắt buộc (id, title, category).`
      );
      return;
    }
    if (
      item.server_scope !== undefined &&
      !VALID_SERVER_SCOPES.has(String(item.server_scope))
    ) {
      errors.push(
        `Mục bản tin [${idx}] có "server_scope" không hợp lệ (chỉ chấp nhận "Global" hoặc "SEA_Warning").`
      );
    }
    if (
      item.verified_status !== undefined &&
      !VALID_VERIFIED.has(String(item.verified_status))
    ) {
      errors.push(
        `Mục bản tin [${idx}] có "verified_status" không hợp lệ.`
      );
    }
  });
  return errors;
}

export function detectAndValidatePayload(
  rawText: string,
  explicitTarget?: DataFileName | 'auto'
): ValidationResult {
  const sanitized = sanitizeJsonInput(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(sanitized);
  } catch (e) {
    return {
      valid: false,
      kind: 'unknown',
      errors: [
        `Lỗi cú pháp JSON: ${e instanceof Error ? e.message : 'Không thể đọc JSON'}`,
      ],
    };
  }

  // Case 1: Array of news items pasted quickly on mobile (with or without markdown fences)
  if (Array.isArray(parsed)) {
    const patchErrors = validateNewsPatchArray(parsed);
    if (patchErrors.length > 0) {
      return {
        valid: false,
        kind: 'news_patch',
        errors: patchErrors,
      };
    }
    return {
      valid: true,
      kind: 'news_patch',
      targetFile: 'news',
      errors: [],
      parsed,
    };
  }

  if (!isRecord(parsed)) {
    return {
      valid: false,
      kind: 'unknown',
      errors: ['Dữ liệu JSON không hợp lệ (phải là Object hoặc Mảng tin tức).'],
    };
  }

  // Case 2: Combined full backup bundle
  if (isRecord(parsed.data)) {
    const bundleData = parsed.data as Partial<AllHubData>;
    const bundleErrors: string[] = [];
    for (const key of DATA_FILES) {
      if (!bundleData[key]) {
        bundleErrors.push(`Bản sao lưu gộp thiếu mục "${key}".`);
      } else {
        bundleErrors.push(...validateSingleFileSchema(key, bundleData[key]));
      }
    }
    return {
      valid: bundleErrors.length === 0,
      kind: 'bundle',
      errors: bundleErrors,
      parsed: bundleData,
    };
  }

  // Case 3: Partial news patch { items: [...] } without full schema wrapper
  if (
    Array.isArray(parsed.items) &&
    !parsed.schema_version &&
    (!explicitTarget || explicitTarget === 'auto' || explicitTarget === 'news')
  ) {
    const patchErrors = validateNewsPatchArray(parsed.items);
    if (patchErrors.length > 0) {
      return {
        valid: false,
        kind: 'news_patch',
        errors: patchErrors,
      };
    }
    return {
      valid: true,
      kind: 'news_patch',
      targetFile: 'news',
      errors: [],
      parsed: parsed.items,
    };
  }

  // Case 4: Auto-detect or explicit single file
  let detected: DataFileName | undefined =
    explicitTarget && explicitTarget !== 'auto' ? explicitTarget : undefined;

  if (!detected) {
    if ('server_region' in parsed && 'budget_vnd_monthly' in parsed) detected = 'account';
    else if ('characters' in parsed && 'subsystems' in parsed) detected = 'roster';
    else if ('modes' in parsed) detected = 'teams';
    else if ('channels' in parsed && 'packs' in parsed) detected = 'packs';
    else if ('items' in parsed) detected = 'news';
    else if ('principles' in parsed) detected = 'meta_notes';
  }

  if (!detected) {
    return {
      valid: false,
      kind: 'unknown',
      errors: [
        'Không nhận diện được loại file JSON (account / roster / teams / packs / news / meta_notes / bundle).',
      ],
    };
  }

  const singleErrors = validateSingleFileSchema(detected, parsed);
  return {
    valid: singleErrors.length === 0,
    kind: 'single',
    targetFile: detected,
    errors: singleErrors,
    parsed,
  };
}
