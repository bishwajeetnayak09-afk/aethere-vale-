// CrazyGames HTML5 SDK v3 Wrapper
// Safe when running on CrazyGames, CrazyGames Local QA tool, or standalone offline.

export type CrazyEnvironment = 'crazygames' | 'local' | 'disabled';

interface CrazyAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown, errorData?: unknown) => void;
}

interface CrazyGameSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesSDKv3 {
  environment?: CrazyEnvironment;
  init: () => Promise<void>;
  game: {
    loadingStart: () => void;
    loadingStop: () => void;
    gameplayStart: () => void;
    gameplayStop: () => void;
    happytime: () => void;
    settings?: CrazyGameSettings;
    addSettingsChangeListener?: (listener: (settings: CrazyGameSettings) => void) => void;
    removeSettingsChangeListener?: (listener: (settings: CrazyGameSettings) => void) => void;
  };
  ad: {
    requestAd: (adType: 'midgame' | 'rewarded', callbacks: CrazyAdCallbacks) => void;
  };
  data: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    removeItem: (key: string) => void;
    clear: () => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

let sdkInitialized = false;
let sdkAvailable = false;
let gameplayActive = false;
let lastMidgameAdAt = 0;

function getRawSdk(): CrazyGamesSDKv3 | null {
  if (typeof window === 'undefined') return null;
  return window.CrazyGames?.SDK ?? null;
}

export function isCrazyGamesSdkActive(): boolean {
  return sdkInitialized && sdkAvailable;
}

export function isCrazyGamesAudioMuted(): boolean {
  const sdk = getRawSdk();
  if (!sdkInitialized || !sdkAvailable) return false;
  return Boolean(sdk?.game?.settings?.muteAudio);
}

export async function initCrazyGamesSDK(
  onSettingsChange?: (settings: { muteAudio: boolean }) => void
): Promise<{ available: boolean; environment: CrazyEnvironment; muteAudio: boolean }> {
  const sdk = getRawSdk();
  if (!sdk) {
    sdkInitialized = true;
    sdkAvailable = false;
    return { available: false, environment: 'disabled', muteAudio: false };
  }

  try {
    await sdk.init();
    const env: CrazyEnvironment = sdk.environment || 'disabled';
    sdkInitialized = true;
    sdkAvailable = env === 'crazygames' || env === 'local';

    if (sdkAvailable) {
      try {
        sdk.game.loadingStart();
        sdk.game.loadingStop();
      } catch {
        // Ignore optional loading hooks if unavailable
      }
      if (onSettingsChange && typeof sdk.game.addSettingsChangeListener === 'function') {
        sdk.game.addSettingsChangeListener((newSettings) => {
          onSettingsChange({ muteAudio: Boolean(newSettings?.muteAudio) });
        });
      }
    }

    return {
      available: sdkAvailable,
      environment: env,
      muteAudio: Boolean(sdk.game?.settings?.muteAudio),
    };
  } catch {
    sdkInitialized = true;
    sdkAvailable = false;
    return { available: false, environment: 'disabled', muteAudio: false };
  }
}

export function cgGameplayStart(): void {
  if (!sdkInitialized || !sdkAvailable || gameplayActive) return;
  const sdk = getRawSdk();
  if (!sdk) return;
  try {
    sdk.game.gameplayStart();
    gameplayActive = true;
  } catch {
    // Ignore SDK lifecycle errors
  }
}

export function cgGameplayStop(): void {
  if (!sdkInitialized || !sdkAvailable || !gameplayActive) return;
  const sdk = getRawSdk();
  if (!sdk) return;
  try {
    sdk.game.gameplayStop();
    gameplayActive = false;
  } catch {
    // Ignore SDK lifecycle errors
  }
}

export function cgHappytime(): void {
  if (!sdkInitialized || !sdkAvailable) return;
  const sdk = getRawSdk();
  if (!sdk) return;
  try {
    sdk.game.happytime();
  } catch {
    // Ignore SDK happytime errors
  }
}

export function cgDataGetItem(key: string): string | null {
  if (!sdkInitialized || !sdkAvailable) return null;
  const sdk = getRawSdk();
  try {
    return sdk?.data?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function cgDataSetItem(key: string, value: string): void {
  if (!sdkInitialized || !sdkAvailable) return;
  const sdk = getRawSdk();
  try {
    sdk?.data?.setItem(key, value);
  } catch {
    // Ignore storage quota or guest fallback errors
  }
}

export function cgDataRemoveItem(key: string): void {
  if (!sdkInitialized || !sdkAvailable) return;
  const sdk = getRawSdk();
  try {
    sdk?.data?.removeItem(key);
  } catch {
    // Ignore errors
  }
}

export function cgRequestMidgameAd(options: {
  onStart: () => void;
  onFinish: () => void;
}): void {
  const sdk = getRawSdk();
  const now = Date.now();
  // Cooldown 180s between midgame ads so combat respawns never feel intrusive
  if (!sdkInitialized || !sdkAvailable || !sdk || now - lastMidgameAdAt < 180_000) {
    options.onFinish();
    return;
  }
  lastMidgameAdAt = now;
  try {
    sdk.ad.requestAd('midgame', {
      adStarted: () => options.onStart(),
      adFinished: () => options.onFinish(),
      adError: () => options.onFinish(),
    });
  } catch {
    options.onFinish();
  }
}

export function cgRequestRewardedAd(options: {
  onStart: () => void;
  onReward: () => void;
  onFinish: (rewarded: boolean) => void;
}): void {
  const sdk = getRawSdk();
  if (!sdkInitialized || !sdkAvailable || !sdk) {
    options.onFinish(false);
    return;
  }
  try {
    sdk.ad.requestAd('rewarded', {
      adStarted: () => options.onStart(),
      adFinished: () => {
        options.onReward();
        options.onFinish(true);
      },
      adError: () => options.onFinish(false),
    });
  } catch {
    options.onFinish(false);
  }
}
