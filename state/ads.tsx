import { useEffect, useSyncExternalStore } from 'react';

import { adsService } from '../services';
import { AdsState } from '../services/ads';
import { usePremium } from './PremiumProvider';

/**
 * Starts ads once the Pro status is known and the user is Free, and stops them the moment the
 * user has Pro. Pro users never see the consent message or an ad, not even at launch.
 */
export function AdsController() {
  const { ready, isPro } = usePremium();
  useEffect(() => {
    if (!ready) return;
    if (isPro) {
      adsService.stop();
    } else {
      void adsService.start();
    }
  }, [ready, isPro]);
  return null;
}

/** Ads state, plus whether ads may show right now. */
export function useAds(): AdsState & { showAds: boolean } {
  const state = useSyncExternalStore(
    (listener) => adsService.subscribe(listener),
    () => adsService.getState(),
  );
  const { ready, isPro } = usePremium();
  return { ...state, showAds: state.status === 'on' && ready && !isPro };
}
