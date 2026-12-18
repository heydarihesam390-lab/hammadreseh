/**
 * Samsung One UI line icons for the app's existing icon names.
 *
 * These are ORIGINAL drawings made for HamMadreseh in a One UI-like line style
 * (24px grid, 2px rounded strokes (value from the supplied One UI 9 reference XML), soft corners). They are NOT extracted from
 * Samsung firmware or copied from Samsung's icon packs: Samsung's assets are
 * copyrighted and the icon repository used as a reference has no licence.
 *
 * Each icon maps 1:1 to a lucide icon used in the app. Icons not listed here
 * fall back to the lucide original, so nothing disappears.
 */
import type { LucideIcon } from 'lucide-react';
import * as Lucide from 'lucide-react';
import type { ReactNode } from 'react';

type Props = { size?: number | string; strokeWidth?: number; className?: string; style?: React.CSSProperties; 'aria-hidden'?: boolean | 'true' | 'false' };

function svgIcon(body: ReactNode) {
  return function SamsungGlyph({ size = 24, strokeWidth = 2, className, style, ...rest }: Props) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className ? `samsung-icon ${className}` : 'samsung-icon'}
        style={style}
        {...rest}
      >
        {body}
      </svg>
    );
  };
}

const HouseG = svgIcon(<path d="M4 10.8 12 4l8 6.8V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9v5.5H5.5A1.5 1.5 0 0 1 4 19z" />);
const CalendarDaysG = svgIcon(
  <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" strokeWidth="2.6" />
  </>,
);
const NotebookPenG = svgIcon(
  <>
    <rect x="4.5" y="3" width="12" height="17" rx="2.5" />
    <path d="M8.5 8h4M8.5 12h3" />
    <path d="m14.5 20.5 5.6-5.6a1.4 1.4 0 0 0-2-2l-5.6 5.6v2z" />
  </>,
);
const CircleUserRoundG = svgIcon(
  <>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="10" r="3" />
    <path d="M6.4 18.1c1.4-2.1 3.3-3.1 5.6-3.1s4.2 1 5.6 3.1" />
  </>,
);
const GraduationCapG = svgIcon(
  <>
    <path d="M2.5 9.2 12 4.5l9.5 4.7-9.5 4.7z" />
    <path d="M6.5 11.4V16c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3v-4.6" />
    <path d="M21.5 9.2v5" />
  </>,
);
const CalendarCheckG = svgIcon(
  <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="m9 15.5 2.2 2.2L15.5 13.5" />
  </>,
);
const ListChecksG = svgIcon(
  <>
    <path d="m3.5 6.5 1.6 1.6 2.9-3" />
    <path d="m3.5 13.5 1.6 1.6 2.9-3" />
    <path d="M11.5 6.5h9M11.5 13.5h9M3.5 19.5h17" />
  </>,
);
const CalendarRangeG = svgIcon(
  <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="M7.5 14.5h9M7.5 17.5h5" />
  </>,
);
const MegaphoneG = svgIcon(
  <>
    <path d="M4 10v4a1.5 1.5 0 0 0 1.5 1.5H8l5 3.5V5L8 8.5H5.5A1.5 1.5 0 0 0 4 10z" />
    <path d="M17.5 9.2a4 4 0 0 1 0 5.6" />
  </>,
);
const ClipboardListG = svgIcon(
  <>
    <rect x="5" y="4.5" width="14" height="16.5" rx="2.5" />
    <rect x="9" y="2.5" width="6" height="4" rx="1.2" />
    <path d="M9 11.5h6M9 15.5h6" />
  </>,
);
const BellG = svgIcon(
  <>
    <path d="M6 9.5a6 6 0 0 1 12 0c0 5.5 2.2 7 2.2 7H3.8S6 15 6 9.5z" />
    <path d="M10 19.5a2 2 0 0 0 4 0" />
  </>,
);
const CheckG = svgIcon(<path d="m5 12.5 4.5 4.5L19 7.5" />);
const ChevronLeftG = svgIcon(<path d="m15 5-7 7 7 7" />);
const ArrowRightG = svgIcon(<path d="M5 12h14M13 6l6 6-6 6" />);
const ClockG = svgIcon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V12l3 2" />
  </>,
);
const MapPinG = svgIcon(
  <>
    <path d="M12 21s-6.8-6-6.8-11.2a6.8 6.8 0 0 1 13.6 0C18.8 15 12 21 12 21z" />
    <circle cx="12" cy="9.8" r="2.4" />
  </>,
);

const MAP = new Map<LucideIcon, ReturnType<typeof svgIcon>>([
  [Lucide.House as LucideIcon, HouseG],
  [Lucide.CalendarDays as LucideIcon, CalendarDaysG],
  [Lucide.NotebookPen as LucideIcon, NotebookPenG],
  [Lucide.CircleUserRound as LucideIcon, CircleUserRoundG],
  [Lucide.GraduationCap as LucideIcon, GraduationCapG],
  [Lucide.CalendarCheck as LucideIcon, CalendarCheckG],
  [Lucide.ListChecks as LucideIcon, ListChecksG],
  [Lucide.CalendarRange as LucideIcon, CalendarRangeG],
  [Lucide.Megaphone as LucideIcon, MegaphoneG],
  [Lucide.ClipboardList as LucideIcon, ClipboardListG],
  [Lucide.Bell as LucideIcon, BellG],
  [Lucide.Check as LucideIcon, CheckG],
  [Lucide.ChevronLeft as LucideIcon, ChevronLeftG],
  [Lucide.ArrowRight as LucideIcon, ArrowRightG],
  [Lucide.Clock as LucideIcon, ClockG],
  [Lucide.MapPin as LucideIcon, MapPinG],
]);

/** Returns the One UI-style glyph for a raw lucide icon, or the icon itself when none is drawn. */
export function samsungGlyph(raw: LucideIcon): LucideIcon {
  const g = MAP.get(raw);
  return (g ?? raw) as unknown as LucideIcon;
}
