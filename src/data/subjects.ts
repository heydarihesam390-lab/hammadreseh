import type { LucideIcon } from 'lucide-react';
import { STUDENT, type Lesson } from './mock';
import { Sigma, Feather, BookOpen, Shield, BookHeart, FlaskConical, PenLine, Landmark, Globe, Palette, Dumbbell, Wrench, Languages } from '../ds/icons';

export type SubjectColor =
  | 'blue' | 'violet' | 'teal' | 'green' | 'rose' | 'amber' | 'orange' | 'sand' | 'cyan' | 'slate';

export interface Subject {
  id: string;
  name: string;
  short: string;
  color: SubjectColor;
  icon: LucideIcon;
  /** Teacher as the school writes it, e.g. «دبیر تمدنی». */
  teacher: string;
  teacherShort: string;
  room: string;
}

const ROOM = 'کلاس نمونه';

function s(id: string, name: string, short: string, color: SubjectColor, icon: LucideIcon, teacherName: string, room = ROOM): Subject {
  return { id, name, short, color, icon, teacher: `دبیر ${teacherName}`, teacherShort: `دبیر ${teacherName}`, room };
}

/** Demo subjects for a sample class, in the order they appear in the week. */
export const SUBJECTS: Record<string, Subject> = {
  farsi: s('farsi', 'ادبیات فارسی', 'ادبیات', 'rose', Feather, 'نمونه'),
  math: s('math', 'ریاضیات', 'ریاضی', 'blue', Sigma, 'نمونه'),
  quran: s('quran', 'قرآن', 'قرآن', 'teal', BookOpen, 'نمونه'),
  defense: s('defense', 'آمادگی دفاعی', 'دفاعی', 'slate', Shield, 'نمونه'),
  religion: s('religion', 'از من تا خدا', 'از من تا خدا', 'sand', BookHeart, 'نمونه'),
  science: s('science', 'علوم تجربی', 'علوم', 'green', FlaskConical, 'نمونه'),
  writing: s('writing', 'نگارش', 'نگارش', 'violet', PenLine, 'نمونه'),
  social: s('social', 'مطالعات اجتماعی', 'مطالعات', 'amber', Landmark, 'نمونه'),
  english: s('english', 'زبان انگلیسی', 'زبان', 'orange', Globe, 'نمونه'),
  art: s('art', 'هنر', 'هنر', 'cyan', Palette, 'نمونه'),
  pe: s('pe', 'ورزش', 'ورزش', 'green', Dumbbell, 'نمونه', 'سالن ورزش'),
  tech: s('tech', 'کار و فناوری', 'کار و فناوری', 'slate', Wrench, 'نمونه'),
  arabic: s('arabic', 'زبان عربی', 'عربی', 'teal', Languages, 'نمونه'),
  dictation: s('dictation', 'املا فارسی', 'املا', 'sand', PenLine, 'نمونه'),
};

export const subject = (id: string): Subject => SUBJECTS[id] ?? SUBJECTS.math;

/** Room label: the subject's room, with the class code of the signed-in demo user. */
export function roomOf(s: Subject): string {
  return s.room === ROOM && STUDENT.className ? STUDENT.className : s.room;
}

/** Teacher of one lesson: the class's own teacher when it is set (even ''), otherwise the subject's teacher. */
export function lessonTeacher(l: Lesson): string {
  return l.teacher ?? subject(l.subjectId).teacher;
}

/** Inline style that maps a subject colour onto component-level CSS variables. */
export function subjectVars(id: string): React.CSSProperties {
  const c = subject(id).color;
  return {
    ['--subj' as string]: `var(--subj-${c})`,
    ['--on-subj' as string]: `var(--on-subj-${c})`,
    ['--subj-accent' as string]: `var(--subj-${c}-accent)`,
  };
}
