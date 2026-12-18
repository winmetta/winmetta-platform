// The small symbols used next to words in text actions (docs/design-guide.md §1). All are
// decorative: the words carry the meaning, so they are hidden from screen readers.
import type { ReactNode } from 'react';

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

/** The usual copy symbol: two overlapping sheets. */
export const CopyIcon = () => (
  <Svg>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h9" />
  </Svg>
);
/** Three joined dots: share (here, copy a link to a word). */
export const ShareIcon = () => (
  <Svg>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
  </Svg>
);
/** A link that opens another page or file. */
export const ExternalLinkIcon = () => (
  <Svg>
    <path d="M13 5h6v6M19 5l-9 9" />
    <path d="M19 14v5H5V5h5" />
  </Svg>
);
export const CheckIcon = () => (
  <Svg>
    <path d="m5 12 5 5L20 7" />
  </Svg>
);
/** Information about a control or choice. */
export const InfoIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Svg>
);
/** A document, before a file size. */
export const FileIcon = () => (
  <Svg>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
  </Svg>
);
/** A folder, before a folder name (docs/design-guide.md §1). */
export const FolderIcon = () => (
  <Svg>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Svg>
);
/** Remove, clear and reset. */
export const CloseIcon = () => (
  <Svg>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
/** Expand into an immersive, full-screen layout. */
export const ExpandIcon = () => (
  <Svg>
    <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3M21 16v3a2 2 0 0 1-2 2h-3" />
  </Svg>
);
/** Leave a view or mode: an arrow going out through a door (Exit full screen). */
export const ExitIcon = () => (
  <Svg>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </Svg>
);
/** Add an item. */
export const PlusIcon = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
/** Rename and edit: a pencil. */
export const PencilIcon = () => (
  <Svg>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4" />
  </Svg>
);
/** Delete an item from a list: a bin. */
export const TrashIcon = () => (
  <Svg>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
  </Svg>
);
/** Settings: three sliders. */
export const SettingsIcon = () => (
  <Svg>
    <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0" />
    <circle cx="16" cy="6" r="2" />
    <circle cx="8" cy="12" r="2" />
    <circle cx="18" cy="18" r="2" />
  </Svg>
);
/** Settings: a gear (Feather "settings"). */
export const GearIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </Svg>
);
/** Sunrise (Feather): a half sun on the horizon with an arrow up. */
export const SunriseIcon = () => (
  <Svg>
    <path d="M17 18a5 5 0 0 0-10 0M12 2v7M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1M8 6l4-4 4 4" />
  </Svg>
);
/** Sunset (Feather): a half sun on the horizon with an arrow down. */
export const SunsetIcon = () => (
  <Svg>
    <path d="M17 18a5 5 0 0 0-10 0M12 9V2M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1M16 5l-4 4-4-4" />
  </Svg>
);
/** A chevron that points down (turned up by CSS where needed). */
export const ChevronDownIcon = () => (
  <Svg>
    <path d="M6 9l6 6 6-6" />
  </Svg>
);
/** A chevron that points left (Previous). Shown large, like the dropdown arrow: docs/design-guide.md §6. */
export const ChevronLeftIcon = () => (
  <Svg>
    <path d="M15 6l-6 6 6 6" />
  </Svg>
);
/** A chevron that points right (Next). */
export const ChevronRightIcon = () => (
  <Svg>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);
/** Try again. */
export const RetryIcon = () => (
  <Svg>
    <path d="M20 11a8 8 0 1 0-2.3 5.7" />
    <path d="M20 5v6h-6" />
  </Svg>
);
/** Show more. */
export const MoreIcon = () => (
  <Svg>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
/** Two opposite vertical arrows: swap two choices that are stacked. */
export const SwapVerticalIcon = () => (
  <Svg>
    <path d="m8 7 4-4 4 4" />
    <path d="M12 3v14" />
    <path d="m16 17-4 4-4-4" />
    <path d="M12 7v14" />
  </Svg>
);
/** Two opposite arrows: swap two choices. */
export const SwapIcon = () => (
  <Svg>
    <path d="M7 4 3 8l4 4" />
    <path d="M3 8h14" />
    <path d="m17 20 4-4-4-4" />
    <path d="M21 16H7" />
  </Svg>
);

/** A tray with an arrow pointing down: save a file (Export). */
export const DownloadIcon = () => (
  <Svg>
    <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
  </Svg>
);

/** A tray with an arrow pointing up: pick a file (Import). */
export const UploadIcon = () => (
  <Svg>
    <path d="M12 16V5M7 9l5-5 5 5M5 20h14" />
  </Svg>
);
