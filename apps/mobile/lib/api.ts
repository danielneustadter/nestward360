import * as SecureStore from 'expo-secure-store';
import { API_URL } from './config';

const ACCESS_KEY = 'sc.access';
const REFRESH_KEY = 'sc.refresh';

export async function getTokens() {
  const [access, refresh] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_KEY),
    SecureStore.getItemAsync(REFRESH_KEY),
  ]);
  return { access, refresh };
}

export async function setTokens(access: string, refresh: string) {
  await SecureStore.setItemAsync(ACCESS_KEY, access);
  await SecureStore.setItemAsync(REFRESH_KEY, refresh);
}

export async function clearTokens() {
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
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
