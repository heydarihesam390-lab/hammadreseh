import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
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
  Clock,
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
} from 'lucide-react';
import { makeGlyphIcon, rawOf } from './glyph-font';

/**
 * Windows 11 glyphs from Segoe Fluent Icons.
 *
 * Only codepoints verified against Microsoft's published glyph table
 * (learn.microsoft.com/windows/apps/design/iconography/segoe-fluent-icons-font) are listed.
 * Icons without a verified glyph keep their lucide form; those exceptions are in the architecture doc:
 * - Trophy: not found in the checked ranges (E700–E9F9, EA0C–EA93).
 * - BookOpen: E7BC ReadingList, verified in the Fluent table (the list above; checked against the same Microsoft page).
 *
 * The font ships with Windows 11 and is not bundled: its licence does not allow shipping it elsewhere.
 * When it is not installed, the lucide icon is shown.
 */
export const FLUENT_CODEPOINTS = new Map<LucideIcon, number>([
  [House, 0xe80f], // Home
  [CalendarDays, 0xe787], // Calendar
  [NotebookPen, 0xe77c], // Memo
  [Notebook, 0xe77c], // Memo
  [MessageCircle, 0xe8bd], // Message
  [Mail, 0xe715], // Mail // Read
  [CircleUserRound, 0xe77b], // Contact
  [UserRound, 0xe77b], // Contact
  [Users, 0xe716], // People
  [Menu, 0xe700], // GlobalNavButton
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
  [BookOpen, 59324], // ReadingList
  [ChartColumn, 59858], // AreaChart
  [ClipboardCheck, 59861], // CheckList
  [Ellipsis, 0xe712], // More
  [Search, 0xe721], // Search
  [Settings, 0xe713], // Settings
  [Share2, 0xe72d], // Share
  [Lock, 0xe72e], // Lock
  [MapPin, 0xe707], // MapPin
  [School, 0xe7be], // Education
  [ArrowDownUp, 0xe8cb], // Sort // ClosePane
  [Clock, 0xe917], // Clock
  [Timer, 0xe916], // Stopwatch
  [Info, 0xe946], // Info
  [Star, 0xe734], // FavoriteStar
  [Globe, 0xe774], // Globe
  [FileText, 0xe7c3], // Page
  [Undo2, 0xe7a7], // Undo
  [GraduationCap, 0xe7be], // Education
  [CircleCheckBig, 0xe930], // Completed
]);

/** Returns the Windows 11 Fluent form of `icon`. Unmapped icons, or a missing font, render the lucide icon. */
export function winGlyph(icon: LucideIcon): LucideIcon {
  return makeGlyphIcon(rawOf(icon), FLUENT_CODEPOINTS, 'Segoe Fluent Icons', 'win-glyph');
}
