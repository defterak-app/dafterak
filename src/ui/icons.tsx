import type { SVGProps } from 'react';

const paths: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Zm0 15A2.5 2.5 0 0 1 6.5 18H20',
  wallet: 'M3 8.5A2.5 2.5 0 0 1 5.5 6H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 16.5v-8Zm13 5h2',
  chart: 'M4 20V10m5 10V4m5 16v-7m5 7V8',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z M19.4 13.5a7.6 7.6 0 0 0 0-3l1.7-1.3-1.9-3.3-2 .8a7.6 7.6 0 0 0-2.6-1.5L14.2 3h-3.8l-.4 2.2a7.6 7.6 0 0 0-2.6 1.5l-2-.8L3.5 9.2 5.2 10.5a7.6 7.6 0 0 0 0 3l-1.7 1.3 1.9 3.3 2-.8a7.6 7.6 0 0 0 2.6 1.5l.4 2.2h3.8l.4-2.2a7.6 7.6 0 0 0 2.6-1.5l2 .8 1.9-3.3-1.7-1.3Z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  cash: 'M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5v-9Zm9 8.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  card: 'M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5v-7Zm0 3h18',
  check: 'M4.5 12.5 9 17l10.5-10.5',
  close: 'M6 6l12 12M18 6 6 18',
  chevron: 'M14.5 5.5 8 12l6.5 6.5',
  chevronDown: 'M5.5 9.5 12 16l6.5-6.5',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.2A1.5 1.5 0 0 0 8.8 20.5h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7',
  edit: 'M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z',
  download: 'M12 4v11m0 0 4-4m-4 4-4-4M4.5 19.5h15',
  upload: 'M12 20V9m0 0 4 4M12 9 8 13M4.5 4.5h15',
  lock: 'M6.5 11V8a5.5 5.5 0 0 1 11 0v3M5 11h14v9.5H5V11Z',
  bell: 'M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9ZM10 18.5a2 2 0 0 0 4 0',
  fuel: 'M5 21V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V21M3.5 21h12M14 9h3.5a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V9l-2.5-3',
  wrench: 'M15.5 3.5a5.5 5.5 0 0 0-5 7.8L3.5 18.3a2 2 0 0 0 2.8 2.8l7-7a5.5 5.5 0 0 0 6.9-7l-3.4 3.4-2.4-.7-.7-2.4 3.4-3.4a5.5 5.5 0 0 0-1.6-.5Z',
  calendar: 'M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-11ZM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  filter: 'M4 6h16l-6 7v6l-4 2v-8L4 6Z',
  share: 'M12 15V4m0 0 4 4m-4-4L8 8M5 13v6.5h14V13',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v5l3.5 2',
  moto: 'M5.5 17.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-13-3h6l3-6h3m-9 6 3-6M4 8h3',
  car: 'M4 16v-3l2-5.5h12L20 13v3M4 16h16M4 16v2.5h3V16m10 0v2.5h3V16M7 13h10',
  bike: 'M6 18a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm12 0a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM6 14l4-5h5l3 5M10 9l1-3h3',
  walk: 'M13 4.5a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2ZM10 21l1.5-5.5L9 13l1-5 3 2.5 2 3M12.5 15.5 15 21',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0-3.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13.5v.5m0 3.5v6',
  alert: 'M12 4 3 20h18L12 4Zm0 6v5m0 3v.5',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.5 4.5',
  receipt: 'M6 3.5h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5v-17Zm3 4h6m-6 4h6m-6 4h4',
  handover: 'M4 12.5 8 8l3 3 5-5m0 0h-4m4 0v4M4 19.5h16',
  shift: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
  dots: 'M12 6.5v.5m0 5v.5m0 5v.5',
  arrowUp: 'M12 19V5m0 0 6 6m-6-6-6 6',
  arrowDown: 'M12 5v14m0 0 6-6m-6 6-6-6',
  pin: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4',
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 22, ...rest }: { name: string; size?: number } & SVGProps<SVGSVGElement>) {
  const d = paths[name] ?? paths.info;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={d} />
    </svg>
  );
}

export function vehicleIcon(kind: string): string {
  if (kind === 'car') return 'car';
  if (kind === 'bike') return 'bike';
  if (kind === 'walk') return 'walk';
  return 'moto';
}
