/**
 * Platform-aware icon wrappers. GENERATED from every lucide-react value import in src/ (see the
 * architecture doc, "Icon wiring"). Regenerate the export list when a new lucide icon is imported.
 *
 * Each export is a component with the lucide props contract. At render time:
 *   windows-11 -> Segoe Fluent Icons glyph (win-glyphs.tsx), when mapped and installed
 *   windows-10 -> Segoe MDL2 Assets glyph (win10-glyphs.tsx), when mapped and installed
 *   anything else (Material, Apple, Windows fallback) -> the original lucide icon, unchanged markup.
 * `rawOf(icon)` returns the lucide icon behind a wrapper; identity checks must compare raw icons.
 */
import * as Lucide from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useDesignSystem } from './index';
import { registerWrapper } from './glyph-font';
import { winGlyph } from './win-glyphs';
import { mdl2Glyph } from './win10-glyphs';
import { samsungGlyph } from './samsung-icons';
import { materialGlyph } from './material-glyphs';

function platformIcon(raw: LucideIcon): LucideIcon {
  const Win11 = winGlyph(raw);
  const Win10 = mdl2Glyph(raw);
  const Mat = materialGlyph(raw);
  function PlatformIcon(props: Record<string, unknown>) {
    const ds = useDesignSystem();
    if (ds === 'windows-11') return <Win11 {...props} />;
    if (ds === 'windows-10') return <Win10 {...props} />;
    if (ds === 'samsung') { const S = samsungGlyph(raw); return <S {...props} />; }
    if (ds === 'android' && Mat) return <Mat {...props} />;
    return <Raw {...props} />;
  }
  const Raw = raw;
  const wrapper = PlatformIcon as unknown as LucideIcon;
  registerWrapper(wrapper, raw);
  return wrapper;
}

export const ArrowDownUp = platformIcon(Lucide.ArrowDownUp);
export const ArrowLeft = platformIcon(Lucide.ArrowLeft);
export const ArrowRight = platformIcon(Lucide.ArrowRight);
export const Bell = platformIcon(Lucide.Bell);
export const BellRing = platformIcon(Lucide.BellRing);
export const BookHeart = platformIcon(Lucide.BookHeart);
export const BookMarked = platformIcon(Lucide.BookMarked);
export const BookOpen = platformIcon(Lucide.BookOpen);
export const BookOpenCheck = platformIcon(Lucide.BookOpenCheck);
export const CalendarCheck = platformIcon(Lucide.CalendarCheck);
export const CalendarClock = platformIcon(Lucide.CalendarClock);
export const CalendarDays = platformIcon(Lucide.CalendarDays);
export const CalendarOff = platformIcon(Lucide.CalendarOff);
export const CalendarPlus = platformIcon(Lucide.CalendarPlus);
export const CalendarRange = platformIcon(Lucide.CalendarRange);
export const Check = platformIcon(Lucide.Check);
export const CheckCheck = platformIcon(Lucide.CheckCheck);

export const ChevronDown = platformIcon(Lucide.ChevronDown);
export const ChevronLeft = platformIcon(Lucide.ChevronLeft);
export const ChevronRight = platformIcon(Lucide.ChevronRight);
export const ChartColumn = platformIcon(Lucide.ChartColumn);
export const CircleCheck = platformIcon(Lucide.CircleCheck);
export const CircleCheckBig = platformIcon(Lucide.CircleCheckBig);
export const CircleUserRound = platformIcon(Lucide.CircleUserRound);
export const CircleX = platformIcon(Lucide.CircleX);
export const ClipboardList = platformIcon(Lucide.ClipboardList);
export const ClipboardCheck = platformIcon(Lucide.ClipboardCheck);
export const Clock = platformIcon(Lucide.Clock);
export const Clock3 = platformIcon(Lucide.Clock3);
export const Coffee = platformIcon(Lucide.Coffee);
export const Crown = platformIcon(Lucide.Crown);
export const Download = platformIcon(Lucide.Download);
export const Dumbbell = platformIcon(Lucide.Dumbbell);
export const Ellipsis = platformIcon(Lucide.Ellipsis);
export const EllipsisVertical = platformIcon(Lucide.EllipsisVertical);
export const Eye = platformIcon(Lucide.Eye);
export const Feather = platformIcon(Lucide.Feather);
export const FileCheck2 = platformIcon(Lucide.FileCheck2);
export const FileClock = platformIcon(Lucide.FileClock);
export const FileText = platformIcon(Lucide.FileText);
export const Flag = platformIcon(Lucide.Flag);
export const Flame = platformIcon(Lucide.Flame);
export const FlaskConical = platformIcon(Lucide.FlaskConical);
export const Globe = platformIcon(Lucide.Globe);
export const GraduationCap = platformIcon(Lucide.GraduationCap);
export const HeartHandshake = platformIcon(Lucide.HeartHandshake);
export const House = platformIcon(Lucide.House);
export const ImageIcon = platformIcon(Lucide.ImageIcon);
export const Inbox = platformIcon(Lucide.Inbox);
export const Info = platformIcon(Lucide.Info);
export const Landmark = platformIcon(Lucide.Landmark);
export const Languages = platformIcon(Lucide.Languages);
export const Laptop = platformIcon(Lucide.Laptop);
export const LayoutGrid = platformIcon(Lucide.LayoutGrid);
export const ListChecks = platformIcon(Lucide.ListChecks);
export const LocateFixed = platformIcon(Lucide.LocateFixed);
export const Mail = platformIcon(Lucide.Mail);
export const MailOpen = platformIcon(Lucide.MailOpen);
export const MailWarning = platformIcon(Lucide.MailWarning);
export const MapPin = platformIcon(Lucide.MapPin);
export const Medal = platformIcon(Lucide.Medal);
export const Megaphone = platformIcon(Lucide.Megaphone);
export const Menu = platformIcon(Lucide.Menu);
export const MessageCircle = platformIcon(Lucide.MessageCircle);
export const Moon = platformIcon(Lucide.Moon);
export const MoonStar = platformIcon(Lucide.MoonStar);
export const Notebook = platformIcon(Lucide.Notebook);
export const NotebookPen = platformIcon(Lucide.NotebookPen);
export const Palette = platformIcon(Lucide.Palette);
export const Palmtree = platformIcon(Lucide.Palmtree);
export const PanelRight = platformIcon(Lucide.PanelRight);
export const PanelRightClose = platformIcon(Lucide.PanelRightClose);
export const Paperclip = platformIcon(Lucide.Paperclip);
export const PenLine = platformIcon(Lucide.PenLine);
export const Pin = platformIcon(Lucide.Pin);
export const Plus = platformIcon(Lucide.Plus);
export const Repeat = platformIcon(Lucide.Repeat);
export const RotateCcw = platformIcon(Lucide.RotateCcw);
export const Rows3 = platformIcon(Lucide.Rows3);
export const School = platformIcon(Lucide.School);
export const SearchX = platformIcon(Lucide.SearchX);
export const Send = platformIcon(Lucide.Send);
export const Shield = platformIcon(Lucide.Shield);
export const ShieldCheck = platformIcon(Lucide.ShieldCheck);
export const Sigma = platformIcon(Lucide.Sigma);
export const Smartphone = platformIcon(Lucide.Smartphone);
export const Sparkles = platformIcon(Lucide.Sparkles);
export const Settings = platformIcon(Lucide.Settings);
export const ArrowUp = platformIcon(Lucide.ArrowUp);
export const Mic = platformIcon(Lucide.Mic);
export const Sun = platformIcon(Lucide.Sun);
export const SunMoon = platformIcon(Lucide.SunMoon);
export const Star = platformIcon(Lucide.Star);
export const Sunrise = platformIcon(Lucide.Sunrise);
export const Target = platformIcon(Lucide.Target);
export const Timer = platformIcon(Lucide.Timer);
export const Trash2 = platformIcon(Lucide.Trash2);
export const TrendingDown = platformIcon(Lucide.TrendingDown);
export const TrendingUp = platformIcon(Lucide.TrendingUp);
export const Trophy = platformIcon(Lucide.Trophy);
export const Type = platformIcon(Lucide.Type);
export const Undo2 = platformIcon(Lucide.Undo2);
export const UserRound = platformIcon(Lucide.UserRound);
export const Users = platformIcon(Lucide.Users);
export const Vibrate = platformIcon(Lucide.Vibrate);
export const WifiOff = platformIcon(Lucide.WifiOff);
export const Wrench = platformIcon(Lucide.Wrench);
export const X = platformIcon(Lucide.X);
