// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../../src/client/api';
import App from '../../src/components/App';
import { sample } from '../fixtures/inventory';

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(api, 'me').mockResolvedValue({ login: 'me', installUrl: 'https://github.com/apps/x/installations/new' });
  vi.spyOn(api, 'repos').mockResolvedValue([{ name: 'me/inv' }]);
  vi.spyOn(api, 'load').mockResolvedValue({ data: sample(), sha: 'a' });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('App', () => {
  it('offers GitHub sign-in when signed out', async () => {
    vi.spyOn(api, 'me').mockRejectedValue(new ApiError(401, 'Not signed in.'));
    render(<App />);
    expect((await screen.findByRole('link', { name: 'Sign in with GitHub' })).getAttribute('href')).toBe('/api/login');
  });
  it('explains the app and links to the guide when signed out', async () => {
    vi.spyOn(api, 'me').mockRejectedValue(new ApiError(401, 'Not signed in.'));
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Get started' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Tournament decks' })).toBeTruthy();
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'How to use' }).getAttribute('href')).toBe('/how-to/');
  });
  it('links to the guide when signed in', async () => {
    render(<App />);
    await screen.findByText('Signed in as me. Choose a repository.');
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'How to use' }).getAttribute('href')).toBe('/how-to/');
  });
  it('explains how to get a repository when there are none', async () => {
    vi.spyOn(api, 'repos').mockResolvedValue([]);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'No repositories yet' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add or remove repositories' }).getAttribute('href')).toContain('github.com');
    expect(screen.queryByLabelText('Repository')).toBeNull();
  });
  it('has a footer with links when signed out and signed in', async () => {
    vi.spyOn(api, 'me').mockRejectedValueOnce(new ApiError(401, 'Not signed in.'));
    const { unmount } = render(<App />);
    await screen.findByRole('link', { name: 'Sign in with GitHub' });
    expect(screen.getByRole('navigation', { name: 'Footer' })).toBeTruthy();
    unmount();
    render(<App />);
    await screen.findByText('Signed in as me. Choose a repository.');
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });
  it('shows the logo as the page heading, linking home', async () => {
    render(<App />);
    await screen.findByText('Signed in as me. Choose a repository.');
    const logo = screen.getByRole('img', { name: 'Kalblade: Beyblade Inventory' });
    expect(logo.getAttribute('src')).toBe('/kalblade-logo.webp');
    expect(screen.getByRole('heading', { level: 1 }).contains(logo)).toBe(true);
    expect(logo.closest('a')!.getAttribute('href')).toBe('/');
  });
  it('asks for a repository', async () => {
    render(<App />);
    expect(await screen.findByText('Signed in as me. Choose a repository.')).toBeTruthy();
    expect(api.load).not.toHaveBeenCalled();
  });
  it('opens the remembered repository', async () => {
    localStorage.setItem('bey-repo', 'me/inv');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'First' })).toBeTruthy();
  });
  it('does not open a remembered repository that is no longer listed', async () => {
    localStorage.setItem('bey-repo', 'me/now-public');
    render(<App />);
    await screen.findByText('Signed in as me. Choose a repository.');
    expect(api.load).not.toHaveBeenCalled();
  });
  it('remembers a chosen repository and switches tabs', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(await screen.findByLabelText('Repository'), 'me/inv');
    await screen.findByRole('heading', { name: 'First' });
    expect(localStorage.getItem('bey-repo')).toBe('me/inv');
    await user.click(screen.getByRole('button', { name: 'Parts' }));
    expect(screen.getByText('Own 3, 1 spare. In: First, Second')).toBeTruthy();
    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('Nothing matches. Clear the search or filters.')).toBeTruthy();
  });
  it('renders a Beyblade whose system and part are missing', async () => {
    const data = sample();
    data.tops = [{ id: 'x', name: 'Orphan', sys: 'gone', slots: { Blade: 'nope' } }];
    vi.spyOn(api, 'load').mockResolvedValue({ data, sha: 'a' });
    localStorage.setItem('bey-repo', 'me/inv');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Orphan' })).toBeTruthy();
    expect(screen.getByText('Blade')).toBeTruthy();
  });
});
