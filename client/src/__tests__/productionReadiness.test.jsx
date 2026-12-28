import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { AppRoutes } from '../App';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { getSafeRedirectPath } from '../components/auth/ProtectedRoute';
import { calculateMemberBalances } from '../utils/settlements';
import {
  normalizeCompletedSettlement,
  normalizeExpense,
  normalizeMember,
  normalizeTrip,
} from '../utils/normalizers';

describe('Public Launch Readiness: Legal Pages, ErrorBoundary, Open-Redirect Guard & Historical Balances', () => {
  it('blocks unsafe open-redirect paths in ProtectedRoute', () => {
    expect(getSafeRedirectPath('/trips/123')).toBe('/trips/123');
    expect(getSafeRedirectPath('//evil.com')).toBe('/dashboard');
    expect(getSafeRedirectPath('/\\evil.com')).toBe('/dashboard');
    expect(getSafeRedirectPath('https://evil.com')).toBe('/dashboard');
    expect(getSafeRedirectPath('/trips\t123')).toBe('/dashboard');
  });

  it('synthesizes former members without crashing zero-sum member balances', () => {
    const activeMembers = [{ id: 'u1', name: 'Owner' }];
    const expenses = [
      {
        id: 'e1',
        paidBy: 'u1',
        amountPaise: 2000,
        splits: [
          { memberId: 'u1', amountPaise: 1000 },
          { memberId: 'u-left', amountPaise: 1000 },
        ],
      },
    ];
    const balances = calculateMemberBalances(activeMembers, expenses, []);
    const sum = balances.reduce((acc, b) => acc + b.netPaise, 0);
    expect(sum).toBe(0);
    expect(balances.find((b) => b.id === 'u-left')).toMatchObject({
      name: 'Former Member',
      netPaise: -1000,
    });
  });

  it('renders Privacy Policy, Terms of Service, and Help & Support pages with draft notice', async () => {
    render(
      <TripProvider initialState={{ skipSessionCheck: true, isAuthenticated: false }}>
        <MemoryRouter initialEntries={['/privacy']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );
    expect(await screen.findByText(/How Trip Split Handles Your Data/i)).toBeInTheDocument();
    expect(screen.getByText(/Draft Notice:/i)).toBeInTheDocument();

    render(
      <TripProvider initialState={{ skipSessionCheck: true, isAuthenticated: false }}>
        <MemoryRouter initialEntries={['/terms']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );
    expect(await screen.findByText(/Using Trip Split Responsibly/i)).toBeInTheDocument();

    render(
      <TripProvider initialState={{ skipSessionCheck: true, isAuthenticated: false }}>
        <MemoryRouter initialEntries={['/support']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );
    expect(await screen.findByText(/Trip Split Help Center/i)).toBeInTheDocument();
    expect(screen.getByText(/Frequently Asked Questions/i)).toBeInTheDocument();
  });

  it('renders ErrorBoundary fallback UI when a child throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Boom() {
      throw new Error('Test render explosion');
    }
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/i);
    expect(screen.getByText(/Test render explosion/i)).toBeInTheDocument();
    spy.mockRestore();
  });

  it('safely normalizes null members, deleted references, and invalid dates without crashing', () => {
    expect(normalizeMember(null)).toMatchObject({ name: 'Former Member', status: 'left' });
    expect(normalizeTrip(null)).toBeNull();
    expect(
      normalizeTrip({
        _id: 't1',
        title: 'Goa',
        members: [null, { userId: null, role: 'member' }],
      }).members
    ).toHaveLength(1);

    const exp = normalizeExpense({
      _id: 'e1',
      tripId: 't1',
      title: 'Lunch',
      amountPaise: 5000,
      paidBy: null,
      expenseDate: 'not-a-valid-date',
      splits: [null, { userId: null, amountPaise: 5000 }],
    });
    expect(exp.paidBy).toBe('');
    expect(exp.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(exp.splits).toHaveLength(1);

    const stl = normalizeCompletedSettlement({
      _id: 's1',
      tripId: 't1',
      fromUserId: null,
      toUserId: null,
      amountPaise: 1000,
      completedAt: 'bad-date',
    });
    expect(stl.completedAt).toBe('');
  });

  it('shows deployment reload message in ErrorBoundary for ChunkLoadError', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function ChunkBoom() {
      throw new Error('Failed to fetch dynamically imported module: /assets/Dashboard-old.js');
    }
    render(
      <ErrorBoundary>
        <ChunkBoom />
      </ErrorBoundary>
    );
    expect(screen.getByText(/A newer version of Trip Split was deployed/i)).toBeInTheDocument();
    spy.mockRestore();
  });

  it('supports Profile password update validation and account deletion confirmation UI', async () => {
    const user = userEvent.setup();
    render(
      <TripProvider initialState={{ skipSessionCheck: true, isAuthenticated: true }}>
        <MemoryRouter initialEntries={['/profile']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByRole('heading', { name: /Change Password/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Current Password/i), 'oldpass');
    await user.type(screen.getByLabelText(/New Password/i), '123');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));
    expect(screen.getByText(/at least 6 characters/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Delete My Account/i }));
    expect(screen.getByRole('button', { name: /Confirm Permanent Deletion/i })).toBeInTheDocument();
  });
});
