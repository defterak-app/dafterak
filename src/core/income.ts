import type { CutRule, PaymentKind, Piasters, Txn, TxnRuleSnapshot } from './types';

export interface TxnMath {
  /** نصيب المنصة/الشركة من الأوردر. */
  platformCut: Piasters;
  /** حق المنصة اللي بقى عليّ لأني قبضت الأوردر كاش (نموذج الدين). */
  debtDelta: Piasters;
  /** اللي اتخصم من رصيد المحفظة المقدّمة (نموذج المحفظة). */
  walletDelta: Piasters;
  /** كسبي أنا من الأوردر بعد كل حاجة. */
  mine: Piasters;
  /** تأثير على الكاش اللي في إيدي. */
  cashDelta: Piasters;
  /** زيادة في فلوس الشركة اللي معايا (بتتسلم بعدين). */
  companyCashDelta: Piasters;
  /** زيادة في مستحقات على المنصة (كارت لسه مجاش). */
  receivableDelta: Piasters;
}

/** المبلغ أو النسبة الخام حسب القاعدة، مقصوصة على قيمة الأوردر. */
export function cutFromRule(rule: CutRule, gross: Piasters): Piasters {
  const g = Math.max(0, Math.round(gross || 0));
  if (rule.mode === 'percent') {
    const bp = Math.min(10000, Math.max(0, Math.round(rule.rateBp || 0)));
    return Math.min(g, Math.round((g * bp) / 10000));
  }
  return Math.min(g, Math.max(0, Math.round(rule.fixedFee || 0)));
}

export interface OrderSplit {
  /** اللي بيروح للمنصة/الشركة. */
  platformCut: Piasters;
  /** الجزء الأساسي من كسبي قبل البقشيش والحوافز. */
  myBase: Piasters;
}

/**
 * تقسيم قيمة الأوردر بيني وبين المنصة.
 * القاعدة بتعني حاجة واحدة في كل نموذج، زي ما المستخدم بيفهمها:
 * - كاش للشركة: القاعدة هي "حقي في الأوردر" (مبلغ ثابت أو نسبة).
 * - رحلة بعمولة: القاعدة هي "عمولة المنصة" (نسبة أو مبلغ ثابت).
 * - مبلغ مباشر: مفيش نصيب للمنصة، كله ليّ.
 * في كل الحالات المجموع بيساوي قيمة الأوردر بالظبط.
 */
export function splitOrder(gross: Piasters, rule: TxnRuleSnapshot): OrderSplit {
  const g = Math.max(0, Math.round(gross || 0));
  if (rule.model === 'direct') return { platformCut: 0, myBase: g };

  const raw = cutFromRule(rule, g);
  if (rule.model === 'company_cash') {
    const myBase = raw;
    return { platformCut: g - myBase, myBase };
  }
  // commission
  return { platformCut: raw, myBase: g - raw };
}

/**
 * حساب أوردر واحد. دالة نقية: نفس المدخلات = نفس المخرجات.
 * كل النماذج التلاتة بتمر من هنا.
 */
export function txnMath(txn: Pick<Txn,
  'gross' | 'payment' | 'tip' | 'waiting' | 'bonus' | 'roadFee' | 'companyDiscount' | 'rule'
>): TxnMath {
  const gross = Math.max(0, Math.round(txn.gross || 0));
  const tip = Math.max(0, Math.round(txn.tip || 0));
  const waiting = Math.max(0, Math.round(txn.waiting || 0));
  const bonus = Math.max(0, Math.round(txn.bonus || 0));
  const roadFee = Math.max(0, Math.round(txn.roadFee || 0));
  const companyDiscount = Math.max(0, Math.round(txn.companyDiscount || 0));

  const { platformCut: baseCut, myBase } = splitOrder(gross, txn.rule);

  const mine = myBase + tip + waiting + bonus - roadFee - companyDiscount;

  const isCash = txn.payment === 'cash';
  // البقشيش والانتظار بيتحصلوا كاش في العادة حتى لو الأوردر كارت.
  const cashDelta = isCash ? gross + tip + waiting - roadFee : tip + waiting - roadFee;

  // كاش معايا للشركة: نصيبها من الأوردرات الكاش فقط، وبيقل بالخصم.
  const companyCashDelta = isCash && txn.rule.model === 'company_cash'
    ? Math.min(gross, baseCut + companyDiscount)
    : 0;

  // نموذج المحفظة (inDrive): الرسم بيتخصم من رصيد مقدّم، مش من الكاش
  // ومش بيتحوّل لدين. الكاش اللي بيقبضه بيفضل معاه.
  const isWallet = txn.rule.cashModel === 'wallet';
  const walletDelta = isWallet ? -(baseCut + companyDiscount) : 0;

  // أوبر وأمثالها: أنا قبضت الأجرة كلها كاش، فحق المنصة بقى عليّ.
  // الكارت بيتخصم منه أوتوماتيك، فمفيش دين.
  const debtDelta = !isWallet && isCash && txn.rule.model === 'commission' ? baseCut : 0;

  // الكارت: المنصة بتحوّله لي بعدين، فبيبقى مستحق عليهم.
  const receivableDelta = isCash ? 0 : Math.max(0, myBase - companyDiscount);

  return {
    platformCut: baseCut + companyDiscount,
    debtDelta,
    walletDelta,
    mine,
    cashDelta,
    companyCashDelta,
    receivableDelta,
  };
}

export function snapshotRule(profile: {
  model: TxnRuleSnapshot['model'];
  rules: { mode: TxnRuleSnapshot['mode']; fixedFee: Piasters; rateBp: number; cashModel?: TxnRuleSnapshot['cashModel'] };
}): TxnRuleSnapshot {
  return {
    model: profile.model,
    cashModel: profile.rules.cashModel,
    mode: profile.rules.mode,
    fixedFee: profile.rules.fixedFee,
    rateBp: profile.rules.rateBp,
  };
}

export function paymentLabel(payment: PaymentKind): string {
  return payment === 'cash' ? 'كاش' : 'كارت';
}

/** شرح القاعدة بكلام المستخدم، بيتغير حسب النموذج. */
export function ruleLabel(rule: TxnRuleSnapshot): string {
  if (rule.model === 'direct') return 'كله ليّ';
  const isMine = rule.model === 'company_cash';
  const prefix = isMine ? 'حقي' : 'عمولة المنصة';
  if (rule.mode === 'percent') {
    const pct = rule.rateBp / 100;
    return `${prefix} ${Number.isInteger(pct) ? pct : pct.toFixed(2)}٪`;
  }
  return `${prefix} ${(rule.fixedFee / 100).toFixed(rule.fixedFee % 100 === 0 ? 0 : 2)} ج`;
}
