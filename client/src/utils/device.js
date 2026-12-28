/**
 * Reliable device classification for UPI handoff vs. Desktop QR presentation.
 * Never relies solely on viewport width so narrow desktop browser windows
 * continue to receive the QR code modal rather than a broken mobile intent.
 * Unknown/ambiguous desktop environments default safely to 'desktop'.
 */
export function detectUpiDeviceEnvironment(overrides = {}) {
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const win = typeof window !== 'undefined' ? window : {};

  const ua = String(
    overrides.userAgent !== undefined ? overrides.userAgent : nav.userAgent || ''
  );
  const uaDataMobile =
    overrides.userAgentDataMobile !== undefined
      ? overrides.userAgentDataMobile
      : nav.userAgentData?.mobile;
  const maxTouchPoints = Number(
    overrides.maxTouchPoints !== undefined
      ? overrides.maxTouchPoints
      : nav.maxTouchPoints || 0
  );
  const hasCoarsePointer =
    overrides.hasCoarsePointer !== undefined
      ? overrides.hasCoarsePointer
      : Boolean(win.matchMedia?.('(pointer: coarse)')?.matches);

  // Explicit desktop OS markers always win over narrow window widths
  const isExplicitDesktopOs =
    /Windows NT|Win64|WOW64|Linux x86_64|CrOS/i.test(ua) ||
    (/Macintosh/i.test(ua) && maxTouchPoints <= 1);

  if (isExplicitDesktopOs && uaDataMobile !== true) {
    return 'desktop';
  }

  // Phone user agents (Android phone, iPhone, iPod, etc.)
  const isMobilePhoneUa =
    /Android.*Mobile|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  if (isMobilePhoneUa || uaDataMobile === true) {
    return 'mobile';
  }

  // Tablets (Android tablet or iPadOS) with touch/coarse pointer can open installed UPI apps
  const isTouchTablet =
    /Android/i.test(ua) ||
    /iPad/i.test(ua) ||
    (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  if (isTouchTablet && (hasCoarsePointer || maxTouchPoints > 1)) {
    return 'mobile';
  }

  // Safe fallback for desktop/laptop browsers or unrecognized environments
  return 'desktop';
}

/**
 * Safely invokes the mobile OS UPI payment handler via standard upi://pay deep link.
 * Schedules an optional fallback hint if the browser tab stays active/visible
 * (indicating no UPI application handled the intent).
 */
export function launchMobileUpiDeepLink(
  upiUri,
  { onFallbackHint, onError, fallbackDelayMs = 1600 } = {}
) {
  if (!upiUri || !upiUri.startsWith('upi://pay?')) {
    onError?.('Invalid UPI payment URI.');
    return () => {};
  }

  let timerId = null;
  let handledBlur = false;

  const cleanup = () => {
    if (timerId) window.clearTimeout(timerId);
    if (typeof window !== 'undefined') {
      window.removeEventListener('blur', handleAppSwitch);
      window.removeEventListener('pagehide', handleAppSwitch);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
  };

  const handleAppSwitch = () => {
    handledBlur = true;
    cleanup();
  };

  const handleVisibility = () => {
    if (document.visibilityState === 'hidden') {
      handledBlur = true;
      cleanup();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('blur', handleAppSwitch, { once: true });
    window.addEventListener('pagehide', handleAppSwitch, { once: true });
    document.addEventListener('visibilitychange', handleVisibility);

    timerId = window.setTimeout(() => {
      cleanup();
      if (!handledBlur && document.visibilityState !== 'hidden') {
        onFallbackHint?.();
      }
    }, fallbackDelayMs);

    try {
      window.location.assign(upiUri);
    } catch {
      cleanup();
      onError?.(
        'Could not launch a UPI app on this device. Use Copy UPI ID and Copy Amount instead.'
      );
    }
  }

  return cleanup;
}
