import { describe, expect, it, jest } from '@jest/globals';
import {
  ALL_PRO_FEATURES,
  DevFlagEntitlementSource,
  EntitlementSource,
  FeatureId,
  Features,
  isPremiumFeatureError,
  PremiumFeatureError,
  PremiumService,
} from '../premium';

describe('DevFlagEntitlementSource', () => {
  it('grants nothing when the flag is off', () => {
    const service = new PremiumService(new DevFlagEntitlementSource(false, true));
    expect(service.isPro()).toBe(false);
    ALL_PRO_FEATURES.forEach((feature) => expect(service.hasFeature(feature)).toBe(false));
  });

  it('grants every Pro feature when the flag is on in a development build', () => {
    const service = new PremiumService(new DevFlagEntitlementSource(true, true));
    expect(service.isPro()).toBe(true);
    ALL_PRO_FEATURES.forEach((feature) => expect(service.hasFeature(feature)).toBe(true));
  });

  it('ignores the flag in production builds', () => {
    const service = new PremiumService(new DevFlagEntitlementSource(true, false));
    expect(service.isPro()).toBe(false);
  });
});

describe('PremiumService', () => {
  it('throws a recognisable error from requireFeature', () => {
    const service = new PremiumService(new DevFlagEntitlementSource(false, true));
    let caught: unknown;
    try {
      service.requireFeature(Features.SETLISTS);
    } catch (error) {
      caught = error;
    }
    expect(isPremiumFeatureError(caught)).toBe(true);
    expect((caught as PremiumFeatureError).featureId).toBe(Features.SETLISTS);
    expect(isPremiumFeatureError(new Error('other'))).toBe(false);
  });

  it('works with any entitlement source, so a payment provider can replace the flag', () => {
    let granted = new Set<FeatureId>([Features.SETLISTS]);
    const listeners = new Set<() => void>();
    const source: EntitlementSource = {
      getEntitlements: () => granted,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const service = new PremiumService(source);
    const onChange = jest.fn();
    service.subscribe(onChange);

    expect(service.hasFeature(Features.SETLISTS)).toBe(true);
    expect(service.hasFeature(Features.UNLIMITED_CUSTOM_SONGS)).toBe(false);
    expect(service.isPro()).toBe(false);

    granted = new Set(ALL_PRO_FEATURES);
    listeners.forEach((listener) => listener());
    expect(onChange).toHaveBeenCalled();
    expect(service.isPro()).toBe(true);
  });
});
