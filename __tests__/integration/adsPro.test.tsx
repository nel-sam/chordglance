import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen } from 'expo-router/testing-library';
import * as GoogleAds from 'react-native-google-mobile-ads';

import { renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: true }));

beforeEach(async () => {
  await resetAppData();
});

describe('Ads for Pro users', () => {
  it('never asks for ad consent or shows an ad', async () => {
    renderApp('/');
    expect(await screen.findByText('House of the Rising Sun')).toBeTruthy();
    expect(screen.queryByTestId('banner-ad')).toBeNull();
    expect(screen.queryByText('Remove ads – Upgrade to Pro')).toBeNull();
    expect(GoogleAds.AdsConsent.gatherConsent).not.toHaveBeenCalled();
  });
});
