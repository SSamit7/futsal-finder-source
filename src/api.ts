import { Platform } from 'react-native';
import type {
  Area,
  CreateListingInput,
  HostListing,
  JoinRequest,
  ListingDetailResponse,
  ListingSummary,
  MyRequestItem,
  RequestStatus,
} from './types';

function resolveBaseUrl(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env && env.trim()) return env.trim().replace(/\/+$/, '');

  if (Platform.OS === 'web') {
    // In the browser: use the same origin in production. When the Metro dev
    // server runs on port 8081, the API runs on port 3000 of the same host.
    const loc = (globalThis as { location?: { protocol: string; hostname: string; port: string } }).location;
    if (loc && (loc.port === '8081' || loc.port === '19006')) {
      return `${loc.protocol}//${loc.hostname}:3000`;
    }
    return '';
  }
  // Android emulator and iOS simulator can reach the host machine on localhost.
  // For a real phone, set EXPO_PUBLIC_API_URL to the computer's LAN address.
  return 'http://localhost:3000';
}

let apiBase = resolveBaseUrl();

/** Address the app uses for API calls. Empty fields fall back to the default. */
export function setApiBase(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  apiBase = cleaned || resolveBaseUrl();
}

export function getApiBase(): string {
  return apiBase;
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${apiBase}${path}`, {
      method: options.method ?? 'GET',
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response. Handled below.
  }

  if (!res.ok) {
    const message =
      data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status}).`;
    throw new Error(message);
  }
  return data as T;
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length ? `?${parts.join('&')}` : '';
}

export type SearchParams = {
  lat?: number;
  lng?: number;
  radiusKm?: number | null;
  q?: string;
  userId?: string;
};

export const api = {
  getAreas(): Promise<{ areas: Area[] }> {
    return request('/api/areas');
  },

  searchListings(params: SearchParams): Promise<{ listings: ListingSummary[] }> {
    return request(
      `/api/listings${qs({
        lat: params.lat,
        lng: params.lng,
        radiusKm: params.radiusKm ?? undefined,
        q: params.q,
        userId: params.userId,
      })}`,
    );
  },

  createListing(input: CreateListingInput): Promise<{ listing: ListingSummary }> {
    return request('/api/listings', { method: 'POST', body: input });
  },

  getListing(
    id: string,
    userId: string,
    point?: { lat: number; lng: number } | null,
  ): Promise<ListingDetailResponse> {
    return request(
      `/api/listings/${encodeURIComponent(id)}${qs({
        userId,
        lat: point?.lat,
        lng: point?.lng,
      })}`,
    );
  },

  createRequest(
    listingId: string,
    body: { userId: string; name: string; phone: string; message: string },
  ): Promise<{ request: JoinRequest; acceptedCount: number; spotsLeft: number }> {
    return request(`/api/listings/${encodeURIComponent(listingId)}/requests`, {
      method: 'POST',
      body,
    });
  },

  updateRequest(
    requestId: string,
    body: { userId: string; action: 'accept' | 'decline' | 'cancel' },
  ): Promise<{ request: JoinRequest; acceptedCount: number; spotsLeft: number }> {
    return request(`/api/requests/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      body,
    });
  },

  updateListing(
    listingId: string,
    body: { userId: string; action: 'close' | 'reopen' },
  ): Promise<ListingDetailResponse> {
    return request(`/api/listings/${encodeURIComponent(listingId)}`, {
      method: 'PATCH',
      body,
    });
  },

  getMyListings(userId: string): Promise<{ listings: HostListing[] }> {
    return request(`/api/users/${encodeURIComponent(userId)}/listings`);
  },

  getMyRequests(userId: string): Promise<{ requests: MyRequestItem[] }> {
    return request(`/api/users/${encodeURIComponent(userId)}/requests`);
  },
};

export type { RequestStatus };
