import type { Expense, Profile, Txn, TxnRuleSnapshot } from '../core/types';

export const rule = (over: Partial<TxnRuleSnapshot> = {}): TxnRuleSnapshot => ({
  model: 'company_cash',
  mode: 'fixed',
  fixedFee: 500,
  rateBp: 0,
  ...over,
});

export function txn(over: Partial<Txn> = {}): Txn {
  return {
    id: 't1',
    profileId: 'p1',
    ts: new Date(2026, 11, 13, 12, 0, 0).getTime(),
    day: '2026-12-13',
    gross: 10000,
    payment: 'cash',
    tip: 0,
    waiting: 0,
    bonus: 0,
    roadFee: 0,
    companyDiscount: 0,
    distanceKm: null,
    minutes: null,
    note: '',
    shiftId: null,
    rule: rule(),
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...over,
  };
}

export function expense(over: Partial<Expense> = {}): Expense {
  return {
    id: 'e1',
    profileId: null,
    type: 'fuel',
    amount: 10000,
    ts: 0,
    day: '2026-12-13',
    note: '',
    liters: null,
    odometerKm: null,
    receipt: null,
    recurringId: null,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...over,
  };
}

export function profile(over: Partial<Profile> = {}): Profile {
  return {
    id: 'p1',
    name: 'طلبات',
    platform: 'طلبات',
    vehicle: 'motorcycle',
    model: 'company_cash',
    color: '#000',
    active: true,
    createdAt: 0,
    updatedAt: 0,
    rules: {
      cashModel: 'custody',
      mode: 'fixed',
      fixedFee: 500,
      rateBp: 0,
      cashCeiling: 0,
      dailyGoal: 0,
      settlementDay: 0,
      fields: { tips: true, waiting: false, bonus: true, roadFee: false, companyDiscount: false },
    },
    ...over,
  };
}
