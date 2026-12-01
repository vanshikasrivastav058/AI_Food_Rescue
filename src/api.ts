import type {
  AuthUser,
  Donation,
  DonationStatus,
  FoodCategory,
  ImpactStatsResponse,
  Organisation,
  RecommendationBuckets,
} from './types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    const message =
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }

  return parsed as T;
}

export const api = {
  // Auth
  getAdminStatus: () =>
    apiRequest<{ hasAdmin: boolean; envPasscodeConfigured: boolean }>('/api/auth/admin-status'),

  claimAdmin: (body: { name: string; email: string; phone?: string; password: string }) =>
    apiRequest<{ token: string; user: AuthUser }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  register: (body: Record<string, unknown>) =>
    apiRequest<{ token: string; user: AuthUser; organisation: Organisation | null }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  login: (body: { email?: string; password?: string; adminPasscode?: string }) =>
    apiRequest<{ token: string; user: AuthUser; organisation: Organisation | null }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  me: () => apiRequest<{ user: AuthUser; organisation: Organisation | null }>('/api/auth/me'),

  // Geocoding
  geocodeSearch: (params: { q?: string; city?: string; state?: string; pincode?: string }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.city) qs.set('city', params.city);
    if (params.state) qs.set('state', params.state);
    if (params.pincode) qs.set('pincode', params.pincode);
    return apiRequest<{
      latitude: number;
      longitude: number;
      source: string;
      displayName?: string;
    }>(`/api/geocode/search?${qs.toString()}`);
  },

  geocodeReverse: (lat: number, lng: number) =>
    apiRequest<{
      latitude: number;
      longitude: number;
      address: string;
      city: string;
      state: string;
      pincode: string;
      source: string;
    }>(`/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),

  // Organisations
  listOrganisations: (params?: {
    city?: string;
    type?: string;
    category?: string;
    search?: string;
    verified?: boolean;
    includeDemo?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.city) qs.set('city', params.city);
    if (params?.type) qs.set('type', params.type);
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    if (params?.verified) qs.set('verified', 'true');
    if (params?.includeDemo === false) qs.set('includeDemo', 'false');
    return apiRequest<{ organisations: Organisation[] }>(`/api/organisations?${qs.toString()}`);
  },

  matchOrganisations: (params: {
    lat: number;
    lng: number;
    category?: FoodCategory | '';
    quantityKg?: number;
  }) => {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
    });
    if (params.category) qs.set('category', params.category);
    if (params.quantityKg && params.quantityKg > 0) qs.set('quantityKg', String(params.quantityKg));
    return apiRequest<RecommendationBuckets>(`/api/organisations/match?${qs.toString()}`);
  },

  createOrganisation: (body: Record<string, unknown>) =>
    apiRequest<{ organisation: Organisation }>('/api/organisations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateOrganisation: (id: number, body: Record<string, unknown>) =>
    apiRequest<{ organisation: Organisation }>(`/api/organisations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteOrganisation: (id: number) =>
    apiRequest<{ deleted: boolean; id: number }>(`/api/organisations/${id}`, {
      method: 'DELETE',
    }),

  // Donations
  listDonations: (params?: {
    status?: string;
    category?: string;
    city?: string;
    minQty?: number;
    maxQty?: number;
    search?: string;
    mine?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.city) qs.set('city', params.city);
    if (params?.minQty) qs.set('minQty', String(params.minQty));
    if (params?.maxQty) qs.set('maxQty', String(params.maxQty));
    if (params?.search) qs.set('search', params.search);
    if (params?.mine) qs.set('mine', 'true');
    return apiRequest<{ donations: Donation[] }>(`/api/donations?${qs.toString()}`);
  },

  getDonation: (idOrCode: string | number) =>
    apiRequest<{ donation: Donation; recommendations: RecommendationBuckets }>(
      `/api/donations/${encodeURIComponent(String(idOrCode))}`
    ),

  createDonation: (body: Record<string, unknown>) =>
    apiRequest<{ donation: Donation; recommendations: RecommendationBuckets }>('/api/donations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  expressInterest: (donationId: number, note?: string, organisationId?: number) =>
    apiRequest<{ donation: Donation }>(`/api/donations/${donationId}/interest`, {
      method: 'POST',
      body: JSON.stringify({ note, organisationId }),
    }),

  updateDonationStatus: (
    donationId: number,
    status: DonationStatus,
    note?: string,
    organisationId?: number
  ) =>
    apiRequest<{ donation: Donation }>(`/api/donations/${donationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note, organisationId }),
    }),

  deleteDonation: (donationId: number) =>
    apiRequest<{ deleted: boolean; id: number }>(`/api/donations/${donationId}`, {
      method: 'DELETE',
    }),

  // Impact & Admin
  getImpactStats: () => apiRequest<ImpactStatsResponse>('/api/stats/impact'),

  getAdminUsers: () => apiRequest<{ users: AuthUser[] }>('/api/admin/users'),

  getAdminContacts: () =>
    apiRequest<{
      messages: {
        id: number;
        name: string;
        email: string;
        subject: string;
        message: string;
        createdAt: string;
      }[];
    }>('/api/admin/contacts'),

  clearDemoData: () =>
    apiRequest<{ clearedDonations: number; clearedOrganisations: number }>('/api/admin/demo/clear', {
      method: 'POST',
    }),

  restoreDemoData: () =>
    apiRequest<{ orgsAdded: number; donationsAdded: number }>('/api/admin/demo/restore', {
      method: 'POST',
    }),

  // Contact & AI
  sendContact: (body: { name: string; email: string; subject: string; message: string }) =>
    apiRequest<{ id: number; message: string }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  askAssistant: (
    message: string,
    history: { role: 'user' | 'assistant'; text: string }[]
  ) =>
    apiRequest<{ reply: string }>('/api/ai/assistant', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),
};
