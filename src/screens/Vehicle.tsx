import { useMemo, useState } from 'react';
import { addMonths, formatDayShort, startOfMonth, todayKey } from '../core/dates';
import { formatKm, formatMoney } from '../core/money';
import { expenseLabel } from '../core/presets';
import {
  addMaintenance, completeMaintenance, deleteMaintenance, ensureVehicle, setOdometer,
} from '../core/repo';
import { refresh, scopedRows, showToast, useApp } from '../store';
import { useNav } from '../App';
import { Icon, vehicleIcon } from '../ui/icons';
import { Confirm, EmptyState, Field, ScreenHead, Sheet } from '../ui/primitives';

const MAINTENANCE_KINDS: { value: 'oil' | 'tires' | 'brakes' | 'license' | 'chain' | 'other'; label: string }[] = [
  { value: 'oil', label: 'تغيير زيت' },
  { value: 'tires', label: 'كاوتش' },
  { value: 'brakes', label: 'فرامل' },
  { value: 'chain', label: 'سلسلة وجراب' },
  { value: 'license', label: 'رخصة' },
  { value: 'other', label: 'حاجة تانية' },
];

export default function VehicleScreen() {
  const state = useApp();
  const nav = useNav();
  const numerals = state.settings.numerals;
  const today = todayKey();
  const profile = state.profiles.find((p) => p.id === state.settings.activeProfileId) ?? state.profiles[0];
  const scoped = scopedRows(state, profile?.id ?? null);

  const vehicle = useMemo(
    () => state.vehicles.find((v) => v.profileId === profile?.id) ?? null,
    [state.vehicles, profile],
  );
  const reminders = useMemo(
    () => state.maintenance.filter((m) => m.profileId === profile?.id).sort((a, b) => Number(b.active) - Number(a.active)),
    [state.maintenance, profile],
  );

  const [odoOpen, setOdoOpen] = useState(false);
  const [odoText, setOdoText] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const monthStart = startOfMonth(today);
  const monthEnd = addMonths(monthStart, 1);

  const monthExpenses = scoped.expenses.filter((e) => !e.deletedAt && e.day >= monthStart && e.day < monthEnd);
  const fuelSpend = monthExpenses.filter((e) => e.type === 'fuel').reduce((s, e) => s + e.amount, 0);
  const maintenanceSpend = monthExpenses
    .filter((e) => ['maintenance', 'oil', 'parts'].includes(e.type))
    .reduce((s, e) => s + e.amount, 0);
  const installmentSpend = scoped.recurring
    .filter((r) => r.active && r.type === 'installment')
    .reduce((s, r) => s + r.amount, 0);
  const distance = scoped.txns
    .filter((t) => !t.deletedAt && t.day >= monthStart && t.day < monthEnd)
    .reduce((s, t) => s + (t.distanceKm ?? 0), 0);
  const liters = monthExpenses.filter((e) => e.type === 'fuel' && e.liters).reduce((s, e) => s + (e.liters ?? 0), 0);

  const costPerKm = distance > 0 ? Math.round((fuelSpend + maintenanceSpend + installmentSpend) / distance) : 0;
  const consumption = distance > 0 && liters > 0 ? (liters / distance) * 100 : 0;

  const kmSinceService = (kind: string) => {
    const reminder = reminders.find((r) => r.kind === kind && r.lastDoneKm != null);
    if (!reminder || !vehicle) return null;
    return vehicle.odometerKm - (reminder.lastDoneKm ?? 0);
  };

  return (
    <>
      <ScreenHead title="المركبة والصيانة" sub={profile?.name ?? ''} onBack={() => nav.go('home')} />
      <div className="screen">
        <div className="card-hero">
          <div className="hero-label">
            <Icon name={vehicleIcon(profile?.vehicle ?? 'motorcycle')} size={16} />
            {vehicle?.name ?? 'المركبة'}
          </div>
          <div className="num" style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 8 }}>
            {formatKm(vehicle?.odometerKm ?? 0, numerals)}
          </div>
          <div className="hero-note">قراءة العداد الحالية</div>
          <div className="row" style={{ marginTop: 16, gap: 8 }}>
            <button
              className="btn btn-secondary grow"
              onClick={async () => {
                if (!profile) return;
                const ensured = await ensureVehicle(profile);
                setOdoText(String(ensured.odometerKm || ''));
                setOdoOpen(true);
              }}
            >
              <Icon name="edit" size={16} />
              عدّل العداد
            </button>
            <button className="btn btn-primary" onClick={() => setAddOpen(true)}>
              <Icon name="bell" size={16} />
              تذكير صيانة
            </button>
          </div>
        </div>

        <div className="stat-grid">
          <div className="stat">
            <span className="stat-label">تكلفة الكيلو</span>
            <span className="stat-value num tone-company">{formatMoney(costPerKm, numerals)}</span>
            <span className="stat-sub">بنزين + صيانة + أقساط ÷ المسافة</span>
          </div>
          <div className="stat">
            <span className="stat-label">استهلاك البنزين</span>
            <span className="stat-value num">
              {consumption > 0 ? `${consumption.toFixed(1)} لتر/١٠٠ كم` : '—'}
            </span>
            <span className="stat-sub">{distance > 0 ? `${formatKm(distance, numerals)} الشهر ده` : 'سجّل مسافة الأوردرات'}</span>
          </div>
        </div>

        <div className="card">
          <div className="row-between tiny">
            <span className="muted">بنزين الشهر</span>
            <span className="num strong">{formatMoney(fuelSpend, numerals)}</span>
          </div>
          <div className="row-between tiny" style={{ marginTop: 8 }}>
            <span className="muted">صيانة وقطع غيار</span>
            <span className="num strong">{formatMoney(maintenanceSpend, numerals)}</span>
          </div>
          <div className="row-between tiny" style={{ marginTop: 8 }}>
            <span className="muted">أقساط موزّعة</span>
            <span className="num strong">{formatMoney(installmentSpend, numerals)}</span>
          </div>
          <div className="row-between tiny" style={{ marginTop: 8 }}>
            <span className="muted">مسافة الشهر</span>
            <span className="num strong">{formatKm(distance, numerals)}</span>
          </div>
        </div>

        <div className="section-head">
          <span className="section-title">تذكيرات الصيانة</span>
          <span className="tiny muted">{reminders.filter((r) => r.active).length === 1 ? '١ شغال' : `${reminders.filter((r) => r.active).length} شغالين`}</span>
        </div>

        {reminders.length === 0 ? (
          <EmptyState
            icon="wrench"
            title="مفيش تذكيرات"
            text="ضيف تذكير لتغيير الزيت أو الكاوتش بالكيلومتر أو بالتاريخ، والتطبيق يفكّرك قبل ما تنسى."
            action={<button className="btn btn-secondary btn-sm" onClick={() => setAddOpen(true)}>ضيف تذكير</button>}
          />
        ) : (
          <div className="list">
            {reminders.map((reminder) => {
              const kmLeft = reminder.dueKm != null && vehicle ? reminder.dueKm - vehicle.odometerKm : null;
              const daysLeft = reminder.dueDay ? Math.round((new Date(`${reminder.dueDay}T12:00:00`).getTime() - Date.now()) / 86400000) : null;
              const due = (kmLeft != null && kmLeft <= 0) || (daysLeft != null && daysLeft <= 0);
              const soon = (kmLeft != null && kmLeft <= 300) || (daysLeft != null && daysLeft <= 7);
              return (
                <div key={reminder.id} className="list-row">
                  <span className={`list-icon ${due ? 'tone-danger' : soon ? 'tone-company' : ''}`}>
                    <Icon name="wrench" size={18} />
                  </span>
                  <span className="list-row-main">
                    <span className="list-row-title">
                      {MAINTENANCE_KINDS.find((k) => k.value === reminder.kind)?.label ?? 'صيانة'}
                      {reminder.active ? '' : ' · اتعمل'}
                    </span>
                    <span className="list-row-sub">
                      {reminder.dueKm != null ? `عند ${formatKm(reminder.dueKm, numerals)}` : ''}
                      {reminder.dueKm != null && reminder.dueDay ? ' · ' : ''}
                      {reminder.dueDay ? formatDayShort(reminder.dueDay, numerals) : ''}
                      {kmLeft != null ? ` · فاضل ${formatKm(Math.max(0, kmLeft), numerals)}` : ''}
                      {daysLeft != null ? ` · فاضل ${Math.max(0, daysLeft)} يوم` : ''}
                    </span>
                  </span>
                  {reminder.active ? (
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={async () => {
                        await completeMaintenance(reminder.id, vehicle?.odometerKm ?? null);
                        await refresh();
                        showToast('اتسجل إن الصيانة اتعملت');
                      }}
                    >
                      اتعملت
                    </button>
                  ) : null}
                  <button className="icon-btn" aria-label="حذف التذكير" onClick={() => setDeleteId(reminder.id)}>
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <p className="tiny muted">
          {expenseLabel('fuel')} و{expenseLabel('maintenance')} من المصاريف بيدخلوا في حساب تكلفة الكيلو.
          {kmSinceService('oil') != null ? ` غيرت الزيت قبل ${formatKm(kmSinceService('oil') as number, numerals)}.` : ''}
        </p>
      </div>

      <Sheet
        open={odoOpen}
        title="قراءة العداد"
        onClose={() => setOdoOpen(false)}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setOdoOpen(false)}>إلغاء</button>
            <button
              className="btn btn-primary"
              onClick={async () => {
                if (!vehicle) return;
                const km = Number(odoText.replace(',', '.'));
                if (!Number.isFinite(km) || km < 0) {
                  showToast('اكتب رقم صحيح');
                  return;
                }
                await setOdometer(vehicle.id, km);
                await refresh();
                setOdoOpen(false);
                showToast('اتحدّث العداد');
              }}
            >
              حفظ
            </button>
          </>
        }
      >
        <Field label="الكيلومترات">
          <input className="input input-amount" inputMode="decimal" value={odoText} onChange={(e) => setOdoText(e.target.value)} />
        </Field>
        <p className="tiny muted">اكتب قراءة العداد زي ما هي في الموتوسيكل أو العربية.</p>
      </Sheet>

      <MaintenanceSheet open={addOpen} onClose={() => setAddOpen(false)} profileId={profile?.id ?? ''} vehicleId={vehicle?.id ?? ''} odometer={vehicle?.odometerKm ?? 0} />

      <Confirm
        open={Boolean(deleteId)}
        title="تحذف التذكير؟"
        text="التذكير هيتشال من القائمة."
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteMaintenance(deleteId);
          await refresh();
          setDeleteId(null);
          showToast('اتشال التذكير');
        }}
      />
    </>
  );
}

function MaintenanceSheet({
  open,
  onClose,
  profileId,
  vehicleId,
  odometer,
}: {
  open: boolean;
  onClose: () => void;
  profileId: string;
  vehicleId: string;
  odometer: number;
}) {
  const [kind, setKind] = useState<'oil' | 'tires' | 'brakes' | 'license' | 'chain' | 'other'>('oil');
  const [by, setBy] = useState<'km' | 'date'>('km');
  const [kmText, setKmText] = useState(String(odometer + 2000));
  const [dateText, setDateText] = useState(todayKey());
  const [error, setError] = useState('');

  async function save() {
    if (!profileId || !vehicleId) {
      setError('مفيش مركبة مسجلة.');
      return;
    }
    const dueKm = by === 'km' ? Number(kmText.replace(',', '.')) : null;
    if (by === 'km' && (!Number.isFinite(dueKm) || (dueKm as number) <= odometer)) {
      setError('اكتب قراءة عداد أكبر من الحالي.');
      return;
    }
    await addMaintenance({
      profileId,
      vehicleId,
      kind,
      dueKm,
      dueDay: by === 'date' ? dateText : null,
    });
    await refresh();
    showToast('اتضاف تذكير الصيانة');
    onClose();
  }

  return (
    <Sheet
      open={open}
      title="تذكير صيانة"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={() => void save()}>حفظ</button>
        </>
      }
    >
      <div className="field">
        <span className="field-label">النوع</span>
        <div className="chip-row wrap">
          {MAINTENANCE_KINDS.map((item) => (
            <button key={item.value} type="button" className={`chip ${kind === item.value ? 'is-active' : ''}`} onClick={() => setKind(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="segmented" role="tablist">
        <button type="button" className={by === 'km' ? 'is-active' : ''} onClick={() => setBy('km')}>بالكيلومتر</button>
        <button type="button" className={by === 'date' ? 'is-active' : ''} onClick={() => setBy('date')}>بالتاريخ</button>
      </div>
      {by === 'km' ? (
        <Field label="عند قراءة عداد" error={error}>
          <input className="input num" inputMode="decimal" value={kmText} onChange={(e) => setKmText(e.target.value)} />
        </Field>
      ) : (
        <Field label="التاريخ">
          <input className="input" type="date" value={dateText} onChange={(e) => setDateText(e.target.value)} />
        </Field>
      )}
      {by === 'km' ? <p className="tiny muted">العداد الحالي {odometer} كم.</p> : null}
    </Sheet>
  );
}
