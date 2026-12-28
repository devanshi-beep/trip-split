import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { SettlementsPage } from '../pages/SettlementsPage';
import { UpiQrModal } from '../components/settlements/UpiQrModal';
import { detectUpiDeviceEnvironment } from '../utils/device';
import { buildUpiUri, validateUpiPaymentPayload } from '../utils/settlements';
import {
  authApi,
  expenseApi,
  notificationApi,
  settlementApi,
  tripApi,
} from '../services/api';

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

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    authApi: { me: vi.fn() },
    tripApi: { list: vi.fn() },
    expenseApi: { list: vi.fn() },
    settlementApi: {
      list: vi.fn(),
      confirm: vi.fn(),
      initiate: vi.fn(),
      remind: vi.fn(),
    },
    notificationApi: { list: vi.fn() },
  };
});

const USER_AARAV = {
  _id: 'u1',
  name: 'Aarav Sharma',
  email: 'aarav@ts.in',
  upiId: 'aarav@okicici',
  upiVerified: true,
  avatarColor: '#FCEAD7',
};

function makeState({
  currentUser = USER_AARAV,
  devanshiUpi = 'devanshi@sbi',
  devanshiVerified = true,
  rohanUpi = 'rohan@ybl',
  completed = [],
} = {}) {
  return {
    user: currentUser,
    trips: [
      {
        _id: 't1',
        title: 'Spiti Escape',
        location: 'Himachal',
        theme: 'mint',
        illustration: 'mountains',
        category: 'Mountains',
        dateRange: 'Oct 1 - Oct 5',
        status: 'active',
        settlementVersion: 0,
        currentUserRole: 'member',
        members: [
          {
            _id: 'tm1',
            role: 'member',
            userId: {
              _id: 'u1',
              name: 'Aarav Sharma',
              email: 'aarav@ts.in',
              upiId: 'aarav@okicici',
              upiVerified: true,
            },
          },
          {
            _id: 'tm2',
            role: 'organizer',
            userId: {
              _id: 'u2',
              name: 'Devanshi',
              email: 'devanshi@ts.in',
              upiId: devanshiUpi,
              upiVerified: devanshiVerified,
            },
          },
          {
            _id: 'tm3',
            role: 'member',
            userId: {
              _id: 'u3',
              name: 'Rohan Verma',
              email: 'rohan@ts.in',
              upiId: rohanUpi,
              upiVerified: false,
            },
          },
        ],
      },
    ],
    // Devanshi paid ₹1,000 for Aarav+Devanshi -> Aarav owes Devanshi ₹500 (50000 paise)
    // Rohan paid ₹600 for Aarav+Rohan -> Aarav owes Rohan ₹300 (30000 paise)
    expenses: [
      {
        _id: 'e1',
        tripId: 't1',
        title: 'Zostel Spiti',
        category: 'Stay',
        amountPaise: 100000,
        paidBy: { _id: 'u2', name: 'Devanshi' },
        createdBy: 'u2',
        splitMode: 'equal',
        splits: [
          { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 50000 },
          { userId: { _id: 'u2', name: 'Devanshi' }, amountPaise: 50000 },
        ],
        expenseDate: '2026-10-01T10:00:00.000Z',
        __v: 0,
      },
      {
        _id: 'e2',
        tripId: 't1',
        title: 'Key Monastery Taxi',
        category: 'Transport',
        amountPaise: 60000,
        paidBy: { _id: 'u3', name: 'Rohan Verma' },
        createdBy: 'u3',
        splitMode: 'equal',
        splits: [
          { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 30000 },
          { userId: { _id: 'u3', name: 'Rohan Verma' }, amountPaise: 30000 },
        ],
        expenseDate: '2026-10-02T10:00:00.000Z',
        __v: 0,
      },
    ],
    completed,
  };
}

describe('Improved UPI Payment Flow (Mobile Deep Link, Desktop QR, Direction & Validation)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationApi.list.mockResolvedValue({ notifications: [], unreadCount: 0 });
  });

  it('detects mobile vs desktop reliably without relying only on viewport width', () => {
    expect(
      detectUpiDeviceEnvironment({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
        maxTouchPoints: 0,
        hasCoarsePointer: false,
      })
    ).toBe('desktop');

    expect(
      detectUpiDeviceEnvironment({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        maxTouchPoints: 0,
      })
    ).toBe('desktop');

    expect(
      detectUpiDeviceEnvironment({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',
        userAgentDataMobile: true,
        hasCoarsePointer: true,
      })
    ).toBe('mobile');

    expect(
      detectUpiDeviceEnvironment({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
        hasCoarsePointer: true,
      })
    ).toBe('mobile');

    // Unknown/fallback defaults safely to desktop QR mode
    expect(detectUpiDeviceEnvironment({ userAgent: '' })).toBe('desktop');
  });

  it('validates UPI IDs, amounts, mismatches, and constructs standard encoded UPI URI', () => {
    const valid = validateUpiPaymentPayload({
      payeeUpiId: 'devanshi@sbi',
      payeeName: 'Devanshi',
      amountPaise: 50000,
      expectedAmountPaise: 50000,
      note: 'TRIP_SETTLEMENT - Spiti Escape',
      upiVerified: true,
    });
    expect(valid.valid).toBe(true);
    expect(valid.upiUri).toBe(
      'upi://pay?pa=devanshi%40sbi&pn=Devanshi&am=500.00&cu=INR&tn=TRIP_SETTLEMENT%20-%20Spiti%20Escape'
    );
    expect(
      buildUpiUri({
        payeeUpiId: 'devanshi@sbi',
        payeeName: 'Devanshi',
        amountPaise: 50000,
        note: 'TRIP_SETTLEMENT',
      })
    ).toContain('am=500.00');

    expect(
      validateUpiPaymentPayload({
        payeeUpiId: '',
        payeeName: 'Devanshi',
        amountPaise: 50000,
      })
    ).toMatchObject({ valid: false, code: 'MISSING_UPI_ID' });

    expect(
      validateUpiPaymentPayload({
        payeeUpiId: 'invalid-handle',
        payeeName: 'Devanshi',
        amountPaise: 50000,
      })
    ).toMatchObject({ valid: false, code: 'INVALID_UPI_ID' });

    expect(
      validateUpiPaymentPayload({
        payeeUpiId: 'devanshi@sbi',
        payeeName: 'Devanshi',
        amountPaise: 0,
      })
    ).toMatchObject({ valid: false, code: 'INVALID_AMOUNT' });

    expect(
      validateUpiPaymentPayload({
        payeeUpiId: 'devanshi@sbi',
        payeeName: 'Devanshi',
        amountPaise: 40000,
        expectedAmountPaise: 50000,
      })
    ).toMatchObject({ valid: false, code: 'AMOUNT_MISMATCH' });
  });

  it('Scenario 1, 9, 10, 12, 13: Mobile payer sees Pay via UPI, launches exact UPI URI per recipient, and never auto-confirms', async () => {
    const user = userEvent.setup();
    const state = makeState();
    authApi.me.mockResolvedValue({ user: state.user });
    tripApi.list.mockResolvedValue(state.trips);
    expenseApi.list.mockResolvedValue(state.expenses);
    settlementApi.list.mockResolvedValue({ pending: [], completed: [], history: [] });
    settlementApi.confirm.mockResolvedValue({
      settlementVersion: 1,
      settlement: {
        _id: 'stl-mobile-1',
        tripId: 't1',
        fromUserId: { _id: 'u1', name: 'Aarav Sharma' },
        toUserId: { _id: 'u2', name: 'Devanshi', upiId: 'devanshi@sbi' },
        amountPaise: 50000,
        status: 'completed',
        upiRef: 'UTR-998877',
        completedAt: '2026-10-06T10:00:00.000Z',
        auditTrail: [{ action: 'confirmed', actorName: 'Aarav Sharma', note: '' }],
      },
    });

    const launchedUris = [];
    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/settlements']}>
          <SettlementsPage
            deviceOverride="mobile"
            onMobileUpiLaunch={(uri) => launchedUris.push(uri)}
          />
        </MemoryRouter>
      </TripProvider>
    );

    const payButtons = await screen.findAllByRole('button', { name: /Pay via UPI/i });
    expect(payButtons).toHaveLength(2);

    // Click first pending settlement (₹500 to Devanshi)
    await user.click(payButtons[0]);
    expect(launchedUris[0]).toBe(
      'upi://pay?pa=devanshi%40sbi&pn=Devanshi&am=500.00&cu=INR&tn=TRIP_SETTLEMENT%20-%20Spiti%20Escape'
    );
    // Launching UPI NEVER auto-marks settlement paid
    expect(settlementApi.confirm).not.toHaveBeenCalled();

    // Click second pending settlement (₹300 to Rohan Verma)
    await user.click(payButtons[1]);
    expect(launchedUris[1]).toBe(
      'upi://pay?pa=rohan%40ybl&pn=Rohan%20Verma&am=300.00&cu=INR&tn=TRIP_SETTLEMENT%20-%20Spiti%20Escape'
    );

    // Manual Mark Paid still works cleanly
    const markPaidButtons = screen.getAllByRole('button', { name: /Mark Paid/i });
    await user.click(markPaidButtons[0]);
    await user.type(screen.getByLabelText(/UPI Reference/i), 'UTR-998877');
    await user.click(screen.getByRole('button', { name: /Confirm Payment/i }));
    expect(settlementApi.confirm).toHaveBeenCalledTimes(1);
  });

  it('Scenario 2, 6, 11: Desktop payer opens dynamic QR modal with exact UPI URI & unverified warning without auto-confirming', async () => {
    const user = userEvent.setup();
    const state = makeState();
    authApi.me.mockResolvedValue({ user: state.user });
    tripApi.list.mockResolvedValue(state.trips);
    expenseApi.list.mockResolvedValue(state.expenses);
    settlementApi.list.mockResolvedValue({ pending: [], completed: [], history: [] });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/settlements']}>
          <SettlementsPage deviceOverride="desktop" />
        </MemoryRouter>
      </TripProvider>
    );

    const payButtons = await screen.findAllByRole('button', { name: /Pay via UPI/i });
    // Open second card (Rohan Verma — unverified UPI ID rohan@ybl, ₹300)
    await user.click(payButtons[1]);

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: /Pay ₹300 to Rohan Verma/i })
    ).toBeInTheDocument();
    expect(within(dialog).getByText('rohan@ybl')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/This UPI ID is marked unverified/i)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByLabelText(/UPI QR code to pay ₹300 to Rohan Verma \(rohan@ybl\)/i)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Google Pay, PhonePe, Paytm, BHIM/i)
    ).toBeInTheDocument();

    // Still never auto-confirms when QR opens
    expect(settlementApi.confirm).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: /^Close$/i }));
  });

  it('Scenario 3 & 4: Recipient sees Waiting for payment message (NO Pay via UPI or QR); completed hides payment controls', async () => {
    const user = userEvent.setup();
    // Log in as Devanshi (u2) — she is OWED ₹500 by Aarav!
    const devanshiUser = {
      _id: 'u2',
      name: 'Devanshi',
      email: 'devanshi@ts.in',
      upiId: 'devanshi@sbi',
      upiVerified: true,
      avatarColor: '#F9E3DE',
    };
    const state = makeState({
      currentUser: devanshiUser,
      completed: [
        {
          _id: 'stl-done-1',
          tripId: 't1',
          tripTitle: 'Spiti Escape',
          fromUserId: { _id: 'u3', name: 'Rohan Verma' },
          toUserId: { _id: 'u2', name: 'Devanshi', upiId: 'devanshi@sbi' },
          amountPaise: 25000,
          status: 'completed',
          upiRef: 'UTR-DONE-1',
          completedAt: '2026-09-20T10:00:00.000Z',
          auditTrail: [{ action: 'confirmed', actorName: 'Rohan Verma', note: 'Done' }],
        },
      ],
    });
    authApi.me.mockResolvedValue({ user: devanshiUser });
    tripApi.list.mockResolvedValue(state.trips);
    expenseApi.list.mockResolvedValue(state.expenses);
    settlementApi.list.mockResolvedValue({
      pending: [],
      completed: state.completed,
      history: state.completed,
    });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/settlements']}>
          <SettlementsPage deviceOverride="desktop" />
        </MemoryRouter>
      </TripProvider>
    );

    expect(
      await screen.findByText(/Waiting for payment from Aarav Sharma\./i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Expected amount:/i)).toBeInTheDocument();

    // Critical: Recipient NEVER sees Pay via UPI, QR, or Mark Paid
    expect(screen.queryByRole('button', { name: /Pay via UPI/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark Paid/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send Reminder/i })).toBeInTheDocument();

    // Completed tab preserves history and hides payment triggers
    await user.click(screen.getByRole('button', { name: /Completed \(1\)/i }));
    expect(screen.getByText(/UTR-DONE-1/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pay via UPI/i })).not.toBeInTheDocument();
  });

  it('Scenario 5 & 7: Prevents QR / deep link when recipient has missing or invalid UPI ID', async () => {
    const user = userEvent.setup();
    const state = makeState({ devanshiUpi: '' });
    authApi.me.mockResolvedValue({ user: state.user });
    tripApi.list.mockResolvedValue(state.trips);
    expenseApi.list.mockResolvedValue(state.expenses);
    settlementApi.list.mockResolvedValue({ pending: [], completed: [], history: [] });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/settlements']}>
          <SettlementsPage deviceOverride="desktop" />
        </MemoryRouter>
      </TripProvider>
    );

    expect(
      await screen.findByText(/Devanshi has not added a UPI ID yet/i)
    ).toBeInTheDocument();

    // Clicking Pay via UPI on card with missing UPI must NOT open QR dialog
    const payButtons = screen.getAllByRole('button', { name: /Pay via UPI/i });
    await user.click(payButtons[0]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Direct modal check with invalid UPI also refuses QR rendering
    render(
      <UpiQrModal
        isOpen
        transfer={{
          id: 'bad',
          tripTitle: 'Spiti Escape',
          amountPaise: 50000,
          upiId: 'not-a-valid-upi',
          toMember: { name: 'Devanshi', upiId: 'not-a-valid-upi' },
        }}
        onClose={vi.fn()}
      />
    );
    expect(await screen.findByText(/Cannot generate UPI QR code/i)).toBeInTheDocument();
    expect(screen.getByText(/not in a valid VPA format/i)).toBeInTheDocument();
  });
});
