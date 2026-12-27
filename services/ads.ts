import { ADMOB, INTERSTITIAL_EVERY_SONGS, INTERSTITIAL_MIN_GAP_MS } from '../config/monetization';
import { KeyValueStorage, readJson } from './storage';

export const AD_PACING_STORAGE_KEY = 'chordglance.adPacing';

export type AdUnit = 'banner' | 'interstitial';

/** AdMob's test ad units, the same on both platforms' SDKs (TestIds in react-native-google-mobile-ads). */
export const TEST_AD_UNITS: Record<AdUnit, { ios: string; android: string }> = {
  banner: { ios: 'ca-app-pub-3940256099942544/2934735716', android: 'ca-app-pub-3940256099942544/6300978111' },
  interstitial: { ios: 'ca-app-pub-3940256099942544/4411468910', android: 'ca-app-pub-3940256099942544/1033173712' },
};

/** The ad unit for this platform: Google's test unit in development builds. Null where there are no ads (web). */
export function adUnitId(unit: AdUnit, os: string, development: boolean): string | null {
  if (os !== 'ios' && os !== 'android') return null;
  return development ? TEST_AD_UNITS[unit][os] : ADMOB[os][unit];
}

/** A full-screen ad that loads in the background and is shown when ready. */
export interface Interstitial {
  load(): void;
  show(): Promise<void>;
  /** Listen for the ad finishing loading, failing, or being closed. Returns an unsubscribe. */
  on(event: 'loaded' | 'error' | 'closed', listener: () => void): () => void;
}

/** The parts of the AdMob SDK (and Google's consent SDK, UMP) this app uses. */
export interface AdsSdk {
  /** Ask for consent where the law needs it (shows Google's form), and say whether ads may be requested. */
  gatherConsent(): Promise<{ canRequestAds: boolean; privacyOptionsRequired: boolean }>;
  showPrivacyOptions(): Promise<void>;
  initialize(): Promise<void>;
  createInterstitial(unitId: string): Interstitial;
}

export type AdsStatus = 'off' | 'starting' | 'on';

export interface AdsState {
  status: AdsStatus;
  /** Whether Settings must offer a way to change the ad consent choices (GDPR). */
  privacyOptionsRequired: boolean;
}

/**
 * Ads for Free users: Google's consent message first, then banners and a full-screen ad on every
 * INTERSTITIAL_EVERY_SONGS-th song opened, at least INTERSTITIAL_MIN_GAP_MS apart. Start it only
 * once the Pro status is known and the user is not Pro; stop it the moment they get Pro.
 */
export class AdsService {
  private state: AdsState = { status: 'off', privacyOptionsRequired: false };
  private readonly listeners = new Set<() => void>();
  private interstitial: Interstitial | null = null;
  private interstitialReady = false;
  private run = 0;
  private pacing = { opensSinceAd: 0, lastShownAt: 0 };
  private pacingLoaded: Promise<void> | null = null;

  constructor(
    private readonly sdk: AdsSdk | null,
    private readonly interstitialUnitId: string | null,
    private readonly storage: KeyValueStorage,
    private readonly now: () => number = Date.now,
  ) {}

  getState(): AdsState {
    return this.state;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Ask for consent and start the ads SDK. Does nothing if already started or starting. */
  async start(): Promise<void> {
    if (!this.sdk || this.state.status !== 'off') return;
    const run = ++this.run;
    this.setState({ status: 'starting' });
    try {
      const consent = await this.sdk.gatherConsent();
      if (run !== this.run) return;
      this.setState({ privacyOptionsRequired: consent.privacyOptionsRequired });
      if (!consent.canRequestAds) {
        this.setState({ status: 'off' });
        return;
      }
      await this.sdk.initialize();
      if (run !== this.run) return;
    } catch {
      if (run === this.run) this.setState({ status: 'off' });
      return;
    }
    this.setState({ status: 'on' });
    this.loadInterstitial();
  }

  /** No more ads, at once (Pro was bought or restored). */
  stop(): void {
    this.run += 1;
    this.interstitial = null;
    this.interstitialReady = false;
    if (this.state.status !== 'off') this.setState({ status: 'off' });
  }

  /** Let the person change their ad consent choices. */
  async showPrivacyOptions(): Promise<void> {
    await this.sdk?.showPrivacyOptions();
  }

  /**
   * A song is being opened from My Songs. Shows the full-screen ad when it is due and loaded;
   * otherwise the song just opens, and the ad waits for a later one.
   */
  async songOpened(): Promise<boolean> {
    await this.loadPacing();
    this.pacing.opensSinceAd += 1;
    const due =
      this.pacing.opensSinceAd >= INTERSTITIAL_EVERY_SONGS &&
      this.now() - this.pacing.lastShownAt >= INTERSTITIAL_MIN_GAP_MS;
    const ad = this.interstitial;
    const show = due && this.state.status === 'on' && ad !== null && this.interstitialReady;
    if (show) {
      this.pacing = { opensSinceAd: 0, lastShownAt: this.now() };
      this.interstitialReady = false;
    }
    void this.savePacing();
    if (!show) return false;
    try {
      await ad.show();
      return true;
    } catch {
      return false;
    }
  }

  private loadInterstitial() {
    if (!this.sdk || !this.interstitialUnitId || this.state.status !== 'on') return;
    const ad = this.sdk.createInterstitial(this.interstitialUnitId);
    this.interstitial = ad;
    this.interstitialReady = false;
    ad.on('loaded', () => {
      if (this.interstitial === ad) this.interstitialReady = true;
    });
    // Load the next one as soon as this one is closed, ready for a later song.
    ad.on('closed', () => {
      if (this.interstitial === ad) this.loadInterstitial();
    });
    ad.on('error', () => {
      if (this.interstitial === ad) this.interstitialReady = false;
    });
    ad.load();
  }

  private loadPacing(): Promise<void> {
    this.pacingLoaded ??= readJson(this.storage, AD_PACING_STORAGE_KEY).then((result) => {
      const value = result.status === 'ok' ? (result.value as Partial<typeof this.pacing>) : {};
      this.pacing = {
        opensSinceAd: Number.isFinite(value?.opensSinceAd) ? Number(value.opensSinceAd) : 0,
        lastShownAt: Number.isFinite(value?.lastShownAt) ? Number(value.lastShownAt) : 0,
      };
    });
    return this.pacingLoaded;
  }

  private async savePacing() {
    try {
      await this.storage.setItem(AD_PACING_STORAGE_KEY, JSON.stringify(this.pacing));
    } catch {
      // Losing the count only means an ad comes a little later.
    }
  }

  private setState(changes: Partial<AdsState>) {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((listener) => listener());
  }
}
