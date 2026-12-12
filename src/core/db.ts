import Dexie, { type Table } from 'dexie';
import type {
  Deduction, Expense, Maintenance, Profile, RecurringExpense, Settings, Settlement, Shift, Txn, Vehicle,
} from './types';

/**
 * كل البيانات محلية على الجهاز في IndexedDB.
 * مفيش سيرفر ولا حساب ولا تتبع.
 *
 * ترقية الـ schema: زوّد رقم النسخة وضيف upgrade() جديد،
 * من غير ما تلمس النسخ القديمة.
 */
export class DafterakDB extends Dexie {
  profiles!: Table<Profile, string>;
  txns!: Table<Txn, string>;
  expenses!: Table<Expense, string>;
  recurring!: Table<RecurringExpense, string>;
  deductions!: Table<Deduction, string>;
  settlements!: Table<Settlement, string>;
  shifts!: Table<Shift, string>;
  vehicles!: Table<Vehicle, string>;
  maintenance!: Table<Maintenance, string>;
  settings!: Table<Settings, string>;

  constructor(name = 'dafterak') {
    super(name);
    this.version(1).stores({
      profiles: 'id, active, createdAt',
      txns: 'id, day, profileId, ts, [profileId+day]',
      expenses: 'id, day, profileId, type, [profileId+day]',
      recurring: 'id, active, profileId',
      deductions: 'id, day, profileId',
      settlements: 'id, day, profileId, kind, receivedAt',
      shifts: 'id, profileId, startAt',
      vehicles: 'id, profileId',
      maintenance: 'id, vehicleId, profileId',
      settings: 'id',
    });
  }
}

export const db = new DafterakDB();

export function newId(prefix = ''): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${prefix}${rnd}`;
}

export async function loadAll() {
  const [profiles, txns, expenses, recurring, deductions, settlements, shifts, vehicles, maintenance, settingsRows] =
    await Promise.all([
      db.profiles.toArray(),
      db.txns.toArray(),
      db.expenses.toArray(),
      db.recurring.toArray(),
      db.deductions.toArray(),
      db.settlements.toArray(),
      db.shifts.toArray(),
      db.vehicles.toArray(),
      db.maintenance.toArray(),
      db.settings.toArray(),
    ]);
  return { profiles, txns, expenses, recurring, deductions, settlements, shifts, vehicles, maintenance, settingsRows };
}

export async function ensureSettings(defaults: Settings): Promise<Settings> {
  const existing = await db.settings.get('app');
  if (existing) return existing;
  await db.settings.put(defaults);
  return defaults;
}
