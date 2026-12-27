import { closeSession, dropSession, openSession, patchJson, postJson, postPublic } from './client';
import { authStore } from '../lib/auth';
import type { User } from './types';

type Status = { status: string };

export function register(input: { email: string; password: string; name: string }): Promise<void> {
  return openSession('register', input);
}

export function signIn(input: { email: string; password: string }): Promise<void> {
  return openSession('login', input);
}

export function signOut(): Promise<void> {
  return closeSession();
}

export function requestPasswordReset(email: string, language: string): Promise<Status> {
  return postPublic('/api/v1/auth/password/forgot', { email, language });
}

/** Sets a new password with the token from the link. The backend then ends all sessions of the account. */
export async function resetPassword(token: string, password: string) {
  await postPublic<unknown, Status>('/api/v1/auth/password/reset', { token, password });
  if (authStore.get().status !== 'guest') dropSession();
}

export async function updateProfile(input: {
  name: string;
  email: string;
  current_password?: string;
}) {
  const user = await patchJson<typeof input, User>('/api/v1/users/me', input);
  authStore.set({ status: 'signedIn', user });
}

export function changePassword(currentPassword: string, newPassword: string): Promise<Status> {
  return postJson('/api/v1/users/me/password', {
    current_password: currentPassword,
    new_password: newPassword,
  });
}

export async function deleteAccount(currentPassword: string) {
  await postJson('/api/v1/users/me/delete', { current_password: currentPassword });
  dropSession();
}
