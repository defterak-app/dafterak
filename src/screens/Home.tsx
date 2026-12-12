import { useMemo, useState } from 'react';
import { ledgerTotals, summarizeDay } from '../core/aggregations';
import { formatDayFull, formatTime, friendlyDay, todayKey } from '../core/dates';
import { formatMoney } from '../core/money';
import { expenseLabel } from '../core/presets';
import { txnMath } from '../core/income';
import { closeDay, reopenDay, softDeleteExpense, softDeleteTxn, restoreExpense, restoreTxn } from '../core/repo';
import {
  activeProfiles, lockApp, refresh, scopedRows, selectedProfile, showToast, updateSettings, useApp,
} from '../store';
import { Icon, vehicleIcon } from '../ui/icons';
import { Alert, Confirm, EmptyState, Progress, ScreenHead, Sheet, Stat } from '../ui/primitives';
import { useNav } from '../App';
import { DeductionSheet, ExpenseSheet, SettlementSheet } from './forms';

export default function HomeScreen() {
  const state = useApp();
  const nav = useNav();
  const numerals = state.settings.numerals;
  const today = todayKey();
  const profile = selectedProfile(state);
  const scoped = scopedRows(state, profile?.id ?? null);

  const day = useMemo(() => summarizeDay(today, scoped), [today, scoped]);
  const totals = useMemo(
    () => ledgerTotals({ txns: scoped.txns, expenses: scoped.expenses, settlements: scoped.settlements }),
    [scoped],
  );
  const pendingReceivable = useMemo(
    () => scoped.settlements
      .filter((s) => !s.deletedAt && s.kind === 'receivable' && s.receivedAt == null)
      .reduce((sum, s) => sum + s.amount, 0),
    [scoped.settlements],
  );

  const todayTxns = useMemo(
    () => scoped.txns.filter((t) => !t.deletedAt && t.day === today).sort((a, b) => b.ts - a.ts),
    [scoped.txns, today],
  );
  const todayExpenses = useMemo(
    () => scoped.expenses.filter((e) => !e.deletedAt && e.day === today).sort((a, b) => b.ts - a.ts),
    [scoped.expenses, today],
  );

  const ceiling = profile?.rules.cashCeiling ?? 0;
  const goal = profile?.rules.dailyGoal ?? 0;
  const ceilingRatio = ceiling > 0 ? totals.companyOwed / ceiling : 0;
  const goalRatio = goal > 0 ? day.income / goal : 0;
  const closed = state.settings.closedDays.includes(today);

  const [expenseOpen, setExpenseOpen] = useState(false);
  const [deductionOpen, setDeductionOpen] = useState(false);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteKind, setDeleteKind] = useState<'txn' | 'expense'>('txn');

  const profiles = activeProfiles(state);

  async function doCloseDay() {
    const list = await closeDay(today, state.settings.closedDays, state.settings.lastClosedDay);
    await refresh();
    setCloseOpen(false);
    showToast('اليوم اتقفل واتأرشف', 'رجّعه', async () => {
      await reopenDay(today, list, today);
      await refresh();
      showToast('اليوم رجع مفتوح');
    });
  }

  async function doDelete() {
    if (!confirmDeleteId) return;
    if (deleteKind === 'txn') {
      await softDeleteTxn(confirmDeleteId);
      await refresh();
      setConfirmDeleteId(null);
      showToast('اتشال الأوردر', 'تراجع', async () => {
        await restoreTxn(confirmDeleteId);
        await refresh();
      });
    } else {
      await softDeleteExpense(confirmDeleteId);
      await refresh();
      setConfirmDeleteId(null);
      showToast('اتشال المصروف', 'تراجع', async () => {
        await restoreExpense(confirmDeleteId);
        await refresh();
      });
    }
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'صباح الخير' : hour < 18 ? 'نهارك سعيد' : 'مساء الخير';

  return (
    <>
      <ScreenHead
        title="دفترك"
        sub={`${greeting} · ${formatDayFull(today, numerals)}`}
        right={
          state.settings.pinHash ? (
            <button className="icon-btn" onClick={() => lockApp()} aria-label="اقفل التطبيق">
              <Icon name="lock" size={20} />
            </button>
          ) : null
        }
      />

      <div className="screen">
        {profiles.length > 1 ? (
          <div className="chip-row">
            <button
              className={`chip ${!profile ? 'is-active' : ''}`}
              onClick={() => void updateSettings({ activeProfileId: null })}
            >
              كل الشغل
            </button>
            {profiles.map((item) => (
              <button
                key={item.id}
                className={`chip ${profile?.id === item.id ? 'is-active' : ''}`}
                onClick={() => void updateSettings({ activeProfileId: item.id })}
              >
                <span className="chip-dot" style={{ color: item.color }} />
                {item.name}
              </button>
            ))}
          </div>
        ) : null}

        <section className="card-hero">
          <div className="hero-label">
            <Icon name="cash" size={16} />
            كاش الشركة اللي معايا
          </div>
          <div className={`hero-value ${totals.companyOwed === 0 ? 'is-zero' : ''}`}>
            {formatMoney(totals.companyOwed, numerals)}
            <span className="hero-unit">جنيه</span>
          </div>
          <div className="hero-note">
            من إجمالي كاش <span className="num strong">{formatMoney(totals.cashOnHand, numerals)}</span> · اللي بتاعي{' '}
            <span className="num strong tone-mine">{formatMoney(totals.myCash, numerals)}</span>
          </div>

          {ceiling > 0 ? (
            <div style={{ marginTop: 14 }}>
              <div className="row-between" style={{ marginBottom: 6 }}>
                <span className="tiny muted">سقف الكاش {formatMoney(ceiling, numerals, { cents: false })}</span>
                <span className={`tiny num ${ceilingRatio >= 1 ? 'tone-danger strong' : ceilingRatio >= 0.8 ? 'tone-company strong' : 'muted'}`}>
                  {Math.round(ceilingRatio * 100)}٪
                </span>
              </div>
              <Progress value={ceilingRatio} tone={ceilingRatio >= 1 ? 'danger' : 'company'} />
            </div>
          ) : null}
        </section>

        {closed ? (
          <Alert tone="mine" icon="check">
            <div className="row-between">
              <span>يوم {friendlyDay(today, today, numerals)} مقفول ومأرشف.</span>
              <button
                className="btn btn-sm btn-secondary"
                onClick={async () => {
                  const list = await reopenDay(today, state.settings.closedDays, state.settings.lastClosedDay);
                  await refresh();
                  void list;
                  showToast('اليوم رجع مفتوح');
                }}
              >
                افتحه تاني
              </button>
            </div>
          </Alert>
        ) : null}

        {ceilingRatio >= 1 ? (
          <Alert tone="danger" icon="alert">
            كاش الشركة عدّى السقف. سلّم فلوس عشان أوردرات الكاش تفضل شغالة.
          </Alert>
        ) : ceilingRatio >= 0.8 ? (
          <Alert tone="company" icon="alert">
            قربت من سقف كاش الشركة. فاضل {formatMoney(Math.max(0, ceiling - totals.companyOwed), numerals)} جنيه.
          </Alert>
        ) : null}

        <section className="card">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <span className="section-title">النهاردة</span>
            <span className="tiny muted">{day.orders} أوردر</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div>
              <div className="stat-label">كسبت</div>
              <div className="stat-value tone-mine num" style={{ fontSize: 18 }}>{formatMoney(day.income, numerals)}</div>
            </div>
            <div>
              <div className="stat-label">صرفت</div>
              <div className="stat-value num" style={{ fontSize: 18 }}>{formatMoney(day.expenses, numerals)}</div>
            </div>
            <div>
              <div className="stat-label">صافي اليوم</div>
              <div className={`stat-value num ${day.net < 0 ? 'tone-danger' : ''}`} style={{ fontSize: 18 }}>
                {formatMoney(day.net, numerals)}
              </div>
            </div>
          </div>

          {goal > 0 ? (
            <div style={{ marginTop: 16 }}>
              <div className="row-between" style={{ marginBottom: 6 }}>
                <span className="tiny muted">هدف اليوم {formatMoney(goal, numerals, { cents: false })}</span>
                <span className="tiny num muted">{Math.min(999, Math.round(goalRatio * 100))}٪</span>
              </div>
              <Progress value={goalRatio} tone={goalRatio >= 1 ? 'mine' : 'mine'} />
              {goalRatio >= 1 ? <div className="tiny tone-mine strong" style={{ marginTop: 6 }}>وصلت هدفك 👌</div> : null}
            </div>
          ) : null}
        </section>

        <div className="stat-grid">
          <Stat
            label="كاش معايا"
            value={formatMoney(totals.cashOnHand, numerals)}
            tone={totals.cashOnHand < 0 ? 'danger' : undefined}
            icon="cash"
            sub={totals.cashOnHand < 0 ? 'صرفت من جيبك أكتر من الكاش المسجل' : 'اللي في إيدي فعلاً'}
          />
          <Stat
            label="منه بتاعي"
            value={formatMoney(totals.myCash, numerals)}
            tone={totals.myCash < 0 ? 'danger' : 'mine'}
            icon="wallet"
            sub="بعد فلوس الشركة"
          />
        </div>

        {pendingReceivable > 0 ? (
          <button className="card card-tight" style={{ textAlign: 'start' }} onClick={() => nav.go('deductions')}>
            <div className="row-between">
              <span className="row" style={{ gap: 8 }}>
                <span className="list-icon tone-company" style={{ width: 36, height: 36 }}>
                  <Icon name="card" size={18} />
                </span>
                <span className="col">
                  <span style={{ fontWeight: 600 }}>مستحقات لسه جاية</span>
                  <span className="tiny muted">فلوس كارت المنصة اللي لسه ماوصلتش</span>
                </span>
              </span>
              <span className="row" style={{ gap: 6 }}>
                <span className="num strong tone-company">{formatMoney(pendingReceivable, numerals)}</span>
                <Icon name="chevron" size={16} style={{ transform: 'scaleX(-1)', color: 'var(--ink-3)' }} />
              </span>
            </div>
          </button>
        ) : null}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {[
            { label: 'مصروف', icon: 'wallet', onClick: () => setExpenseOpen(true) },
            { label: 'خصم', icon: 'minus', onClick: () => setDeductionOpen(true) },
            { label: 'تسليم كاش', icon: 'handover', onClick: () => setHandoverOpen(true) },
            { label: 'وردية', icon: 'shift', onClick: () => nav.go('shifts') },
          ].map((action) => (
            <button
              key={action.label}
              onClick={action.onClick}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                padding: '12px 4px',
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 'var(--r-md)',
                fontSize: 'var(--fs-12)',
                fontWeight: 500,
                color: 'var(--ink-2)',
              }}
            >
              <Icon name={action.icon} size={20} />
              {action.label}
            </button>
          ))}
        </div>

        <div className="section-head">
          <span className="section-title">أوردرات النهاردة</span>
          {todayTxns.length > 0 ? (
            <button className="section-action" onClick={() => nav.go('history', today)}>السجل</button>
          ) : null}
        </div>

        {todayTxns.length === 0 ? (
          <EmptyState
            icon="cash"
            title="مفيش أوردرات النهاردة"
            text="اضغط زرار «أوردر» تحت، اكتب المبلغ، اختار كاش أو كارت، واحفظ. تلات لمسات وخلاص."
          />
        ) : (
          <div className="list">
            {todayTxns.map((txn) => {
              const math = txnMath(txn);
              return (
                <div key={txn.id} className="list-row">
                  <button
                    className="list-row-main"
                    style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12 }}
                    onClick={() => nav.openEntry(txn.id)}
                  >
                    <span className={`list-icon ${txn.payment === 'cash' ? 'tone-mine' : 'tone-company'}`}>
                      <Icon name={txn.payment === 'cash' ? 'cash' : 'card'} size={18} />
                    </span>
                    <span className="col" style={{ gap: 2, minWidth: 0 }}>
                      <span className="list-row-title num">{formatMoney(txn.gross, numerals)} جنيه</span>
                      <span className="list-row-sub">
                        {formatTime(txn.ts, numerals)} · ليّ <span className="num">{formatMoney(math.mine, numerals)}</span>
                        {txn.note ? ` · ${txn.note}` : ''}
                      </span>
                    </span>
                  </button>
                  <button
                    className="icon-btn"
                    aria-label="حذف الأوردر"
                    onClick={() => {
                      setDeleteKind('txn');
                      setConfirmDeleteId(txn.id);
                    }}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {todayExpenses.length > 0 ? (
          <>
            <div className="section-head">
              <span className="section-title">مصاريف النهاردة</span>
              <button className="section-action" onClick={() => nav.go('expenses')}>كل المصاريف</button>
            </div>
            <div className="list">
              {todayExpenses.slice(0, 4).map((expense) => (
                <div key={expense.id} className="list-row">
                  <span className="list-icon">
                    <Icon name={expense.type === 'fuel' ? 'fuel' : expense.type === 'maintenance' ? 'wrench' : 'wallet'} size={18} />
                  </span>
                  <span className="list-row-main">
                    <span className="list-row-title">{expenseLabel(expense.type)}</span>
                    <span className="list-row-sub">{expense.note || formatTime(expense.ts, numerals)}</span>
                  </span>
                  <span className="list-row-value tone-danger num">-{formatMoney(expense.amount, numerals)}</span>
                  <button
                    className="icon-btn"
                    aria-label="حذف المصروف"
                    onClick={() => {
                      setDeleteKind('expense');
                      setConfirmDeleteId(expense.id);
                    }}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {!closed ? (
          <button className="btn btn-secondary btn-block" onClick={() => setCloseOpen(true)} style={{ marginTop: 8 }}>
            <Icon name="check" size={18} />
            اقفل اليوم
          </button>
        ) : null}

        <button className="card card-tight" style={{ textAlign: 'start' }} onClick={() => nav.go('vehicle')}>
          <div className="row-between">
            <span className="row" style={{ gap: 8 }}>
              <span className="list-icon" style={{ width: 36, height: 36 }}>
                <Icon name={vehicleIcon(profile?.vehicle ?? 'motorcycle')} size={18} />
              </span>
              <span className="col">
                <span style={{ fontWeight: 600 }}>المركبة والصيانة</span>
                <span className="tiny muted">العداد، الزيت، وتكلفة الكيلو</span>
              </span>
            </span>
            <Icon name="chevron" size={16} style={{ transform: 'scaleX(-1)', color: 'var(--ink-3)' }} />
          </div>
        </button>
      </div>

      <ExpenseSheet open={expenseOpen} onClose={() => setExpenseOpen(false)} />
      <DeductionSheet open={deductionOpen} onClose={() => setDeductionOpen(false)} />
      <SettlementSheet open={handoverOpen} kind="handover" onClose={() => setHandoverOpen(false)} />

      <Sheet
        open={closeOpen}
        title="ملخص اليوم قبل الإقفال"
        onClose={() => setCloseOpen(false)}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setCloseOpen(false)}>لسه بدري</button>
            <button className="btn btn-primary" onClick={() => void doCloseDay()}>اقفل اليوم</button>
          </>
        }
      >
        <div className="card card-flat">
          <div className="row-between" style={{ marginBottom: 8 }}>
            <span className="muted tiny">أوردرات</span>
            <span className="num strong">{day.orders}</span>
          </div>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <span className="muted tiny">كسبت</span>
            <span className="num strong tone-mine">{formatMoney(day.income, numerals)}</span>
          </div>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <span className="muted tiny">صرفت</span>
            <span className="num strong">{formatMoney(day.expenses, numerals)}</span>
          </div>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <span className="muted tiny">خصومات</span>
            <span className="num strong tone-danger">{formatMoney(day.deductions, numerals)}</span>
          </div>
          <hr className="divider" style={{ margin: '8px 0' }} />
          <div className="row-between">
            <span className="strong">صافي اليوم</span>
            <span className={`num strong ${day.net < 0 ? 'tone-danger' : 'tone-mine'}`}>{formatMoney(day.net, numerals)}</span>
          </div>
        </div>
        <p className="tiny muted">
          الإقفال بيأرشف اليوم بس، ومش بيمنعك تعدّل. تقدر ترجّعه في أي وقت.
        </p>
      </Sheet>

      <Confirm
        open={Boolean(confirmDeleteId)}
        title={deleteKind === 'txn' ? 'تحذف الأوردر؟' : 'تحذف المصروف؟'}
        text="هيتشال من حسابات اليوم، وهتلاقي زرار تراجع في الشريط تحت."
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => void doDelete()}
      />
    </>
  );
}
