type TauriInvoke = <T = unknown>(
  cmd: string,
  args?: Record<string, unknown>
) => Promise<T>;

interface TauriInternalsWindow extends Window {
  __TAURI_INTERNALS__?: {
    invoke?: TauriInvoke;
  };
}

function getTauriInvoke(): TauriInvoke | null {
  if (typeof window === 'undefined') return null;
  const invoke = (window as TauriInternalsWindow).__TAURI_INTERNALS__?.invoke;
  return typeof invoke === 'function' ? invoke : null;
}

export function isTauriRuntime(): boolean {
  return getTauriInvoke() !== null;
}

export async function syncAutostartNative(enabled: boolean): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    await invoke('set_autostart', { enabled });
    return true;
  } catch {
    return false;
  }
}

export async function syncTrayResidentNative(enabled: boolean): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    await invoke('set_tray_resident', { enabled });
    return true;
  } catch {
    return false;
  }
}

export async function sendDesktopNotification(
  title: string,
  body: string
): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (invoke) {
    try {
      await invoke('send_desktop_notification', { title, body });
      return true;
    } catch {
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
