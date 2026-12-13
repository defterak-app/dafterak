import { useRef, useState } from 'react';
import { backupFileName, buildBackup, expensesToCsv, parseBackup, txnsToCsv } from '../core/backup';
import type { V1Report } from '../core/importV1';
import { db } from '../core/db';
import { hashPin, randomSalt, verifyPin } from '../core/pin';
import { expenseLabel } from '../core/presets';
import { wipeEverything } from '../core/repo';
import { refresh, showToast, updateSettings, useApp } from '../store';
import { useNav } from '../App';
import { Icon } from '../ui/icons';
import { Confirm, ScreenHead, Segmented, Sheet } from '../ui/primitives';

function downloadFile(content: string, fileName: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function importSummary(preview: { counts: Record<string, number>; v1?: V1Report }): string {
  const { counts, v1 } = preview;
  if (!v1) {
    return `النسخة فيها ${counts.profiles ?? 0} ملف شغل و${counts.txns ?? 0} أوردر و${counts.expenses ?? 0} مصروف. البيانات الحالية هتتبدل.`;
  }
  const parts = [
    `${counts.txns ?? 0} أوردر`,
    `${counts.expenses ?? 0} مصروف`,
    `${counts.deductions ?? 0} خصم`,
    `${counts.settlements ?? 0} تسليم`,
  ];
  return `دي نسخة من النسخة القديمة، هتتحوّل لـ ${parts.join(' و')}. الكاش اللي في إيدك زي ما هو، وكاش الشركة هيقل بمقدار نصيبك لأنه بيظهر في «اللي بتاعي». البيانات الحالية هتتبدل.`;
}

export default function SettingsScreen() {
  const state = useApp();
  const nav = useNav();
  const settings = state.settings;
  const [pinOpen, setPinOpen] = useState(false);
  const [pinStep, setPinStep] = useState<'current' | 'new' | 'confirm'>('new');
  const [pinValue, setPinValue] = useState('');
  const [pinFirst, setPinFirst] = useState('');
  const [pinError, setPinError] = useState('');
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeConfirm, setWipeConfirm] = useState(false);
  const [importPreview, setImportPreview] = useState<{ counts: Record<string, number>; raw: string; v1?: V1Report } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeProfiles = state.profiles.filter((p) => p.active);

  async function exportJson() {
    const backup = buildBackup({
      profiles: state.profiles,
      txns: state.txns,
      expenses: state.expenses,
      recurring: state.recurring,
      deductions: state.deductions,
      settlements: state.settlements,
      shifts: state.shifts,
      vehicles: state.vehicles,
      maintenance: state.maintenance,
      settings: [settings],
    });
    downloadFile(JSON.stringify(backup, null, 2), backupFileName(), 'application/json');
    await updateSettings({ lastBackupAt: Date.now() });
    showToast('اتحمّل ملف النسخة الاحتياطية');
  }

  function exportCsv() {
    const today = new Date().toISOString().slice(0, 10);
    downloadFile(txnsToCsv(state.txns, state.profiles), `dafterak-orders-${today}.csv`, 'text/csv;charset=utf-8');
    setTimeout(() => {
      downloadFile(expensesToCsv(state.expenses, state.profiles, expenseLabel), `dafterak-expenses-${today}.csv`, 'text/csv;charset=utf-8');
    }, 400);
    showToast('اتحمّل ملفين CSV');
  }

  async function applyImport() {
    if (!importPreview) return;
    const parsed = parseBackup(importPreview.raw);
    if (!parsed.ok || !parsed.backup) {
      showToast(parsed.error ?? 'الملف مش صالح');
      return;
    }
    const data = parsed.backup.data;
    await db.transaction('rw', db.tables, async () => {
      await Promise.all([db.profiles.clear(), db.txns.clear(), db.expenses.clear(), db.recurring.clear(),
        db.deductions.clear(), db.settlements.clear(), db.shifts.clear(), db.vehicles.clear(),
        db.maintenance.clear(), db.settings.clear()]);
      await db.profiles.bulkPut(data.profiles);
      await db.txns.bulkPut(data.txns);
      await db.expenses.bulkPut(data.expenses);
      await db.recurring.bulkPut(data.recurring);
      await db.deductions.bulkPut(data.deductions);
      await db.settlements.bulkPut(data.settlements);
      await db.shifts.bulkPut(data.shifts);
      await db.vehicles.bulkPut(data.vehicles);
      await db.maintenance.bulkPut(data.maintenance);
      if (data.settings.length) await db.settings.bulkPut(data.settings);
    });
    setImportPreview(null);
    await refresh();
    showToast('اترجعت النسخة الاحتياطية');
  }

  async function savePin() {
    if (pinStep === 'current') {
      const ok = await verifyPin(pinValue, settings.pinSalt ?? '', settings.pinHash ?? '');
      if (!ok) {
        setPinError('الرقم الحالي غلط');
        setPinValue('');
        return;
      }
      setPinStep('new');
      setPinValue('');
      setPinError('');
      return;
    }
    if (pinStep === 'new') {
      if (pinValue.length !== 4) {
        setPinError('الرقم ٤ خانات');
        return;
      }
      setPinFirst(pinValue);
      setPinValue('');
      setPinStep('confirm');
      setPinError('');
      return;
    }
    if (pinValue !== pinFirst) {
      setPinError('الرقمين مش زي بعض');
      setPinValue('');
      setPinStep('new');
      return;
    }
    const salt = randomSalt();
    const hash = await hashPin(pinValue, salt);
    await updateSettings({ pinHash: hash, pinSalt: salt });
    setPinOpen(false);
    showToast('اتفعّل قفل التطبيق');
  }

  function startPinChange() {
    setPinValue('');
    setPinError('');
    setPinStep(settings.pinHash ? 'current' : 'new');
    setPinOpen(true);
  }

  const lastBackup = settings.lastBackupAt ? new Date(settings.lastBackupAt) : null;
  const backupAgeDays = lastBackup ? Math.floor((Date.now() - lastBackup.getTime()) / 86400000) : null;
  const needsBackup = backupAgeDays == null || backupAgeDays >= settings.backupReminderDays;

  return (
    <>
      <ScreenHead title="الإعدادات" sub="كل حاجة تحت إيدك" />
      <div className="screen">
        {needsBackup ? (
          <button className="alert alert-company" style={{ textAlign: 'start', width: '100%' }} onClick={() => void exportJson()}>
            <Icon name="download" size={18} style={{ flex: '0 0 auto' }} />
            <div>
              <strong>اعمل نسخة احتياطية</strong>
              <div className="tiny">
                البيانات على جهازك بس. {lastBackup ? `آخر نسخة من ${backupAgeDays} يوم.` : 'لسه معملتش نسخة.'} اضغط هنا.
              </div>
            </div>
          </button>
        ) : null}

        <div className="section-head"><span className="section-title">ملفات الشغل</span></div>
        <div className="list">
          {activeProfiles.map((profile) => (
            <button key={profile.id} className="list-row" onClick={() => nav.go('profiles')}>
              <span className="list-icon" style={{ background: `${profile.color}1a`, color: profile.color }}>
                <Icon name="wallet" size={18} />
              </span>
              <span className="list-row-main">
                <span className="list-row-title">{profile.name}</span>
                <span className="list-row-sub">{profile.platform} · {profile.rules.mode === 'percent' ? `${profile.rules.rateBp / 100}٪` : `${profile.rules.fixedFee / 100} جنيه`}</span>
              </span>
              <Icon name="chevron" size={16} style={{ color: 'var(--ink-3)' }} />
            </button>
          ))}
          <button className="list-row" onClick={() => nav.go('profiles')}>
            <span className="list-icon"><Icon name="plus" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">زوّد ملف شغل</span>
              <span className="list-row-sub">منصة تانية، مركبة تانية، أو شغل حر</span>
            </span>
          </button>
          <button className="list-row" onClick={() => nav.go('deductions')}>
            <span className="list-icon"><Icon name="minus" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">الخصومات والمستحقات</span>
              <span className="list-row-sub">خصومات المنصة، فلوس الكارت اللي لسه، وتسليم الكاش</span>
            </span>
            <Icon name="chevron" size={16} style={{ color: 'var(--ink-3)' }} />
          </button>
          <button className="list-row" onClick={() => nav.go('shifts')}>
            <span className="list-icon"><Icon name="shift" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">الورديات</span>
              <span className="list-row-sub">ساعات الشغل وربح الساعة</span>
            </span>
            <Icon name="chevron" size={16} style={{ color: 'var(--ink-3)' }} />
          </button>
          <button className="list-row" onClick={() => nav.go('vehicle')}>
            <span className="list-icon"><Icon name="wrench" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">المركبة والصيانة</span>
              <span className="list-row-sub">العداد، التذكيرات، وتكلفة الكيلو</span>
            </span>
            <Icon name="chevron" size={16} style={{ color: 'var(--ink-3)' }} />
          </button>
        </div>

        <div className="section-head"><span className="section-title">المظهر</span></div>
        <div className="card" style={{ display: 'grid', gap: 14 }}>
          <div className="field">
            <span className="field-label">الوضع</span>
            <Segmented
              value={settings.theme}
              onChange={(value) => void updateSettings({ theme: value })}
              options={[
                { value: 'light', label: 'فاتح' },
                { value: 'dark', label: 'داكن' },
                { value: 'auto', label: 'تلقائي' },
              ]}
            />
          </div>
          <div className="field">
            <span className="field-label">الأرقام</span>
            <Segmented
              value={settings.numerals}
              onChange={(value) => void updateSettings({ numerals: value })}
              options={[
                { value: 'latin', label: '123' },
                { value: 'arabic', label: '١٢٣' },
              ]}
            />
          </div>
          <div className="field">
            <span className="field-label">حجم الخط</span>
            <Segmented
              value={String(settings.fontScale)}
              onChange={(value) => void updateSettings({ fontScale: Number(value) })}
              options={[
                { value: '0.94', label: 'أصغر' },
                { value: '1', label: 'عادي' },
                { value: '1.1', label: 'أكبر' },
              ]}
            />
          </div>
        </div>

        <div className="section-head"><span className="section-title">القفل والخصوصية</span></div>
        <div className="list">
          <button className="list-row" onClick={startPinChange}>
            <span className="list-icon"><Icon name="lock" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">{settings.pinHash ? 'تغيير الرقم السري' : 'اقفل التطبيق برقم سري'}</span>
              <span className="list-row-sub">{settings.pinHash ? 'مفعّل · ٤ خانات' : 'اختياري'}</span>
            </span>
            <Icon name="chevron" size={16} style={{ color: 'var(--ink-3)' }} />
          </button>
          {settings.pinHash ? (
            <button
              className="list-row"
              onClick={async () => {
                await updateSettings({ pinHash: null, pinSalt: null });
                showToast('اتشال قفل التطبيق');
              }}
            >
              <span className="list-icon tone-danger"><Icon name="close" size={18} /></span>
              <span className="list-row-main">
                <span className="list-row-title">شيل القفل</span>
                <span className="list-row-sub">التطبيق هيفتح على طول</span>
              </span>
            </button>
          ) : null}
        </div>

        <div className="section-head"><span className="section-title">النسخ الاحتياطي</span></div>
        <div className="list">
          <button className="list-row" onClick={() => void exportJson()}>
            <span className="list-icon"><Icon name="download" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">تصدير نسخة كاملة (JSON)</span>
              <span className="list-row-sub">{lastBackup ? `آخر نسخة ${lastBackup.toLocaleDateString('ar-EG')}` : 'ملف واحد فيه كل حاجة'}</span>
            </span>
          </button>
          <button className="list-row" onClick={exportCsv}>
            <span className="list-icon"><Icon name="receipt" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">تصدير CSV (إكسل)</span>
              <span className="list-row-sub">الأوردرات والمصاريف في ملفين</span>
            </span>
          </button>
          <button className="list-row" onClick={() => fileRef.current?.click()}>
            <span className="list-icon"><Icon name="upload" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">استيراد نسخة</span>
              <span className="list-row-sub">بيستبدل البيانات الحالية</span>
            </span>
          </button>
          <div className="list-row">
            <span className="list-icon"><Icon name="bell" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title">فكّرني كل</span>
              <span className="list-row-sub">بينبهك لو عدّت المدة من غير نسخة</span>
            </span>
            <select
              className="select"
              style={{ width: 'auto', minHeight: 40 }}
              value={String(settings.backupReminderDays)}
              onChange={(e) => void updateSettings({ backupReminderDays: Number(e.target.value) })}
              aria-label="مدة التذكير بالنسخة"
            >
              <option value="7">أسبوع</option>
              <option value="14">أسبوعين</option>
              <option value="30">شهر</option>
            </select>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const text = await file.text();
            const parsed = parseBackup(text);
            if (!parsed.ok) {
              showToast(parsed.error ?? 'الملف مش صالح');
            } else {
              setImportPreview({ counts: parsed.counts ?? {}, raw: text, v1: parsed.v1Report });
            }
            event.target.value = '';
          }}
        />

        <div className="section-head"><span className="section-title">البيانات</span></div>
        <div className="list">
          <button className="list-row" onClick={() => setWipeOpen(true)}>
            <span className="list-icon tone-danger"><Icon name="trash" size={18} /></span>
            <span className="list-row-main">
              <span className="list-row-title tone-danger">امسح كل البيانات</span>
              <span className="list-row-sub">مفيش رجوع بعد التأكيد</span>
            </span>
          </button>
        </div>

        <div className="card card-flat">
          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <Icon name="lock" size={18} style={{ color: 'var(--brand)' }} />
            <strong>خصوصيتك</strong>
          </div>
          <p className="tiny muted" style={{ lineHeight: 1.8 }}>
            كل بياناتك محفوظة على جهازك في مساحة التطبيق بس. مفيش حساب، مفيش سيرفر، مفيش تتبع، ومفيش أي حاجة بتطلع من موبايلك.
            لو مسحت التطبيق من غير نسخة احتياطية، البيانات بتضيع. عشان كده اعمل نسخة كل فترة.
          </p>
        </div>

        <p className="tiny muted" style={{ textAlign: 'center' }}>
          دفترك · نسخة 2.0 · عربي مصري
        </p>
      </div>

      <Sheet
        open={pinOpen}
        title={settings.pinHash ? 'تغيير الرقم السري' : 'اقفل التطبيق'}
        onClose={() => setPinOpen(false)}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setPinOpen(false)}>إلغاء</button>
            <button className="btn btn-primary" onClick={() => void savePin()} disabled={pinValue.length !== 4}>كمل</button>
          </>
        }
      >
        <p className="tiny muted">
          {pinStep === 'current' ? 'اكتب رقمك الحالي' : pinStep === 'new' ? 'اختار ٤ أرقام' : 'اكتبهم تاني للتأكيد'}
        </p>
        <input
          className="input input-amount"
          inputMode="numeric"
          type="password"
          maxLength={4}
          value={pinValue}
          onChange={(e) => setPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
          autoFocus
        />
        {pinError ? <p className="field-error">{pinError}</p> : null}
        <p className="tiny muted">القفل ده بيمنع اللي بيمسك موبايلك يشوف أرقامك. مش تشفير للبيانات.</p>
      </Sheet>

      <Confirm
        open={wipeOpen}
        title="تمسح كل البيانات؟"
        text="كل الأوردرات والمصاريف والملفات هتتشال من الجهاز. اعمل نسخة احتياطية الأول لو محتاجها."
        confirmLabel="امسح"
        onCancel={() => setWipeOpen(false)}
        onConfirm={() => {
          setWipeOpen(false);
          setWipeConfirm(true);
        }}
      />

      <Confirm
        open={wipeConfirm}
        title="متأكد؟ مفيش رجوع"
        text="آخر تأكيد: البيانات هتتمسح خالص من الموبايل."
        confirmLabel="أيوه امسح"
        onCancel={() => setWipeConfirm(false)}
        onConfirm={async () => {
          await wipeEverything();
          setWipeConfirm(false);
          await refresh();
          showToast('اتمسحت كل البيانات');
        }}
      />

      <Confirm
        open={Boolean(importPreview)}
        title="ترجع النسخة دي؟"
        text={importPreview ? importSummary(importPreview) : ''}
        confirmLabel="ارجع النسخة"
        tone="brand"
        onCancel={() => setImportPreview(null)}
        onConfirm={() => void applyImport()}
      />

    </>
  );
}
