import { useMemo, useState } from 'react';
import { summarizeDay } from '../core/aggregations';
import { addDays, formatDayFull, formatTime, friendlyDay, todayKey } from '../core/dates';
import { formatMoney, formatMoneyLabel } from '../core/money';
import { expenseLabel } from '../core/presets';
import { txnMath } from '../core/income';
import { closeDay, reopenDay, softDeleteExpense, softDeleteTxn, restoreExpense, restoreTxn } from '../core/repo';
import { activeProfiles, refresh, scopedRows, selectedProfile, showToast, updateSettings, useApp } from '../store';
import { useNav } from '../App';
import { Icon } from '../ui/icons';
import { Confirm, EmptyState, ScreenHead, Segmented } from '../ui/primitives';

type Range = '7' | '30' | 'all';

export default function HistoryScreen({ day }: { day?: string }) {
  const state = useApp();
  const nav = useNav();
  const numerals = state.settings.numerals;
  const today = todayKey();
  const profile = selectedProfile(state);
  const scoped = scopedRows(state, profile?.id ?? null);
  const [range, setRange] = useState<Range>('30');
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; kind: 'txn' | 'expense' } | null>(null);

  const from = range === 'all' ? '2000-01-01' : range === '7' ? addDays(today, -6) : addDays(today, -29);

  const days = useMemo(() => {
    const map = new Map<string, ReturnType<typeof summarizeDay>>();
    const touched = new Set<string>();
    for (const txn of scoped.txns) if (!txn.deletedAt) touched.add(txn.day);
    for (const expense of scoped.expenses) if (!expense.deletedAt) touched.add(expense.day);
    for (const deduction of scoped.deductions) if (!deduction.deletedAt) touched.add(deduction.day);
    for (const key of touched) {
      if (key < from || key > today) continue;
      map.set(key, summarizeDay(key, scoped));
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [scoped, from, today]);

  const searchResults = useMemo(() => {
    const q = query.trim();
    if (!q) return null;
    const num = Number(q.replace(',', '.'));
    return scoped.txns
      .filter((t) => !t.deletedAt)
      .filter((t) => t.note.includes(q) || (Number.isFinite(num) && Math.abs(t.gross / 100 - num) < 0.5))
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 40);
  }, [query, scoped.txns]);

  if (day) {
    return <DayDetail day={day} onBack={() => nav.go('history')} />;
  }

  const profiles = activeProfiles(state);

  return (
    <>
      <ScreenHead title="السجل" sub="كل يوم شغل بأرقامه" />
      <div className="screen">
        <input
          className="input"
          placeholder="دوّر بملاحظة أو بمبلغ…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="بحث في السجل"
        />

        {profiles.length > 1 ? (
          <div className="chip-row">
            <button className={`chip ${!profile ? 'is-active' : ''}`} onClick={() => void updateSettings({ activeProfileId: null })}>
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

        {searchResults ? (
          <>
            <div className="section-head">
              <span className="section-title">نتايج البحث ({searchResults.length})</span>
              <button className="section-action" onClick={() => setQuery('')}>امسح</button>
            </div>
            {searchResults.length === 0 ? (
              <EmptyState icon="search" title="مفيش نتايج" text="جرّب كلمة تانية أو مبلغ مختلف." />
            ) : (
              <div className="list">
                {searchResults.map((txn) => (
                  <button key={txn.id} className="list-row" onClick={() => nav.openEntry(txn.id)}>
                    <span className={`list-icon ${txn.payment === 'cash' ? 'tone-mine' : 'tone-company'}`}>
                      <Icon name={txn.payment === 'cash' ? 'cash' : 'card'} size={18} />
                    </span>
                    <span className="list-row-main">
                      <span className="list-row-title num">{formatMoney(txn.gross, numerals)} جنيه</span>
                      <span className="list-row-sub">{formatDayFull(txn.day, numerals)} · {formatTime(txn.ts, numerals)}</span>
                    </span>
                    <span className="list-row-value tone-mine num">{formatMoney(txnMath(txn).mine, numerals)}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { value: '7', label: 'آخر ٧ أيام' },
                { value: '30', label: 'آخر ٣٠ يوم' },
                { value: 'all', label: 'الكل' },
              ]}
            />

            {days.length === 0 ? (
              <EmptyState
                icon="book"
                title="السجل فاضي"
                text="أول ما تسجّل أوردر أو مصروف، اليوم هيظهر هنا بكل أرقامه."
              />
            ) : (
              <div className="list">
                {days.map(([key, summary]) => (
                  <button key={key} className="list-row" onClick={() => nav.go('history', key)}>
                    <span className="list-icon" style={{ flexDirection: 'column', gap: 0 }}>
                      <span className="num" style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.1 }}>
                        {Number(key.slice(8, 10))}
                      </span>
                    </span>
                    <span className="list-row-main">
                      <span className="list-row-title">{friendlyDay(key, today, numerals)}</span>
                      <span className="list-row-sub">
                        {summary.orders} أوردر · كسب {formatMoney(summary.income, numerals)} · صرف {formatMoney(summary.expenses, numerals)}
                      </span>
                    </span>
                    <span className={`list-row-value num ${summary.net < 0 ? 'tone-danger' : 'tone-mine'}`}>
                      {formatMoneyLabel(summary.net, numerals)}
                    </span>
                    <Icon name="chevron" size={16} style={{ color: 'var(--ink-3)' }} />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <Confirm
        open={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'txn' ? 'تحذف الأوردر؟' : 'تحذف المصروف؟'}
        text="هيتشال من حسابات اليوم، وهتلاقي زرار تراجع في الشريط تحت."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const { id, kind } = deleteTarget;
          if (kind === 'txn') {
            await softDeleteTxn(id);
            await refresh();
            setDeleteTarget(null);
            showToast('اتشال الأوردر', 'تراجع', async () => {
              await restoreTxn(id);
              await refresh();
            });
          } else {
            await softDeleteExpense(id);
            await refresh();
            setDeleteTarget(null);
            showToast('اتشال المصروف', 'تراجع', async () => {
              await restoreExpense(id);
              await refresh();
            });
          }
        }}
      />
    </>
  );
}

function DayDetail({ day, onBack }: { day: string; onBack: () => void }) {
  const state = useApp();
  const nav = useNav();
  const numerals = state.settings.numerals;
  const scoped = scopedRows(state, state.settings.activeProfileId);
  const summary = summarizeDay(day, scoped);
  const txns = scoped.txns.filter((t) => !t.deletedAt && t.day === day).sort((a, b) => b.ts - a.ts);
  const dayDebt = scoped.txns.reduce((sum, t) => (t.deletedAt || t.day !== day ? sum : sum + txnMath(t).debtDelta), 0);
  const expenses = scoped.expenses.filter((e) => !e.deletedAt && e.day === day).sort((a, b) => b.ts - a.ts);
  const deductions = scoped.deductions.filter((d) => !d.deletedAt && d.day === day);
  const closed = state.settings.closedDays.includes(day);

  return (
    <>
      <ScreenHead title={formatDayFull(day, numerals)} sub={closed ? 'يوم مقفول' : 'يوم مفتوح'} onBack={onBack} />
      <div className="screen">
        <div className="card">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div>
              <div className="stat-label">كسبت</div>
              <div className="stat-value num tone-mine" style={{ fontSize: 18 }}>{formatMoney(summary.income, numerals)}</div>
            </div>
            <div>
              <div className="stat-label">صرفت</div>
              <div className="stat-value num" style={{ fontSize: 18 }}>{formatMoney(summary.expenses, numerals)}</div>
            </div>
            <div>
              <div className="stat-label">صافي</div>
              <div className={`stat-value num ${summary.net < 0 ? 'tone-danger' : ''}`} style={{ fontSize: 18 }}>
                {formatMoneyLabel(summary.net, numerals)}
              </div>
            </div>
          </div>
          <hr className="divider" style={{ margin: '12px 0' }} />
          <div className="row-between tiny muted">
            <span>{summary.orders} أوردر</span>
            <span>كاش دخل: <span className="num">{formatMoney(summary.cashIn, numerals)}</span></span>
            <span>
              {dayDebt > 0 ? (
                <>عليّ للمنصة: <span className="num tone-danger">{formatMoney(dayDebt, numerals)}</span></>
              ) : (
                <>للشركة: <span className="num tone-company">{formatMoney(summary.companyCash, numerals)}</span></>
              )}
            </span>
          </div>
        </div>

        <div className="section-head">
          <span className="section-title">أوردرات اليوم</span>
        </div>
        {txns.length === 0 ? (
          <p className="tiny muted">مفيش أوردرات في اليوم ده.</p>
        ) : (
          <div className="list">
            {txns.map((txn) => (
              <button key={txn.id} className="list-row" onClick={() => nav.openEntry(txn.id)}>
                <span className={`list-icon ${txn.payment === 'cash' ? 'tone-mine' : 'tone-company'}`}>
                  <Icon name={txn.payment === 'cash' ? 'cash' : 'card'} size={18} />
                </span>
                <span className="list-row-main">
                  <span className="list-row-title num">{formatMoney(txn.gross, numerals)} جنيه</span>
                  <span className="list-row-sub">
                    {formatTime(txn.ts, numerals)} · {txn.payment === 'cash' ? 'كاش' : 'كارت'}
                    {txn.note ? ` · ${txn.note}` : ''}
                  </span>
                </span>
                <span className="list-row-value tone-mine num">{formatMoney(txnMath(txn).mine, numerals)}</span>
              </button>
            ))}
          </div>
        )}

        {expenses.length > 0 ? (
          <>
            <div className="section-head">
              <span className="section-title">مصاريف اليوم</span>
            </div>
            <div className="list">
              {expenses.map((expense) => (
                <div key={expense.id} className="list-row">
                  <span className="list-icon">
                    <Icon name={expense.type === 'fuel' ? 'fuel' : 'wallet'} size={18} />
                  </span>
                  <span className="list-row-main">
                    <span className="list-row-title">{expenseLabel(expense.type)}</span>
                    <span className="list-row-sub">{expense.note || formatTime(expense.ts, numerals)}</span>
                  </span>
                  <span className="list-row-value tone-danger num">{formatMoneyLabel(-expense.amount, numerals)}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {deductions.length > 0 ? (
          <>
            <div className="section-head">
              <span className="section-title">خصومات اليوم</span>
            </div>
            <div className="list">
              {deductions.map((deduction) => (
                <div key={deduction.id} className="list-row">
                  <span className="list-icon tone-danger">
                    <Icon name="minus" size={18} />
                  </span>
                  <span className="list-row-main">
                    <span className="list-row-title">{deduction.reason || 'خصم'}</span>
                  </span>
                  <span className="list-row-value tone-danger num">{formatMoneyLabel(-deduction.amount, numerals)}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        <button
          className="btn btn-secondary btn-block"
          onClick={async () => {
            if (closed) {
              await reopenDay(day, state.settings.closedDays, state.settings.lastClosedDay);
              await refresh();
              showToast('اليوم رجع مفتوح');
            } else {
              await closeDay(day, state.settings.closedDays, state.settings.lastClosedDay);
              await refresh();
              showToast('اليوم اتقفل');
            }
          }}
        >
          {closed ? 'افتح اليوم تاني' : 'اقفل اليوم'}
        </button>
      </div>
    </>
  );
}
