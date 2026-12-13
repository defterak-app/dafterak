import { useEffect, useState } from 'react';
import { DAY_NAMES_FULL } from '../core/dates';
import { formatMoney, parsePoundsToPiasters } from '../core/money';
import { CASH_MODELS, MODELS, PROFILE_COLORS, cashModelForPlatform, ceilingHint, ceilingLabel, vehicleOptions, vehiclesForPlatform } from '../core/presets';
import type { CashModel, CutMode, IncomeModel, Profile, ProfileRules, VehicleKind } from '../core/types';
import { archiveProfile, createProfile, restoreProfile, updateProfile } from '../core/repo';
import { refresh, showToast, updateSettings, useApp } from '../store';
import { useNav } from '../App';
import { Icon, vehicleIcon } from '../ui/icons';
import { Confirm, Field, ScreenHead, Segmented, Sheet } from '../ui/primitives';

export default function ProfilesScreen() {
  const state = useApp();
  const nav = useNav();
  const numerals = state.settings.numerals;
  const [editing, setEditing] = useState<Profile | null>(null);
  const [creating, setCreating] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Profile | null>(null);

  const active = state.profiles.filter((p) => p.active);
  const archived = state.profiles.filter((p) => !p.active);

  return (
    <>
      <ScreenHead title="ملفات الشغل" sub="كل منصة أو مركبة في ملف لوحدها" onBack={() => nav.go('settings')} />
      <div className="screen">
        <div className="list">
          {active.map((profile) => {
            const txns = state.txns.filter((t) => t.profileId === profile.id && !t.deletedAt).length;
            return (
              <div key={profile.id} className="list-row">
                <span className="list-icon" style={{ background: `${profile.color}1a`, color: profile.color }}>
                  <Icon name={vehicleIcon(profile.vehicle)} size={18} />
                </span>
                <button className="list-row-main" style={{ textAlign: 'start' }} onClick={() => setEditing(profile)}>
                  <span className="list-row-title">{profile.name}</span>
                  <span className="list-row-sub">
                    {profile.platform} · {MODELS.find((m) => m.model === profile.model)?.label} ·{' '}
                    {profile.model === 'direct'
                      ? 'كله ليّ'
                      : profile.rules.mode === 'percent'
                        ? `${profile.rules.rateBp / 100}٪`
                        : `${formatMoney(profile.rules.fixedFee, numerals, { cents: false })} جنيه`}
                    {' '}· {txns} أوردر
                  </span>
                </button>
                <button className="icon-btn" aria-label="أرشفة" onClick={() => setArchiveTarget(profile)}>
                  <Icon name="dots" size={18} />
                </button>
              </div>
            );
          })}
        </div>

        <button className="btn btn-primary btn-block" onClick={() => setCreating(true)}>
          <Icon name="plus" size={18} />
          ضيف ملف شغل
        </button>

        {archived.length > 0 ? (
          <>
            <div className="section-head"><span className="section-title">ملفات مؤرشفة</span></div>
            <div className="list">
              {archived.map((profile) => (
                <div key={profile.id} className="list-row">
                  <span className="list-icon"><Icon name={vehicleIcon(profile.vehicle)} size={18} /></span>
                  <span className="list-row-main">
                    <span className="list-row-title">{profile.name}</span>
                  </span>
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={async () => {
                      await restoreProfile(profile.id);
                      await refresh();
                      showToast('رجع الملف للشغل');
                    }}
                  >
                    رجّعه
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : null}

        <p className="tiny muted">
          بتشتغل على أكتر من منصة؟ اعمل لكل واحدة ملف، وبدّل بينهم من الرئيسية.
          الأرقام دي بتاعتك انت، والتطبيق مش بيفترض أي قواعد جاهزة لأي منصة.
        </p>
      </div>

      <ProfileSheet
        open={creating || Boolean(editing)}
        profile={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />

      <Confirm
        open={Boolean(archiveTarget)}
        title="تحطه في الأرشيف؟"
        text="الملف هيختفي من القايمة، لكن كل أوردراته ومصاريفه بتفضل محفوظة، وتقدر ترجّعه في أي وقت."
        confirmLabel="أرشف"
        tone="brand"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (!archiveTarget) return;
          await archiveProfile(archiveTarget.id);
          if (state.settings.activeProfileId === archiveTarget.id) {
            const next = active.find((p) => p.id !== archiveTarget.id);
            await updateSettings({ activeProfileId: next?.id ?? null });
          }
          await refresh();
          setArchiveTarget(null);
          showToast('الملف اتحط في الأرشيف');
        }}
      />
    </>
  );
}

function ProfileSheet({ open, profile, onClose }: { open: boolean; profile: Profile | null; onClose: () => void }) {
  const state = useApp();
  const numerals = state.settings.numerals;
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState('');
  const [vehicle, setVehicle] = useState<VehicleKind>('motorcycle');
  const [model, setModel] = useState<IncomeModel>('company_cash');
  const [cashModel, setCashModel] = useState<CashModel>('custody');
  const [mode, setMode] = useState<CutMode>('fixed');
  const [fee, setFee] = useState('');
  const [rate, setRate] = useState('');
  const [ceiling, setCeiling] = useState('');
  const [goal, setGoal] = useState('');
  const [settlementDay, setSettlementDay] = useState(0);
  const [color, setColor] = useState(PROFILE_COLORS[0]);
  const [fields, setFields] = useState({ tips: true, waiting: false, bonus: true, roadFee: false, companyDiscount: false });
  const [error, setError] = useState('');
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const key = profile?.id ?? 'new';

  useEffect(() => {
    if (!open) return;
    if (loadedFor === key) return;
    setLoadedFor(key);
    setName(profile?.name ?? '');
    setPlatform(profile?.platform ?? '');
    setVehicle(profile?.vehicle ?? 'motorcycle');
    setModel(profile?.model ?? 'company_cash');
    setCashModel(profile?.rules.cashModel ?? cashModelForPlatform(profile?.platform ?? '', profile?.model));
    setMode(profile?.rules.mode ?? 'fixed');
    setFee(profile ? String(profile.rules.fixedFee / 100) : '');
    setRate(profile ? String(profile.rules.rateBp / 100) : '');
    setCeiling(profile && profile.rules.cashCeiling ? String(profile.rules.cashCeiling / 100) : '');
    setGoal(profile && profile.rules.dailyGoal ? String(profile.rules.dailyGoal / 100) : '');
    setSettlementDay(profile?.rules.settlementDay ?? 0);
    setColor(profile?.color ?? PROFILE_COLORS[state.profiles.length % PROFILE_COLORS.length]);
    setFields(profile?.rules.fields ?? { tips: true, waiting: false, bonus: true, roadFee: false, companyDiscount: false });
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key]);

  async function save() {
    if (!name.trim()) {
      setError('اكتب اسم للملف');
      return;
    }
    const rules: ProfileRules = {
      cashModel,
      mode,
      fixedFee: mode === 'fixed' ? parsePoundsToPiasters(fee) ?? 0 : 0,
      rateBp: mode === 'percent' ? Math.round((Number(rate.replace(',', '.')) || 0) * 100) : 0,
      cashCeiling: parsePoundsToPiasters(ceiling) ?? 0,
      dailyGoal: parsePoundsToPiasters(goal) ?? 0,
      settlementDay,
      fields,
    };
    if (profile) {
      await updateProfile(profile.id, { name, platform: platform || name, vehicle, model, color, rules });
      showToast('اتحفظت تعديلات الملف');
    } else {
      await createProfile({ name, platform: platform || name, vehicle, model, color, rules });
      showToast('اتضاف ملف الشغل');
    }
    await refresh();
    onClose();
  }

  return (
    <Sheet
      open={open}
      title={profile ? 'تعديل ملف الشغل' : 'ملف شغل جديد'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={() => void save()}>حفظ</button>
        </>
      }
    >
      <Field label="اسم الملف" error={error}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: طلبات موتوسيكل" />
      </Field>
      <Field label="المنصة أو الشركة">
        <input
          className="input"
          value={platform}
          onChange={(e) => {
            const nextPlatform = e.target.value;
            setPlatform(nextPlatform);
            const allowed = vehiclesForPlatform(nextPlatform);
            if (!allowed.includes(vehicle)) setVehicle(allowed[0]);
          }}
          placeholder="مثال: طلبات"
        />
      </Field>

      <div className="field">
        <span className="field-label">المركبة</span>
        <div className="chip-row wrap">
          {vehicleOptions(vehiclesForPlatform(platform || name)).map((item) => (
            <button key={item.kind} type="button" className={`chip ${vehicle === item.kind ? 'is-active' : ''}`} onClick={() => setVehicle(item.kind)}>
              <Icon name={vehicleIcon(item.kind)} size={14} />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">الدخل بيتحسب إزاي</span>
        <div className="chip-row wrap">
          {MODELS.map((item) => (
            <button key={item.model} type="button" className={`chip ${model === item.model ? 'is-active' : ''}`} onClick={() => setModel(item.model)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {model !== 'direct' ? (
        <>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'fixed', label: 'مبلغ ثابت' },
              { value: 'percent', label: 'نسبة ٪' },
            ]}
          />
          {mode === 'fixed' ? (
            <Field label={model === 'company_cash' ? 'حقي في الأوردر (جنيه)' : 'مبلغ المنصة الثابت (جنيه)'}>
              <input className="input num" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="0" />
            </Field>
          ) : (
            <Field label={model === 'company_cash' ? 'نسبتي من الأوردر ٪' : 'عمولة المنصة ٪'}>
              <input className="input num" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0" />
            </Field>
          )}
        </>
      ) : null}

      <div className="field">
        <span className="field-label">الكاش اللي في إيدك بتاع مين؟</span>
        <div className="chip-row wrap">
          {CASH_MODELS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`chip ${cashModel === item.value ? 'is-active' : ''}`}
              onClick={() => setCashModel(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="field-hint">{ceilingHint(cashModel)}</span>
      </div>

      <div className="stat-grid">
        {cashModel !== 'wallet' ? (
          <Field label={ceilingLabel(cashModel)}>
            <input className="input num" inputMode="decimal" value={ceiling} onChange={(e) => setCeiling(e.target.value)} placeholder="اختياري" />
          </Field>
        ) : null}
        <Field label="هدف اليوم">
          <input className="input num" inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="اختياري" />
        </Field>
      </div>

      <Field label="يوم القبض">
        <select className="select" value={settlementDay} onChange={(e) => setSettlementDay(Number(e.target.value))}>
          {DAY_NAMES_FULL.map((day, index) => (
            <option key={day} value={index}>{day}</option>
          ))}
        </select>
      </Field>

      <div className="field">
        <span className="field-label">حقول زيادة في الأوردر</span>
        <div className="chip-row wrap">
          {[
            { key: 'tips', label: 'بقشيش' },
            { key: 'waiting', label: 'انتظار' },
            { key: 'bonus', label: 'حوافز' },
            { key: 'roadFee', label: 'رسوم طريق' },
            { key: 'companyDiscount', label: 'خصم الشركة' },
          ].map((item) => {
            const fieldKey = item.key as keyof typeof fields;
            return (
              <button
                key={item.key}
                type="button"
                className={`chip ${fields[fieldKey] ? 'is-active' : ''}`}
                onClick={() => setFields((current) => ({ ...current, [fieldKey]: !current[fieldKey] }))}
              >
                {fields[fieldKey] ? '✓ ' : ''}{item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="field">
        <span className="field-label">لون الملف</span>
        <div className="row" style={{ gap: 8 }}>
          {PROFILE_COLORS.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={`لون ${item}`}
              onClick={() => setColor(item)}
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: item,
                border: color === item ? '3px solid var(--ink)' : '2px solid transparent',
              }}
            />
          ))}
        </div>
      </div>

      {profile ? (
        <p className="tiny muted">
          {state.txns.filter((t) => t.profileId === profile.id && !t.deletedAt).length} أوردر مسجل على الملف ده.
          تغيير القاعدة بيأثر على الأوردرات الجديدة بس، والقديمة بتفضل بحسابها.
        </p>
      ) : null}
      <p className="tiny muted">الأرقام دي بتاعتك، تقدر تغيّرها في أي وقت. الأرقام الحالية: {formatMoney(parsePoundsToPiasters(fee) ?? 0, numerals)}</p>
    </Sheet>
  );
}
