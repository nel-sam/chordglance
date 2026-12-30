import { describe, expect, it, jest } from '@jest/globals';
import type { CustomerInfo } from 'react-native-purchases';

import { ALL_PRO_FEATURES, PremiumService } from '../premium';
import { PurchasesClient, RevenueCatEntitlementSource } from '../revenueCat';

function info(pro: boolean): CustomerInfo {
  return { entitlements: { active: pro ? { chordglance_pro: { identifier: 'chordglance_pro' } } : {}, all: {} } } as unknown as CustomerInfo;
}

function fakeClient(answer: Promise<CustomerInfo> = Promise.resolve(info(false))) {
  let listener: ((value: CustomerInfo) => void) | undefined;
  const client = {
    configure: jest.fn(),
    getCustomerInfo: jest.fn(() => answer),
    addCustomerInfoUpdateListener: jest.fn((next: (value: CustomerInfo) => void) => {
      listener = next;
    }),
    restorePurchases: jest.fn(() => Promise.resolve(info(true))),
    getAppUserID: jest.fn(() => Promise.resolve('$RCAnonymousID:abc')),
  } satisfies PurchasesClient;
  return { client, update: (value: CustomerInfo) => listener!(value) };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('RevenueCatEntitlementSource', () => {
  it('is not ready until RevenueCat answers, then unlocks every feature for the pro entitlement', async () => {
    let answer!: (value: CustomerInfo) => void;
    const { client } = fakeClient(new Promise((resolve) => (answer = resolve)));
    const source = new RevenueCatEntitlementSource(client, 'appl_key');
    const service = new PremiumService(source);
    source.start();
    expect(client.configure).toHaveBeenCalledWith('appl_key');
    expect(service.isReady()).toBe(false);
    expect(service.isPro()).toBe(false);

    answer(info(true));
    await flush();
    expect(service.isReady()).toBe(true);
    expect(service.isPro()).toBe(true);
    ALL_PRO_FEATURES.forEach((feature) => expect(service.hasFeature(feature)).toBe(true));
  });

  it('follows purchases and refunds as RevenueCat reports them, telling subscribers', async () => {
    const { client, update } = fakeClient();
    const source = new RevenueCatEntitlementSource(client, 'goog_key');
    const service = new PremiumService(source);
    const onChange = jest.fn();
    service.subscribe(onChange);
    source.start();
    await flush();
    expect(service.isPro()).toBe(false);

    update(info(true));
    expect(service.isPro()).toBe(true);
    update(info(false));
    expect(service.isPro()).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('counts as Free, but ready, when RevenueCat cannot answer', async () => {
    const { client } = fakeClient(Promise.reject(new Error('offline')));
    const source = new RevenueCatEntitlementSource(client, 'appl_key');
    source.start();
    await flush();
    expect(source.isReady()).toBe(true);
    expect(source.getEntitlements().size).toBe(0);
  });

  it('is Free and ready at once where purchases are not sold', async () => {
    const source = new RevenueCatEntitlementSource(null, null);
    source.start();
    expect(source.isReady()).toBe(true);
    expect(await source.restore()).toBe(false);
    expect(await source.supportId()).toBeNull();
  });

  it('connects only once', () => {
    const { client } = fakeClient();
    const source = new RevenueCatEntitlementSource(client, 'appl_key');
    source.start();
    source.start();
    expect(client.configure).toHaveBeenCalledTimes(1);
  });

  it('restores Pro and gives the anonymous id as the support id', async () => {
    const { client } = fakeClient();
    const source = new RevenueCatEntitlementSource(client, 'appl_key');
    source.start();
    expect(await source.restore()).toBe(true);
    expect(new PremiumService(source).isPro()).toBe(true);
    expect(await source.supportId()).toBe('$RCAnonymousID:abc');
  });
});
