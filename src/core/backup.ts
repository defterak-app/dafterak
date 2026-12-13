import { convertV1Backup, isV1Backup, type V1Report } from './importV1';
import type {
  Deduction, Expense, Maintenance, Profile, RecurringExpense, Settings, Settlement, Shift, Txn, Vehicle,
} from './types';

export const BACKUP_APP = 'dafterak';
export const BACKUP_VERSION = 1;

export interface BackupData {
  profiles: Profile[];
  txns: Txn[];
  expenses: Expense[];
  recurring: RecurringExpense[];
  deductions: Deduction[];
  settlements: Settlement[];
  shifts: Shift[];
  vehicles: Vehicle[];
  maintenance: Maintenance[];
  settings: Settings[];
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: BackupData;
}

export function buildBackup(data: BackupData, now = Date.now()): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    data,
  };
}

export function backupFileName(now = Date.now()): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `dafterak-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
}

export interface ParseResult {
  ok: boolean;
  error?: string;
  backup?: BackupFile;
  counts?: Record<string, number>;
  /** لو الملف كان نسخة النسخة القديمة (v1) واتحوّل. */
  v1Report?: V1Report;
}

/** تحقق من ملف نسخة احتياطية قبل ما نلمس أي بيانات. */
export function parseBackup(text: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'الملف مش JSON صالح. جرّب ملف تاني.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'الملف فاضي أو مش نسخة احتياطية.' };
  }
  const candidate = parsed as Partial<BackupFile>;
  if (candidate.app !== BACKUP_APP) {
    // يمكن يكون ملف النسخة القديمة (benzinek.pages.dev) — بنحوّله بدل ما نرميه
    if (isV1Backup(parsed)) {
      const { data, report } = convertV1Backup(parsed);
      return {
        ok: true,
        backup: buildBackup(data),
        counts: {
          profiles: data.profiles.length,
          txns: data.txns.length,
          expenses: data.expenses.length,
          deductions: data.deductions.length,
          settlements: data.settlements.length,
        },
        v1Report: report,
      };
    }
    return { ok: false, error: 'الملف ده مش نسخة من دفترك.' };
  }
  if (!candidate.data || typeof candidate.data !== 'object') {
    return { ok: false, error: 'الملف ناقص البيانات.' };
  }
  const keys: (keyof BackupData)[] = [
    'profiles', 'txns', 'expenses', 'recurring', 'deductions',
    'settlements', 'shifts', 'vehicles', 'maintenance', 'settings',
  ];
  const data = candidate.data as BackupData;
  const counts: Record<string, number> = {};
  for (const key of keys) {
    const value = data[key];
    if (!Array.isArray(value)) {
      return { ok: false, error: 'الملف ناقص جزء من البيانات.' };
    }
    counts[key] = value.length;
  }
  if (!Array.isArray(data.profiles) || data.profiles.length === 0) {
    return { ok: false, error: 'النسخة مفيهاش ملفات شغل.' };
  }
  return {
    ok: true,
    backup: candidate as BackupFile,
    counts,
  };
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [header.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function txnsToCsv(txns: Txn[], profiles: Profile[]): string {
  const nameOf = new Map(profiles.map((p) => [p.id, p.name]));
  return toCsv(
    ['التاريخ', 'الوقت', 'ملف الشغل', 'المبلغ', 'طريقة الدفع', 'بقشيش', 'انتظار', 'حافز', 'رسوم طريق', 'خصم الشركة', 'المسافة كم', 'الدقايق', 'ملاحظة'],
    txns
      .filter((t) => !t.deletedAt)
      .sort((a, b) => a.ts - b.ts)
      .map((t) => {
        const d = new Date(t.ts);
        const pad = (n: number) => String(n).padStart(2, '0');
        return [
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
          `${pad(d.getHours())}:${pad(d.getMinutes())}`,
          nameOf.get(t.profileId) ?? '',
          (t.gross / 100).toFixed(2),
          t.payment === 'cash' ? 'كاش' : 'كارت',
          (t.tip / 100).toFixed(2),
          (t.waiting / 100).toFixed(2),
          (t.bonus / 100).toFixed(2),
          (t.roadFee / 100).toFixed(2),
          (t.companyDiscount / 100).toFixed(2),
          t.distanceKm ?? '',
          t.minutes ?? '',
          t.note,
        ];
      }),
  );
}

export function expensesToCsv(expenses: Expense[], profiles: Profile[], labelOf: (t: Expense['type']) => string): string {
  const nameOf = new Map(profiles.map((p) => [p.id, p.name]));
  return toCsv(
    ['التاريخ', 'النوع', 'المبلغ', 'ملف الشغل', 'لترات', 'قراءة العداد', 'ملاحظة'],
    expenses
      .filter((e) => !e.deletedAt)
      .sort((a, b) => a.ts - b.ts)
      .map((e) => [
        e.day,
        labelOf(e.type),
        (e.amount / 100).toFixed(2),
        e.profileId ? nameOf.get(e.profileId) ?? '' : 'عام',
        e.liters ?? '',
        e.odometerKm ?? '',
        e.note,
      ]),
  );
}
