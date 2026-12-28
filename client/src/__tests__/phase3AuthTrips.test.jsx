import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { AppRoutes } from '../App';
import { authApi, inviteApi, tripApi } from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    authApi: {
      register: vi.fn(),
      login: vi.fn(),
      forgotPassword: vi.fn(),
      resetPassword: vi.fn(),
      logout: vi.fn(),
      me: vi.fn(),
    },
    tripApi: {
      list: vi.fn(),
      getById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      addMember: vi.fn(),
      removeMember: vi.fn(),
      manageInvite: vi.fn(),
    },
    inviteApi: {
      preview: vi.fn(),
      join: vi.fn(),
    },
    expenseApi: {
      list: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    },
    settlementApi: {
      list: vi.fn().mockResolvedValue({ pending: [], completed: [] }),
      confirm: vi.fn(),
    },
  };
});

vi.mock('../services/socket', () => ({
  connectSocket: vi.fn(() => ({
    emit: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    disconnect: vi.fn(),
  })),
  disconnectSocket: vi.fn(),
  getSocket: vi.fn(),
}));

describe('Phase 3 Frontend Auth, Protected Routes, RBAC & Invite Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from protected /dashboard to /login', async () => {
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
  });

  it('logs in via real authApi.login, hydrates trips via tripApi.list, and opens dashboard', async () => {
    const user = userEvent.setup();
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));
    authApi.login.mockResolvedValueOnce({
      user: {
        _id: 'u1',
        name: 'Aarav Sharma',
        email: 'aarav@tripsplit.in',
        upiId: 'aarav@okicici',
        avatarColor: '#FCEAD7',
      },
    });
    tripApi.list.mockResolvedValueOnce([
      {
        _id: 't1',
        title: 'Ladakh Expedition',
        subtitle: 'High Passes',
        location: 'Leh',
        theme: 'mint',
        illustration: 'mountains',
        category: 'Mountains',
        dateRange: 'Aug 10 – Aug 16',
        status: 'active',
        currentUserRole: 'organizer',
        inviteToken: 'signed-token-1',
        members: [
          {
            _id: 'tm1',
            role: 'organizer',
            userId: {
              _id: 'u1',
              name: 'Aarav Sharma',
              email: 'aarav@tripsplit.in',
              upiId: 'aarav@okicici',
            },
          },
        ],
      },
    ]);

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    await user.type(await screen.findByLabelText(/Email Address/i), 'aarav@tripsplit.in');
    await user.type(screen.getByLabelText(/^Password$/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /Sign In to Dashboard/i }));

    expect(authApi.login).toHaveBeenCalledWith({
      email: 'aarav@tripsplit.in',
      password: 'secret123',
    });
    expect(await screen.findByRole('heading', { name: /Ladakh Expedition/i })).toBeInTheDocument();
  });

  it('previews and joins a trip using a valid invitation token', async () => {
    const user = userEvent.setup();
    authApi.me.mockResolvedValueOnce({
      user: {
        _id: 'u2',
        name: 'Diya Nair',
        email: 'diya@tripsplit.in',
        upiId: 'diya@oksbi',
      },
    });
    tripApi.list.mockResolvedValue([]);
    inviteApi.preview.mockResolvedValueOnce({
      trip: {
        _id: 't9',
        title: 'Andaman Island Hop',
        subtitle: 'Coral & Kayaks',
        location: 'Havelock',
        theme: 'slate',
        illustration: 'coastal',
        dateRange: 'Nov 10 – Nov 15',
        organizerName: 'Aarav Sharma',
        memberCount: 2,
      },
    });
    inviteApi.join.mockResolvedValueOnce({
      tripId: 't9',
      tripTitle: 'Andaman Island Hop',
      alreadyMember: false,
    });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/invite/valid-hmac-token']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByRole('heading', { name: /Andaman Island Hop/i })).toBeInTheDocument();
    expect(screen.getByText(/Invited by Aarav Sharma/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Join This Trip/i }));
    expect(inviteApi.join).toHaveBeenCalledWith('valid-hmac-token');
  });

  it('hides owner-only edit/delete/rotate controls for regular trip members', async () => {
    const memberTrip = {
      id: 't-member',
      title: 'Sikkim Trail',
      subtitle: 'Tea & Monasteries',
      location: 'Gangtok',
      theme: 'sage',
      illustration: 'forests',
      category: 'Forests',
      dateRange: 'Oct 2 – Oct 6',
      status: 'active',
      inviteToken: 'tok-123',
      inviteEnabled: true,
      currentUserRole: 'member',
      members: [
        { id: 'u-owner', name: 'Aarav Owner', initials: 'AO', upiId: 'owner@okicici', color: '#FCEAD7', role: 'organizer' },
        { id: 'u-me', name: 'Diya Member', initials: 'DM', upiId: 'diya@oksbi', color: '#F9E3DE', role: 'member' },
      ],
    };

    render(
      <TripProvider
        initialState={{
          skipSessionCheck: true,
          isAuthenticated: true,
          user: { id: 'u-me', name: 'Diya Member', firstName: 'Diya', initials: 'DM', email: 'diya@ts.in', upiId: 'diya@oksbi', avatarColor: '#F9E3DE' },
          trips: [memberTrip],
          expenses: [],
          completedSettlements: [],
        }}
      >
        <MemoryRouter initialEntries={['/trips/t-member']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/Gangtok · Member/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit trip/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete trip/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Rotate Link/i })).not.toBeInTheDocument();
  });

  it('requests email reset link via Forgot Password and resets password via /reset-password/:token link', async () => {
    const user = userEvent.setup();
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));
    authApi.forgotPassword.mockResolvedValueOnce({
      sent: true,
      message: 'If an account exists with this email address, a password reset link will be sent.',
    });

    const { unmount } = render(
      <TripProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    const forgotLink = await screen.findByRole('link', { name: /Forgot password\?/i });
    await user.click(forgotLink);

    expect(await screen.findByRole('heading', { name: /Reset Password/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Email Address/i), 'aarav@tripsplit.in');
    await user.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: 'aarav@tripsplit.in' });
    expect(await screen.findByRole('status')).toHaveTextContent(/password reset link will be sent/i);
    unmount();

    // Clicking emailed /reset-password/:token link opens Create New Password directly
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));
    authApi.resetPassword.mockResolvedValueOnce({ reset: true });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/reset-password/reset-tok-1234567890abcdef']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByRole('heading', { name: /Create New Password/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^New Password$/i), 'newSecret999');
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'newSecret999');
    await user.click(screen.getByRole('button', { name: /Save New Password/i }));

    expect(authApi.resetPassword).toHaveBeenCalledWith({
      token: 'reset-tok-1234567890abcdef',
      newPassword: 'newSecret999',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Your password has been reset successfully\. You can now sign in using your new password\./i
    );

    await user.click(screen.getByRole('link', { name: /Return to Sign In/i }));
    expect(await screen.findByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
  });
});
