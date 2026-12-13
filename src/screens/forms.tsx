import { useEffect, useMemo, useRef, useState } from 'react';
import { expenseTypesFor, expenseLabel, platformFacts } from '../core/presets';
import { formatMoney, parsePoundsToPiasters } from '../core/money';
import { todayKey } from '../core/dates';
import type { ExpenseType, Piasters } from '../core/types';
import { addDeduction, addExpense, addRecurring, addSettlement } from '../core/repo';
import { ledgerTotals } from '../core/aggregations';
import { refresh, scopedRows, selectedProfile, showToast, useApp } from '../store';
import { Icon } from '../ui/icons';
import { Field, Segmented, Sheet } from '../ui/primitives';

export async function compressImage(file: File, maxSide = 1200): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed'));
    img.src = dataUrl;
  });
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

function PhotoField({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="field">
      <span className="field-label">صورة الإثبات (لو حابب)</span>
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => inputRef.current?.click()}>
          <Icon name="upload" size={16} />
          {value ? 'تغيير الصورة' : 'ارفع صورة'}
        </button>
        {value ? (
          <>
            <img src={value} alt="الإيصال" style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover' }} />
            <button type="button" className="icon-btn is-danger" onClick={() => onChange(null)} aria-label="امسح الصورة">
              <Icon name="trash" size={18} />
            </button>
          </>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          try {
            onChange(await compressImage(file));
          } catch {
            showToast('الصورة مش راضية تتحمل. جرّب صورة تانية.');
          }
          event.target.value = '';
        }}
      />
    </div>
  );
}

export function ExpenseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useApp();
  const profile = selectedProfile(state);
  const vehicle = profile?.vehicle ?? 'motorcycle';
  const types = expenseTypesFor(vehicle);
  const [type, setType] = useState<ExpenseType>(types[0]?.type ?? 'other');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [day, setDay] = useState(todayKey());
  const [liters, setLiters] = useState('');
  const [odometer, setOdometer] = useState('');
  const [receipt, setReceipt] = useState<string | null>(null);
  const [monthly, setMonthly] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setType(expenseTypesFor(vehicle)[0]?.type ?? 'other');
      setAmount('');
      setNote('');
      setDay(todayKey());
      setLiters('');
      setOdometer('');
      setReceipt(null);
      setMonthly(false);
      setError('');
    }
  }, [open, vehicle]);

  const piasters = parsePoundsToPiasters(amount);

  async function save() {
    if (!piasters) {
      setError('اكتب مبلغ صحيح، مثال: 250');
      return;
    }
    const ts = day === todayKey() ? Date.now() : new Date(`${day}T12:00:00`).getTime();
    if (monthly) {
      // المتكرر بيتوزع على أيام الشهر في الحساب، فمش بنسجل مصروف كامل النهاردة كمان
      await addRecurring({
        profileId: profile?.id ?? null,
        type,
        amount: piasters,
        dayOfMonth: new Date(ts).getDate(),
        note,
        startDay: day,
      });
    } else {
      await addExpense({
        profileId: profile?.id ?? null,
        type,
        amount: piasters,
        note,
        liters: liters ? Number(liters.replace(',', '.')) : null,
        odometerKm: odometer ? Number(odometer.replace(',', '.')) : null,
        receipt,
        ts,
      });
    }
    await refresh();
    showToast(`اتسجل مصروف ${expenseLabel(type)} بـ ${formatMoney(piasters)} جنيه`);
    onClose();
  }

  return (
    <Sheet
      open={open}
      title="مصروف جديد"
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
          {types.map((item) => (
            <button
              key={item.type}
              type="button"
              className={`chip ${type === item.type ? 'is-active' : ''}`}
              onClick={() => setType(item.type)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <Field label="المبلغ (جنيه)" error={error}>
        <input
          className="input input-amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0"
          autoFocus
        />
      </Field>

      <div className="stat-grid">
        <Field label="التاريخ">
          <input className="input" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Field label="ملاحظة">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="اختياري" />
        </Field>
      </div>

      {type === 'fuel' ? (
        <div className="stat-grid">
          <Field label="لترات البنزين">
            <input className="input num" inputMode="decimal" value={liters} onChange={(e) => setLiters(e.target.value)} placeholder="اختياري" />
          </Field>
          <Field label="قراءة العداد (كم)">
            <input className="input num" inputMode="decimal" value={odometer} onChange={(e) => setOdometer(e.target.value)} placeholder="اختياري" />
          </Field>
        </div>
      ) : null}

      <PhotoField value={receipt} onChange={setReceipt} />

      <label className="row" style={{ gap: 10, padding: '4px 0' }}>
        <input type="checkbox" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} style={{ width: 22, height: 22 }} />
        <span className="col">
          <span style={{ fontWeight: 500 }}>مصروف بيتكرر كل شهر</span>
        </span>
      </label>
    </Sheet>
  );
}

const DEDUCTION_REASONS = ['تأخير', 'رفض أوردر', 'غرامة عميل', 'تلف', 'مخالفة', 'أخرى'];

export function DeductionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useApp();
  const profile = selectedProfile(state) ?? state.profiles[0];
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState(DEDUCTION_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [proof, setProof] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setAmount('');
      setReason(DEDUCTION_REASONS[0]);
      setCustomReason('');
      setProof(null);
      setError('');
    }
  }, [open]);

  async function save() {
    const piasters = parsePoundsToPiasters(amount);
    if (!piasters) {
      setError('اكتب مبلغ صحيح');
      return;
    }
    if (!profile) {
      setError('مفيش ملف شغل. ابدأ بملف شغل الأول.');
      return;
    }
    await addDeduction({
      profileId: profile.id,
      amount: piasters,
      reason: reason === 'أخرى' ? customReason || 'خصم' : reason,
      proof,
    });
    await refresh();
    showToast(`اتسجل خصم ${formatMoney(piasters)} جنيه`);
    onClose();
  }

  return (
    <Sheet
      open={open}
      title="خصم من المنصة"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={() => void save()}>حفظ</button>
        </>
      }
    >
      <Field label="المبلغ (جنيه)" error={error}>
        <input className="input input-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" autoFocus />
      </Field>
      <div className="field">
        <span className="field-label">السبب</span>
        <div className="chip-row wrap">
          {DEDUCTION_REASONS.map((item) => (
            <button key={item} type="button" className={`chip ${reason === item ? 'is-active' : ''}`} onClick={() => setReason(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>
      {reason === 'أخرى' ? (
        <Field label="اكتب السبب">
          <input className="input" value={customReason} onChange={(e) => setCustomReason(e.target.value)} />
        </Field>
      ) : null}
      <PhotoField value={proof} onChange={setProof} />
    </Sheet>
  );
}

export function SettlementSheet({
  open,
  kind,
  onClose,
}: {
  open: boolean;
  kind: 'handover' | 'receivable' | 'platform_payment' | 'wallet_topup' | 'fee_refund' | 'debt_notice' | 'rebate';
  onClose: () => void;
}) {
  const state = useApp();
  const profile = selectedProfile(state) ?? state.profiles[0];
  const cashOnHand = useMemo(() => {
    const scoped = scopedRows(state, profile?.id ?? null);
    return ledgerTotals({ txns: scoped.txns, expenses: scoped.expenses, settlements: scoped.settlements }).cashOnHand;
  }, [state, profile]);
  const [amount, setAmount] = useState('');
  const [minimum, setMinimum] = useState('');
  const [method, setMethod] = useState('كاش أو فوري');
  const [expected, setExpected] = useState(todayKey());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const facts = platformFacts(profile?.platform ?? '');

  useEffect(() => {
    if (open) {
      setAmount('');
      setExpected(todayKey());
      setNote('');
      setError('');
    }
  }, [open]);

  async function save() {
    const piasters = parsePoundsToPiasters(amount);
    if (!piasters) {
      setError('اكتب مبلغ صحيح');
      return;
    }
    if (!profile) {
      setError('مفيش ملف شغل.');
      return;
    }
    await addSettlement({
      profileId: profile.id,
      kind,
      amount: piasters,
      expectedDay: kind === 'receivable' ? expected : null,
      note,
      method: kind === 'wallet_topup' ? method : undefined,
      minimum: kind === 'debt_notice' ? parsePoundsToPiasters(minimum) ?? 0 : undefined,
    });
    await refresh();
    showToast(
      kind === 'handover'
        ? 'اتسجل تسليم الكاش للشركة'
        : kind === 'platform_payment'
          ? 'اتسجلت دفعتك للمنصة'
          : kind === 'wallet_topup'
            ? 'اتشحن الرصيد'
            : kind === 'fee_refund'
              ? 'اتسجل رد الرسم'
              : kind === 'debt_notice'
                ? 'اتسجل الإشعار، والـ٣ أيام بتبدأ من دلوقتي'
                : kind === 'rebate'
                  ? 'اتسجل الحافز'
                  : 'اتسجلت المستحقات',
    );
    onClose();
  }

  return (
    <Sheet
      open={open}
      title={
        kind === 'handover' ? 'تسليم كاش للشركة'
          : kind === 'platform_payment' ? 'دفعت للمنصة'
            : kind === 'wallet_topup' ? 'شحن رصيد المحفظة'
              : kind === 'fee_refund' ? 'رد رسم اتخصم'
                : kind === 'debt_notice' ? 'إشعار من المنصة'
                  : kind === 'rebate' ? 'حافز أو بونص'
                    : 'مستحقات لسه جاية'
      }
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={() => void save()}>حفظ</button>
        </>
      }
    >
      <p className="tiny muted">
        {kind === 'handover'
          ? 'المبلغ ده هيقل من كاش الشركة اللي معاك، ومش بيتحسب مصروف عليك.'
          : kind === 'platform_payment'
            ? 'المبلغ اللي سددته للمنصة. بيقلل اللي عليك، ومش بيتحسب مصروف.'
            : kind === 'wallet_topup'
              ? `الشحن بيطلع من الكاش ويدخل رصيدك. ${facts?.minTopUp ? `أقل شحن ${formatMoney(facts.minTopUp)} جنيه.` : ''}`
              : kind === 'fee_refund'
                ? 'رحلة مااتمتش أو اتلغت قبل ما تبدأ: الرسم بيرجع للرصيد، ومش دخل جديد.'
                : kind === 'debt_notice'
                  ? 'سجّل الإشعار اللي المنصة بعتته. الـ٣ أيام بتبدأ من وقت الإشعار ده، مش من رقم إحنا حسبناه.'
                  : kind === 'rebate'
                    ? 'حافز أو بونص نزل لك. بيتحسب دخل زيادة، مش عمولة أقل على الأوردر.'
                    : 'فلوس كارت المنصة بتحوّلها لك بعدين. بتتحسب مستحقة لحد ما تستلمها.'}
      </p>
      <Field label="المبلغ (جنيه)" error={error}>
        <input className="input input-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" autoFocus />
      </Field>
      {kind === 'wallet_topup' ? (
        <Field label="طريقة الشحن">
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
            {(facts?.payMethods.length ? facts.payMethods : ['كاش أو فوري', 'كارت', 'محفظة ميزة', 'تحويل بنكي']).map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </Field>
      ) : null}

      {kind === 'debt_notice' ? (
        <Field label="الحد الأدنى اللي المنصة قبلته (جنيه)">
          <input className="input num" inputMode="decimal" value={minimum} onChange={(e) => setMinimum(e.target.value)} placeholder="لو الإشعار قاله" />
        </Field>
      ) : null}

      {kind === 'receivable' ? (
        <Field label="تاريخ التسوية المتوقع">
          <input className="input" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
        </Field>
      ) : null}
      {kind === 'handover' && parsePoundsToPiasters(amount) && (parsePoundsToPiasters(amount) as number) > cashOnHand ? (
        <p className="tiny tone-company">
          الكاش المسجل معاك {formatMoney(Math.max(0, cashOnHand))} جنيه بس. لو سلّمت أكتر من كده، هيتحسب إنك حطيت من جيبك.
        </p>
      ) : null}
      <Field label="ملاحظة">
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="اختياري" />
      </Field>
    </Sheet>
  );
}

export function AmountRow({ label, value, tone }: { label: string; value: Piasters; tone?: string }) {
  return (
    <div className="row-between">
      <span className="tiny muted">{label}</span>
      <span className={`num strong ${tone ?? ''}`}>{formatMoney(value)}</span>
    </div>
  );
}

export { Segmented };
