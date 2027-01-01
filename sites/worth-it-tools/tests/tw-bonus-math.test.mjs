// The 2027 bonus calculator and the two May-2027 tax briefs: every printed amount is recomputed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BONUS_WITHHOLDING_THRESHOLD, bonusTakeHome } from '../src/lib/twBonusMath.mjs';

const read = (slug) => readFileSync(new URL(`../src/content/money-briefs/zh/${slug}.md`, import.meta.url), 'utf8');
const f = (n) => n.toLocaleString('en-US');

test('withholding starts at exactly 90,501 and not one dollar earlier', () => {
  assert.equal(BONUS_WITHHOLDING_THRESHOLD, 90501);
  assert.equal(bonusTakeHome({ bonus: 90500, insuredSalary: 45800 }).withheld, 0);
  assert.equal(bonusTakeHome({ bonus: 90501, insuredSalary: 45800 }).withheld, 4525);
  // 116 table, first row 90,501-91,000 = 2,020: (90,501 x 12 - 101,000 - 136,000 - 227,000 - 136,000) x 5% / 12 rounds down to it
  assert.equal(Math.floor((((90501 * 12 - 600000) * 0.05) / 12) / 10) * 10, 2020);
});

test('健保署 published bonus cases: 0 / 481 / 574 / 211', () => {
  assert.equal(bonusTakeHome({ bonus: 100000, insuredSalary: 31800 }).premium, 0);
  assert.equal(bonusTakeHome({ bonus: 50000, insuredSalary: 31800, earlierBonuses: 100000 }).premium, 481);
  assert.equal(bonusTakeHome({ bonus: 180000, insuredSalary: 38200 }).premium, 574);
  assert.equal(bonusTakeHome({ bonus: 10000, insuredSalary: 40100, earlierBonuses: 180000 }).premium, 211);
});

test('bad input never produces NaN or a negative amount', () => {
  for (const bonus of [Number.NaN, -5, undefined, '']) {
    const r = bonusTakeHome({ bonus, insuredSalary: Number.NaN });
    assert.deepEqual([r.paid, r.withheld, r.premium, r.takeHome], [0, 0, 0, 0]);
  }
});

test('the brief prints what the module computes', () => {
  const md = read('year-end-bonus-withholding-tax');
  for (const bonus of [80000, 90500, 100000, 150000, 200000, 300000]) {
    const r = bonusTakeHome({ bonus, insuredSalary: 45800 });
    const row = `| ${f(bonus)} 元 | ${f(r.withheld)} 元 | ${f(r.premium)} 元 | ${f(r.takeHome)} 元 |`;
    assert.ok(md.includes(row), row);
  }
  assert.ok(!/尚未.{0,12}(讀到|公告)|屆時公告/.test(md));
});

const tax = (net) => {
  const [rate, offset] = net <= 610000 ? [0.05, 0] : net <= 1380000 ? [0.12, 42700] : net <= 2770000 ? [0.2, 153100] : net <= 5190000 ? [0.3, 430100] : [0.4, 949100];
  return Math.round(net * rate - offset);
};

test('dependant exemption: 151,500 for minor children and ascendants of 70+, 101,000 otherwise', () => {
  const md = read('dependent-exemption-tax-savings');
  assert.equal(101000 * 1.5, 151500);
  for (const [label, rate] of [['5%', 0.05], ['12%', 0.12], ['20%', 0.2], ['30%', 0.3], ['40%', 0.4]]) {
    assert.ok(md.includes(`| ${label} | **${f(Math.round(151500 * rate))} 元** | ${f(Math.round(101000 * rate))} 元 |`), label);
  }
  const net = 1500000 - 227000 - 101000 * 2 - 272000;
  assert.equal(net, 799000);
  assert.equal(tax(net), 53180);
  assert.equal(tax(net - 151500), 35000);
  assert.equal(tax(net) - tax(net - 151500), 18180);
  assert.ok(md.includes('稅額 = 647,500 × 12% − 42,700 = 35,000 元'));
});

test('itemized example: uncapped 勞保 premiums flip the choice', () => {
  const md = read('itemized-vs-standard-deduction');
  assert.equal(Math.round(45800 * 0.115 * 0.2) * 24, 25272);
  const before = 180000 + 48000 + 20000 + 10000;
  assert.equal(before, 258000);
  assert.ok(before < 272000 && before + 25272 > 272000);
  assert.equal(before + 25272 - 272000, 11272);
  assert.equal(Math.round(11272 * 0.12), 1353);
  assert.equal(230000 + 48000 + 20000 + 10000 + 25272, 333272);
  assert.equal(Math.round((333272 - 272000) * 0.12), 7353);
  for (const text of ['**283,272**', '+11,272 → 改選列舉', '≈ 1,353 元', '≈ 7,353 元']) assert.ok(md.includes(text), text);
  assert.ok(!md.includes('勞保、國保、就保等'));
});
