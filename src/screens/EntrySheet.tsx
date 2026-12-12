import { useEffect, useMemo, useState } from 'react';
import { formatMoney, parsePoundsToPiasters } from '../core/money';
import { dayKeyOf, formatTime, todayKey } from '../core/dates';
import { splitOrder } from '../core/income';
import { paymentLabel } from '../core/income';
import type { PaymentKind } from '../core/types';
import { addTxn, softDeleteTxn, updateTxn } from '../core/repo';
import { profileById, refresh, selectedProfile, showToast, useApp } from '../store';
import { Icon } from '../ui/icons';
import { Confirm, Field, NumberPad, Segmented, Sheet } from '../ui/primitives';

const ZERO = '0';

export default function EntrySheet({ open, txnId, onClose }: { open: boolean; txnId?: string; onClose: () => void }) {
  const state = useApp();
  const existing = txnId ? state.txns.find((t) => t.id === txnId) : undefined;
  const defaultProfile = selectedProfile(state) ?? state.profiles[0];
  const activeId = existing?.profileId ?? defaultProfile?.id ?? '';
  const profile = profileById(state, activeId);

  const [amount, setAmount] = useState(ZERO);
  const [payment, setPayment] = useState<PaymentKind>('cash');
  const [profileId, setProfileId] = useState(activeId);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [tip, setTip] = useState('');
  const [waiting, setWaiting] = useState('');
  const [bonus, setBonus] = useState('');
  const [roadFee, setRoadFee] = useState('');
  const [discount, setDiscount] = useState('');
  const [distance, setDistance] = useState('');
  const [minutes, setMinutes] = useState('');
  const [note, setNote] = useState('');
  const [day, setDay] = useState(todayKey());
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setAmount(existing.gross ? (existing.gross / 100).toString() : ZERO);
      setPayment(existing.payment);
      setProfileId(existing.profileId);
      setTip(existing.tip ? String(existing.tip / 100) : '');
      setWaiting(existing.waiting ? String(existing.waiting / 100) : '');
      setBonus(existing.bonus ? String(existing.bonus / 100) : '');
      setRoadFee(existing.roadFee ? String(existing.roadFee / 100) : '');
      setDiscount(existing.companyDiscount ? String(existing.companyDiscount / 100) : '');
      setDistance(existing.distanceKm != null ? String(existing.distanceKm) : '');
      setMinutes(existing.minutes != null ? String(existing.minutes) : '');
      setNote(existing.note);
      setDay(existing.day);
      setExtrasOpen(Boolean(existing.tip || existing.waiting || existing.bonus || existing.roadFee || existing.companyDiscount || existing.distanceKm || existing.minutes || existing.note));
    } else {
      setAmount(ZERO);
      setPayment('cash');
      setProfileId(activeId);
      setTip('');
      setWaiting('');
      setBonus('');
      setRoadFee('');
      setDiscount('');
      setDistance('');
      setMinutes('');
      setNote('');
      setDay(todayKey());
      setExtrasOpen(false);
    }
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, txnId]);

  const grossPiasters = parsePoundsToPiasters(amount) ?? 0;
  const rule = existing?.rule ?? (profile ? {
    model: profile.model,
    mode: profile.rules.mode,
    fixedFee: profile.rules.fixedFee,
    rateBp: profile.rules.rateBp,
  } : null);

  const preview = useMemo(() => {
    if (!rule) return null;
    return splitOrder(grossPiasters, rule);
  }, [grossPiasters, rule]);

  function pressDigit(digit: string) {
    setAmount((current) => {
      if (digit === '.') {
        if (current.includes('.')) return current;
        return `${current}.`;
      }
      if (current === ZERO) return digit;
      const [, frac] = current.split('.');
      if (frac !== undefined && frac.length >= 2) return current;
      if (current.replace('.', '').length >= 8) return current;
      return current + digit;
    });
  }

  async function save() {
    if (!profile) {
      setError('مفيش ملف شغل متسجل.');
      return;
    }
    if (!grossPiasters) {
      setError('اكتب قيمة الأوردر الأول.');
      return;
    }
    const ts = day === todayKey()
      ? (existing ? existing.ts : Date.now())
      : new Date(`${day}T${existing ? new Date(existing.ts).toTimeString().slice(0, 5) : '12:00'}:00`).getTime();

    const payload = {
      gross: grossPiasters,
      payment,
      tip: parsePoundsToPiasters(tip) ?? 0,
      waiting: parsePoundsToPiasters(waiting) ?? 0,
      bonus: parsePoundsToPiasters(bonus) ?? 0,
      roadFee: parsePoundsToPiasters(roadFee) ?? 0,
      companyDiscount: parsePoundsToPiasters(discount) ?? 0,
      distanceKm: distance ? Number(distance.replace(',', '.')) : null,
      minutes: minutes ? Number(minutes.replace(',', '.')) : null,
      note,
      ts,
    };

    if (existing) {
      await updateTxn(existing.id, { ...payload, profileId });
      await refresh();
      showToast('اتعدّل الأوردر');
    } else {
      const created = await addTxn(profile, { ...payload, profileId: profile.id });
      await refresh();
      showToast(`اتسجل أوردر ${formatMoney(grossPiasters)} جنيه`, 'تراجع', async () => {
        await softDeleteTxn(created.id);
        await refresh();
        showToast('اتشال الأوردر');
      });
    }
    onClose();
  }

  async function remove() {
    if (!existing) return;
    await softDeleteTxn(existing.id);
    await refresh();
    setConfirmDelete(false);
    onClose();
    showToast('اتشال الأوردر', 'تراجع', async () => {
      await updateTxn(existing.id, { deletedAt: null });
      await refresh();
    });
  }

  const showTip = profile?.rules.fields.tips ?? true;
  const showWaiting = profile?.rules.fields.waiting ?? false;
  const showBonus = profile?.rules.fields.bonus ?? true;
  const showRoad = profile?.rules.fields.roadFee ?? false;
  const showDiscount = profile?.rules.fields.companyDiscount ?? false;

  return (
    <>
      <Sheet
        open={open}
        title={existing ? 'تعديل الأوردر' : 'أوردر جديد'}
        onClose={onClose}
        footer={
          <>
            <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
            <button className="btn btn-primary" onClick={() => void save()}>حفظ</button>
          </>
        }
      >
        {state.profiles.length > 1 ? (
          <div className="chip-row">
            {state.profiles.filter((p) => p.active).map((p) => (
              <button
                key={p.id}
                className={`chip ${profileId === p.id ? 'is-active' : ''}`}
                onClick={() => setProfileId(p.id)}
                type="button"
              >
                <span className="chip-dot" style={{ color: p.color }} />
                {p.name}
              </button>
            ))}
          </div>
        ) : null}

        <div style={{ textAlign: 'center', padding: '8px 0' }}>
          <div className="label">قيمة الأوردر</div>
          <div className="num" style={{ fontSize: 46, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
            {formatMoney(grossPiasters, state.settings.numerals, { cents: grossPiasters % 100 !== 0 })}
          </div>
          <div className="tiny muted">جنيه</div>
        </div>

        <Segmented
          value={payment}
          onChange={setPayment}
          ariaLabel="طريقة الدفع"
          options={[
            { value: 'cash', label: 'كاش' },
            { value: 'card', label: 'كارت' },
          ]}
        />

        {preview && profile ? (
          <div className="card card-flat" style={{ padding: 12 }}>
            <div className="row-between tiny">
              <span className="muted">
                {profile.model === 'company_cash' ? 'للشركة' : 'عمولة المنصة'}
              </span>
              <span className="num strong tone-company">{formatMoney(preview.platformCut)}</span>
            </div>
            <div className="row-between tiny" style={{ marginTop: 4 }}>
              <span className="muted">ليّ من الأوردر</span>
              <span className="num strong tone-mine">{formatMoney(preview.myBase)}</span>
            </div>
            <div className="row-between tiny" style={{ marginTop: 4 }}>
              <span className="muted">طريقة الدفع</span>
              <span>{paymentLabel(payment)}{payment === 'card' ? ' (بتتحول لك بعدين)' : ' (معاك)'}</span>
            </div>
          </div>
        ) : null}

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setExtrasOpen((v) => !v)}
          aria-expanded={extrasOpen}
        >
          <Icon name="plus" size={16} />
          {extrasOpen ? 'اقفل التفاصيل' : 'تفاصيل أكتر (اختياري)'}
        </button>

        {extrasOpen ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {showTip ? (
              <Field label="بقشيش (جنيه)">
                <input className="input num" inputMode="decimal" value={tip} onChange={(e) => setTip(e.target.value)} placeholder="0" />
              </Field>
            ) : null}
            {showWaiting ? (
              <Field label="رسوم انتظار (جنيه)">
                <input className="input num" inputMode="decimal" value={waiting} onChange={(e) => setWaiting(e.target.value)} placeholder="0" />
              </Field>
            ) : null}
            {showBonus ? (
              <Field label="حافز أو بونص (جنيه)">
                <input className="input num" inputMode="decimal" value={bonus} onChange={(e) => setBonus(e.target.value)} placeholder="0" />
              </Field>
            ) : null}
            {showRoad ? (
              <Field label="رسوم طريق أو باركينج دفعتها (جنيه)">
                <input className="input num" inputMode="decimal" value={roadFee} onChange={(e) => setRoadFee(e.target.value)} placeholder="0" />
              </Field>
            ) : null}
            {showDiscount ? (
              <Field label="خصم الشركة على الأوردر (جنيه)">
                <input className="input num" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" />
              </Field>
            ) : null}
            <div className="stat-grid">
              <Field label="المسافة (كم)">
                <input className="input num" inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} placeholder="اختياري" />
              </Field>
              <Field label="الوقت (دقايق)">
                <input className="input num" inputMode="decimal" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="اختياري" />
              </Field>
            </div>
            <Field label="ملاحظة">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="اختياري" />
            </Field>
            <Field label="تاريخ الأوردر">
              <input className="input" type="date" value={day} max={todayKey()} onChange={(e) => setDay(e.target.value)} />
            </Field>
          </div>
        ) : null}

        {error ? <p className="field-error">{error}</p> : null}

        <NumberPad
          onDigit={pressDigit}
          onBackspace={() => setAmount((current) => (current.length <= 1 ? ZERO : current.slice(0, -1)))}
          onConfirm={() => void save()}
          confirmLabel={existing ? 'احفظ التعديل' : 'حفظ الأوردر'}
          disabled={!grossPiasters}
        />

        {existing ? (
          <div className="row-between">
            <span className="tiny muted">
              {formatTime(existing.ts, state.settings.numerals)} · {dayKeyOf(existing.ts)}
            </span>
            <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
              <Icon name="trash" size={16} />
              احذف
            </button>
          </div>
        ) : null}
      </Sheet>

      <Confirm
        open={confirmDelete}
        title="تحذف الأوردر؟"
        text="الأوردر هيتشال من حسابات اليوم، وتقدر ترجّعه من الزرار اللي هيظهر."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
      />
    </>
  );
}
