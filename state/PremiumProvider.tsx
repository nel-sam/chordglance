import { createContext, ReactNode, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';

import { premiumService as defaultPremiumService } from '../services';
import { FeatureId, PremiumService } from '../services/premium';

const PremiumContext = createContext<PremiumService>(defaultPremiumService);

export function PremiumProvider({ service, children }: { service?: PremiumService; children: ReactNode }) {
  return (
    <PremiumContext.Provider value={service ?? defaultPremiumService}>{children}</PremiumContext.Provider>
  );
}

export function usePremium() {
  const service = useContext(PremiumContext);
  const subscribe = useCallback((listener: () => void) => service.subscribe(listener), [service]);
  const entitlements = useSyncExternalStore(subscribe, () => service.getEntitlements());

  return useMemo(
    () => ({
      isPro: service.isPro(),
      /** False until the Pro status is known. Never show an ad before this is true. */
      ready: service.isReady(),
      hasFeature: (featureId: FeatureId) => entitlements.has(featureId),
      requireFeature: (featureId: FeatureId) => service.requireFeature(featureId),
    }),
    // entitlements changes whenever the source reports new purchases.
    [service, entitlements],
  );
}
