const TOKEN_KEY = 'axis-auth-token';
const USER_KEY = 'axis-auth-user';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getAuthUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(token, user) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage failures
  }
}

export function isAuthenticated() {
  return Boolean(getAuthToken() && getAuthUser());
}

export async function verifyAuthSession() {
  const token = getAuthToken();
  if (!token) {
    return null;
  }
  try {
    const response = await fetch('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (response.status === 401) {
      clearAuthSession();
      return null;
    }
    if (!response.ok) {
      return getAuthUser();
    }
    const data = await response.json();
    if (data?.user) {
      saveAuthSession(token, data.user);
      return data.user;
    }
    return getAuthUser();
  } catch {
    // Backend temporarily unreachable; retain cached user if present
    return getAuthUser();
  }
}
