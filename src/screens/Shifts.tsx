import { useEffect, useMemo, useState } from 'react';
import { summarizeDay, summarizePeriod } from '../core/aggregations';
import { addDays, formatDayShort, formatTime, todayKey } from '../core/dates';
import { formatMinutes, formatMoney } from '../core/money';
import { addManualShift, endShift, softDeleteShift, startShift } from '../core/repo';
import { refresh, scopedRows, selectedProfile, showToast, useApp } from '../store';
import { useNav } from '../App';
import { Icon } from '../ui/icons';
import { Confirm, EmptyState, Field, ScreenHead, Sheet } from '../ui/primitives';

export default function ShiftsScreen() {
  const state = useApp();
  const nav = useNav();
  const numerals = state.settings.numerals;
  const profile = selectedProfile(state) ?? state.profiles[0];
  const today = todayKey();
  const [now, setNow] = useState(Date.now());
  const [manualOpen, setManualOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const shifts = useMemo(
    () => state.shifts
      .filter((s) => !s.deletedAt && (!profile || s.profileId === profile.id))
      .sort((a, b) => b.startAt - a.startAt),
    [state.shifts, profile],
  );

  const open = shifts.find((s) => s.endAt == null);
  const todayShifts = shifts.filter((s) => new Date(s.startAt).toISOString().slice(0, 10) === today || s.startAt >= new Date(`${today}T00:00:00`).getTime());
  const todayMinutes = todayShifts.reduce((sum, s) => sum + Math.max(0, ((s.endAt ?? now) - s.startAt) / 60000), 0);

  const scoped = scopedRows(state, profile?.id ?? null);
  const day = summarizeDay(today, scoped);
  const perHour = todayMinutes > 0 ? Math.round(day.income / (todayMinutes / 60)) : 0;

  const weekFrom = addDays(today, -6);
  const week = summarizePeriod(weekFrom, today, scoped, shifts);

  return (
    <>
      <ScreenHead title="الورديات" sub="ساعات شغلك وربح الساعة" onBack={() => nav.go('home')} />
      <div className="screen">
        <div className="card-hero">
          <div className="hero-label">
            <Icon name="shift" size={16} />
            {open ? 'وردية شغالة' : 'مفيش وردية شغالة'}
          </div>
          <div className="num" style={{ fontSize: 42, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 8 }}>
            {formatMinutes(open ? Math.max(0, (now - open.startAt) / 60000) : todayMinutes, numerals)}
          </div>
          <div className="hero-note">
            {open ? `بدأت ${formatTime(open.startAt, numerals)}` : `إجمالي النهاردة · ربح الساعة ${formatMoney(perHour, numerals)} جنيه`}
          </div>
          <div className="row" style={{ marginTop: 16, gap: 8 }}>
            {open ? (
              <button
                className="btn btn-danger grow"
                onClick={async () => {
                  await endShift(open.id);
                  await refresh();
                  showToast('اتقفلت الوردية');
                }}
              >
                اقفل الوردية
              </button>
            ) : (
              <button
                className="btn btn-primary grow"
                onClick={async () => {
                  if (!profile) return;
                  await startShift(profile.id);
                  await refresh();
                  showToast('بدأت الوردية، بالتوفيق');
                }}
              >
                ابدأ وردية
              </button>
            )}
            <button className="btn btn-secondary" onClick={() => setManualOpen(true)}>
              إدخال يدوي
            </button>
          </div>
        </div>

        <div className="stat-grid">
          <div className="stat">
            <span className="stat-label">ساعات آخر ٧ أيام</span>
            <span className="stat-value num">{formatMinutes(week.minutes, numerals)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">ربح الساعة (٧ أيام)</span>
            <span className="stat-value num tone-mine">{formatMoney(week.perHour, numerals)}</span>
          </div>
        </div>

        <div className="section-head">
          <span className="section-title">الورديات المسجلة</span>
          <span className="tiny muted">{shifts.length}</span>
        </div>

        {shifts.length === 0 ? (
          <EmptyState
            icon="shift"
            title="مفيش ورديات مسجلة"
            text="سجّل بداية ونهاية شغلك، والتطبيق يحسب لك ربح الساعة الحقيقي بعد المصاريف."
          />
        ) : (
          <div className="list">
            {shifts.slice(0, 40).map((shift) => {
              const end = shift.endAt ?? now;
              const minutes = Math.max(0, (end - shift.startAt) / 60000);
              return (
                <div key={shift.id} className="list-row">
                  <span className="list-icon">
                    <Icon name="clock" size={18} />
                  </span>
                  <span className="list-row-main">
                    <span className="list-row-title">
                      {formatDayShort(new Date(shift.startAt).toISOString().slice(0, 10), numerals)}
                      {shift.endAt == null ? ' · شغالة' : ''}
                    </span>
                    <span className="list-row-sub">
                      {formatTime(shift.startAt, numerals)}
                      {shift.endAt ? ` — ${formatTime(shift.endAt, numerals)}` : ''}
                    </span>
                  </span>
                  <span className="list-row-value num">{formatMinutes(minutes, numerals)}</span>
                  <button className="icon-btn" aria-label="حذف الوردية" onClick={() => setDeleteId(shift.id)}>
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <p className="tiny muted">
          ربح الساعة = كسبك ناقص مصاريفك، مقسوم على ساعات شغلك. من غير ورديات، بنحسب دقايق الأوردرات.
        </p>
      </div>

      <ManualShiftSheet open={manualOpen} onClose={() => setManualOpen(false)} profileId={profile?.id ?? ''} />

      <Confirm
        open={Boolean(deleteId)}
        title="تحذف الوردية؟"
        text="ساعات الشغل هتتغير، وربح الساعة هيتحسب من جديد."
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (!deleteId) return;
          await softDeleteShift(deleteId);
          await refresh();
          setDeleteId(null);
          showToast('اتشالت الوردية');
        }}
      />
    </>
  );
}

function ManualShiftSheet({ open, onClose, profileId }: { open: boolean; onClose: () => void; profileId: string }) {
  const [day, setDay] = useState(todayKey());
  const [from, setFrom] = useState('08:00');
  const [to, setTo] = useState('16:00');
  const [error, setError] = useState('');

  async function save() {
    if (!profileId) {
      setError('مفيش ملف شغل.');
      return;
    }
    const startAt = new Date(`${day}T${from}:00`).getTime();
    let endAt = new Date(`${day}T${to}:00`).getTime();
    if (endAt <= startAt) endAt += 24 * 60 * 60 * 1000;
    if (!Number.isFinite(startAt) || !Number.isFinite(endAt)) {
      setError('راجع الوقت.');
      return;
    }
    await addManualShift({ profileId, startAt, endAt });
    await refresh();
    showToast('اتسجلت الوردية');
    onClose();
  }

  return (
    <Sheet
      open={open}
      title="وردية بإدخال يدوي"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={() => void save()}>حفظ</button>
        </>
      }
    >
      <Field label="اليوم">
        <input className="input" type="date" value={day} max={todayKey()} onChange={(e) => setDay(e.target.value)} />
      </Field>
      <div className="stat-grid">
        <Field label="من">
          <input className="input" type="time" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="لحد">
          <input className="input" type="time" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
    </Sheet>
  );
}
