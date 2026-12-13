// Discreet Safety Mode: settings, app lock and neutral notifications.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export interface SafetySettings {
  discreet: boolean; // neutral app name, no incident titles or categories on the home list
  lockEnabled: boolean;
  pinHash: string | null;
  idleMinutes: number; // auto-lock after inactivity
  lockOnHide: boolean; // lock as soon as the tab or app is hidden
  showQuickExit: boolean;
  reminders: boolean; // follow-up reminders, always worded neutrally
}

const DEFAULTS: SafetySettings = {
  discreet: true,
  lockEnabled: false,
  pinHash: null,
  idleMinutes: 5,
  lockOnHide: false,
  showQuickExit: true,
  reminders: false,
};

const KEY = "notes-prefs"; // neutral storage key name on purpose

async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`notes-pin:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

interface Safety {
  settings: SafetySettings;
  update: (patch: Partial<SafetySettings>) => void;
  setPin: (pin: string) => Promise<void>;
  locked: boolean;
  lock: () => void;
  unlock: (pin: string) => Promise<boolean>;
  notify: () => void; // neutral system notification, never includes record details
}

const Ctx = createContext<Safety | null>(null);

function loadSettings(): SafetySettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<SafetySettings>) };
  } catch {
    /* ignore */
  }
  return DEFAULTS;
}

export function SafetyProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SafetySettings>(loadSettings);
  const canLock = settings.lockEnabled && !!settings.pinHash;
  const [locked, setLocked] = useState(canLock);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
    document.title = settings.discreet ? "Notes" : "SheEvidence";
  }, [settings]);

  const lock = useCallback(() => {
    if (canLock) setLocked(true);
  }, [canLock]);

  // Auto-lock on inactivity and, if chosen, when the tab is hidden.
  useEffect(() => {
    if (!canLock || locked) return;
    let timer = window.setTimeout(lock, settings.idleMinutes * 60_000);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lock, settings.idleMinutes * 60_000);
    };
    const onHide = () => {
      if (document.hidden && settings.lockOnHide) lock();
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [canLock, locked, lock, settings.idleMinutes, settings.lockOnHide]);

  const notify = useCallback(() => {
    if (!settings.reminders || !("Notification" in window) || Notification.permission !== "granted") return;
    // Neutral wording and a fixed tag: nothing about the record shows on a lock screen.
    new Notification("Notes", { body: "You have a note to look at.", tag: "notes-reminder", silent: true });
  }, [settings.reminders]);

  const value: Safety = {
    settings,
    update: (patch) => setSettings((s) => ({ ...s, ...patch })),
    setPin: async (pin) => {
      const pinHash = await hashPin(pin);
      setSettings((s) => ({ ...s, pinHash, lockEnabled: true }));
    },
    locked: locked && canLock,
    lock,
    unlock: async (pin) => {
      const ok = (await hashPin(pin)) === settings.pinHash;
      if (ok) setLocked(false);
      return ok;
    },
    notify,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSafety() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSafety outside SafetyProvider");
  return c;
}
