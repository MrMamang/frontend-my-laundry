export interface NetworkSnapshot {
  isConnected: boolean;
  isInternetReachable: boolean | null;
}

export interface OfflineUiState {
  isOffline: boolean;
  bannerMessage: string | null;
  mutationsDisabled: boolean;
}

/** Derives UI offline banner and mutation-guard state from NetInfo snapshot. */
export function evaluateOfflineState(snapshot: NetworkSnapshot): OfflineUiState {
  const isOffline = !snapshot.isConnected || snapshot.isInternetReachable === false;
  return {
    isOffline,
    bannerMessage: isOffline ? 'Mode Offline: Menampilkan data tersimpan' : null,
    mutationsDisabled: isOffline,
  };
}

/** Throws explicit guard error if a mutation (POST/PATCH/DELETE) is triggered offline. */
export function assertOnlineForMutation(snapshot: NetworkSnapshot): void {
  const { mutationsDisabled } = evaluateOfflineState(snapshot);
  if (mutationsDisabled) {
    throw new Error('Perangkat sedang offline. Perubahan data dinonaktifkan sementara.');
  }
}

export type AppLifecycleState = 'active' | 'background' | 'inactive';

export interface LifecycleHandlers {
  onForegroundRefetch: () => void;
  onBackgroundPauseGps: () => void;
}

/** Handles React Native AppState transitions to prevent battery drain and keep data fresh. */
export function handleAppStateTransition(
  prevState: AppLifecycleState,
  nextState: AppLifecycleState,
  handlers: LifecycleHandlers,
): void {
  if (prevState !== 'active' && nextState === 'active') {
    handlers.onForegroundRefetch();
  }
  if (nextState === 'background' || nextState === 'inactive') {
    handlers.onBackgroundPauseGps();
  }
}

export interface RemovableSubscription {
  remove: () => void;
}

/**
 * Registers AppState + Location subscriptions and returns a single deterministic
 * cleanup function to prevent listener leaks across screen unmounts.
 */
export function bindLifecycleAndGpsSubscriptions(
  registerAppState: (cb: (state: AppLifecycleState) => void) => RemovableSubscription,
  registerGpsWatcher: () => RemovableSubscription | null,
  onForegroundRefetch: () => void,
): () => void {
  let currentState: AppLifecycleState = 'active';
  let gpsSub: RemovableSubscription | null = registerGpsWatcher();

  const appStateSub = registerAppState((nextState) => {
    handleAppStateTransition(currentState, nextState, {
      onForegroundRefetch: () => {
        if (!gpsSub) {
          gpsSub = registerGpsWatcher();
        }
        onForegroundRefetch();
      },
      onBackgroundPauseGps: () => {
        if (gpsSub) {
          gpsSub.remove();
          gpsSub = null;
        }
      },
    });
    currentState = nextState;
  });

  return () => {
    appStateSub.remove();
    if (gpsSub) {
      gpsSub.remove();
      gpsSub = null;
    }
  };
}
