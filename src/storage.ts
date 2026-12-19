import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Profile } from './types';

const PROFILE_KEY = 'futsal-finder.profile.v1';
const API_URL_KEY = 'futsal-finder.api-url.v1';

export async function loadApiUrl(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(API_URL_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export async function saveApiUrl(url: string): Promise<void> {
  try {
    const cleaned = url.trim();
    if (cleaned) await AsyncStorage.setItem(API_URL_KEY, cleaned);
    else await AsyncStorage.removeItem(API_URL_KEY);
  } catch {
    // The address still works for this session.
  }
}

export async function loadProfile(): Promise<Profile | null> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Profile>;
    if (
      typeof p.userId === 'string' &&
      typeof p.name === 'string' &&
      typeof p.areaId === 'string' &&
      typeof p.lat === 'number' &&
      typeof p.lng === 'number'
    ) {
      return {
        userId: p.userId,
        name: p.name,
        phone: typeof p.phone === 'string' ? p.phone : '',
        areaId: p.areaId,
        areaName: typeof p.areaName === 'string' ? p.areaName : '',
        lat: p.lat,
        lng: p.lng,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveProfile(profile: Profile): Promise<void> {
  try {
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // The profile still lives in memory for this session.
  }
}
