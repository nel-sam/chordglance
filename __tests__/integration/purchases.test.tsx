import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Clipboard from 'expo-clipboard';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import Purchases, { CustomerInfo } from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';

import { revenueCat } from '../../services';
import { renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: false }));

function info(pro: boolean): CustomerInfo {
  return { entitlements: { active: pro ? { chordglance_pro: { identifier: 'chordglance_pro' } } : {}, all: {} } } as unknown as CustomerInfo;
}

beforeEach(async () => {
  await resetAppData();
  // The service is shared by every test in this file: start each one as a Free user.
  act(() => revenueCat!.apply(info(false)));
  jest.clearAllMocks();
});

describe('Buying Pro', () => {
  it('opens the paywall from Settings', async () => {
    renderApp('/settings');
    fireEvent.press(await screen.findByText('Upgrade to Pro'));
    await waitFor(() =>
      expect(RevenueCatUI.presentPaywallIfNeeded).toHaveBeenCalledWith({ requiredEntitlementIdentifier: 'chordglance_pro' }),
    );
  });

  it('opens the paywall from an upgrade prompt', async () => {
    renderApp('/setlists');
    fireEvent.press(await screen.findByText(/Setlists are a Pro feature/));
    fireEvent.press(await screen.findByText('Upgrade to Pro'));
    await waitFor(() => expect(RevenueCatUI.presentPaywallIfNeeded).toHaveBeenCalled());
  });

  it('says so when the store cannot be reached', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.mocked(RevenueCatUI.presentPaywallIfNeeded).mockRejectedValueOnce(new Error('offline'));
    renderApp('/settings');
    fireEvent.press(await screen.findByText('Upgrade to Pro'));
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Upgrade to Pro', 'The store couldn\'t be reached. Check your connection and try again.'),
    );
  });

  it('unlocks Pro as soon as RevenueCat reports the purchase', async () => {
    renderApp('/settings');
    expect(await screen.findByText('Chord Glance Free')).toBeTruthy();
    act(() => revenueCat!.apply(info(true)));
    expect(await screen.findByText('Chord Glance Pro')).toBeTruthy();
    expect(screen.queryByText('Upgrade to Pro')).toBeNull();
  });
});

describe('Restore purchases', () => {
  it('restores Pro', async () => {
    jest.mocked(Purchases.restorePurchases).mockResolvedValueOnce(info(true));
    renderApp('/settings');
    const restore = await screen.findByText('Restore purchases');
    await act(async () => {
      fireEvent.press(restore);
    });
    expect(await screen.findByText('Pro is restored.')).toBeTruthy();
    expect(screen.getByText('Chord Glance Pro')).toBeTruthy();
  });

  it('says when there is nothing to restore', async () => {
    renderApp('/settings');
    const restore = await screen.findByText('Restore purchases');
    await act(async () => {
      fireEvent.press(restore);
    });
    expect(await screen.findByText(/^No Pro purchase was found\./)).toBeTruthy();
    expect(screen.getByText('Chord Glance Free')).toBeTruthy();
  });

  it('says when restoring fails', async () => {
    jest.mocked(Purchases.restorePurchases).mockRejectedValueOnce(new Error('offline'));
    renderApp('/settings');
    const restore = await screen.findByText('Restore purchases');
    await act(async () => {
      fireEvent.press(restore);
    });
    expect(await screen.findByText(/^Couldn't restore purchases\./)).toBeTruthy();
  });
});

describe('Support ID', () => {
  it('shows the anonymous RevenueCat id and copies it', async () => {
    renderApp('/settings');
    expect(await screen.findByText('$RCAnonymousID:test-user')).toBeTruthy();
    expect(screen.getByText(/tied to your Apple ID/)).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Copy support ID'));
    });
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('$RCAnonymousID:test-user');
    expect(screen.getByText('Copied')).toBeTruthy();
  });
});
