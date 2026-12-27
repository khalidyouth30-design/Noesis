export type AccountMode = 'live' | 'offline';

export interface OfflineDeveloperAccount {
  id: string;
  displayName: string;
  email: string;
  role: 'creator' | 'developer' | 'tester';
  notes?: string;
  createdAt: number;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  kind: 'info' | 'success' | 'action' | 'alert';
  read: boolean;
  createdAt: number;
}

export const OFFLINE_ACCOUNTS_STORAGE_KEY = 'noesis.dev.offlineAccounts.v26';
export const NOTIFICATIONS_STORAGE_KEY = 'noesis.notifications.v26';

export function createOfflineAccount(input: {
  displayName: string;
  email?: string;
  role?: 'creator' | 'developer' | 'tester';
  notes?: string;
}): OfflineDeveloperAccount {
  const cleanName = (input.displayName || '').trim().slice(0, 60) || 'Offline Dev';
  const cleanEmail =
    (input.email || '').trim().toLowerCase().slice(0, 120) ||
    `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.') || 'dev'}@offline.local`;
  return {
    id: `offline_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    displayName: cleanName,
    email: cleanEmail,
    role: input.role === 'creator' || input.role === 'tester' ? input.role : 'developer',
    notes: (input.notes || '').trim().slice(0, 200),
    createdAt: Date.now(),
  };
}

export function loadOfflineAccounts(): OfflineDeveloperAccount[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OFFLINE_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter(
          (a): a is OfflineDeveloperAccount =>
            Boolean(a && typeof a === 'object' && typeof (a as OfflineDeveloperAccount).id === 'string')
        )
      : [];
  } catch {
    return [];
  }
}

export function saveOfflineAccounts(accounts: OfflineDeveloperAccount[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(OFFLINE_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}

export function createNotificationItem(
  title: string,
  body: string,
  kind: AppNotification['kind'] = 'info'
): AppNotification {
  return {
    id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: title.slice(0, 90),
    body: body.slice(0, 280),
    kind,
    read: false,
    createdAt: Date.now(),
  };
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function sendBrowserNotificationIfPermitted(title: string, body: string): boolean {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}
