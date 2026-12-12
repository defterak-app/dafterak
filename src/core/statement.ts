import { DAY_NAMES_FULL, MONTH_NAMES, formatDayShort, parseDayKey } from './dates';
import { formatMoney } from './money';
import type { DaySummary, PeriodSummary } from './types';

export interface StatementInput {
  title: string;
  subtitle: string;
  period: PeriodSummary;
  days: DaySummary[];
  numerals: 'latin' | 'arabic';
  profileName: string;
  /** المصاريف المتكررة اللي اتوزعت على أيام الفترة. */
  spreadExpenses?: number;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderStatement(input: StatementInput): Promise<string> {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* الخط مش جاهز، بنرسم بالخط الافتراضي */
    }
  }

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  const n = (value: string) => (input.numerals === 'arabic'
    ? value.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
    : value);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  // خلفية
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b1220');
  bg.addColorStop(1, '#101a29');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // عنوان
  ctx.fillStyle = '#f1f5fb';
  ctx.font = '700 62px "Plex Arabic", sans-serif';
  ctx.fillText(input.title, W - 64, 110);
  ctx.fillStyle = '#8b9bb0';
  ctx.font = '500 30px "Plex Arabic", sans-serif';
  ctx.fillText(input.subtitle, W - 64, 160);

  ctx.fillStyle = '#17a97a';
  roundedRect(ctx, W - 64 - 220, 196, 220, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#04120c';
  ctx.font = '600 26px "Plex Arabic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('دفترك', W - 64 - 110, 231);
  ctx.textAlign = 'right';

  // البطاقة الرئيسية: صافي الربح
  ctx.fillStyle = '#162233';
  roundedRect(ctx, 64, 286, W - 128, 250, 36);
  ctx.fill();

  ctx.fillStyle = '#8b9bb0';
  ctx.font = '500 30px "Plex Arabic", sans-serif';
  ctx.fillText('صافي الربح', W - 108, 350);

  const netText = n(formatMoney(input.period.net, 'latin'));
  ctx.font = '700 96px "Plex Arabic", sans-serif';
  const netWidth = ctx.measureText(netText).width;
  ctx.fillStyle = input.period.net < 0 ? '#f87171' : '#34d399';
  ctx.fillText(netText, W - 108, 452);

  ctx.fillStyle = '#8b9bb0';
  ctx.font = '500 26px "Plex Arabic", sans-serif';
  ctx.fillText('جنيه', W - 108 - netWidth - 16, 452);

  ctx.fillStyle = '#a7b6c9';
  ctx.font = '500 28px "Plex Arabic", sans-serif';
  ctx.fillText(`${n(String(input.period.orders))} أوردر · ${n(input.period.days.toString())} يوم · ${input.profileName}`, W - 108, 500);

  // شبكة أرقام
  const cells: { label: string; value: string; color: string }[] = [
    { label: 'الدخل', value: formatMoney(input.period.income, 'latin'), color: '#34d399' },
    { label: 'المصاريف', value: formatMoney(input.period.expenses, 'latin'), color: '#f1f5fb' },
    { label: 'الخصومات', value: formatMoney(input.period.deductions, 'latin'), color: '#f87171' },
    { label: 'ربح الساعة', value: input.period.perHour ? formatMoney(input.period.perHour, 'latin') : '—', color: '#f0b445' },
    { label: 'ربح الكيلو', value: input.period.perKm ? formatMoney(input.period.perKm, 'latin') : '—', color: '#f0b445' },
    {
      label: 'متوسط الأوردر',
      value: input.period.net < 0 ? '—' : formatMoney(input.period.perOrder, 'latin'),
      color: '#a7b6c9',
    },
  ];

  const gridTop = 580;
  const cellW = (W - 128 - 32) / 3;
  const cellH = 150;
  cells.forEach((cell, index) => {
    const row = Math.floor(index / 3);
    const col = index % 3;
    const x = 64 + col * (cellW + 16);
    const y = gridTop + row * (cellH + 16);
    ctx.fillStyle = '#131f2e';
    roundedRect(ctx, x, y, cellW, cellH, 24);
    ctx.fill();
    ctx.fillStyle = '#8b9bb0';
    ctx.font = '500 24px "Plex Arabic", sans-serif';
    ctx.fillText(cell.label, x + cellW - 24, y + 52);
    ctx.fillStyle = cell.color;
    ctx.font = '700 40px "Plex Arabic", sans-serif';
    ctx.fillText(n(cell.value), x + cellW - 24, y + 108);
  });

  let listTop = gridTop + 2 * (cellH + 16) + 40;

  if (input.spreadExpenses && input.spreadExpenses > 0) {
    ctx.fillStyle = '#8b9bb0';
    ctx.font = '500 26px "Plex Arabic", sans-serif';
    ctx.fillText(
      `منها ${n(formatMoney(input.spreadExpenses, 'latin'))} مصاريف متكررة (قسط أو باقة) موزّعة على أيام الشهر`,
      W - 64,
      listTop - 12,
    );
    listTop += 66;
  }

  // أحسن الأيام: بس الأيام اللي طلعت ربح فعلًا
  const activeDays = input.days.filter((d) => d.orders > 0);
  const best = [...activeDays].filter((d) => d.net > 0).sort((a, b) => b.net - a.net).slice(0, 3);

  ctx.fillStyle = '#f1f5fb';
  ctx.font = '600 34px "Plex Arabic", sans-serif';
  ctx.fillText('أحسن أيامك', W - 64, listTop);

  if (activeDays.length === 0) {
    ctx.fillStyle = '#8b9bb0';
    ctx.font = '500 28px "Plex Arabic", sans-serif';
    ctx.fillText('مفيش أيام شغل في الفترة دي', W - 64, listTop + 56);
  } else if (best.length === 0) {
    ctx.fillStyle = '#8b9bb0';
    ctx.font = '500 28px "Plex Arabic", sans-serif';
    ctx.fillText('مفيش يوم رابح في الفترة دي', W - 64, listTop + 56);
  } else {
    best.forEach((day, index) => {
      const y = listTop + 70 + index * 74;
      ctx.fillStyle = '#131f2e';
      roundedRect(ctx, 64, y - 44, W - 128, 62, 18);
      ctx.fill();
      ctx.fillStyle = '#a7b6c9';
      ctx.font = '500 28px "Plex Arabic", sans-serif';
      const d = parseDayKey(day.day);
      ctx.fillText(`${DAY_NAMES_FULL[d.getDay()]} ${n(String(d.getDate()))} ${MONTH_NAMES[d.getMonth()]}`, W - 96, y);
      ctx.fillStyle = day.net < 0 ? '#f87171' : '#34d399';
      ctx.font = '700 30px "Plex Arabic", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(n(formatMoney(day.net, 'latin')), 96, y);
      ctx.textAlign = 'right';
    });
  }

  // التذييل
  ctx.fillStyle = '#5d6c80';
  ctx.font = '500 24px "Plex Arabic", sans-serif';
  ctx.fillText('من تطبيق دفترك · الأرقام دي من اللي انت سجلته بنفسك', W - 64, H - 60);
  ctx.textAlign = 'left';
  ctx.fillText(n(new Date().toLocaleDateString('en-GB')), 64, H - 60);
  ctx.textAlign = 'right';

  return canvas.toDataURL('image/png');
}

/** تحويل data URL لـ Blob من غير fetch، عشان الـ CSP بيمنع connect-src لـ data:. */
function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  const meta = dataUrl.slice(0, comma);
  const mime = /:(.*?);/.exec(meta)?.[1] ?? 'image/png';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function shareStatement(dataUrl: string, fileName: string): Promise<'shared' | 'downloaded'> {
  const blob = dataUrlToBlob(dataUrl);
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'كشف حساب · دفترك' });
      return 'shared';
    } catch {
      /* المستخدم قفل المشاركة */
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

export function openPrintView(dataUrl: string) {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(
    `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف حساب · دفترك</title>` +
      `<style>body{margin:0;display:flex;justify-content:center;background:#fff}img{width:100%;max-width:900px}</style>` +
      `</head><body><img src="${dataUrl}" onload="window.print()"></body></html>`,
  );
  win.document.close();
}

export function statementFileName(day: string): string {
  return `dafterak-statement-${day.slice(0, 7)}.png`;
}

export function statementRangeLabel(from: string, to: string, numerals: 'latin' | 'arabic'): string {
  return `${formatDayShort(from, numerals)} — ${formatDayShort(to, numerals)}`;
}
