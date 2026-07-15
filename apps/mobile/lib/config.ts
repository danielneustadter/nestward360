import Constants from 'expo-constants';

/**
 * API base URL. Priority: EXPO_PUBLIC_API_URL env → the Metro host (your dev
 * machine's LAN IP, so Expo Go on a phone reaches the local API) → localhost.
 */
function detectApiUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const hostUri: string | undefined = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(':')[0];
  return host ? `http://${host}:3000` : 'http://localhost:3000';
}

export const API_URL = detectApiUrl();
