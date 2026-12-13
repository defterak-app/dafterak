import { useMemo, useState } from 'react';
import { formatDayShort, monthLabel, startOfMonth, todayKey } from '../core/dates';
import { formatMoney, formatMoneyLabel } from '../core/money';
import { expenseLabel, expenseTypesFor } from '../core/presets';
import { deleteRecurring, softDeleteExpense, restoreExpense } from '../core/repo';
import { refresh, scopedRows, selectedProfile, showToast, useApp } from '../store';
import { Icon } from '../ui/icons';
import { Confirm, EmptyState, Progress, ScreenHead, Segmented } from '../ui/primitives';
import { ExpenseSheet } from './forms';

export default function ExpensesScreen() {
  const state = useApp();
  const numerals = state.settings.numerals;
  const today = todayKey();
  const profile = selectedProfile(state);
  const scoped = scopedRows(state, profile?.id ?? null);
  const [tab, setTab] = useState<'all' | 'recurring'>('all');
  const [open, setOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const monthStart = startOfMonth(today);

  const expenses = useMemo(
    () => scoped.expenses.filter((e) => !e.deletedAt).sort((a, b) => b.ts - a.ts),
    [scoped.expenses],
  );

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.day >= monthStart),
    [expenses, monthStart],
  );

  const monthTotal = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

  const byType = useMemo(() => {
    const map = new Map<string, number>();
    for (const expense of monthExpenses) {
      map.set(expense.type, (map.get(expense.type) ?? 0) + expense.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof expenses>();
    for (const expense of expenses.slice(0, 120)) {
      const list = map.get(expense.day);
      if (list) list.push(expense);
      else map.set(expense.day, [expense]);
    }
    return Array.from(map.entries());
  }, [expenses]);

  const vehicle = profile?.vehicle ?? 'motorcycle';
  const activeTypes = expenseTypesFor(vehicle);
  const recurring = scoped.recurring.filter((r) => r.active);
  const recurringMonthly = recurring.reduce((sum, r) => sum + r.amount, 0);

  return (
    <>
      <ScreenHead title="المصاريف" sub={`${monthLabel(today, numerals)} · ${formatMoney(monthTotal, numerals)} جنيه`} />
      <div className="screen">
        <div className="card">
          <div className="row-between">
            <span className="col">
              <span className="label">مصاريف الشهر</span>
              <span className="num" style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>
                {formatMoney(monthTotal, numerals)}
              </span>
            </span>
            <span className="badge">{monthExpenses.length} مصروف</span>
          </div>

          {byType.length > 0 ? (
            <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
              {byType.slice(0, 4).map(([type, amount]) => (
                <div key={type}>
                  <div className="row-between tiny" style={{ marginBottom: 4 }}>
                    <span className="muted">{expenseLabel(type as never)}</span>
                    <span className="num">{formatMoney(amount, numerals)}</span>
                  </div>
                  <Progress value={monthTotal > 0 ? amount / monthTotal : 0} tone="company" />
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: 'كل المصاريف' },
            { value: 'recurring', label: 'متكررة كل شهر' },
          ]}
        />

        {tab === 'all' ? (
          <>
            <button className="btn btn-primary btn-block" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} />
              مصروف جديد
            </button>

            {grouped.length === 0 ? (
              <EmptyState
                icon="wallet"
                title="مفيش مصاريف مسجلة"
                text="سجّل البنزين والصيانة والقسط. أول ما تسجلهم، صافي ربحك يبقى حقيقي."
                action={<button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>سجّل أول مصروف</button>}
              />
            ) : (
              grouped.map(([day, list]) => (
                <div key={day}>
                  <div className="section-head">
                    <span className="section-title">{formatDayShort(day, numerals)}</span>
                    <span className="tiny muted num">
                      {formatMoney(list.reduce((s, e) => s + e.amount, 0), numerals)}
                    </span>
                  </div>
                  <div className="list">
                    {list.map((expense) => (
                      <div key={expense.id} className="list-row">
                        <span className="list-icon">
                          <Icon
                            name={
                              expense.type === 'fuel'
                                ? 'fuel'
                                : expense.type === 'maintenance' || expense.type === 'oil'
                                  ? 'wrench'
                                  : expense.type === 'phone'
                                    ? 'bell'
                                    : 'wallet'
                            }
                            size={18}
                          />
                        </span>
                        <span className="list-row-main">
                          <span className="list-row-title">
                            {expenseLabel(expense.type)}
                            {expense.receipt ? <Icon name="receipt" size={14} style={{ marginInlineStart: 6, color: 'var(--ink-3)' }} /> : null}
                          </span>
                          <span className="list-row-sub">
                            {expense.note || (expense.liters ? `${expense.liters} لتر` : 'مصروف')}
                          </span>
                        </span>
                        <span className="list-row-value tone-danger num">{formatMoneyLabel(-expense.amount, numerals)}</span>
                        <button className="icon-btn" aria-label="حذف" onClick={() => setConfirmId(expense.id)}>
                          <Icon name="trash" size={18} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </>
        ) : (
          <>
            <div className="alert alert-info">
              <Icon name="info" size={18} style={{ flex: '0 0 auto' }} />
              <div>
                المصروف المتكرر بيتسجل مرة واحدة، وبيتوزّع على أيام الشهر في حساب الربح.
                {recurringMonthly > 0 ? ` الإجمالي الشهري ${formatMoney(recurringMonthly, numerals)} جنيه.` : ''}
              </div>
            </div>
            <button className="btn btn-primary btn-block" onClick={() => setOpen(true)}>
              <Icon name="plus" size={18} />
              مصروف متكرر جديد
            </button>
            {recurring.length === 0 ? (
              <EmptyState
                icon="calendar"
                title="مفيش مصاريف متكررة"
                text="القسط الشهري أو باقة النت: سجّلهم مرة، والتطبيق يوزّعهم على أيام الشهر."
              />
            ) : (
              <div className="list">
                {recurring.map((rec) => (
                  <div key={rec.id} className="list-row">
                    <span className="list-icon tone-company">
                      <Icon name="calendar" size={18} />
                    </span>
                    <span className="list-row-main">
                      <span className="list-row-title">{expenseLabel(rec.type)}</span>
                      <span className="list-row-sub">
                        كل شهر يوم {rec.dayOfMonth}
                        {rec.note ? ` · ${rec.note}` : ''}
                      </span>
                    </span>
                    <span className="list-row-value num">{formatMoney(rec.amount, numerals)}</span>
                    <button
                      className="icon-btn"
                      aria-label="حذف المتكرر"
                      onClick={async () => {
                        await deleteRecurring(rec.id);
                        await refresh();
                        showToast('اتشال المصروف المتكرر');
                      }}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <p className="tiny muted">
              الأنواع اللي تخص مركبتك: {activeTypes.map((t) => t.label).join(' · ')}
            </p>
          </>
        )}
      </div>

      <ExpenseSheet open={open} onClose={() => setOpen(false)} />

      <Confirm
        open={Boolean(confirmId)}
        title="تحذف المصروف؟"
        text="هيتشال من حسابات الشهر، وتقدر ترجّعه من زرار التراجع."
        onCancel={() => setConfirmId(null)}
        onConfirm={async () => {
          if (!confirmId) return;
          await softDeleteExpense(confirmId);
          await refresh();
          setConfirmId(null);
          showToast('اتشال المصروف', 'تراجع', async () => {
            await restoreExpense(confirmId);
            await refresh();
          });
        }}
      />
    </>
  );
}
