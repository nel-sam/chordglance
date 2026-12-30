import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import * as GoogleAds from 'react-native-google-mobile-ads';
import { CustomerInfo } from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';

import { revenueCat } from '../../services';
import { renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: false }));

type MockAd = { show: jest.Mock };
const interstitials = (GoogleAds as unknown as { __interstitials: MockAd[] }).__interstitials;

function info(pro: boolean): CustomerInfo {
  return { entitlements: { active: pro ? { chordglance_pro: { identifier: 'chordglance_pro' } } : {}, all: {} } } as unknown as CustomerInfo;
}

beforeEach(async () => {
  await resetAppData();
  act(() => revenueCat!.apply(info(false)));
});

const shown = () => interstitials.reduce((total, ad) => total + ad.show.mock.calls.length, 0);

describe('Ads for Free users', () => {
  it('asks for consent, then shows a banner on My Songs with a way to remove ads', async () => {
    renderApp('/');
    expect(await screen.findByTestId('banner-ad')).toBeTruthy();
    expect(GoogleAds.AdsConsent.gatherConsent).toHaveBeenCalled();
    fireEvent.press(screen.getByText('Remove ads – Upgrade to Pro'));
    await waitFor(() => expect(RevenueCatUI.presentPaywallIfNeeded).toHaveBeenCalled());
  });

  it('opens the paywall from the song counter', async () => {
    jest.mocked(RevenueCatUI.presentPaywallIfNeeded).mockClear();
    renderApp('/');
    fireEvent.press(await screen.findByLabelText(/^0 of 5 .*\. Upgrade to Pro$/));
    await waitFor(() => expect(RevenueCatUI.presentPaywallIfNeeded).toHaveBeenCalled());
  });

  it('shows a full-screen ad on the 5th song opened', async () => {
    const app = renderApp('/');
    await screen.findByTestId('banner-ad');
    // Let the full-screen ad finish loading.
    await act(async () => {});
    const before = shown();
    for (let song = 1; song <= 5; song += 1) {
      const song1 = await screen.findByText('House of the Rising Sun');
      await act(async () => {
        fireEvent.press(song1);
      });
      await waitFor(() => expect(app.getPathname()).toBe('/songs/1'));
      expect(shown()).toBe(before + (song === 5 ? 1 : 0));
      act(() => router.back());
      await waitFor(() => expect(app.getPathname()).toBe('/'));
    }
  }, 15000);

  it('removes the banner the moment Pro is bought', async () => {
    renderApp('/');
    expect(await screen.findByTestId('banner-ad')).toBeTruthy();
    act(() => revenueCat!.apply(info(true)));
    await waitFor(() => expect(screen.queryByTestId('banner-ad')).toBeNull());
  });

  it('offers the ad privacy choices in Settings', async () => {
    renderApp('/settings');
    fireEvent.press(await screen.findByText('Ad privacy choices'));
    await waitFor(() => expect(GoogleAds.AdsConsent.showPrivacyOptionsForm).toHaveBeenCalled());
  });
});
