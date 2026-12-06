// @vitest-environment jsdom
import axe from 'axe-core';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../../src/client/api';
import App from '../../src/components/App';
import { sample } from '../fixtures/inventory';

HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };

// jsdom has no layout or colour, so contrast and region checks are left to a real browser.
const options: axe.RunOptions = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
};
async function violations() {
  const result = await axe.run(document.body, options);
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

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

describe('accessibility (axe, WCAG 2.2 AA)', () => {
  it('signed-out home page', async () => {
    vi.spyOn(api, 'me').mockRejectedValue(new ApiError(401, 'Not signed in.'));
    render(<App />);
    await screen.findByRole('heading', { name: 'Get started' });
    expect(await violations()).toEqual([]);
  });

  it.each(['Beyblades', 'Parts', 'Decks', 'Stadiums', 'Accessories', 'Systems', 'People'])('%s tab', async (tab) => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('heading', { name: 'First' });
    await user.click(screen.getByRole('button', { name: tab }));
    expect(await violations()).toEqual([]);
  });

  it.each([
    ['Beyblades', 'Add Beyblade'],
    ['Parts', 'Add part'],
    ['Decks', 'Add deck'],
    ['Systems', 'Add system'],
  ])('%s form', async (tab, add) => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('heading', { name: 'First' });
    await user.click(screen.getByRole('button', { name: tab }));
    await user.click(screen.getByRole('button', { name: add }));
    expect(await violations()).toEqual([]);
  });
});
