import type { AuthResponse, LoginInput, RegisterInput, User } from 'juanderer-shared';
import { api } from '../api/client';

// Calls to the auth service. The session itself travels in HttpOnly cookies set by the server.

export async function fetchCurrentUser(): Promise<User> {
  return (await api<AuthResponse>('/auth/me')).user;
}

export async function login(input: LoginInput): Promise<User> {
  return (await api<AuthResponse>('/auth/login', { method: 'POST', body: input })).user;
}

export async function register(input: RegisterInput): Promise<User> {
  return (await api<AuthResponse>('/auth/register', { method: 'POST', body: input })).user;
}

export function logout(): Promise<void> {
  return api<void>('/auth/logout', { method: 'POST' });
}
