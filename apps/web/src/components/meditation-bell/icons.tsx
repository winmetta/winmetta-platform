// Outline icons for the bell's buttons (Feather, MIT). Every button has one next to its word, to help
// readers who read little English (docs/meditation-bell.md §7.1). Decorative: the word is the name.
import type { ReactNode } from 'react';

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
  className: 'size-5 shrink-0',
};
const icon = (children: ReactNode) => () => <svg {...base}>{children}</svg>;

export const BellIcon = icon(
  <>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </>,
);
/** Settings: a gear (Feather "settings"). */
export const GearIcon = icon(
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </>,
);
export const PlayIcon = icon(<path d="M6 4l14 8-14 8z" />);
export const StopIcon = icon(
  <rect x="5" y="5" width="14" height="14" rx="2" />,
);
export const PauseIcon = icon(
  <>
    <path d="M6 4h4v16H6z" />
    <path d="M14 4h4v16h-4z" />
  </>,
);
export const ResetIcon = icon(
  <>
    <path d="M1 4v6h6" />
    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
  </>,
);
export const ClearIcon = icon(
  <>
    <path d="M18 6 6 18" />
    <path d="M6 6l12 12" />
  </>,
);
export const HelpIcon = icon(
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <path d="M12 17h.01" />
  </>,
);
export const ChevronIcon = icon(<path d="m6 9 6 6 6-6" />);
export const VolumeIcon = icon(
  <>
    <path d="M11 5 6 9H2v6h4l5 4z" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
  </>,
);

export const CountdownIcon = icon(
  <>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2 2M9 2h6m-3 0v3" />
  </>,
);

export const AlarmIcon = icon(
  <>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4h3M4 3l-2 2m18-2 2 2M7 19l-2 2m12-2 2 2" />
  </>,
);

export const CalendarIcon = icon(
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4m8-4v4" />
  </>,
);

export const BackIcon = icon(<path d="m12 19-7-7 7-7M5 12h14" />);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const UploadIcon = icon(<path d="M12 15V3m-4 4 4-4 4 4M4 15v5h16v-5" />);
export const DownloadIcon = icon(
  <path d="M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5" />,
);
