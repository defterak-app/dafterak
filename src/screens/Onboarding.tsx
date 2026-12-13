import { useState } from 'react';
import { CASH_MODELS, MODELS, PRESETS, PROFILE_COLORS, ceilingHint, ceilingLabel, vehicleOptions, vehiclesForPreset, type Preset } from '../core/presets';
import { formatMoney, parsePoundsToPiasters } from '../core/money';
import type { CashModel, CutMode, IncomeModel, ProfileRules, VehicleKind } from '../core/types';
import { createProfile } from '../core/repo';
import { refresh, updateSettings } from '../store';
import { Icon, vehicleIcon } from '../ui/icons';
import { Segmented } from '../ui/primitives';

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const [preset, setPreset] = useState<Preset | null>(null);
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState('');
  const [vehicle, setVehicle] = useState<VehicleKind>('motorcycle');
  const [model, setModel] = useState<IncomeModel>('company_cash');
  const [mode, setMode] = useState<CutMode>('fixed');
  const [feeText, setFeeText] = useState('');
  const [rateText, setRateText] = useState('');
  const [cashModel, setCashModel] = useState<CashModel>('custody');
  const [ceilingText, setCeilingText] = useState('');
  const [goalText, setGoalText] = useState('');
  const [saving, setSaving] = useState(false);

  function choosePreset(next: Preset | null) {
    setPreset(next);
    if (next) {
      setName(next.label);
      setPlatform(next.platform);
      setVehicle(next.vehicle);
      setModel(next.model);
      setCashModel(next.rules.cashModel);
      setMode(next.rules.mode);
      setFeeText(next.rules.fixedFee ? String(next.rules.fixedFee / 100) : '');
      setRateText(next.rules.rateBp ? String(next.rules.rateBp / 100) : '');
      setCeilingText(next.rules.cashCeiling ? String(next.rules.cashCeiling / 100) : '');
      setGoalText(next.rules.dailyGoal ? String(next.rules.dailyGoal / 100) : '');
    } else {
      setName('شغلي');
      setPlatform('');
      setModel('company_cash');
      setCashModel('custody');
      setMode('fixed');
      setFeeText('');
      setRateText('');
      setCeilingText('');
      setGoalText('');
    }
    setStep(1);
  }

  async function finish() {
    setSaving(true);
    const rules: ProfileRules = {
      cashModel,
      mode,
      fixedFee: mode === 'fixed' ? parsePoundsToPiasters(feeText) ?? 0 : 0,
      rateBp: mode === 'percent' ? Math.round((Number(rateText.replace(',', '.')) || 0) * 100) : 0,
      cashCeiling: parsePoundsToPiasters(ceilingText) ?? 0,
      dailyGoal: parsePoundsToPiasters(goalText) ?? 0,
      settlementDay: 0,
      fields: preset?.rules.fields ?? { tips: true, waiting: false, bonus: true, roadFee: false, companyDiscount: false },
    };
    const profile = await createProfile({
      name: name || platform || 'شغلي',
      platform: platform || 'شغل حر',
      vehicle,
      model,
      color: preset?.color ?? PROFILE_COLORS[0],
      rules,
    });
    await updateSettings({ onboarded: true, activeProfileId: profile.id });
    await refresh();
  }

  const allowedVehicles = vehiclesForPreset(preset);
  const ruleLabelText = model === 'company_cash' ? 'حقي في الأوردر' : model === 'commission' ? 'عمولة المنصة' : '';

  return (
    <div className="app-shell">
      <div className="app-frame">
        <div className="screen screen-plain" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 32px)' }}>
          <div className="row" style={{ gap: 6 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{
                  height: 4,
                  flex: 1,
                  borderRadius: 4,
                  background: i <= step ? 'var(--brand)' : 'var(--line)',
                  transition: 'background .2s',
                }}
              />
            ))}
          </div>

          {step === 0 ? (
            <>
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>دفترك</div>
                <p className="muted" style={{ marginTop: 8, lineHeight: 1.7, fontSize: 15 }}>
                  دفتر حساباتك: كاش الشركة اللي معاك، وكسبك، ومصاريفك، وصافي ربحك.
                  كل حاجة على موبايلك، من غير نت.
                </p>
              </div>
              <div className="section-head">
                <span className="section-title">هتشتغل على إيه؟</span>
                <span className="tiny muted">تقدر تضيف بعدين</span>
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                {PRESETS.map((item) => (
                  <button
                    key={item.id}
                    className="card card-tight"
                    style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'start' }}
                    onClick={() => choosePreset(item)}
                  >
                    <span
                      className="list-icon"
                      style={{ background: `${item.color}1a`, color: item.color, width: 44, height: 44 }}
                    >
                      <Icon name={vehicleIcon(item.vehicle)} size={22} />
                    </span>
                    <span className="col" style={{ gap: 2 }}>
                      <span style={{ fontWeight: 600 }}>{item.label}</span>
                    </span>
                    <Icon name="chevron" size={18} style={{ marginInlineStart: 'auto', color: 'var(--ink-3)' }} />
                  </button>
                ))}
                <button
                  className="card card-tight"
                  style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'start', borderStyle: 'dashed' }}
                  onClick={() => choosePreset(null)}
                >
                  <span className="list-icon" style={{ width: 44, height: 44 }}>
                    <Icon name="plus" size={20} />
                  </span>
                  <span className="col" style={{ gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>أنا هظبطه بنفسي</span>
                  </span>
                </button>
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <div>
                <div className="topbar-title" style={{ fontSize: 24 }}>هتشتغل بإيه؟</div>
                <p className="muted tiny" style={{ marginTop: 6 }}>
                  {allowedVehicles.length === 1
                    ? `${preset?.label ?? 'المنصة'} شغلها بـ${vehicleOptions(allowedVehicles)[0].label} بس.`
                    : 'ده اللي بيحدد المصاريف اللي هتظهرلك.'}
                </p>
              </div>
              <div className={`vehicle-grid ${allowedVehicles.length === 1 ? 'is-single' : ''}`}>
                {vehicleOptions(allowedVehicles).map((item) => (
                  <button
                    key={item.kind}
                    className="card card-tight"
                    style={{
                      textAlign: 'start',
                      borderColor: vehicle === item.kind ? 'var(--brand)' : 'var(--line)',
                      boxShadow: vehicle === item.kind ? '0 0 0 2px color-mix(in srgb, var(--brand) 25%, transparent)' : undefined,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 10,
                    }}
                    onClick={() => setVehicle(item.kind)}
                  >
                    <span className="list-icon" style={{ width: 44, height: 44, flex: '0 0 auto' }}>
                      <Icon name={vehicleIcon(item.kind)} size={20} />
                    </span>
                    <span className="col" style={{ gap: 2 }}>
                      <span style={{ fontWeight: 600 }}>{item.label}</span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="row" style={{ marginTop: 'auto', gap: 8 }}>
                <button className="btn btn-secondary" onClick={() => setStep(0)}>رجوع</button>
                <button className="btn btn-primary grow" onClick={() => setStep(2)}>كمل</button>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div>
                <div className="topbar-title" style={{ fontSize: 24 }}>الأرقام الأساسية</div>
                <p className="muted tiny" style={{ marginTop: 6 }}>
                  الأرقام دي بتاعتك انت، مش قواعد ثابتة. تقدر تغيّرها في أي وقت من الإعدادات.
                </p>
              </div>

              <div className="field">
                <span className="field-label">اسم ملف الشغل</span>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: طلبات موتوسيكل" />
              </div>
              <div className="field">
                <span className="field-label">المنصة أو الشركة</span>
                <input className="input" value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="مثال: طلبات، أوبر، شغل حر" />
              </div>

              <div className="field">
                <span className="field-label">الدخل بيتحسب إزاي</span>
                <div className="chip-row wrap">
                  {MODELS.map((item) => (
                    <button
                      key={item.model}
                      type="button"
                      className={`chip ${model === item.model ? 'is-active' : ''}`}
                      onClick={() => setModel(item.model)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {model !== 'direct' ? (
                <div className="field">
                  <span className="field-label">{ruleLabelText}</span>
                  <Segmented
                    value={mode}
                    onChange={(next) => setMode(next)}
                    options={[
                      { value: 'fixed', label: 'مبلغ ثابت' },
                      { value: 'percent', label: 'نسبة ٪' },
                    ]}
                  />
                  {mode === 'fixed' ? (
                    <input
                      className="input num"
                      inputMode="decimal"
                      placeholder="مثال: 10 جنيه لكل أوردر"
                      value={feeText}
                      onChange={(e) => setFeeText(e.target.value)}
                    />
                  ) : (
                    <input
                      className="input num"
                      inputMode="decimal"
                      placeholder="مثال: 25"
                      value={rateText}
                      onChange={(e) => setRateText(e.target.value)}
                    />
                  )}
                  <span className="field-hint">
                    {model === 'company_cash'
                      ? 'الكاش اللي معاك للشركة = قيمة الأوردر ناقص حقي.'
                      : 'العمولة بتتخصم من قيمة الرحلة، والباقي ليك.'}
                  </span>
                </div>
              ) : null}

              <div className="stat-grid">
                {!preset ? (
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
                ) : null}
                {cashModel !== 'wallet' ? (
                  <div className="field">
                    <span className="field-label">{ceilingLabel(cashModel)}</span>
                    <input
                      className="input num"
                      inputMode="decimal"
                      placeholder="اختياري"
                      value={ceilingText}
                      onChange={(e) => setCeilingText(e.target.value)}
                    />
                  </div>
                ) : null}
                <div className="field">
                  <span className="field-label">هدف اليوم</span>
                  <input
                    className="input num"
                    inputMode="decimal"
                    placeholder="اختياري"
                    value={goalText}
                    onChange={(e) => setGoalText(e.target.value)}
                  />
                </div>
              </div>
              {(ceilingText || goalText) ? (
                <p className="tiny muted">
                  {ceilingText
                    ? (cashModel === 'debt'
                      ? `هنقولك أول ما اللي عليك يوصل ${formatMoney(parsePoundsToPiasters(ceilingText) ?? 0)} جنيه. `
                      : `هنقولك أول ما كاش الشركة يوصل ${formatMoney(parsePoundsToPiasters(ceilingText) ?? 0)} جنيه. `)
                    : ''}
                  {goalText ? `وهدفك اليومي ${formatMoney(parsePoundsToPiasters(goalText) ?? 0)} جنيه.` : ''}
                </p>
              ) : null}

              <div className="row" style={{ marginTop: 'auto', gap: 8 }}>
                <button className="btn btn-secondary" onClick={() => setStep(1)}>رجوع</button>
                <button className="btn btn-primary grow" onClick={() => void finish()} disabled={saving}>
                  {saving ? 'بنجهّز…' : 'يلا نبدأ'}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
