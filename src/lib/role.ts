import { useSyncExternalStore } from 'react';
import { deputyKindNow, roleNow, subscribeRole, teacherSubjectNow } from './studentSession';

export type Role = 'admin' | 'teacher' | 'deputy' | 'student';

/** The signed-in account's role. The database rules are the real check; this only chooses what the UI shows. */
export function useRole() {
  return useSyncExternalStore(subscribeRole, roleNow, roleNow);
}

/** The deputy kind ('education' | 'upbringing') of a deputy account, or null. */
export function useDeputyKind() {
  return useSyncExternalStore(subscribeRole, deputyKindNow, deputyKindNow);
}

/**
 * Full admin access: the admin account, and the educational deputy (same data and tools as the admin, except account management).
 * This only chooses what the UI shows; the database rules are the real check.
 */
export function useFullAccess(): boolean {
  const role = useRole();
  const kind = useDeputyKind();
  return role === 'admin' || (role === 'deputy' && kind === 'education');
}

/** The subject a teacher account teaches, or null. */
export function useTeacherSubject() {
  return useSyncExternalStore(subscribeRole, teacherSubjectNow, teacherSubjectNow);
}
