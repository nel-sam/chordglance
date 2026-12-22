import { ReactNode } from 'react';

import { FeatureId } from '../services/premium';
import { usePremium } from '../state/PremiumProvider';

/**
 * Renders children only when the feature is unlocked. This hides UI; the services
 * still enforce the rule with requireFeature.
 */
export function FeatureGate({
  feature,
  fallback = null,
  children,
}: {
  feature: FeatureId;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { hasFeature } = usePremium();
  return <>{hasFeature(feature) ? children : fallback}</>;
}
