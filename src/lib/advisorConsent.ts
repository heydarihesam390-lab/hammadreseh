import { useSyncExternalStore } from 'react';
import { getClient } from './auth';

/**
 * Student's permission for «مشاور هم‌مدرسه» (AI advice). The row lives in `advisor_consent`; the database
 * rules let each user read and write only their own row. The Edge Function `student-advisor` checks the
 * same row on the server before any analysis, so this client state is only for showing the right screen.
 *
 * decided = false: the student has not answered yet (the first-run dialog is shown).
 */
export type AdvisorConsent = { decided: boolean; allowed: boolean };

let state: AdvisorConsent | null = null; // null = not loaded yet (or signed out)
const listeners = new Set<() => void>();

function set(next: AdvisorConsent | null) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAdvisorConsent(): AdvisorConsent | null {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

async function currentUserId(): Promise<string | null> {
  const client = getClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

/** Reads the student's answer. Returns false when it cannot be read (offline or signed out). */
export async function loadAdvisorConsent(): Promise<boolean> {
  const client = getClient();
  const id = await currentUserId();
  if (!client || !id) return false;
  const { data, error } = await client.from('advisor_consent').select('allowed').eq('user_id', id).maybeSingle();
  if (error) return false;
  set(data ? { decided: true, allowed: data.allowed === true } : { decided: false, allowed: false });
  return true;
}

/** Saves the student's answer (allowed = true or false). Returns false when the save fails. */
export async function saveAdvisorConsent(allowed: boolean): Promise<boolean> {
  const client = getClient();
  const id = await currentUserId();
  if (!client || !id) return false;
  const { error } = await client
    .from('advisor_consent')
    .upsert({ user_id: id, allowed, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) return false;
  set({ decided: true, allowed });
  return true;
}

/** Forgets the loaded answer (on sign-out or account change). */
export function clearAdvisorConsent() {
  set(null);
}
