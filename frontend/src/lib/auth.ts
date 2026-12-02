const TOKEN_KEY = 'mr_token';

export type Session = {
  userId: string;
  email: string;
  name: string;
  role: 'Admin' | 'Manager' | 'Employee' | 'Customer';
  expiresAt: number;
};

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

export function getSession(): Session | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(
      atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
    ) as Record<string, string | number>;
    const role = payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] as Session['role'];
    const name = payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] as string;
    if (!role || !payload.sub || !payload.exp) return null;
    if (Number(payload.exp) * 1000 < Date.now()) {
      clearToken();
      return null;
    }
    return {
      userId: String(payload.sub),
      email: String(payload.email ?? ''),
      name: String(name ?? ''),
      role,
      expiresAt: Number(payload.exp),
    };
  } catch {
    clearToken();
    return null;
  }
}
