/** Every Pro feature. Free features are not listed: they are always available. */
export const Features = {
  UNLIMITED_CUSTOM_SONGS: 'UNLIMITED_CUSTOM_SONGS',
  SETLISTS: 'SETLISTS',
  CUSTOM_SECTIONS: 'CUSTOM_SECTIONS',
  IMPORT_EXPORT: 'IMPORT_EXPORT',
} as const;

export type FeatureId = (typeof Features)[keyof typeof Features];

export const ALL_PRO_FEATURES: readonly FeatureId[] = Object.values(Features);

/** Custom songs a Free user may create. Bundled songs do not count. */
export const FREE_CUSTOM_SONG_LIMIT = 5;

/**
 * Where entitlements come from. Milestone 1 uses DevFlagEntitlementSource; a store
 * purchase provider can implement this interface later without touching any feature code.
 */
export interface EntitlementSource {
  getEntitlements(): ReadonlySet<FeatureId>;
  subscribe(listener: () => void): () => void;
  /** False until the entitlements are known (a store may still be answering). Assumed true when missing. */
  isReady?(): boolean;
}

/** Grants everything when the development flag is on, and only in development builds. */
export class DevFlagEntitlementSource implements EntitlementSource {
  private readonly entitlements: ReadonlySet<FeatureId>;

  constructor(forcePro: boolean, isDevelopmentBuild: boolean = typeof __DEV__ !== 'undefined' && __DEV__) {
    this.entitlements = new Set(forcePro && isDevelopmentBuild ? ALL_PRO_FEATURES : []);
  }

  getEntitlements(): ReadonlySet<FeatureId> {
    return this.entitlements;
  }

  subscribe(): () => void {
    return () => undefined;
  }
}

export class PremiumFeatureError extends Error {
  readonly featureId: FeatureId;

  constructor(featureId: FeatureId) {
    super(`"${featureId}" requires Chord Glance Pro.`);
    this.name = 'PremiumFeatureError';
    this.featureId = featureId;
  }
}

export function isPremiumFeatureError(error: unknown): error is PremiumFeatureError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'PremiumFeatureError' &&
    typeof (error as { featureId?: unknown }).featureId === 'string'
  );
}

export class PremiumService {
  constructor(private readonly source: EntitlementSource) {}

  hasFeature(featureId: FeatureId): boolean {
    return this.source.getEntitlements().has(featureId);
  }

  /** Throws PremiumFeatureError when the feature is not unlocked. Call it in business logic, not only in the UI. */
  requireFeature(featureId: FeatureId): void {
    if (!this.hasFeature(featureId)) {
      throw new PremiumFeatureError(featureId);
    }
  }

  /** True when every Pro feature is unlocked. */
  isPro(): boolean {
    return ALL_PRO_FEATURES.every((featureId) => this.hasFeature(featureId));
  }

  getEntitlements(): ReadonlySet<FeatureId> {
    return this.source.getEntitlements();
  }

  /** True once the Pro status is known. Wait for it before showing ads. */
  isReady(): boolean {
    return this.source.isReady?.() ?? true;
  }

  subscribe(listener: () => void): () => void {
    return this.source.subscribe(listener);
  }
}
