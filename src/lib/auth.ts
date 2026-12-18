import { createClient, type Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';

/**
 * Accounts on Supabase Auth. Only the project URL and the publishable key are used here (both are meant for
 * the browser). The session is kept by the Supabase client in localStorage. The secret key must never be
 * added to this app.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  /** Set by the create-student function: the app suggests (does not force) a new password after sign-in. */
  passwordSuggested: boolean;
};
export type AuthError = { code: string; message: string };

export const authConfigured = Boolean(url && key);

/** Must match INTERNAL_DOMAIN in scripts/create-students.mjs. Students never see or type this address. */
export const INTERNAL_DOMAIN = 'students.hammadreseh.internal';

const client = authConfigured
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  : null;

type State = { status: 'loading' | 'anonymous' | 'signed-in'; user: AuthUser | null };
let state: State = { status: 'loading', user: null };
const listeners = new Set<() => void>();
let started = false;

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function toUser(session: Session | null): AuthUser | null {
  const u = session?.user;
  if (!u) return null;
  const name = (u.user_metadata?.full_name as string | undefined) ?? (u.user_metadata?.username as string | undefined) ?? '';
  return {
    id: u.id,
    name,
    email: (u.user_metadata?.username as string | undefined) ?? '',
    passwordSuggested: u.user_metadata?.password_change_suggested === true,
  };
}

/** Starts listening to Supabase auth changes once. */
export function ensureAuthStarted() {
  if (started) return;
  started = true;
  if (!client) {
    set({ status: 'anonymous', user: null });
    return;
  }
  client.auth.onAuthStateChange((_event, session) => {
    const user = toUser(session);
    set(user ? { status: 'signed-in', user } : { status: 'anonymous', user: null });
  });
  client.auth.getSession().then(({ data }) => {
    const user = toUser(data.session);
    set(user ? { status: 'signed-in', user } : { status: 'anonymous', user: null });
  });
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'ایمیل یا رمز عبور درست نیست.',
  user_already_exists: 'این ایمیل قبلاً ثبت شده است.',
  email_exists: 'این ایمیل قبلاً ثبت شده است.',
  weak_password: 'رمز عبور ضعیف است. رمز طولانی‌تری انتخاب کنید.',
  over_email_send_rate_limit: 'تعداد ایمیل‌های ارسالی زیاد است. کمی بعد دوباره امتحان کنید.',
  over_request_rate_limit: 'تلاش‌های زیاد. کمی بعد دوباره امتحان کنید.',
  email_not_confirmed: 'ایمیل شما هنوز تأیید نشده است. صندوق ورودی را بررسی کنید.',
};

function errorOf(e: { code?: string; message?: string } | null): AuthError {
  const code = e?.code ?? 'unknown';
  return { code, message: MESSAGES[code] ?? 'خطا در ارتباط با سرویس حساب. دوباره امتحان کنید.' };
}

const notConfigured: AuthError = { code: 'not_configured', message: 'سرویس حساب کاربری هنوز تنظیم نشده است.' };

/** Sign-in with the student's username and password. The internal address is never shown. */
export async function login(input: { username: string; password: string }): Promise<AuthError | null> {
  if (!client) return notConfigured;
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,32}$/.test(username)) return { code: 'invalid_credentials', message: MESSAGES.invalid_credentials };
  const { data, error } = await client.auth.signInWithPassword({ email: `${username}@${INTERNAL_DOMAIN}`, password: input.password });
  if (error) return errorOf(error);
  set({ status: 'signed-in', user: toUser(data.session) });
  return null;
}

/** Sets a new password for the signed-in account and clears the suggestion. */
export async function changePassword(password: string): Promise<AuthError | null> {
  if (!client) return notConfigured;
  const { error } = await client.auth.updateUser({ password, data: { password_change_suggested: false } });
  if (error) return errorOf(error);
  if (state.user) set({ status: 'signed-in', user: { ...state.user, passwordSuggested: false } });
  return null;
}

export async function logout(): Promise<void> {
  if (client) await client.auth.signOut();
  set({ status: 'anonymous', user: null });
}

/** The Supabase client, or null when auth is not configured. Used by the student-data loader. */
export function getClient() {
  return client;
}

export function useAuth(): State {
  ensureAuthStarted();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
