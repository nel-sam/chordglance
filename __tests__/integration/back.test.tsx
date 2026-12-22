import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { SETLISTS_STORAGE_KEY } from '../../services/setlistService';
import { renderApp, resetAppData } from '../../test-utils/renderApp';

jest.mock('../../config/dev', () => ({ DEV_FORCE_PRO: false }));

const setlist = { version: 1, setlists: [{ id: 's1', name: 'Friday', songIds: [1] }] };

beforeEach(async () => {
  await resetAppData({ [SETLISTS_STORAGE_KEY]: setlist });
});

async function pressBack() {
  const back = await screen.findByTestId('header-back');
  await act(async () => {
    fireEvent.press(back);
  });
}

describe('Back button', () => {
  it.each([
    ['/settings', 'Back', '/'],
    ['/setlists', 'Back', '/'],
    ['/setlists/s1', 'Back', '/setlists'],
    ['/setlists/missing', 'Back', '/setlists'],
    ['/upgrade', 'Close', '/'],
    ['/no-such-page', 'Back', '/'],
  ])('%s opened directly has a %s button that leads to %s', async (url, label, target) => {
    const app = renderApp(url);
    expect((await screen.findByTestId('header-back')).props.accessibilityLabel).toBe(label);
    await pressBack();
    await waitFor(() => expect(app.getPathname()).toBe(target));
  });

  it('goes back to the screen it was opened from', async () => {
    const app = renderApp('/');
    fireEvent.press(await screen.findByLabelText('Settings'));
    await waitFor(() => expect(app.getPathname()).toBe('/settings'));
    await pressBack();
    await waitFor(() => expect(app.getPathname()).toBe('/'));
  });

  it('steps back through setlists one screen at a time', async () => {
    const app = renderApp('/setlists');
    fireEvent.press(await screen.findByText('Friday'));
    await waitFor(() => expect(app.getPathname()).toBe('/setlists/s1'));
    await pressBack();
    await waitFor(() => expect(app.getPathname()).toBe('/setlists'));
  });
});
