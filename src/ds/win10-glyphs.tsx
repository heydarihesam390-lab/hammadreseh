import type { LucideIcon } from 'lucide-react';
import {
  ChartColumn,
  ClipboardCheck,
  Globe,
  FileText,
  Undo2,
  GraduationCap,
  CircleCheckBig,
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  Check,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleUserRound,
  CircleX,
  CheckCheck,
  Ellipsis,
  Flag,
  House,
  Info,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  Notebook,
  NotebookPen,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  Search,
  Send,
  Settings,
  School,
  Share2,
  Star,
  Timer,
  Trash2,
  Users,
  UserRound,
  X,
  BookOpen,
} from 'lucide-react';
import { makeGlyphIcon, rawOf } from './glyph-font';

/**
 * Windows 10 glyphs from Segoe MDL2 Assets, the Windows 10 icon font.
 *
 * Only codepoints verified in Microsoft's MDL2 table are listed
 * (learn.microsoft.com/windows/apps/design/iconography/segoe-ui-symbol-font). Windows 10 does not use
 * the Fluent codepoints: several Fluent codes differ from MDL2 and some Fluent-only glyphs do not exist.
 * Clock and Trophy have no verified MDL2 codepoint and keep their lucide form.
 * The font is part of Windows 10 and is not bundled.
 */
export const MDL2_CODEPOINTS = new Map<LucideIcon, number>([
  [House, 0xe80f], // Home
  [CalendarDays, 0xe787], // Calendar
  [NotebookPen, 0xe77c], // Memo
  [Notebook, 0xe77c], // Memo
  [MessageCircle, 0xe8bd], // Message
  [Mail, 0xe715], // Mail // Read
  [BookOpen, 0xe7bc], // ReadingList
  [CircleUserRound, 0xe77b], // Contact
  [UserRound, 0xe77b], // Contact
  [Users, 0xe716], // People
  [Menu, 0xe700], // GlobalNavigationButton
  [ArrowLeft, 0xe72b], // Back
  [ArrowRight, 0xe72a], // Forward
  [ChevronLeft, 0xe76b], // ChevronLeft
  [ChevronRight, 0xe76c], // ChevronRight
  [ChevronDown, 0xe70d], // ChevronDown
  [Check, 0xe73e], // CheckMark
  [CheckCheck, 0xe8fb], // Accept
  [CircleCheck, 0xe930], // Completed
  [CircleX, 0xe711], // Cancel
  [X, 0xe711], // Cancel
  [Plus, 0xe710], // Add
  [Pencil, 0xe70f], // Edit
  [Trash2, 0xe74d], // Delete
  [Send, 0xe724], // Send
  [Paperclip, 0xe723], // Attach
  [Flag, 0xe7c1], // Flag
  [Pin, 0xe718], // Pin
  [Megaphone, 0xe789], // Megaphone
  [ChartColumn, 59858], // AreaChart
  [ClipboardCheck, 59861], // CheckList
  [Ellipsis, 0xe712], // More
  [Search, 0xe721], // Search
  [Settings, 0xe713], // Setting
  [Share2, 0xe72d], // Share
  [Lock, 0xe72e], // Lock
  [MapPin, 0xe707], // MapPin
  [School, 0xe7be], // Education
  [ArrowDownUp, 0xe8cb], // Sort // ClosePane
  [Timer, 0xe916], // Stopwatch
  [Info, 0xe946], // Info
  [Star, 0xe734], // FavoriteStar
  [Globe, 0xe774], // Globe
  [FileText, 0xe7c3], // Page
  [Undo2, 0xe7a7], // Undo
  [GraduationCap, 0xe7be], // Education
  [CircleCheckBig, 0xe930], // Completed
]);

/** Returns the Windows 10 MDL2 form of `icon`. Unmapped icons, or a missing font, render the lucide icon. */
export function mdl2Glyph(icon: LucideIcon): LucideIcon {
  return makeGlyphIcon(rawOf(icon), MDL2_CODEPOINTS, 'Segoe MDL2 Assets', 'win-glyph');
}
