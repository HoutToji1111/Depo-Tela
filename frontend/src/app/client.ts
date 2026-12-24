import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Options, User } from '../shared/types';

const SESSION_KEY = 'depo-tela-gas-station.session';

function apiBase() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  return Platform.OS === 'android' ? 'http://10.0.2.2:3005' : 'http://localhost:3005';
}

export const API_URL = apiBase();

export async function getSessionId() {
  return AsyncStorage.getItem(SESSION_KEY);
}

export async function setSessionId(id: string | null) {
  if (id) await AsyncStorage.setItem(SESSION_KEY, id);
  else await AsyncStorage.removeItem(SESSION_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const sessionId = await getSessionId();
  const headers: Record<string, string> = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (sessionId) headers.Authorization = `Bearer ${sessionId}`;

  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError((data.errors || ['Request failed']).join('\n'), res.status);
  }
  return data as T;
}

export type AuthPayload = { user: User | null; sessionId: string | null };

export async function fetchMe() {
  return api<AuthPayload>('/api/auth/me');
}

export async function fetchOptions() {
  return api<Options>('/api/options');
}
