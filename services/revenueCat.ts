import type { CustomerInfo } from 'react-native-purchases';

import { PRO_ENTITLEMENT_ID } from '../config/monetization';
import { ALL_PRO_FEATURES, EntitlementSource, FeatureId } from './premium';

/** The parts of the RevenueCat SDK this app uses, so tests can stand in for it. */
export interface PurchasesClient {
  configure(apiKey: string): void;
  getCustomerInfo(): Promise<CustomerInfo>;
  addCustomerInfoUpdateListener(listener: (info: CustomerInfo) => void): void;
  restorePurchases(): Promise<CustomerInfo>;
  getAppUserID(): Promise<string>;
}

export function hasPro(info: CustomerInfo): boolean {
  return info.entitlements.active[PRO_ENTITLEMENT_ID] !== undefined;
}

/**
 * Pro from RevenueCat's `chordglance_pro` entitlement, with an anonymous RevenueCat user (the app has no
 * accounts). RevenueCat keeps the last known status on the device, and tells us about purchases,
 * restores and refunds as they happen. The status is not known until RevenueCat first answers:
 * ads must wait for isReady() so a Pro user never sees one.
 */
export class RevenueCatEntitlementSource implements EntitlementSource {
  private entitlements: ReadonlySet<FeatureId> = new Set();
  private ready = false;
  private started = false;
  private readonly listeners = new Set<() => void>();

  /** Without a client or key (web), the user is Free and the status is known straight away. */
  constructor(
    private readonly client: PurchasesClient | null,
    private readonly apiKey: string | null,
  ) {}

  /** Connect to RevenueCat. Safe to call more than once. */
  start(): void {
    if (this.started) return;
    this.started = true;
    const client = this.client;
    if (!client || !this.apiKey) {
      this.markReady();
      return;
    }
    try {
      client.configure(this.apiKey);
      client.addCustomerInfoUpdateListener((info) => this.apply(info));
    } catch {
      this.markReady();
      return;
    }
    client.getCustomerInfo().then(
      (info) => this.apply(info),
      () => this.markReady(),
    );
  }

  /** Ask the store for earlier purchases. Resolves true when Pro is active afterwards. */
  async restore(): Promise<boolean> {
    if (!this.client) return false;
    const info = await this.client.restorePurchases();
    this.apply(info);
    return hasPro(info);
  }

  /** The anonymous RevenueCat user id, for granting Pro by hand. Null when there is none. */
  async supportId(): Promise<string | null> {
    if (!this.client || !this.started || !this.apiKey) return null;
    try {
      return await this.client.getAppUserID();
    } catch {
      return null;
    }
  }

  apply(info: CustomerInfo): void {
    this.entitlements = new Set(hasPro(info) ? ALL_PRO_FEATURES : []);
    this.ready = true;
    this.emit();
  }

  isReady(): boolean {
    return this.ready;
  }

  getEntitlements(): ReadonlySet<FeatureId> {
    return this.entitlements;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private markReady() {
    if (this.ready) return;
    this.ready = true;
    // A new snapshot, so subscribers re-read the ready state.
    this.entitlements = new Set(this.entitlements);
    this.emit();
  }

  private emit() {
    this.listeners.forEach((listener) => listener());
  }
}
