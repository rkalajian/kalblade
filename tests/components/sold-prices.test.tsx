// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../src/client/api';
import App from '../../src/components/App';
import { soldPricesUrl } from '../../src/domain/market';
import { sample } from '../fixtures/inventory';

beforeEach(() => {
  localStorage.setItem('bey-repo', 'me/inv');
  vi.spyOn(api, 'me').mockResolvedValue({ login: 'me', installUrl: 'https://github.com/apps/x/installations/new' });
  vi.spyOn(api, 'repos').mockResolvedValue([{ name: 'me/inv' }]);
  vi.spyOn(api, 'load').mockResolvedValue({ data: sample(), sha: 'a' });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('sold price links', () => {
  it.each([
    ['Beyblades', 'First'],
    ['Parts', 'Dran Sword'],
    ['Stadiums', 'Bowl'],
  ])('offers one on the %s tab that opens safely in a new tab', async (tab, name) => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('heading', { name: 'First' });
    await user.click(screen.getByRole('button', { name: tab }));
    const link = screen.getByRole('link', { name: `Check sold prices for ${name} on eBay (opens in a new tab)` });
    expect(link.getAttribute('href')).toBe(soldPricesUrl(name));
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('offers none for systems, which are not for sale', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('heading', { name: 'First' });
    await user.click(screen.getByRole('button', { name: 'Systems' }));
    expect(screen.queryByRole('link', { name: /Check sold prices/ })).toBeNull();
  });
});
