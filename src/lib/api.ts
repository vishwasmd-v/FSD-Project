/**
 * MediWise Healthcare Platform
 * Frontend Centralized API Client & Authentication Management
 * Module: Phase 7
 */

function getApiBaseUrl(): string {
  const url = (process.env.NEXT_PUBLIC_API_URL || '').trim();

  // Use same-origin Next.js / Vercel Functions `/api` routes in production or when legacy localhost/Railway URLs are set.
  if (!url || url.includes('localhost:5000') || url.includes('up.railway.app')) {
    return '/api';
  }

  let normalized = url;
  if (!normalized.startsWith('/') && !normalized.startsWith('http://') && !normalized.startsWith('https://')) {
    normalized = `https://${normalized}`;
  }

  normalized = normalized.replace(/\/+$/, '');
  if (!normalized.endsWith('/api')) {
    normalized = `${normalized}/api`;
  }

  return normalized;
}

const API_BASE = getApiBaseUrl();

export const AUTH_CHANGE_EVENT = 'mediwise:auth-changed';

function notifyAuthChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

/**
 * Retrieve active JWT token from browser storage
 */
export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('mediwise_token');
}

/**
 * Retrieve active user session from browser storage
 */
export function getStoredUser(): any | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('mediwise_user');
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

/**
 * Save auth session to browser storage
 */
export function setStoredAuth(token: string, user: any): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('mediwise_token', token);
  localStorage.setItem('mediwise_user', JSON.stringify(user));
  notifyAuthChanged();
}

/**
 * Clear auth session from browser storage
 */
export function clearStoredAuth(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('mediwise_token');
  localStorage.removeItem('mediwise_user');
  notifyAuthChanged();
}

/**
 * Generalized HTTP fetch helper with automatic Auth headers & JSON parsing
 */
async function fetchClient(endpoint: string, options: RequestInit = {}) {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };

  // Only set Content-Type if body is not FormData (Multer requires browser boundary)
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    if (
      response.status === 401 &&
      !endpoint.startsWith('/auth/login') &&
      !endpoint.startsWith('/auth/register') &&
      !endpoint.startsWith('/auth/verify-otp') &&
      !endpoint.startsWith('/auth/resend-otp')
    ) {
      clearStoredAuth();
    }
    const errorMsg =
      response.status === 413
        ? 'Uploaded file exceeds the 4.5 MB live server upload limit. Please upload a smaller PDF or compressed image.'
        : response.status === 504
        ? 'Document analysis timed out on the server. Please retry with a clearer or smaller file.'
        : data?.message || data || `HTTP Error ${response.status}`;
    const err = new Error(errorMsg) as Error & {
      status?: number;
      code?: string;
      requiresVerification?: boolean;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
      email?: string;
    };
    err.status = response.status;
    if (data && typeof data === 'object') {
      err.code = data.code;
      err.requiresVerification = Boolean(data.requiresVerification);
      err.retryAfterSeconds = data.retryAfterSeconds;
      err.remainingAttempts = data.remainingAttempts;
      err.email = data.email;
    }
    throw err;
  }

  return data;
}

// =========================================================================
// 1. AUTHENTICATION API
// =========================================================================
export const authApi = {
  async register(fullName: string, email: string, password: string, phone?: string) {
    const res = await fetchClient('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name: fullName, email, password, phone }),
    });
    if (res.token && res.user) {
      setStoredAuth(res.token, res.user);
    }
    return res;
  },

  async verifyEmailOtp(email: string, otp: string) {
    return fetchClient('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    });
  },

  async resendEmailOtp(email: string) {
    return fetchClient('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async login(email: string, password: string) {
    const res = await fetchClient('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token && res.user) {
      setStoredAuth(res.token, res.user);
    }
    return res;
  },

  async logout() {
    try {
      await fetchClient('/auth/logout', { method: 'POST' });
    } catch (_) {}
    clearStoredAuth();
  },

  async getMe() {
    return fetchClient('/auth/me');
  },

  async verifyMobile(phone: string, smsConsent = true) {
    return fetchClient('/auth/verify-mobile', {
      method: 'POST',
      body: JSON.stringify({ phone, sms_consent: smsConsent }),
    });
  },
};

// =========================================================================
// 2. HOSPITAL FINDER & RECOMMENDATIONS API
// =========================================================================
export const hospitalsApi = {
  async getHospitals(params?: {
    city?: string;
    locality?: string;
    specialty?: string;
    search?: string;
    verification_status?: string;
  }) {
    const query = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v && v !== 'All') query.append(k, String(v));
      }
    }
    const qStr = query.toString();
    return fetchClient(`/hospitals${qStr ? '?' + qStr : ''}`);
  },

  async getRecommendations(params: {
    city?: string;
    specialty?: string;
    condition?: string;
    maxBudget?: number | string;
    treatmentName?: string;
    userLatitude?: number;
    userLongitude?: number;
  }) {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') query.append(k, String(v));
    }
    return fetchClient(`/hospitals/recommendations?${query.toString()}`);
  },

  async searchHospitals(params: {
    city?: string;
    location?: string;
    specialty?: string;
    condition?: string;
    search?: string;
    treatmentName?: string;
    maxBudget?: number | string;
    userLatitude?: number | null;
    userLongitude?: number | null;
    includeGooglePlaces?: boolean;
  }) {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        query.append(k, String(v));
      }
    }
    return fetchClient(`/hospitals/search?${query.toString()}`);
  },

  async getHospitalById(id: number | string) {
    return fetchClient(`/hospitals/${id}`);
  },

  async getCities() {
    return fetchClient('/hospitals/directory/cities');
  },

  async getSpecialties() {
    return fetchClient('/hospitals/directory/specialties');
  },
};

// =========================================================================
// 3. FAMILY HEALTHCARE MANAGEMENT API
// =========================================================================
export const familyApi = {
  async getFamilyMembers() {
    return fetchClient('/family');
  },

  async getFamilyMemberById(id: number | string) {
    return fetchClient(`/family/${id}`);
  },

  async createFamilyMember(data: any) {
    return fetchClient('/family', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateFamilyMember(id: number | string, data: any) {
    return fetchClient(`/family/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteFamilyMember(id: number | string) {
    return fetchClient(`/family/${id}`, {
      method: 'DELETE',
    });
  },
};

// =========================================================================
// 4. APPOINTMENT MANAGEMENT API
// =========================================================================
export const appointmentsApi = {
  async getAppointments(params?: { member_id?: string; status?: string }) {
    const query = new URLSearchParams();
    if (params) {
      if (params.member_id && params.member_id !== 'all') query.append('member_id', params.member_id);
      if (params.status && params.status !== 'all') query.append('status', params.status);
    }
    const qStr = query.toString();
    return fetchClient(`/appointments${qStr ? '?' + qStr : ''}`);
  },

  async createAppointment(data: any) {
    return fetchClient('/appointments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateAppointment(id: number | string, data: any) {
    return fetchClient(`/appointments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async cancelAppointment(id: number | string) {
    return fetchClient(`/appointments/${id}/cancel`, {
      method: 'PATCH',
    });
  },

  async deleteAppointment(id: number | string) {
    return fetchClient(`/appointments/${id}`, {
      method: 'DELETE',
    });
  },

  async getAppointmentReminders(id: number | string) {
    return fetchClient(`/appointments/${id}/reminders`);
  },
};

// =========================================================================
// 5. PRESCRIPTION MANAGEMENT API
// =========================================================================
export const prescriptionsApi = {
  async getPrescriptions(memberId?: string) {
    const qStr = memberId && memberId !== 'all' ? `?member_id=${memberId}` : '';
    return fetchClient(`/prescriptions${qStr}`);
  },

  async createPrescription(data: any) {
    return fetchClient('/prescriptions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updatePrescription(id: number | string, data: any) {
    return fetchClient(`/prescriptions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deletePrescription(id: number | string) {
    return fetchClient(`/prescriptions/${id}`, {
      method: 'DELETE',
    });
  },
};

// =========================================================================
// 6. MEDICAL REPORT OCR & GEMINI ANALYSIS API
// =========================================================================
export const reportsApi = {
  async uploadReport(formData: FormData) {
    return fetchClient('/reports/upload', {
      method: 'POST',
      body: formData,
    });
  },

  async getReports(memberId?: string) {
    const qStr = memberId && memberId !== 'all' ? `?member_id=${memberId}` : '';
    return fetchClient(`/reports${qStr}`);
  },

  async getReportById(id: number | string) {
    return fetchClient(`/reports/${id}`);
  },

  async analyzeReport(id: number | string) {
    return fetchClient(`/reports/${id}/analyze`, {
      method: 'POST',
    });
  },

  async deleteReport(id: number | string) {
    return fetchClient(`/reports/${id}`, {
      method: 'DELETE',
    });
  },

  getDownloadUrl(id: number | string): string {
    return `${API_BASE}/reports/${id}/download`;
  },

  async downloadReport(id: number | string, fileName?: string): Promise<void> {
    const token = getStoredToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE}/reports/${id}/download`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      throw new Error(errData?.message || 'Unable to download report.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || `medical-report-${id}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
