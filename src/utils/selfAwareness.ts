export interface SelfAwarenessPermissions {
  externalApps: boolean;
  notifications: boolean;
  clipboard: boolean;
  haptics: boolean;
  deviceInfo: boolean;
}

export const DEFAULT_SELF_AWARENESS_PERMISSIONS: SelfAwarenessPermissions = {
  externalApps: true,
  notifications: true,
  clipboard: true,
  haptics: true,
  deviceInfo: true,
};

export type SelfAwarenessActionType =
  | 'open_url'
  | 'notify'
  | 'vibrate'
  | 'copy'
  | 'device_status'
  | 'switch_theme'
  | 'switch_workspace'
  | 'open_settings';

export interface SelfAwarenessAction {
  type: SelfAwarenessActionType;
  label: string;
  description: string;
  url?: string;
  message?: string;
  target?: string;
  requiresPermission: keyof SelfAwarenessPermissions | 'none';
}

const KNOWN_APPS: Array<{ names: string[]; label: string; url: string; searchUrl?: (q: string) => string }> = [
  {
    names: ['youtube', 'yt'],
    label: 'YouTube',
    url: 'https://www.youtube.com',
    searchUrl: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  },
  {
    names: ['google', 'search'],
    label: 'Google',
    url: 'https://www.google.com',
    searchUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    names: ['github'],
    label: 'GitHub',
    url: 'https://github.com',
    searchUrl: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    names: ['spotify'],
    label: 'Spotify',
    url: 'https://open.spotify.com',
    searchUrl: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
  },
  {
    names: ['gmail', 'email', 'mail'],
    label: 'Gmail',
    url: 'https://mail.google.com',
  },
  {
    names: ['maps', 'google maps'],
    label: 'Google Maps',
    url: 'https://maps.google.com',
    searchUrl: (q) => `https://www.google.com/maps/search/${encodeURIComponent(q)}`,
  },
  {
    names: ['calendar', 'google calendar'],
    label: 'Google Calendar',
    url: 'https://calendar.google.com',
  },
  {
    names: ['reddit'],
    label: 'Reddit',
    url: 'https://www.reddit.com',
  },
  {
    names: ['wikipedia', 'wiki'],
    label: 'Wikipedia',
    url: 'https://www.wikipedia.org',
    searchUrl: (q) => `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}`,
  },
  {
    names: ['x', 'twitter'],
    label: 'X',
    url: 'https://x.com',
  },
  {
    names: ['instagram', 'ig'],
    label: 'Instagram',
    url: 'https://www.instagram.com',
  },
  {
    names: ['tiktok'],
    label: 'TikTok',
    url: 'https://www.tiktok.com',
  },
];

export function parseSelfAwarenessCommand(rawPrompt: string): SelfAwarenessAction | null {
  const prompt = (rawPrompt || '').trim();
  if (!prompt || prompt.length > 220) return null;
  const lower = prompt.toLowerCase();

  // Internal workspace actions
  if (/^(open|go to|switch to|launch)\s+(ncode|code|coding|ncode 1\.6|ncode 1\.6 astra|ncode 2\.0|ncode 2\.0 nova)\b/i.test(prompt)) {
    return {
      type: 'switch_workspace',
      target: 'ncode',
      label: 'Open NCODE 2.0 Nova',
      description: 'Switching to the NCODE 2.0 Nova multi-agent coding workspace.',
      requiresPermission: 'none',
    };
  }
  if (/^(open|go to|switch to|launch)\s+(studio|studio 2\.1|studio 3\.0|image studio|video studio)\b/i.test(prompt)) {
    return {
      type: 'switch_workspace',
      target: 'studio',
      label: 'Open Studio 3.0',
      description: 'Switching to Studio 3.0 with interactive layers.',
      requiresPermission: 'none',
    };
  }
  if (/^(open|go to|show)\s+(vault|512mb|storage|photos|files)\b/i.test(prompt)) {
    return {
      type: 'open_settings',
      target: 'vault',
      label: 'Open 512 MB Vault',
      description: 'Opening your 512 MB Vault for memories, photos, and files.',
      requiresPermission: 'none',
    };
  }
  if (/^(open|go to|show)\s+(settings|developer mode|dev mode|notifications)\b/i.test(prompt)) {
    const tab = lower.includes('dev')
      ? 'developer'
      : lower.includes('notif')
        ? 'notifications'
        : 'general';
    return {
      type: 'open_settings',
      target: tab,
      label: `Open ${tab === 'developer' ? 'Developer Mode' : tab === 'notifications' ? 'Notifications' : 'Settings'}`,
      description: 'Opening your requested settings panel.',
      requiresPermission: 'none',
    };
  }

  // Theme switches
  if (/\b(dark mode|turn on dark|switch to dark)\b/i.test(lower)) {
    return {
      type: 'switch_theme',
      target: 'dark',
      label: 'Switch to Dark Mode',
      description: 'Updated theme to Dark Mode.',
      requiresPermission: 'none',
    };
  }
  if (/\b(light mode|turn on light|switch to light)\b/i.test(lower)) {
    return {
      type: 'switch_theme',
      target: 'light',
      label: 'Switch to Light Mode',
      description: 'Updated theme to Light Mode.',
      requiresPermission: 'none',
    };
  }

  // Notifications
  const notifyMatch = prompt.match(/^(?:send\s+(?:a\s+)?notification|notify\s+me|remind\s+me)(?:\s+(?:to|that|saying|:))?\s+(.+)/i);
  if (notifyMatch && notifyMatch[1].trim()) {
    return {
      type: 'notify',
      label: 'Send Notification',
      message: notifyMatch[1].trim().slice(0, 180),
      description: `Notification triggered: "${notifyMatch[1].trim().slice(0, 100)}"`,
      requiresPermission: 'notifications',
    };
  }

  // Haptics / vibration
  if (/^(vibrate|buzz|haptic|test vibration)(\s+my\s+phone)?[\s!.]*$/i.test(prompt)) {
    return {
      type: 'vibrate',
      label: 'Vibrate Device',
      description: 'Triggered device haptic pulse (if supported by your phone/browser).',
      requiresPermission: 'haptics',
    };
  }

  // Device status / time
  if (/^(device status|battery status|what(?:'s| is) the time|system status|my device)[\s?.!]*$/i.test(prompt)) {
    return {
      type: 'device_status',
      label: 'Read Device Status',
      description: 'Checked live device clock, screen size, connection, and storage info.',
      requiresPermission: 'deviceInfo',
    };
  }

  // Search on known app (e.g., "search YouTube for lofi beats" or "open YouTube and search cats")
  const searchAppMatch = prompt.match(
    /^(?:search|find|play|look up)\s+(?:on\s+)?(youtube|yt|google|github|spotify|maps|wikipedia|wiki)\s+(?:for\s+)?(.+)/i
  );
  if (searchAppMatch) {
    const appKey = searchAppMatch[1].toLowerCase();
    const query = searchAppMatch[2].trim();
    const app = KNOWN_APPS.find((a) => a.names.includes(appKey));
    if (app && app.searchUrl) {
      return {
        type: 'open_url',
        label: `Open ${app.label} Search`,
        url: app.searchUrl(query),
        description: `Ready to open ${app.label} for "${query}".`,
        requiresPermission: 'externalApps',
      };
    }
  }

  // Open known app (e.g., "open YouTube", "launch Spotify", "go to GitHub")
  const openAppMatch = prompt.match(
    /^(?:please\s+)?(?:open|launch|go to|visit)\s+(?:the\s+)?([a-z0-9.\s-]+?)[\s!.]*$/i
  );
  if (openAppMatch) {
    const target = openAppMatch[1].trim().toLowerCase();
    const matchedApp = KNOWN_APPS.find((a) => a.names.includes(target));
    if (matchedApp) {
      return {
        type: 'open_url',
        label: `Open ${matchedApp.label}`,
        url: matchedApp.url,
        description: `Prepared safe link to launch ${matchedApp.label}.`,
        requiresPermission: 'externalApps',
      };
    }
    // Safe explicit domain check (e.g., "open youtube.com" or "open example.org")
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(target) && !target.includes(' ')) {
      return {
        type: 'open_url',
        label: `Open ${target}`,
        url: `https://${target}`,
        description: `Prepared safe link to https://${target}.`,
        requiresPermission: 'externalApps',
      };
    }
  }

  return null;
}

/**
 * Triggers a safe external launch using a temporary anchor element instead of window.open.
 * Never throws inside sandboxed frames; always pair with an explicit clickable <a> card.
 */
export function triggerSafeAnchorLaunch(url: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const a = document.createElement('a');
    a.href = parsed.toString();
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}

export async function gatherDeviceStatusSummary(): Promise<string> {
  if (typeof navigator === 'undefined') return 'Device telemetry unavailable.';
  const now = new Date();
  const lines = [
    `Local time: ${now.toLocaleString()}`,
    `Status: ${navigator.onLine ? 'Online' : 'Offline'}`,
    `Platform: ${navigator.platform || 'Unknown'}`,
    `Viewport: ${typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : 'n/a'}`,
    `Language: ${navigator.language || 'en'}`,
  ];
  try {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
      storage?: { estimate?: () => Promise<{ usage?: number; quota?: number }> };
    };
    if (nav.getBattery) {
      const b = await nav.getBattery();
      lines.push(`Battery: ${Math.round(b.level * 100)}%${b.charging ? ' (charging)' : ''}`);
    }
    if (nav.storage?.estimate) {
      const est = await nav.storage.estimate();
      if (est.usage !== undefined && est.quota !== undefined) {
        lines.push(
          `Browser storage: ${(est.usage / (1024 * 1024)).toFixed(1)} MB used of ${(est.quota / (1024 * 1024)).toFixed(0)} MB quota`
        );
      }
    }
  } catch {
    // Optional APIs may be blocked
  }
  return lines.join(' · ');
}
