import { useSyncExternalStore } from 'react';
import { ensureSettings, loadAll, db } from './core/db';
import { cashModelForPlatform, defaultSettings, vehiclesForPlatform } from './core/presets';
import { updateProfile } from './core/repo';
import type {
  Deduction, Expense, Maintenance, Profile, RecurringExpense, Settings, Settlement, Shift, Txn, Vehicle,
} from './core/types';

export interface ToastState {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface AppSnapshot {
  ready: boolean;
  profiles: Profile[];
  txns: Txn[];
  expenses: Expense[];
  recurring: RecurringExpense[];
  deductions: Deduction[];
  settlements: Settlement[];
  shifts: Shift[];
  vehicles: Vehicle[];
  maintenance: Maintenance[];
  settings: Settings;
  toast: ToastState | null;
  locked: boolean;
}

let snapshot: AppSnapshot = {
  ready: false,
  profiles: [],
  txns: [],
  expenses: [],
  recurring: [],
  deductions: [],
  settlements: [],
  shifts: [],
  vehicles: [],
  maintenance: [],
  settings: defaultSettings(),
  toast: null,
  locked: false,
};

const listeners = new Set<() => void>();

/** القفل بيفتح مرة واحدة في الجلسة، وأي تحميل جديد بيطلب الرقم تاني. */
let sessionUnlocked = false;

function emit() {
  for (const listener of listeners) listener();
}

function set(patch: Partial<AppSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  emit();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot() {
  return snapshot;
}

export function useApp(): AppSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

let toastTimer: number | undefined;

export function showToast(text: string, actionLabel?: string, onAction?: () => void) {
  const toast: ToastState = { id: Date.now() + Math.random(), text, actionLabel, onAction };
  set({ toast });
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => set({ toast: null }), 6000);
}

export function dismissToast() {
  if (toastTimer) window.clearTimeout(toastTimer);
  set({ toast: null });
}

export async function refresh() {
  const data = await loadAll();
  const settings = data.settingsRows[0] ?? (await ensureSettings(defaultSettings()));
  set({
    ready: true,
    locked: settings.pinHash ? !sessionUnlocked : false,
    profiles: data.profiles.sort((a, b) => Number(b.active) - Number(a.active) || a.createdAt - b.createdAt),
    txns: data.txns,
    expenses: data.expenses,
    recurring: data.recurring,
    deductions: data.deductions,
    settlements: data.settlements,
    shifts: data.shifts,
    vehicles: data.vehicles,
    maintenance: data.maintenance,
    settings,
  });
  applyTheme(settings);
}

export async function init() {
  await refresh();
  await fixImpossibleVehicles();
  await fixCashModel();
}

/**
 * ملفات الشغل القديمة اتسجلت قبل ما نعرف إن فيه منصات الكاش فيها فلوسه هو
 * (أوبر) وفيه منصات أمانة (دليفري المطاعم). بنظبط النموذج حسب المنصة
 * من غير ما نلمس أي أرقام قديمة.
 */
async function fixCashModel() {
  let changed = false;
  for (const profile of snapshot.profiles) {
    const current = (profile.rules as { cashModel?: string }).cashModel;
    const wanted = cashModelForPlatform(profile.platform, profile.model);
    if (current === wanted) continue;
    await updateProfile(profile.id, { rules: { ...profile.rules, cashModel: wanted } });
    changed = true;
  }
  if (changed) await refresh();
}

/**
 * لو ملف شغل متسجل بمركبة مش من مركبات منصته (زي عربية على طلبات)،
 * بنصلّحها لأول مركبة مسموحة بدل ما نسيبه في تركيبة مستحيلة.
 */
async function fixImpossibleVehicles() {
  let changed = false;
  for (const profile of snapshot.profiles) {
    const allowed = vehiclesForPlatform(profile.platform);
    if (allowed.includes(profile.vehicle)) continue;
    const next = allowed[0];
    await updateProfile(profile.id, { vehicle: next });
    const vehicle = snapshot.vehicles.find((v) => v.profileId === profile.id);
    if (vehicle) await db.vehicles.put({ ...vehicle, kind: next, updatedAt: Date.now() });
    changed = true;
  }
  if (changed) await refresh();
}

export function applyTheme(settings: Settings) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const theme = settings.theme === 'auto' ? (prefersDark ? 'dark' : 'light') : settings.theme;
  root.setAttribute('data-theme', theme);
  root.style.setProperty('--font-scale', String(settings.fontScale || 1));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#070c14' : '#f2f5f9');
}

export async function updateSettings(patch: Partial<Settings>) {
  await db.settings.update('app', patch);
  const settings = { ...snapshot.settings, ...patch };
  set({ settings });
  applyTheme(settings);
}

export function lockApp() {
  sessionUnlocked = false;
  set({ locked: true });
}

export function unlockApp() {
  sessionUnlocked = true;
  set({ locked: false });
}

/* ---------- مختارات مشتقة ---------- */

export function activeProfiles(state: AppSnapshot): Profile[] {
  return state.profiles.filter((p) => p.active);
}

export function selectedProfile(state: AppSnapshot): Profile | null {
  const id = state.settings.activeProfileId;
  if (!id) return null;
  return state.profiles.find((p) => p.id === id) ?? null;
}

export function profileById(state: AppSnapshot, id: string | null): Profile | null {
  if (!id) return null;
  return state.profiles.find((p) => p.id === id) ?? null;
}

export function scopedRows(state: AppSnapshot, profileId: string | null) {
  const match = (rowProfileId: string | null) => !profileId || rowProfileId === profileId || rowProfileId === null;
  return {
    txns: profileId ? state.txns.filter((t) => t.profileId === profileId) : state.txns,
    expenses: state.expenses.filter((e) => match(e.profileId)),
    recurring: state.recurring.filter((r) => match(r.profileId)),
    deductions: profileId ? state.deductions.filter((d) => d.profileId === profileId) : state.deductions,
    settlements: profileId ? state.settlements.filter((s) => s.profileId === profileId) : state.settlements,
  };
}
