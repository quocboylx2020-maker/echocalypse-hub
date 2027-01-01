import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { validateFileObject } from '../.agents/skills/echocalypse-advisor/scripts/data_guard.mjs';
import {
  DATA_FILES,
  detectAndValidatePayload,
  sanitizeJsonInput,
  validateSingleFileSchema,
} from '../src/utils/schemaValidator.ts';
import { analyzeCpBottlenecks } from '../src/utils/cpScoring.ts';
import {
  optimizeTopUpPlan,
  planJointBillsTiers,
} from '../src/utils/topupCalculator.ts';
import { buildAntigravityPrompt } from '../src/utils/promptBuilder.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../public/data');

function loadData(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${name}.json`), 'utf8'));
}

test('All 6 public/data/*.json files pass both frontend and data_guard deep schemas', () => {
  for (const name of DATA_FILES) {
    const obj = loadData(name);
    const guardErrors = validateFileObject(name, obj);
    const uiErrors = validateSingleFileSchema(name, obj);
    assert.deepEqual(guardErrors, [], `data_guard failed for ${name}.json`);
    assert.deepEqual(uiErrors, [], `schemaValidator failed for ${name}.json`);
  }
});

test('sanitizeJsonInput and detectAndValidatePayload handle Markdown fenced JSON arrays', () => {
  const fenced = [
    '```json',
    '[{"id":"code-test-2027","title":"Code Test","category":"Gift Code","gift_code":"TEST2027","server_scope":"Global"}]',
    '```',
  ].join('\n');

  assert.equal(sanitizeJsonInput(fenced).startsWith('['), true);
  const res = detectAndValidatePayload(fenced, 'news');
  assert.equal(res.valid, true);
  assert.equal(res.kind, 'news_patch');
  assert.equal(res.targetFile, 'news');
});

test('detectAndValidatePayload rejects empty news array, SEA account, and malformed objects', () => {
  const emptyPatch = detectAndValidatePayload('[]', 'news');
  assert.equal(emptyPatch.valid, false);

  const badObj = detectAndValidatePayload('{"bad": 123}', 'auto');
  assert.equal(badObj.valid, false);

  const seaAccount = {
    ...loadData('account'),
    server_region: 'SEA',
  };
  const seaRes = detectAndValidatePayload(JSON.stringify(seaAccount), 'account');
  assert.equal(seaRes.valid, false);
});

test('analyzeCpBottlenecks produces integer scores and detects missing Vibration Arm & SSR over-investment', () => {
  const account = loadData('account');
  const roster = loadData('roster');

  const baseRecs = analyzeCpBottlenecks(account, roster);
  assert.ok(baseRecs.length > 0);
  for (const rec of baseRecs) {
    assert.equal(Number.isInteger(rec.priority_score), true);
    assert.ok(rec.priority_score >= 0 && rec.priority_score <= 100);
  }
  assert.equal(baseRecs[0].resource_tag, 'vibration_arm');

  // Simulate SSR over-investment & benched UR
  const stressedRoster = structuredClone(roster);
  const kiki = stressedRoster.characters.find((c) => c.id === 'case-kiki');
  kiki.augment_tier = 10;
  const lucienne = stressedRoster.characters.find((c) => c.id === 'case-lucienne');
  lucienne.ownership_status = 'benched';
  lucienne.stars = 2;

  const stressedRecs = analyzeCpBottlenecks(account, stressedRoster);
  assert.ok(
    stressedRecs.some((r) => r.id.startsWith('rec-ssr-overinvest-')),
    'Should warn about SSR over-investment'
  );
  assert.ok(
    stressedRecs.some((r) => r.id === 'rec-benched-ur-available'),
    'Should suggest fielding benched UR'
  );
});

test('planJointBillsTiers scales cleanly across all 7 Global tiers', () => {
  const small = planJointBillsTiers(499);
  assert.ok(small.totalJb >= 499);
  assert.equal(small.totalUsd, 4.99);

  const large = planJointBillsTiers(3500);
  assert.ok(large.totalJb >= 3500);
  assert.ok(large.summary.includes('3299 JB'));

  const huge = planJointBillsTiers(12000);
  assert.ok(huge.totalJb >= 12000);
  assert.ok(huge.summary.includes('10999 JB'));
});

test('optimizeTopUpPlan respects 0 VND hold, owned Joint Bills subtraction, and verified-only toggle', () => {
  const account = loadData('account');
  const roster = loadData('roster');
  const packs = loadData('packs');
  const bottlenecks = analyzeCpBottlenecks(account, roster);

  // F2P 0 VND -> hold_budget
  const holdPlan = optimizeTopUpPlan(0, 'month', 'long_term', account, packs, bottlenecks, {
    unredeemedCodesCount: 6,
  });
  assert.equal(holdPlan.verdict, 'hold_budget');
  assert.equal(holdPlan.recommended_paid_basket.length, 0);
  assert.ok(holdPlan.free_claims.length >= 2);
  assert.ok(holdPlan.hold_scenario_comparison.benefits.some((b) => b.includes('6 Gift Code')));

  // Verified-only mode excludes unverified in-game packs
  const verifiedOnly = optimizeTopUpPlan(250000, 'month', 'long_term', account, packs, bottlenecks, {
    includeUnverifiedInGame: false,
  });
  assert.equal(verifiedOnly.has_unverified_in_basket, false);
  assert.ok(
    verifiedOnly.recommended_paid_basket.every((p) => p.verified_status === 'verified')
  );

  // Owned Joint Bills covers basket without extra cash
  const jbAccount = { ...account, owned_joint_bills: 2000 };
  const jbPlan = optimizeTopUpPlan(250000, 'month', 'long_term', jbAccount, packs, bottlenecks);
  assert.ok(
    jbPlan.joint_bills_execution_plan.includes('KHÔNG cần nạp thêm tiền mặt'),
    'Should recognize owned Joint Bills already cover the basket'
  );
});

test('buildAntigravityPrompt generates parse-video prompt with video metadata and anti-hallucination rules', () => {
  const allData = Object.fromEntries(DATA_FILES.map((k) => [k, loadData(k)]));
  const prompt = buildAntigravityPrompt('parse-video', allData, {
    videoMeta: {
      fileName: 'my_acc_walkthrough.mp4',
      durationSec: 64,
      width: 1920,
      height: 1080,
      sizeMb: 42.3,
      keyframeCount: 6,
      checkedScreens: ['1. Control Room'],
    },
  });

  assert.ok(prompt.includes('Chạy lệnh: parse-video'));
  assert.ok(prompt.includes('my_acc_walkthrough.mp4'));
  assert.ok(prompt.includes('1920×1080'));
  assert.ok(prompt.includes('42.3 MB'));
  assert.ok(prompt.includes('Chưa xác minh'));
  assert.ok(prompt.includes('Ưu điểm'));
});
