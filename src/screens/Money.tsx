import { useMemo, useState } from 'react';
import { debtStatus, ledgerTotals } from '../core/aggregations';
import { txnMath } from '../core/income';
import type { Piasters } from '../core/types';
import { platformFacts } from '../core/presets';
import { formatDayShort, monthLabel, todayKey } from '../core/dates';
import { formatMoney, formatMoneyLabel } from '../core/money';
import {
  markSettlementReceived, softDeleteDeduction, softDeleteSettlement, restoreDeduction, restoreSettlement,
} from '../core/repo';
import { refresh, scopedRows, showToast, useApp } from '../store';
import { Icon } from '../ui/icons';
import { Confirm, EmptyState, ScreenHead } from '../ui/primitives';
import { useNav } from '../App';
import { DeductionSheet, SettlementSheet } from './forms';

export default function MoneyScreen() {
  const state = useApp();
  const nav = useNav();
  const numerals = state.settings.numerals;
  const today = todayKey();
  const scoped = scopedRows(state, state.settings.activeProfileId);

  const [deductionOpen, setDeductionOpen] = useState(false);
  const [receivableOpen, setReceivableOpen] = useState(false);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [rebateOpen, setRebateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; kind: 'deduction' | 'settlement' } | null>(null);

  const pending = useMemo(
    () => scoped.settlements
      .filter((s) => !s.deletedAt && s.kind === 'receivable' && s.receivedAt == null)
      .sort((a, b) => (a.expectedDay ?? '') < (b.expectedDay ?? '') ? -1 : 1),
    [scoped.settlements],
  );
  const pendingTotal = pending.reduce((sum, s) => sum + s.amount, 0);

  const profile = state.profiles.find((p) => p.id === state.settings.activeProfileId) ?? state.profiles[0];
  const cashModel = profile?.rules.cashModel ?? 'custody';
  const isDebt = cashModel === 'debt';
  const isWallet = cashModel === 'wallet';
  const facts = platformFacts(profile?.platform ?? '');
  const debt = useMemo(
    () => debtStatus({ txns: scoped.txns, settlements: scoped.settlements, limit: profile?.rules.cashCeiling ?? 0, today }),
    [scoped, profile, today],
  );
  const totals = useMemo(
    () => ledgerTotals({ txns: scoped.txns, expenses: scoped.expenses, settlements: scoped.settlements }),
    [scoped],
  );
  // دفتر المحفظة: الإشارة على حسب تأثيرها على الرصيد نفسه
  // (شحن +، رد رسم +، رسم رحلة −)، مش على حسب اللي خرج من جيبه.
  const walletMoves = useMemo(() => {
    const rows: {
      id: string; ts: number; day: string; amount: Piasters; sign: 1 | -1;
      label: string; deletable: boolean;
    }[] = [];
    for (const s of scoped.settlements) {
      if (s.deletedAt) continue;
      if (s.kind !== 'wallet_topup' && s.kind !== 'fee_refund') continue;
      rows.push({
        id: s.id, ts: s.ts, day: s.day, amount: s.amount, sign: 1,
        label: s.kind === 'fee_refund' ? 'رد رسم' : `شحن${s.method ? ` · ${s.method}` : ''}`,
        deletable: true,
      });
    }
    for (const t of scoped.txns) {
      if (t.deletedAt) continue;
      const delta = txnMath(t).walletDelta;
      if (delta === 0) continue;
      rows.push({
        id: t.id, ts: t.ts, day: t.day, amount: Math.abs(delta), sign: -1,
        label: 'رسم رحلة اتخصم من الرصيد', deletable: false,
      });
    }
    return rows.sort((a, b) => b.ts - a.ts).slice(0, 12);
  }, [scoped]);
  const rebates = useMemo(
    () => scoped.settlements.filter((s) => !s.deletedAt && s.kind === 'rebate').sort((a, b) => b.ts - a.ts).slice(0, 8),
    [scoped.settlements],
  );
  const notices = useMemo(
    () => scoped.settlements.filter((s) => !s.deletedAt && s.kind === 'debt_notice').sort((a, b) => b.ts - a.ts).slice(0, 4),
    [scoped.settlements],
  );
  const payments = useMemo(
    () => scoped.settlements
      .filter((s) => !s.deletedAt && s.kind === 'platform_payment')
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 8),
    [scoped.settlements],
  );

  const received = useMemo(
    () => scoped.settlements
      .filter((s) => !s.deletedAt && s.kind === 'receivable' && s.receivedAt != null)
      .sort((a, b) => (b.receivedAt ?? 0) - (a.receivedAt ?? 0))
      .slice(0, 6),
    [scoped.settlements],
  );

  const handovers = useMemo(
    () => scoped.settlements
      .filter((s) => !s.deletedAt && s.kind === 'handover')
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 8),
    [scoped.settlements],
  );

  const deductions = useMemo(
    () => scoped.deductions.filter((d) => !d.deletedAt).sort((a, b) => b.ts - a.ts),
    [scoped.deductions],
  );

  const deductionsByMonth = useMemo(() => {
    const map = new Map<string, typeof deductions>();
    for (const deduction of deductions) {
      const key = deduction.day.slice(0, 7);
      const list = map.get(key);
      if (list) list.push(deduction);
      else map.set(key, [deduction]);
    }
    return Array.from(map.entries());
  }, [deductions]);

  const monthDeductionTotal = deductions
    .filter((d) => d.day.slice(0, 7) === today.slice(0, 7))
    .reduce((sum, d) => sum + d.amount, 0);

  return (
    <>
      <ScreenHead title="الخصومات والمستحقات" sub="فلوس المنصة اللي لسه عندهم، والخصومات اللي عليك" onBack={() => nav.go('settings')} />
      <div className="screen">
        {isWallet ? (
          <>
            <div className="card">
              <div className="row-between">
                <span className="col">
                  <span className="label">رصيد المحفظة</span>
                  <span className={`num ${totals.walletBalance < 0 ? 'tone-danger' : ''}`} style={{ fontSize: 30, fontWeight: 700 }}>
                    {formatMoney(totals.walletBalance, numerals)}
                  </span>
                </span>
                <span className="badge badge-company">{profile?.platform || 'محفظة'}</span>
              </div>
              <p className="tiny muted" style={{ marginTop: 8 }}>
                الرسم بيتخصم من الرصيد ده أول ما توصل للعميل، والكاش اللي بتقبضه بيفضل معاك.
                {facts?.minTopUp ? ` أقل شحن ${formatMoney(facts.minTopUp, numerals)} جنيه.` : ''}
              </p>
              {facts?.source ? (
                <p className="tiny muted" style={{ marginTop: 4 }}>
                  من {facts.source} · اتأكدت {facts.checkedAt}
                </p>
              ) : null}
              <div className="row" style={{ gap: 8, marginTop: 12 }}>
                <button className="btn btn-primary btn-sm grow" onClick={() => setTopUpOpen(true)}>
                  <Icon name="plus" size={16} />
                  شحن الرصيد
                </button>
                <button className="btn btn-secondary btn-sm grow" onClick={() => setRefundOpen(true)}>
                  رد رسم
                </button>
              </div>
            </div>

            {walletMoves.length > 0 ? (
              <div className="list">
                {walletMoves.map((move) => (
                  <div key={move.id} className="list-row">
                    <span className={`list-icon ${move.sign > 0 ? 'tone-mine' : 'tone-company'}`}>
                      <Icon name={move.sign > 0 ? 'plus' : 'minus'} size={18} />
                    </span>
                    <span className="list-row-main">
                      <span className={`list-row-title ${move.sign < 0 ? 'tone-company' : 'tone-mine'}`}>
                        {/* الإشارة لازم تفضل على شمال الرقم حتى في سياق عربي */}
                        <span className="num" dir="ltr">{move.sign > 0 ? '+' : '−'}{formatMoney(move.amount, numerals)}</span> جنيه
                      </span>
                      <span className="list-row-sub">
                        {move.label} · {formatDayShort(move.day, numerals)}
                      </span>
                    </span>
                    {move.deletable ? (
                      <button className="icon-btn" aria-label="حذف الحركة" onClick={() => setDeleteTarget({ id: move.id, kind: 'settlement' })}>
                        <Icon name="trash" size={18} />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="tiny muted">لسه مسجلتش شحن ولا رد رسم.</p>
            )}
          </>
        ) : null}

        {isDebt ? (
          <>
            <div className="card">
              <div className="row-between">
                <span className="col">
                  <span className="label">حسابي مع {profile?.platform || 'المنصة'}</span>
                  <span className="num" style={{ fontSize: 30, fontWeight: 700, color: debt.owed > 0 ? 'var(--danger)' : 'var(--mine)' }}>
                    {formatMoney(debt.owed, numerals)}
                  </span>
                </span>
                <span className={`badge ${debt.owed > 0 ? 'badge-danger' : 'badge-company'}`}>
                  {debt.owed > 0 ? 'عليك' : 'مظبوط'}
                </span>
              </div>
              <p className="tiny muted" style={{ marginTop: 8 }}>
                كارت لسه عندهم {formatMoneyLabel(totals.receivablePending, numerals)} جنيه، وبيتخصم من حق المنصة أوتوماتيك.
                {facts?.payMethods.length ? ` اللي فاضل بتسدده من ${facts.payMethods.join(' أو ')}.` : ''}
              </p>
              {facts?.payMethods.length && facts.source ? (
                <p className="tiny muted" style={{ marginTop: 4 }}>
                  طرق السداد من {facts.source} · اتأكدت {facts.checkedAt}
                </p>
              ) : null}
              <p className="tiny muted" style={{ marginTop: 6 }}>
                المبلغ اللي عليك وميعاد السداد بيجوا في إشعار من المنصة نفسها. الرقم اللي فوق ده تقدير من اللي انت سجلته.
              </p>
              {debt.crossedDay ? (
                <p className="tiny tone-company" style={{ marginTop: 6 }}>
                  خط التحذير اللي انت محدده اتعدّى يوم {formatDayShort(debt.crossedDay, numerals)}.
                </p>
              ) : null}
              <button className="btn btn-primary btn-sm btn-block" style={{ marginTop: 12 }} onClick={() => setNoticeOpen(true)}>
                <Icon name="alert" size={16} />
                {facts?.sendsNotice
                  ? `وصلني إشعار من ${profile?.platform || 'المنصة'}`
                  : 'سجّل إشعار من المنصة'}
              </button>
              <button className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 8 }} onClick={() => setPaymentOpen(true)}>
                <Icon name="plus" size={16} />
                سجّل دفعة للمنصة
              </button>
              {notices.length > 0 ? (
                <p className="tiny muted" style={{ marginTop: 8 }}>
                  آخر إشعار سجلته: {formatDayShort(notices[0].day, numerals)}
                  {notices[0].minimum ? ` · الحد الأدنى ${formatMoney(notices[0].minimum, numerals)} جنيه` : ''}
                </p>
              ) : (
                <p className="tiny muted" style={{ marginTop: 8 }}>
                  الميعاد الرسمي بيبدأ من الإشعار اللي المنصة بتبعته. سجّله هنا لما يوصلك.
                </p>
              )}
            </div>

            {payments.length > 0 ? (
              <div className="list">
                {payments.map((settlement) => (
                  <div key={settlement.id} className="list-row">
                    <span className="list-icon tone-mine">
                      <Icon name="handover" size={18} />
                    </span>
                    <span className="list-row-main">
                      <span className="list-row-title num">{formatMoney(settlement.amount, numerals)} جنيه</span>
                      <span className="list-row-sub">{formatDayShort(settlement.day, numerals)}{settlement.note ? ` · ${settlement.note}` : ''}</span>
                    </span>
                    <button
                      className="icon-btn"
                      aria-label="حذف الدفعة"
                      onClick={() => setDeleteTarget({ id: settlement.id, kind: 'settlement' })}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="tiny muted">لسه مسجلتش أي دفعة للمنصة.</p>
            )}
          </>
        ) : null}

        <div className="card">
          <div className="row-between">
            <span className="col">
              <span className="label">مستحقات لسه عندهم</span>
              <span className="num" style={{ fontSize: 30, fontWeight: 700, color: 'var(--company)' }}>
                {formatMoney(pendingTotal, numerals)}
              </span>
            </span>
            <span className="badge badge-company">{pending.length} مستحق</span>
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>
            فلوس الكارت اللي المنصة بتحوّلها لك بعدين. مش كاش في إيدك لحد ما تستلمها.
          </p>
          <button className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 12 }} onClick={() => setReceivableOpen(true)}>
            <Icon name="plus" size={16} />
            سجّل مستحق جديد
          </button>
        </div>

        {pending.length > 0 ? (
          <div className="list">
            {pending.map((settlement) => (
              <div key={settlement.id} className="list-row">
                <span className="list-icon tone-company">
                  <Icon name="card" size={18} />
                </span>
                <span className="list-row-main">
                  <span className="list-row-title num">{formatMoney(settlement.amount, numerals)} جنيه</span>
                  <span className="list-row-sub">
                    {settlement.expectedDay ? `متوقع ${formatDayShort(settlement.expectedDay, numerals)}` : 'من غير تاريخ'}
                    {settlement.note ? ` · ${settlement.note}` : ''}
                  </span>
                </span>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={async () => {
                    await markSettlementReceived(settlement.id);
                    await refresh();
                    showToast('اتسجل استلام المستحق');
                  }}
                >
                  استلمتها
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="card"
            title="مفيش مستحقات معلقة"
            text="لو عندك أوردرات كارت وفلوسها لسه ماوصلتش، سجّلها هنا عشان تعرف ليك كام عند المنصة."
          />
        )}

        {!isDebt && !isWallet ? (
          <>
        <div className="section-head">
          <span className="section-title">تسليم كاش للشركة</span>
          <button className="section-action" onClick={() => setHandoverOpen(true)}>سجّل تسليم</button>
        </div>
        {handovers.length === 0 ? (
          <p className="tiny muted">لسه مسجلتش أي تسليم كاش. لما تسلم فلوس الشركة، سجّلها هنا عشان رصيدك يبقى صح.</p>
        ) : (
          <div className="list">
            {handovers.map((settlement) => (
              <div key={settlement.id} className="list-row">
                <span className="list-icon tone-mine">
                  <Icon name="handover" size={18} />
                </span>
                <span className="list-row-main">
                  <span className="list-row-title num">{formatMoney(settlement.amount, numerals)} جنيه</span>
                  <span className="list-row-sub">{formatDayShort(settlement.day, numerals)}{settlement.note ? ` · ${settlement.note}` : ''}</span>
                </span>
                <button
                  className="icon-btn"
                  aria-label="حذف التسليم"
                  onClick={() => setDeleteTarget({ id: settlement.id, kind: 'settlement' })}
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
            ))}
          </div>
        )}

          </>
        ) : null}

        <div className="section-head">
          <span className="section-title">الحوافز والبونص</span>
          <button className="section-action" onClick={() => setRebateOpen(true)}>سجّل حافز</button>
        </div>
        {rebates.length === 0 ? (
          <p className="tiny muted">حافز أو بونص نزل لك؟ سجّله هنا — بيتحسب دخل زيادة، مش عمولة أقل.</p>
        ) : (
          <div className="list">
            {rebates.map((item) => (
              <div key={item.id} className="list-row">
                <span className="list-icon tone-mine"><Icon name="plus" size={18} /></span>
                <span className="list-row-main">
                  <span className="list-row-title num">{formatMoney(item.amount, numerals)} جنيه</span>
                  <span className="list-row-sub">{formatDayShort(item.day, numerals)}{item.note ? ` · ${item.note}` : ''}</span>
                </span>
                <button className="icon-btn" aria-label="حذف الحافز" onClick={() => setDeleteTarget({ id: item.id, kind: 'settlement' })}>
                  <Icon name="trash" size={18} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="section-head">
          <span className="section-title">الخصومات</span>
          <span className="tiny muted num">{monthLabel(today, numerals)}: {formatMoney(monthDeductionTotal, numerals)}</span>
        </div>
        <button className="btn btn-secondary btn-sm btn-block" onClick={() => setDeductionOpen(true)}>
          <Icon name="minus" size={16} />
          سجّل خصم
        </button>

        {deductionsByMonth.length === 0 ? (
          <p className="tiny muted">مفيش خصومات مسجلة. لو المنصة خصمت منك، سجّلها بالسبب عشان تبقى في حسابك.</p>
        ) : (
          deductionsByMonth.map(([month, list]) => (
            <div key={month}>
              <div className="section-head">
                <span className="section-title">{monthLabel(`${month}-01`, numerals)}</span>
                <span className="tiny muted num">{formatMoney(list.reduce((s, d) => s + d.amount, 0), numerals)}</span>
              </div>
              <div className="list">
                {list.map((deduction) => (
                  <div key={deduction.id} className="list-row">
                    <span className="list-icon tone-danger">
                      <Icon name="minus" size={18} />
                    </span>
                    <span className="list-row-main">
                      <span className="list-row-title">
                        {deduction.reason || 'خصم'}
                        {deduction.proof ? <Icon name="receipt" size={14} style={{ marginInlineStart: 6, color: 'var(--ink-3)' }} /> : null}
                      </span>
                      <span className="list-row-sub">{formatDayShort(deduction.day, numerals)}</span>
                    </span>
                    <span className="list-row-value tone-danger num">{formatMoneyLabel(-deduction.amount, numerals)}</span>
                    <button
                      className="icon-btn"
                      aria-label="حذف الخصم"
                      onClick={() => setDeleteTarget({ id: deduction.id, kind: 'deduction' })}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}

        {received.length > 0 ? (
          <>
            <div className="section-head">
              <span className="section-title">مستحقات اتستلمت</span>
            </div>
            <div className="list">
              {received.map((settlement) => (
                <div key={settlement.id} className="list-row">
                  <span className="list-icon">
                    <Icon name="check" size={18} />
                  </span>
                  <span className="list-row-main">
                    <span className="list-row-title num">{formatMoney(settlement.amount, numerals)} جنيه</span>
                    <span className="list-row-sub">
                      اتستلمت {settlement.receivedAt ? formatDayShort(new Date(settlement.receivedAt).toISOString().slice(0, 10), numerals) : ''}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </div>

      <DeductionSheet open={deductionOpen} onClose={() => setDeductionOpen(false)} />
      <SettlementSheet open={receivableOpen} kind="receivable" onClose={() => setReceivableOpen(false)} />
      <SettlementSheet open={handoverOpen} kind="handover" onClose={() => setHandoverOpen(false)} />
      <SettlementSheet open={paymentOpen} kind="platform_payment" onClose={() => setPaymentOpen(false)} />
      <SettlementSheet open={topUpOpen} kind="wallet_topup" onClose={() => setTopUpOpen(false)} />
      <SettlementSheet open={refundOpen} kind="fee_refund" onClose={() => setRefundOpen(false)} />
      <SettlementSheet open={noticeOpen} kind="debt_notice" onClose={() => setNoticeOpen(false)} />
      <SettlementSheet open={rebateOpen} kind="rebate" onClose={() => setRebateOpen(false)} />

      <Confirm
        open={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'deduction' ? 'تحذف الخصم؟' : 'تحذف التسليم؟'}
        text="هيتشال من حساباتك، وتقدر ترجّعه من زرار التراجع."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const { id, kind } = deleteTarget;
          if (kind === 'deduction') {
            await softDeleteDeduction(id);
            await refresh();
            setDeleteTarget(null);
            showToast('اتشال الخصم', 'تراجع', async () => {
              await restoreDeduction(id);
              await refresh();
            });
          } else {
            await softDeleteSettlement(id);
            await refresh();
            setDeleteTarget(null);
            showToast('اتشال التسليم', 'تراجع', async () => {
              await restoreSettlement(id);
              await refresh();
            });
          }
        }}
      />
    </>
  );
}
