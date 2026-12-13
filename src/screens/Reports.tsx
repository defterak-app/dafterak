import { useMemo, useState } from 'react';
import {
  compareProfiles, insights, recurringTotal, summarizeDay, summarizePeriod, weekRange, monthRange,
} from '../core/aggregations';
import { DAY_NAMES, addDays, formatDayShort, monthLabel, todayKey } from '../core/dates';
import { formatMoney, formatMoneyLabel, formatPercent } from '../core/money';
import { renderStatement, shareStatement, openPrintView, statementFileName, statementRangeLabel } from '../core/statement';
import { activeProfiles, scopedRows, showToast, updateSettings, useApp } from '../store';
import { Icon } from '../ui/icons';
import { BarPairChart, NetLineChart, WeekdayBars } from '../ui/charts';
import { EmptyState, ScreenHead, Segmented } from '../ui/primitives';

type Period = 'week' | 'month' | 'custom';

export default function ReportsScreen() {
  const state = useApp();
  const numerals = state.settings.numerals;
  const today = todayKey();
  const [period, setPeriod] = useState<Period>('month');
  const [fromCustom, setFromCustom] = useState(addDays(today, -13));
  const [toCustom, setToCustom] = useState(today);
  const [busy, setBusy] = useState(false);

  const profile = state.profiles.find((p) => p.id === state.settings.activeProfileId) ?? null;
  const settlementDay = profile?.rules.settlementDay ?? 0;

  const { from, to } = useMemo(() => {
    if (period === 'week') return weekRange(today, settlementDay);
    if (period === 'month') return monthRange(today);
    return { from: fromCustom, to: toCustom };
  }, [period, today, settlementDay, fromCustom, toCustom]);

  const scoped = scopedRows(state, profile?.id ?? null);
  const summary = useMemo(() => summarizePeriod(from, to, scoped, state.shifts), [from, to, scoped, state.shifts]);

  const days = useMemo(() => {
    const out = [];
    let cursor = from;
    let guard = 0;
    while (cursor <= to && guard < 400) {
      out.push(summarizeDay(cursor, scoped));
      cursor = addDays(cursor, 1);
      guard++;
    }
    return out;
  }, [from, to, scoped]);

  const weekday = useMemo(() => {
    const totals = new Array(7).fill(0) as number[];
    const counts = new Array(7).fill(0) as number[];
    for (const day of days) {
      const index = new Date(`${day.day}T12:00:00`).getDay();
      totals[index] += day.net;
      if (day.orders > 0) counts[index] += 1;
    }
    return DAY_NAMES.map((label, index) => ({
      label,
      value: counts[index] > 0 ? Math.round(totals[index] / counts[index]) : 0,
    }));
  }, [days]);

  const comparison = useMemo(
    () => compareProfiles(activeProfiles(state), from, to, {
      txns: state.txns,
      expenses: state.expenses,
      deductions: state.deductions,
      settlements: state.settlements,
      recurring: state.recurring,
    }, state.shifts),
    [state, from, to],
  );

  const tips = useMemo(() => insights(days, numerals), [days, numerals]);
  const spreadExpenses = useMemo(() => recurringTotal(scoped.recurring, days.map((d) => d.day)), [scoped.recurring, days]);
  const bestDay = useMemo(() => [...days].filter((d) => d.orders > 0 && d.net > 0).sort((a, b) => b.net - a.net)[0] ?? null, [days]);
  const worstDay = useMemo(() => [...days].filter((d) => d.orders > 0).sort((a, b) => a.net - b.net)[0] ?? null, [days]);
  const hasWorkingDay = useMemo(() => days.some((d) => d.orders > 0), [days]);

  async function share() {
    setBusy(true);
    try {
      const dataUrl = await renderStatement({
        title: period === 'month' ? `كشف حساب ${monthLabel(from, numerals)}` : 'كشف حساب',
        subtitle: statementRangeLabel(from, to, numerals),
        period: summary,
        days,
        numerals,
        profileName: profile?.name ?? 'كل الشغل',
        spreadExpenses,
      });
      const result = await shareStatement(dataUrl, statementFileName(from));
      showToast(result === 'shared' ? 'الكشف جاهز للمشاركة' : 'اتحمّل الكشف على جهازك');
    } catch {
      showToast('مش قادر أعمل الكشف دلوقتي. جرّب تاني.');
    }
    setBusy(false);
  }

  async function print() {
    setBusy(true);
    try {
      const dataUrl = await renderStatement({
        title: period === 'month' ? `كشف حساب ${monthLabel(from, numerals)}` : 'كشف حساب',
        subtitle: statementRangeLabel(from, to, numerals),
        period: summary,
        days,
        numerals,
        profileName: profile?.name ?? 'كل الشغل',
        spreadExpenses,
      });
      openPrintView(dataUrl);
    } catch {
      showToast('مش قادر أعمل الكشف دلوقتي.');
    }
    setBusy(false);
  }

  const hasData = summary.orders > 0 || summary.expenses > 0;

  return (
    <>
      <ScreenHead title="التقارير" sub={`${formatDayShort(from, numerals)} — ${formatDayShort(to, numerals)}`} />
      <div className="screen">
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'week', label: 'أسبوع' },
            { value: 'month', label: 'شهر' },
            { value: 'custom', label: 'مخصص' },
          ]}
        />

        {period === 'custom' ? (
          <div className="stat-grid">
            <label className="field">
              <span className="field-label">من</span>
              <input className="input" type="date" value={fromCustom} max={toCustom} onChange={(e) => setFromCustom(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">لحد</span>
              <input className="input" type="date" value={toCustom} min={fromCustom} max={today} onChange={(e) => setToCustom(e.target.value)} />
            </label>
          </div>
        ) : null}

        {activeProfiles(state).length > 1 ? (
          <div className="chip-row">
            <button className={`chip ${!profile ? 'is-active' : ''}`} onClick={() => void updateSettings({ activeProfileId: null })}>
              كل الشغل
            </button>
            {activeProfiles(state).map((item) => (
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

        {!hasData ? (
          <EmptyState
            icon="chart"
            title="مفيش أرقام في الفترة دي"
            text="سجّل أوردرات ومصاريف، والتقارير هتوريك ربح الساعة والكيلو وأحسن أيامك."
          />
        ) : (
          <>
            <div className="card">
              <div className="row-between">
                <span className="col">
                  <span className="label">صافي الربح</span>
                  <span className={`num ${summary.net < 0 ? 'tone-danger' : 'tone-mine'}`} style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em' }}>
                    {formatMoneyLabel(summary.net, numerals)}
                  </span>
                </span>
                <span className="badge">{summary.orders} أوردر</span>
              </div>
              <div className="kpi-row" style={{ marginTop: 14 }}>
                <div className="kpi">
                  <span className="kpi-value tone-mine">{summary.perHour ? formatMoneyLabel(summary.perHour, numerals) : '—'}</span>
                  <span className="kpi-label">ربح الساعة</span>
                </div>
                <div className="kpi">
                  <span className="kpi-value">{summary.perKm ? formatMoneyLabel(summary.perKm, numerals) : '—'}</span>
                  <span className="kpi-label">ربح الكيلو</span>
                </div>
                <div className="kpi">
                  <span className="kpi-value">{summary.net < 0 ? '—' : formatMoney(summary.perOrder, numerals)}</span>
                  <span className="kpi-label">متوسط الأوردر</span>
                </div>
                <div className="kpi">
                  <span className="kpi-value">{formatPercent(Math.round(summary.expenseRatio * 10000))}</span>
                  <span className="kpi-label">نسبة المصاريف</span>
                </div>
              </div>
            </div>

            {(!summary.perHour || !summary.perKm) ? (
              <p className="tiny muted">
                {!summary.perHour ? 'ربح الساعة محتاج وردية مسجلة (أو وقت لكل أوردر). ' : ''}
                {!summary.perKm ? 'ربح الكيلو محتاج مسافة مسجلة مع الأوردر.' : ''}
              </p>
            ) : null}

            <div className="card">
              <div className="row-between" style={{ marginBottom: 10 }}>
                <span className="section-title">الدخل والمصاريف</span>
                <div className="chart-legend">
                  <span><span className="legend-dot" style={{ background: 'var(--mine)' }} />دخل</span>
                  <span><span className="legend-dot" style={{ background: 'var(--company)' }} />مصاريف</span>
                </div>
              </div>
              <BarPairChart
                data={days.map((day) => ({ key: day.day, income: day.income, expenses: day.expenses }))}
                labelFor={(key) => String(Number(key.slice(8, 10)))}
              />
            </div>

            <div className="card">
              <div className="section-title" style={{ marginBottom: 10 }}>صافي اليوم</div>
              <NetLineChart data={days.map((day) => ({ key: day.day, value: day.net }))} />
              <div className="row-between tiny muted" style={{ marginTop: 8 }}>
                <span>{formatDayShort(days[0]?.day ?? from, numerals)}</span>
                <span>{formatDayShort(days[days.length - 1]?.day ?? to, numerals)}</span>
              </div>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginBottom: 10 }}>متوسط صافي اليوم في الأسبوع</div>
              <WeekdayBars data={weekday} />
            </div>

            {bestDay && worstDay ? (
              <div className="stat-grid">
                <div className="stat">
                  <span className="stat-label">أحسن يوم</span>
                  <span className="stat-value num tone-mine" style={{ fontSize: 18 }}>
                    {formatMoney(bestDay.net, numerals)}
                  </span>
                  <span className="stat-sub">{formatDayShort(bestDay.day, numerals)}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">أقل يوم</span>
                  <span className="stat-value num" style={{ fontSize: 18 }}>{formatMoneyLabel(worstDay.net, numerals)}</span>
                  <span className="stat-sub">{formatDayShort(worstDay.day, numerals)}</span>
                </div>
              </div>
            ) : hasWorkingDay && worstDay ? (
              <div className="alert alert-company">
                <Icon name="info" size={18} style={{ flex: '0 0 auto', marginTop: 1 }} />
                <div>
                  مفيش يوم رابح في الفترة دي. أقل خسارة كانت {formatMoney(-worstDay.net, numerals)} جنيه يوم{' '}
                  {formatDayShort(worstDay.day, numerals)}.
                </div>
              </div>
            ) : null}

            {comparison.length > 1 ? (
              <div className="card">
                <div className="section-title" style={{ marginBottom: 10 }}>أنهي ملف بيجيب لك أكتر؟</div>
                <table className="table">
                  <thead>
                    <tr>
                      <th>ملف الشغل</th>
                      <th>الصافي</th>
                      <th>الساعة</th>
                      <th>الأوردر</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map((row) => (
                      <tr key={row.profile.id}>
                        <td>
                          <span className="row" style={{ gap: 6 }}>
                            <span className="chip-dot" style={{ color: row.profile.color }} />
                            {row.profile.name}
                          </span>
                        </td>
                        <td className={row.summary.net < 0 ? 'tone-danger' : 'tone-mine'}>{formatMoneyLabel(row.summary.net, numerals)}</td>
                        <td>{formatMoneyLabel(row.netPerHour, numerals)}</td>
                        <td>{formatMoneyLabel(row.netPerOrder, numerals)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="tiny muted" style={{ marginTop: 8 }}>
                  الأحسن فوق. قارن بالساعة مش بالإجمالي، لأن وقتك هو أغلى حاجة عندك.
                </p>
              </div>
            ) : null}

            {tips.length > 0 ? (
              <div className="card">
                <div className="section-title" style={{ marginBottom: 8 }}>ملاحظات على شغلك</div>
                <ul className="col" style={{ gap: 8 }}>
                  {tips.map((tip) => (
                    <li key={tip} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                      <Icon name="sparkle" size={16} style={{ color: 'var(--brand)', flex: '0 0 auto', marginTop: 2 }} />
                      <span style={{ fontSize: 'var(--fs-14)', lineHeight: 1.6 }}>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="row" style={{ gap: 8 }}>
              <button className="btn btn-primary grow" onClick={() => void share()} disabled={busy}>
                <Icon name="share" size={18} />
                شارك الكشف كصورة
              </button>
              <button className="btn btn-secondary" onClick={() => void print()} disabled={busy}>
                <Icon name="download" size={18} />
                PDF
              </button>
            </div>
            <p className="tiny muted">
              كشف الحساب مفيد لو فيه خلاف مع الشركة: بيوضح الدخل والمصاريف والخصومات في الفترة اللي تختارها.
            </p>
          </>
        )}
      </div>
    </>
  );
}
