import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { AppRoutes } from '../App';
import {
  authApi,
  expenseApi,
  settlementApi,
  tripApi,
  userApi,
} from '../services/api';

const socketHandlers = {};

vi.mock('../services/socket', () => ({
  connectSocket: vi.fn(() => ({
    emit: vi.fn(),
    on: vi.fn((event, cb) => {
      socketHandlers[event] = cb;
    }),
    off: vi.fn((event) => {
      delete socketHandlers[event];
    }),
    disconnect: vi.fn(),
  })),
  disconnectSocket: vi.fn(),
  getSocket: vi.fn(),
}));

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    authApi: {
      register: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      me: vi.fn(),
    },
    userApi: {
      updateMe: vi.fn(),
      verifyUpi: vi.fn(),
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
    expenseApi: {
      list: vi.fn(),
      listByTrip: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    },
    settlementApi: {
      list: vi.fn(),
      confirm: vi.fn(),
    },
  };
});

const USER_A = {
  _id: 'u1',
  name: 'Aarav Sharma',
  email: 'aarav@ts.in',
  upiId: 'aarav@okicici',
  upiVerified: false,
  upiVerificationStatus: 'unverified',
  avatarColor: '#FCEAD7',
};

const TRIPS = [
  {
    _id: 't1',
    title: 'Goa Beach Trip',
    subtitle: 'Beach Shacks',
    location: 'Goa',
    theme: 'slate',
    illustration: 'coastal',
    category: 'Coastal',
    dateRange: 'Oct 1 – Oct 5',
    status: 'active',
    settlementVersion: 0,
    currentUserRole: 'organizer',
    members: [
      {
        _id: 'tm1',
        role: 'organizer',
        userId: { _id: 'u1', name: 'Aarav Sharma', email: 'aarav@ts.in', upiId: 'aarav@okicici', upiVerified: true },
      },
      {
        _id: 'tm2',
        role: 'member',
        userId: { _id: 'u2', name: 'Diya Nair', email: 'diya@ts.in', upiId: 'diya@oksbi', upiVerified: true },
      },
    ],
  },
];

const EXPENSES = [
  {
    _id: 'e1',
    tripId: 't1',
    title: 'Beach Villa',
    category: 'Stay',
    amountPaise: 400000,
    paidBy: { _id: 'u2', name: 'Diya Nair' },
    createdBy: 'u2',
    splitMode: 'equal',
    splits: [
      { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 200000 },
      { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 200000 },
    ],
    expenseDate: '2026-10-01T10:00:00.000Z',
    __v: 0,
  },
];

describe('Phase 6 Frontend: UPI Verification, P2P Rules, Manual Settlements & Socket.IO Updates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(socketHandlers).forEach((k) => delete socketHandlers[k]);
    authApi.me.mockResolvedValue({ user: USER_A });
    tripApi.list.mockResolvedValue(TRIPS);
    expenseApi.list.mockResolvedValue(EXPENSES);
    settlementApi.list.mockResolvedValue({ pending: [], completed: [] });
  });

  it('verifies user UPI ID from Profile & Settings page', async () => {
    const user = userEvent.setup();
    userApi.verifyUpi.mockResolvedValueOnce({
      user: { ...USER_A, upiVerified: true, upiVerificationStatus: 'verified' },
    });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/profile']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/Unverified — Confirm your UPI handle/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Verify UPI ID/i }));

    expect(userApi.verifyUpi).toHaveBeenCalledWith('aarav@okicici');
    expect(await screen.findByText(/Verified UPI Handle/i)).toBeInTheDocument();
  });

  it('shows safe P2P UPI notice, copy fallbacks, and confirms manual settlement with audit trail', async () => {
    const user = userEvent.setup();
    settlementApi.confirm.mockResolvedValueOnce({
      settlementVersion: 1,
      settlement: {
        _id: 'stl-1',
        tripId: 't1',
        fromUserId: { _id: 'u1', name: 'Aarav Sharma' },
        toUserId: { _id: 'u2', name: 'Diya Nair', upiId: 'diya@oksbi' },
        amountPaise: 200000,
        status: 'completed',
        upiRef: 'UTR-11223344',
        note: 'Settled via GPay',
        confirmedBy: { _id: 'u1', name: 'Aarav Sharma' },
        completedAt: '2026-10-06T10:00:00.000Z',
        auditTrail: [
          {
            action: 'confirmed',
            actorName: 'Aarav Sharma',
            note: 'Settled via GPay',
          },
        ],
      },
    });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/settlements']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/UPI Payment Rule Notice:/i)).toBeInTheDocument();
    expect(screen.getByText(/diya@oksbi/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy Amount \(₹2000\)/i })).toBeInTheDocument();

    // Open manual confirmation drawer and submit UTR + note
    await user.click(screen.getByRole('button', { name: /Mark Paid/i }));
    await user.type(screen.getByLabelText(/UPI Reference/i), 'UTR-11223344');
    await user.type(screen.getByLabelText(/Settlement note/i), 'Settled via GPay');
    await user.click(screen.getByRole('button', { name: /Confirm Payment/i }));

    expect(settlementApi.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        tripId: 't1',
        fromUserId: 'u1',
        toUserId: 'u2',
        amountPaise: 200000,
        upiRef: 'UTR-11223344',
        note: 'Settled via GPay',
        expectedSettlementVersion: 0,
      })
    );

    await user.click(screen.getByRole('button', { name: /Completed \(1\)/i }));
    expect(screen.getByText(/UTR-11223344/i)).toBeInTheDocument();
    expect(screen.getByText(/Settled via GPay/i)).toBeInTheDocument();
  });

  it('updates expenses live and shows notification when another session emits Socket.IO events', async () => {
    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/expenses']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/Beach Villa/i)).toBeInTheDocument();
    expect(socketHandlers['expense:created']).toBeTypeOf('function');

    // Simulate Diya adding an expense in a second browser session
    act(() => {
      socketHandlers['expense:created']({
        tripId: 't1',
        actorId: 'u2',
        actorName: 'Diya Nair',
        expense: {
          _id: 'e-live-2',
          tripId: 't1',
          title: 'Sunset Kayaking',
          category: 'Activities',
          amountPaise: 120000,
          paidBy: { _id: 'u2', name: 'Diya Nair' },
          createdBy: 'u2',
          splitMode: 'equal',
          splits: [
            { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 60000 },
            { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 60000 },
          ],
          expenseDate: '2026-10-02T17:00:00.000Z',
          __v: 0,
        },
      });
    });

    expect((await screen.findAllByText(/Sunset Kayaking/i)).length).toBeGreaterThan(0);
    expect(screen.getByText(/Diya Nair added "Sunset Kayaking"/i)).toBeInTheDocument();
  });
});
