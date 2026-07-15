import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LocationFix } from '@nestward360/shared';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { api } from './api';

const BG_TASK = 'nestward360-location';
const QUEUE_KEY = 'sc.fixQueue';

async function queueFixes(fixes: LocationFix[]) {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  const queue: LocationFix[] = raw ? JSON.parse(raw) : [];
  queue.push(...fixes);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-120)));
}

/** Upload queued + new fixes; on network failure they stay queued. */
export async function flushFixes(newFixes: LocationFix[] = []) {
  if (newFixes.length) await queueFixes(newFixes);
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  const queue: LocationFix[] = raw ? JSON.parse(raw) : [];
  if (queue.length === 0) return;
  try {
    await api('/locations/batch', 'POST', { fixes: queue });
    await AsyncStorage.setItem(QUEUE_KEY, '[]');
  } catch {
    // keep queued for next attempt
  }
}

async function toFix(loc: Location.LocationObject): Promise<LocationFix> {
  let battery: number | undefined;
  try {
    const level = await Battery.getBatteryLevelAsync();
    if (level >= 0) battery = Math.round(level * 100) / 100;
  } catch {}
  return {
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
    accuracy: loc.coords.accuracy ?? undefined,
    battery,
    recordedAt: new Date(loc.timestamp).toISOString(),
  };
}

// Background task (requires a dev build; not available in Expo Go on iOS or on web).
if (Platform.OS !== 'web') {
  TaskManager.defineTask(BG_TASK, async ({ data, error }) => {
    if (error || !data) return;
    const { locations } = data as { locations: Location.LocationObject[] };
    const fixes = await Promise.all(locations.map(toFix));
    await flushFixes(fixes);
  });
}

let foregroundSub: Location.LocationSubscription | null = null;

/**
 * Start tracking. Foreground watch always; background updates only if the
 * user grants "Always" permission (and the runtime supports it).
 */
export async function startTracking(): Promise<'granted' | 'denied'> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'denied';

  foregroundSub?.remove();
  foregroundSub = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 15_000,
      distanceInterval: 25,
    },
    async (loc) => flushFixes([await toFix(loc)]),
  );

  if (Platform.OS === 'web') return 'granted';
  try {
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status === 'granted') {
      const started = await Location.hasStartedLocationUpdatesAsync(BG_TASK);
      if (!started) {
        await Location.startLocationUpdatesAsync(BG_TASK, {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 60_000,
          distanceInterval: 100,
          showsBackgroundLocationIndicator: true, // iOS: sharing is always visible
          foregroundService: {
            notificationTitle: 'Nestward360 is sharing your location',
            notificationBody: 'Visible to your circles. Pause anytime in the app.',
          },
        });
      }
    }
  } catch {
    // Expo Go: background updates unavailable; foreground watch still works.
  }
  return 'granted';
}

export async function stopTracking() {
  foregroundSub?.remove();
  foregroundSub = null;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(BG_TASK)) {
      await Location.stopLocationUpdatesAsync(BG_TASK);
    }
  } catch {}
}
