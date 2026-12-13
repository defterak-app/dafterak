import { dayKeyOf } from './dates';
import { defaultSettings } from './presets';
import type {
  BackupData,
} from './backup';
import type {
  Deduction, Expense, PaymentKind, Profile, Settlement, Txn, Vehicle, VehicleKind,
} from './types';

/**
 * استيراد نسخة النسخة القديمة (v1 / benzinek.pages.dev).
 *
 * v1 كان بيحفظ: { v, settings, day, events, last }، والمبالغ بالجنيه (أرقام عشرية).
 * v2 بيحفظ ملفات شغل وأوردرات ومصاريف بالقروش. التحويل هنا بيحافظ على الرقمين
 * اللي بيخصّوا السواق: الكاش اللي في إيده، وحقّه اللي لسه عند الشركة.
 */

export interface V1Event {
  id?: string;
  type: string;
  at: string;
  pay?: string;
  collected?: number;
  earn?: number;
  tip?: number;
  km?: number | null;
  amount?: number;
  reason?: string;
  from?: string;
  otherCost?: number;
}

export interface V1Backup {
  v?: number;
  settings?: {
    walletCap?: number | null;
    payday?: number;
    kmPerL?: number;
    fuelPrice?: number | null;
    vehicle?: string;
  };
  day?: { id?: string; startedAt?: string } | null;
  events?: V1Event[];
  last?: { pay?: string; earn?: number | null };
}

export interface V1Report {
  orders: number;
  deductions: number;
  cashDeductions: number;
  handovers: number;
  payouts: number;
  dayEnds: number;
  dropped: string[];
  notes: string[];
}

const V1_VEHICLES: Record<string, VehicleKind> = {
  moto: 'motorcycle',
  car: 'car',
  tuk: 'motorcycle',
};

function piasters(value: number | undefined | null): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100);
}

export function isV1Backup(raw: unknown): raw is V1Backup {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as V1Backup & { app?: string };
  if (candidate.app === 'dafterak') return false;
  if (!Array.isArray(candidate.events)) return false;
  return candidate.events.every((event) => event && typeof event === 'object' && typeof event.type === 'string' && typeof event.at === 'string');
}

export function convertV1Backup(raw: V1Backup, now = Date.now()): { data: BackupData; report: V1Report } {
  const events = raw.events ?? [];
  const report: V1Report = {
    orders: 0,
    deductions: 0,
    cashDeductions: 0,
    handovers: 0,
    payouts: 0,
    dayEnds: 0,
    dropped: [],
    notes: [],
  };

  const profileId = 'p_v1';
  const vehicle = V1_VEHICLES[String(raw.settings?.vehicle ?? 'moto')] ?? 'motorcycle';
  const lastOrder = [...events].reverse().find((event) => event.type === 'order');
  const defaultFee = piasters(lastOrder?.earn ?? 0);

  const profile: Profile = {
    id: profileId,
    name: 'دفتر قديم',
    platform: 'دفتر قديم',
    vehicle,
    model: 'company_cash',
    color: '#7C5CFF',
    rules: {
      cashModel: 'custody',
      mode: 'fixed',
      fixedFee: defaultFee,
      rateBp: 0,
      cashCeiling: piasters(raw.settings?.walletCap ?? 0),
      dailyGoal: 0,
      settlementDay: Number.isInteger(raw.settings?.payday) ? Number(raw.settings?.payday) : 0,
      fields: { tips: true, waiting: false, bonus: false, roadFee: false, companyDiscount: false },
    },
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  const txns: Txn[] = [];
  const expenses: Expense[] = [];
  const deductions: Deduction[] = [];
  const settlements: Settlement[] = [];

  for (const event of events) {
    const ts = Date.parse(event.at);
    if (!Number.isFinite(ts)) continue;
    const day = dayKeyOf(ts);

    if (event.type === 'order') {
      const isCash = event.pay !== 'card';
      const earn = piasters(event.earn);
      const tip = piasters(event.tip);
      const collected = piasters(event.collected);
      // كاش: الكاش اللي دخل إيدي هو اللي اتحصّل بالظبط (زي v1)، وحقي (كسب + بقشيش)
      // هو اللي بيفضل معايا من الأوردر، والباقي كاش الشركة.
      // كارت: مفيش كاش، وحقي وحق البقشيش مستحق على الشركة، فبنستخدم قاعدة مباشرة.
      const mine = earn + tip;
      const gross = isCash ? collected : mine;
      const rule = isCash
        ? { model: 'company_cash' as const, mode: 'fixed' as const, fixedFee: mine, rateBp: 0 }
        : { model: 'direct' as const, mode: 'fixed' as const, fixedFee: 0, rateBp: 0 };

      txns.push({
        id: `t_v1_${event.id ?? txns.length}`,
        profileId,
        ts,
        day,
        gross,
        payment: (isCash ? 'cash' : 'card') as PaymentKind,
        // v1 كان بيحسب البقشيش جوه حقي، فمش بنحطه لوحده هنا عشان الكاش ما يتضاعفش
        tip: 0,
        waiting: 0,
        bonus: 0,
        roadFee: 0,
        companyDiscount: 0,
        distanceKm: event.km ?? null,
        minutes: null,
        note: '',
        shiftId: null,
        rule,
        createdAt: ts,
        updatedAt: ts,
        deletedAt: null,
      });
      report.orders += 1;
      continue;
    }

    if (event.type === 'deduction') {
      const amount = piasters(event.amount);
      deductions.push({
        id: `d_v1_${event.id ?? deductions.length}`,
        profileId,
        amount,
        reason: String(event.reason ?? 'خصم').slice(0, 140),
        day,
        ts,
        proof: null,
        createdAt: ts,
        updatedAt: ts,
        deletedAt: null,
      });
      report.deductions += 1;
      if (event.from === 'cash' && amount > 0) {
        // في v1 الخصم من الكاش كان بيقلل الكاش اللي في إيده، فبنمثله كتسليم.
        settlements.push({
          id: `s_v1c_${event.id ?? settlements.length}`,
          profileId,
          kind: 'handover',
          amount,
          day,
          ts,
          expectedDay: null,
          receivedAt: ts,
          note: 'خصم اتاخد من الكاش (من النسخة القديمة)',
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        });
        report.cashDeductions += 1;
      }
      continue;
    }

    if (event.type === 'handover') {
      settlements.push({
        id: `s_v1_${event.id ?? settlements.length}`,
        profileId,
        kind: 'handover',
        amount: piasters(event.amount),
        day,
        ts,
        expectedDay: null,
        receivedAt: ts,
        note: 'من النسخة القديمة',
        createdAt: ts,
        updatedAt: ts,
        deletedAt: null,
      });
      report.handovers += 1;
      continue;
    }

    if (event.type === 'payout') {
      settlements.push({
        id: `s_v1p_${event.id ?? settlements.length}`,
        profileId,
        kind: 'receivable',
        amount: piasters(event.amount),
        day,
        ts,
        expectedDay: null,
        receivedAt: ts,
        note: 'استلمت حقي (من النسخة القديمة)',
        createdAt: ts,
        updatedAt: ts,
        deletedAt: null,
      });
      report.payouts += 1;
      continue;
    }

    if (event.type === 'dayend') {
      const amount = piasters(event.otherCost);
      if (amount > 0) {
        expenses.push({
          id: `e_v1_${event.id ?? expenses.length}`,
          profileId,
          type: 'other',
          amount,
          ts,
          day,
          note: 'مصاريف يوم (من النسخة القديمة)',
          liters: null,
          odometerKm: null,
          receipt: null,
          recurringId: null,
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        });
      }
      report.dayEnds += 1;
      continue;
    }
  }

  if (raw.settings?.kmPerL || raw.settings?.fuelPrice) {
    report.dropped.push('كيلو في اللتر وسعر اللتر (v2 بيحسب البنزين من المصاريف واللترات)');
  }
  if (raw.day) report.dropped.push('حالة اليوم المفتوح');
  if (raw.last) report.dropped.push('آخر طريقة دفع وآخر مبلغ (اختصارات إدخال)');
  if (report.dayEnds > 0) report.dropped.push('مسافة آخر اليوم (v2 بياخد المسافة من الأوردرات)');

  report.notes.push('v1 كان بيحسب كل الكاش اللي معاك «كاش شركة». v2 بيفصل كاش الشركة عن نصيبك، فكاش الشركة هيقل بمقدار نصيبك اللي هيظهر في «اللي بتاعي» — الإجمالي اللي في إيدك زي ما هو.');
  report.notes.push('حقك من الأوردرات (كسب + بقشيش) زي ما هو، والخصم اللي كان بيتاخد من حقك بيتحسب على الربح.');

  const vehicles: Vehicle[] = vehicle === 'walk'
    ? []
    : [{
      id: 'v_v1',
      profileId,
      kind: vehicle,
      name: vehicle === 'car' ? 'العربية' : vehicle === 'bike' ? 'العجلة' : 'الموتوسيكل',
      odometerKm: 0,
      createdAt: now,
      updatedAt: now,
    }];

  const settings = {
    ...defaultSettings(),
    onboarded: true,
    activeProfileId: profileId,
  };

  return {
    data: {
      profiles: [profile],
      txns,
      expenses,
      recurring: [],
      deductions,
      settlements,
      shifts: [],
      vehicles,
      maintenance: [],
      settings: [settings],
    },
    report,
  };
}
