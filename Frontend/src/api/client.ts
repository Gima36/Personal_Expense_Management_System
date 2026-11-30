export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  bio: string;
  currency: string;
  preferences: {
    emailNotifications: boolean;
    budgetAlerts: boolean;
    weeklySummary: boolean;
    paymentReminders: boolean;
    goalUpdates: boolean;
  };
  createdAt: string;
  lastLoginAt?: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
}

export interface CodeResponse {
  message: string;
  sentTo?: string;
  /** Only present in development when email/SMS sending isn't configured on the server. */
  devCode?: string;
}

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const TOKEN_KEY = 'moneymate_token';

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* ignore */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

/** Called when any request comes back 401, so the app can log the user out. */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const isForm = options.body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(isForm || options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: isForm ? (options.body as FormData) : options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }

  if (!res.ok) {
    const d = (data ?? {}) as { message?: string; fields?: Record<string, string> };
    const suspended = res.status === 403 && d.fields?.code === 'SUSPENDED';
    if ((res.status === 401 || suspended) && token && !path.startsWith('/auth/')) onUnauthorized?.();
    throw new ApiError(
      d.message || (res.status >= 500 ? 'The server is not responding. Is the backend running?' : 'Request failed.'),
      res.status,
      d.fields,
    );
  }
  return data as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
