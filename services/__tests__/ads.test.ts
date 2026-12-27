import { describe, expect, it, jest } from '@jest/globals';

import { AD_PACING_STORAGE_KEY, adUnitId, AdsSdk, AdsService, Interstitial } from '../ads';
import { KeyValueStorage } from '../storage';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: async (key) => data[key] ?? null,
    setItem: async (key, value) => {
      data[key] = value;
    },
  };
}

function fakeSdk(consent = { canRequestAds: true, privacyOptionsRequired: false }) {
  const ads: (Interstitial & { fire: (event: 'loaded' | 'error' | 'closed') => void; show: jest.Mock })[] = [];
  const sdk = {
    gatherConsent: jest.fn(async () => consent),
    showPrivacyOptions: jest.fn(async () => undefined),
    initialize: jest.fn(async () => undefined),
    createInterstitial: jest.fn(() => {
      const listeners: Record<string, (() => void)[]> = {};
      const ad = {
        load: jest.fn(),
        show: jest.fn(async () => undefined),
        on: (event: string, listener: () => void) => {
          (listeners[event] ??= []).push(listener);
          return () => undefined;
        },
        fire: (event: string) => (listeners[event] ?? []).forEach((listener) => listener()),
      };
      ads.push(ad);
      return ad;
    }),
  } satisfies AdsSdk;
  return { sdk, ads };
}

const MINUTE = 60 * 1000;

describe('adUnitId', () => {
  it('uses Google test ads in development and the real units in release builds', () => {
    expect(adUnitId('banner', 'ios', true)).toBe('ca-app-pub-3940256099942544/2934735716');
    expect(adUnitId('interstitial', 'android', true)).toBe('ca-app-pub-3940256099942544/1033173712');
    expect(adUnitId('banner', 'ios', false)).toBe('ca-app-pub-8911581163547766/5510093227');
    expect(adUnitId('interstitial', 'android', false)).toBe('ca-app-pub-8911581163547766/4015059051');
    expect(adUnitId('banner', 'web', false)).toBeNull();
  });
});

describe('AdsService', () => {
  it('asks for consent before starting the ads SDK, then preloads a full-screen ad', async () => {
    const { sdk, ads } = fakeSdk({ canRequestAds: true, privacyOptionsRequired: true });
    const service = new AdsService(sdk, 'unit', memoryStorage());
    await service.start();
    expect(sdk.gatherConsent).toHaveBeenCalled();
    expect(sdk.initialize).toHaveBeenCalled();
    expect(service.getState()).toEqual({ status: 'on', privacyOptionsRequired: true });
    expect(ads[0].load).toHaveBeenCalled();
  });

  it('shows no ads when consent does not allow them, or the SDK fails', async () => {
    const { sdk } = fakeSdk({ canRequestAds: false, privacyOptionsRequired: true });
    const service = new AdsService(sdk, 'unit', memoryStorage());
    await service.start();
    expect(sdk.initialize).not.toHaveBeenCalled();
    expect(service.getState().status).toBe('off');

    const broken = fakeSdk().sdk;
    broken.initialize.mockRejectedValueOnce(new Error('no network'));
    const other = new AdsService(broken, 'unit', memoryStorage());
    await other.start();
    expect(other.getState().status).toBe('off');
  });

  it('shows the full-screen ad on every 5th song, at least 3 minutes apart', async () => {
    let now = 10 * MINUTE;
    const { sdk, ads } = fakeSdk();
    const service = new AdsService(sdk, 'unit', memoryStorage(), () => now);
    await service.start();
    ads[0].fire('loaded');

    for (let song = 1; song <= 4; song += 1) expect(await service.songOpened()).toBe(false);
    expect(await service.songOpened()).toBe(true);
    expect(ads[0].show).toHaveBeenCalledTimes(1);

    // The next ad loads once this one is closed.
    ads[0].fire('closed');
    ads[1].fire('loaded');
    for (let song = 1; song <= 5; song += 1) expect(await service.songOpened()).toBe(false);
    now += 3 * MINUTE;
    expect(await service.songOpened()).toBe(true);
  });

  it('waits for a later song when the ad is not loaded yet', async () => {
    const { sdk, ads } = fakeSdk();
    const service = new AdsService(sdk, 'unit', memoryStorage(), () => 10 * MINUTE);
    await service.start();
    for (let song = 1; song <= 5; song += 1) expect(await service.songOpened()).toBe(false);
    ads[0].fire('loaded');
    expect(await service.songOpened()).toBe(true);
  });

  it('keeps the count between launches', async () => {
    const storage = memoryStorage({ [AD_PACING_STORAGE_KEY]: JSON.stringify({ opensSinceAd: 4, lastShownAt: 0 }) });
    const { sdk, ads } = fakeSdk();
    const service = new AdsService(sdk, 'unit', storage, () => 10 * MINUTE);
    await service.start();
    ads[0].fire('loaded');
    expect(await service.songOpened()).toBe(true);
    expect(JSON.parse(storage.data[AD_PACING_STORAGE_KEY])).toEqual({ opensSinceAd: 0, lastShownAt: 10 * MINUTE });
  });

  it('stops at once, even while consent is still being asked', async () => {
    let answer!: (value: { canRequestAds: boolean; privacyOptionsRequired: boolean }) => void;
    const { sdk, ads } = fakeSdk();
    sdk.gatherConsent.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const service = new AdsService(sdk, 'unit', memoryStorage(), () => 10 * MINUTE);
    const starting = service.start();
    service.stop();
    answer({ canRequestAds: true, privacyOptionsRequired: false });
    await starting;
    expect(sdk.initialize).not.toHaveBeenCalled();
    expect(service.getState().status).toBe('off');
    expect(ads).toHaveLength(0);
  });

  it('shows nothing after being stopped', async () => {
    const { sdk, ads } = fakeSdk();
    const service = new AdsService(sdk, 'unit', memoryStorage({ [AD_PACING_STORAGE_KEY]: '{"opensSinceAd":9}' }), () => 10 * MINUTE);
    await service.start();
    ads[0].fire('loaded');
    service.stop();
    expect(await service.songOpened()).toBe(false);
    expect(ads[0].show).not.toHaveBeenCalled();
  });

  it('does nothing where there are no ads', async () => {
    const service = new AdsService(null, null, memoryStorage());
    await service.start();
    expect(service.getState().status).toBe('off');
    expect(await service.songOpened()).toBe(false);
  });
});
