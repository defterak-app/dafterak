import { dayKeyOf, todayKey } from './dates';
import { db, newId } from './db';
import { snapshotRule } from './income';
import type {
  Deduction, Expense, ExpenseType, IncomeModel, Maintenance, MaintenanceKind, PaymentKind, Piasters,
  Profile, ProfileRules, RecurringExpense, Settlement, SettlementKind, Shift, Txn, Vehicle, VehicleKind,
} from './types';

const now = () => Date.now();

export interface TxnDraft {
  profileId: string;
  gross: Piasters;
  payment: PaymentKind;
  tip?: Piasters;
  waiting?: Piasters;
  bonus?: Piasters;
  roadFee?: Piasters;
  companyDiscount?: Piasters;
  distanceKm?: number | null;
  minutes?: number | null;
  note?: string;
  ts?: number;
  shiftId?: string | null;
}

export async function createProfile(input: {
  name: string;
  platform: string;
  vehicle: VehicleKind;
  model: IncomeModel;
  color: string;
  rules: ProfileRules;
}): Promise<Profile> {
  const ts = now();
  const profile: Profile = {
    id: newId('p_'),
    name: input.name.trim() || input.platform.trim() || 'ملف شغل',
    platform: input.platform.trim() || 'شغل حر',
    vehicle: input.vehicle,
    model: input.model,
    color: input.color,
    rules: input.rules,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  };
  await db.profiles.put(profile);
  if (input.vehicle !== 'walk') {
    const vehicle: Vehicle = {
      id: newId('v_'),
      profileId: profile.id,
      kind: input.vehicle,
      name: input.vehicle === 'car' ? 'العربية' : input.vehicle === 'motorcycle' ? 'الموتوسيكل' : 'العجلة',
      odometerKm: 0,
      createdAt: ts,
      updatedAt: ts,
    };
    await db.vehicles.put(vehicle);
  }
  return profile;
}

export async function updateProfile(id: string, patch: Partial<Omit<Profile, 'id' | 'createdAt'>>): Promise<void> {
  const existing = await db.profiles.get(id);
  if (!existing) return;
  await db.profiles.put({ ...existing, ...patch, id, updatedAt: now() });
}

export async function archiveProfile(id: string): Promise<void> {
  const existing = await db.profiles.get(id);
  if (!existing) return;
  await db.profiles.put({ ...existing, active: false, updatedAt: now() });
}

export async function restoreProfile(id: string): Promise<void> {
  const existing = await db.profiles.get(id);
  if (!existing) return;
  await db.profiles.put({ ...existing, active: true, updatedAt: now() });
}

export async function addTxn(profile: Profile, draft: TxnDraft): Promise<Txn> {
  const ts = draft.ts ?? now();
  const txn: Txn = {
    id: newId('t_'),
    profileId: draft.profileId,
    ts,
    day: dayKeyOf(ts),
    gross: Math.max(0, Math.round(draft.gross)),
    payment: draft.payment,
    tip: Math.max(0, Math.round(draft.tip ?? 0)),
    waiting: Math.max(0, Math.round(draft.waiting ?? 0)),
    bonus: Math.max(0, Math.round(draft.bonus ?? 0)),
    roadFee: Math.max(0, Math.round(draft.roadFee ?? 0)),
    companyDiscount: Math.max(0, Math.round(draft.companyDiscount ?? 0)),
    distanceKm: draft.distanceKm ?? null,
    minutes: draft.minutes ?? null,
    note: (draft.note ?? '').slice(0, 280),
    shiftId: draft.shiftId ?? null,
    rule: snapshotRule(profile),
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  await db.txns.put(txn);
  return txn;
}

export async function updateTxn(id: string, patch: Partial<Txn>): Promise<void> {
  const existing = await db.txns.get(id);
  if (!existing) return;
  const ts = patch.ts ?? existing.ts;
  await db.txns.put({ ...existing, ...patch, id, ts, day: dayKeyOf(ts), updatedAt: now() });
}

export async function softDeleteTxn(id: string): Promise<void> {
  const existing = await db.txns.get(id);
  if (!existing) return;
  await db.txns.put({ ...existing, deletedAt: now(), updatedAt: now() });
}

export async function restoreTxn(id: string): Promise<void> {
  const existing = await db.txns.get(id);
  if (!existing) return;
  await db.txns.put({ ...existing, deletedAt: null, updatedAt: now() });
}

export async function hardDeleteTxn(id: string): Promise<void> {
  await db.txns.delete(id);
}

export interface ExpenseDraft {
  profileId: string | null;
  type: ExpenseType;
  amount: Piasters;
  note?: string;
  liters?: number | null;
  odometerKm?: number | null;
  receipt?: string | null;
  ts?: number;
}

export async function addExpense(draft: ExpenseDraft): Promise<Expense> {
  const ts = draft.ts ?? now();
  const expense: Expense = {
    id: newId('e_'),
    profileId: draft.profileId,
    type: draft.type,
    amount: Math.max(0, Math.round(draft.amount)),
    ts,
    day: dayKeyOf(ts),
    note: (draft.note ?? '').slice(0, 280),
    liters: draft.liters ?? null,
    odometerKm: draft.odometerKm ?? null,
    receipt: draft.receipt ?? null,
    recurringId: null,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  await db.expenses.put(expense);
  if (draft.odometerKm != null && draft.profileId) {
    const vehicle = await db.vehicles.where('profileId').equals(draft.profileId).first();
    if (vehicle && draft.odometerKm > vehicle.odometerKm) {
      await db.vehicles.put({ ...vehicle, odometerKm: draft.odometerKm, updatedAt: now() });
    }
  }
  return expense;
}

export async function updateExpense(id: string, patch: Partial<Expense>): Promise<void> {
  const existing = await db.expenses.get(id);
  if (!existing) return;
  const ts = patch.ts ?? existing.ts;
  await db.expenses.put({ ...existing, ...patch, id, ts, day: dayKeyOf(ts), updatedAt: now() });
}

export async function softDeleteExpense(id: string): Promise<void> {
  const existing = await db.expenses.get(id);
  if (!existing) return;
  await db.expenses.put({ ...existing, deletedAt: now(), updatedAt: now() });
}

export async function restoreExpense(id: string): Promise<void> {
  const existing = await db.expenses.get(id);
  if (!existing) return;
  await db.expenses.put({ ...existing, deletedAt: null, updatedAt: now() });
}

export async function addRecurring(input: {
  profileId: string | null;
  type: ExpenseType;
  amount: Piasters;
  dayOfMonth: number;
  note?: string;
  startDay: string;
  endDay?: string | null;
}): Promise<RecurringExpense> {
  const ts = now();
  const rec: RecurringExpense = {
    id: newId('r_'),
    profileId: input.profileId,
    type: input.type,
    amount: Math.max(0, Math.round(input.amount)),
    dayOfMonth: Math.min(28, Math.max(1, input.dayOfMonth)),
    startDay: input.startDay,
    endDay: input.endDay ?? null,
    note: (input.note ?? '').slice(0, 280),
    active: true,
    createdAt: ts,
    updatedAt: ts,
  };
  await db.recurring.put(rec);
  return rec;
}

export async function deleteRecurring(id: string): Promise<void> {
  await db.recurring.delete(id);
}

export async function addDeduction(input: {
  profileId: string;
  amount: Piasters;
  reason: string;
  proof?: string | null;
  ts?: number;
}): Promise<Deduction> {
  const ts = input.ts ?? now();
  const deduction: Deduction = {
    id: newId('d_'),
    profileId: input.profileId,
    amount: Math.max(0, Math.round(input.amount)),
    reason: (input.reason ?? '').slice(0, 140),
    day: dayKeyOf(ts),
    ts,
    proof: input.proof ?? null,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  await db.deductions.put(deduction);
  return deduction;
}

export async function softDeleteDeduction(id: string): Promise<void> {
  const existing = await db.deductions.get(id);
  if (!existing) return;
  await db.deductions.put({ ...existing, deletedAt: now(), updatedAt: now() });
}

export async function restoreDeduction(id: string): Promise<void> {
  const existing = await db.deductions.get(id);
  if (!existing) return;
  await db.deductions.put({ ...existing, deletedAt: null, updatedAt: now() });
}

export async function addSettlement(input: {
  profileId: string;
  kind: SettlementKind;
  amount: Piasters;
  expectedDay?: string | null;
  note?: string;
  ts?: number;
  method?: string;
  minimum?: Piasters;
}): Promise<Settlement> {
  const ts = input.ts ?? now();
  const settlement: Settlement = {
    id: newId('s_'),
    profileId: input.profileId,
    kind: input.kind,
    amount: Math.max(0, Math.round(input.amount)),
    day: dayKeyOf(ts),
    ts,
    expectedDay: input.expectedDay ?? null,
    // التسليم والحافز والشحن بيسجلوا إنهم حصلوا فعلًا؛ المستحقات لأ.
    receivedAt: input.kind === 'handover' || input.kind === 'rebate' || input.kind === 'wallet_topup' ? ts : null,
    method: input.method,
    minimum: input.minimum,
    note: (input.note ?? '').slice(0, 200),
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  await db.settlements.put(settlement);
  return settlement;
}

export async function markSettlementReceived(id: string, receivedAt = now()): Promise<void> {
  const existing = await db.settlements.get(id);
  if (!existing) return;
  await db.settlements.put({ ...existing, receivedAt, updatedAt: now() });
}

export async function softDeleteSettlement(id: string): Promise<void> {
  const existing = await db.settlements.get(id);
  if (!existing) return;
  await db.settlements.put({ ...existing, deletedAt: now(), updatedAt: now() });
}

export async function restoreSettlement(id: string): Promise<void> {
  const existing = await db.settlements.get(id);
  if (!existing) return;
  await db.settlements.put({ ...existing, deletedAt: null, updatedAt: now() });
}

export async function startShift(profileId: string, at = now()): Promise<Shift> {
  const open = await db.shifts.where('profileId').equals(profileId).toArray();
  const alreadyOpen = open.find((s) => s.endAt == null && !s.deletedAt);
  if (alreadyOpen) return alreadyOpen;
  const shift: Shift = {
    id: newId('sh_'),
    profileId,
    startAt: at,
    endAt: null,
    note: '',
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };
  await db.shifts.put(shift);
  return shift;
}

export async function endShift(id: string, at = now()): Promise<void> {
  const existing = await db.shifts.get(id);
  if (!existing) return;
  await db.shifts.put({ ...existing, endAt: Math.max(at, existing.startAt), updatedAt: now() });
}

export async function addManualShift(input: { profileId: string; startAt: number; endAt: number; note?: string }): Promise<Shift> {
  const ts = now();
  const shift: Shift = {
    id: newId('sh_'),
    profileId: input.profileId,
    startAt: input.startAt,
    endAt: input.endAt,
    note: (input.note ?? '').slice(0, 140),
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  await db.shifts.put(shift);
  return shift;
}

export async function softDeleteShift(id: string): Promise<void> {
  const existing = await db.shifts.get(id);
  if (!existing) return;
  await db.shifts.put({ ...existing, deletedAt: now(), updatedAt: now() });
}

export async function restoreShift(id: string): Promise<void> {
  const existing = await db.shifts.get(id);
  if (!existing) return;
  await db.shifts.put({ ...existing, deletedAt: null, updatedAt: now() });
}

export async function ensureVehicle(profile: Profile): Promise<Vehicle> {
  const existing = await db.vehicles.where('profileId').equals(profile.id).first();
  if (existing) return existing;
  const ts = now();
  const vehicle: Vehicle = {
    id: newId('v_'),
    profileId: profile.id,
    kind: profile.vehicle,
    name: profile.vehicle === 'car' ? 'العربية' : profile.vehicle === 'motorcycle' ? 'الموتوسيكل' : profile.vehicle === 'bike' ? 'العجلة' : 'الشغل',
    odometerKm: 0,
    createdAt: ts,
    updatedAt: ts,
  };
  await db.vehicles.put(vehicle);
  return vehicle;
}

export async function setOdometer(vehicleId: string, km: number): Promise<void> {
  const existing = await db.vehicles.get(vehicleId);
  if (!existing) return;
  await db.vehicles.put({ ...existing, odometerKm: Math.max(0, Math.round(km)), updatedAt: now() });
}

export async function addMaintenance(input: {
  vehicleId: string;
  profileId: string;
  kind: MaintenanceKind;
  dueKm?: number | null;
  dueDay?: string | null;
  note?: string;
}): Promise<Maintenance> {
  const ts = now();
  const row: Maintenance = {
    id: newId('m_'),
    vehicleId: input.vehicleId,
    profileId: input.profileId,
    kind: input.kind,
    dueKm: input.dueKm ?? null,
    dueDay: input.dueDay ?? null,
    lastDoneKm: null,
    lastDoneDay: null,
    note: (input.note ?? '').slice(0, 200),
    active: true,
    createdAt: ts,
    updatedAt: ts,
  };
  await db.maintenance.put(row);
  return row;
}

export async function completeMaintenance(id: string, atKm: number | null, day = todayKey()): Promise<void> {
  const existing = await db.maintenance.get(id);
  if (!existing) return;
  await db.maintenance.put({
    ...existing,
    lastDoneKm: atKm ?? existing.lastDoneKm,
    lastDoneDay: day,
    active: false,
    updatedAt: now(),
  });
}

export async function deleteMaintenance(id: string): Promise<void> {
  await db.maintenance.delete(id);
}

export async function closeDay(day: string, closedDays: string[], lastClosedDay: string | null): Promise<string[]> {
  const set = new Set(closedDays);
  set.add(day);
  const list = Array.from(set).sort();
  await db.settings.update('app', { closedDays: list, lastClosedDay: lastClosedDay && lastClosedDay > day ? lastClosedDay : day });
  return list;
}

export async function reopenDay(day: string, closedDays: string[], lastClosedDay: string | null): Promise<string[]> {
  const list = closedDays.filter((d) => d !== day).sort();
  const newLast = lastClosedDay === day ? (list.length ? list[list.length - 1] : null) : lastClosedDay;
  await db.settings.update('app', { closedDays: list, lastClosedDay: newLast });
  return list;
}

export async function wipeEverything(): Promise<void> {
  await db.transaction(
    'rw',
    [db.profiles, db.txns, db.expenses, db.recurring, db.deductions, db.settlements, db.shifts, db.vehicles, db.maintenance, db.settings],
    async () => {
      await Promise.all([
        db.profiles.clear(), db.txns.clear(), db.expenses.clear(), db.recurring.clear(),
        db.deductions.clear(), db.settlements.clear(), db.shifts.clear(), db.vehicles.clear(),
        db.maintenance.clear(), db.settings.clear(),
      ]);
    },
  );
}
