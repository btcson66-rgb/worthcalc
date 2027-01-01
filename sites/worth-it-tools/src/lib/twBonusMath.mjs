/*
 * 年終獎金實拿試算 (2027-01-01): withholding on a one-off salary payment plus the 二代健保 supplementary premium on bonuses.
 * Pure functions; the brief's table is recomputed from them in tests/tw-bonus-math.test.mjs.
 *
 *  - 116 年度薪資所得扣繳稅額表 (財政部 115-12-09 台財稅字第 11504684700 號): first withheld amount for a payee with no
 *    spouse or dependants is 90,501. 薪資所得扣繳辦法 第 6 條 II: 非每月給付之薪資 is withheld at 5% of the payment; 第 7 條 II:
 *    a payment below that threshold is not withheld.
 *  - 健保署 補充保險費計算公式: 2.11%; 獎金費基 = min(當次獎金, 當年累計獎金 - 當月投保金額 x 4), capped at 10,000,000 per payment.
 */
export const BONUS_WITHHOLDING_THRESHOLD = 90501;
export const BONUS_WITHHOLDING_RATE = 0.05;
export const NHI_SUPPLEMENT_RATE = 0.0211;
export const NHI_BONUS_MULTIPLE = 4;
export const NHI_SINGLE_PAYMENT_CAP = 10000000;

/** @param {unknown} value */
const amount = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

/**
 * @param {{ bonus: number, insuredSalary: number, earlierBonuses?: number, marginalRate?: number }} input
 */
export function bonusTakeHome({ bonus, insuredSalary, earlierBonuses = 0, marginalRate = 0.05 }) {
  const paid = amount(bonus);
  const withheld = paid >= BONUS_WITHHOLDING_THRESHOLD ? Math.round(paid * BONUS_WITHHOLDING_RATE) : 0;
  const exempt = amount(insuredSalary) * NHI_BONUS_MULTIPLE;
  const excess = Math.max(0, amount(earlierBonuses) + paid - exempt);
  const premiumBase = Math.min(paid, excess, NHI_SINGLE_PAYMENT_CAP);
  const premium = Math.round(premiumBase * NHI_SUPPLEMENT_RATE);
  const finalTax = Math.round(paid * amount(marginalRate));
  return { paid, withheld, exempt, premiumBase, premium, takeHome: paid - withheld - premium, finalTax, settlement: finalTax - withheld };
}
