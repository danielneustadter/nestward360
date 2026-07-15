import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_URL } from './config';

const ACCESS_KEY = 'sc.access';
const REFRESH_KEY = 'sc.refresh';

// SecureStore is native-only; web preview falls back to localStorage.
const store = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string) {
    if (Platform.OS === 'web') return void globalThis.localStorage?.setItem(key, value);
    await SecureStore.setItemAsync(key, value);
  },
  async del(key: string) {
    if (Platform.OS === 'web') return void globalThis.localStorage?.removeItem(key);
    await SecureStore.deleteItemAsync(key);
  },
};

export async function getTokens() {
  const [access, refresh] = await Promise.all([store.get(ACCESS_KEY), store.get(REFRESH_KEY)]);
  return { access, refresh };
}

export async function setTokens(access: string, refresh: string) {
  await store.set(ACCESS_KEY, access);
  await store.set(REFRESH_KEY, refresh);
}

export async function clearTokens() {
  await store.del(ACCESS_KEY);
  await store.del(REFRESH_KEY);
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function rawRequest(path: string, method: string, body?: unknown, token?: string | null) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      message = Array.isArray(data.message) ? data.message[0] : data.message ?? message;
    } catch {}
    throw new ApiError(res.status, message);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/** Authenticated request with automatic one-shot refresh on 401. */
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const { access, refresh } = await getTokens();
  try {
    return await rawRequest(path, method, body, access);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && refresh) {
      const tokens = await rawRequest('/auth/refresh', 'POST', { refreshToken: refresh });
      await setTokens(tokens.accessToken, tokens.refreshToken);
      return rawRequest(path, method, body, tokens.accessToken);
    }
    throw err;
  }
}

export async function publicApi<T = any>(path: string, body: unknown): Promise<T> {
  return rawRequest(path, 'POST', body);
}
