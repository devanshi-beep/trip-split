import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { AppRoutes } from '../App';
import { authApi, expenseApi, settlementApi, tripApi } from '../services/api';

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
    authApi: {
      register: vi.fn(),
      login: vi.fn(),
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
    expenseApi: {
      list: vi.fn(),
      listByTrip: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      parseReceipt: vi.fn(),
    },
    settlementApi: {
      list: vi.fn().mockResolvedValue({ pending: [], completed: [] }),
      confirm: vi.fn(),
    },
  };
});

const USER = {
  _id: 'u1',
  name: 'Aarav Sharma',
  email: 'aarav@ts.in',
  upiId: 'aarav@okicici',
  upiVerified: true,
  avatarColor: '#FCEAD7',
};

const TRIPS = [
  {
    _id: 't1',
    title: 'Bangkok & Krabi',
    subtitle: 'Island Hop',
    location: 'Thailand',
    theme: 'mint',
    illustration: 'coastal',
    category: 'Coastal',
    dateRange: 'Dec 1 – Dec 6',
    status: 'active',
    currentUserRole: 'organizer',
    members: [
      {
        _id: 'tm1',
        role: 'organizer',
        userId: { _id: 'u1', name: 'Aarav Sharma', email: 'aarav@ts.in', upiId: 'aarav@okicici' },
      },
      {
        _id: 'tm2',
        role: 'member',
        userId: { _id: 'u2', name: 'Diya Nair', email: 'diya@ts.in', upiId: 'diya@oksbi' },
      },
    ],
  },
];

const EXPENSES = [
  {
    _id: 'e1',
    tripId: 't1',
    title: 'Resort Stay',
    category: 'Stay',
    amountPaise: 800000,
    originalCurrency: 'INR',
    originalAmountMinor: 800000,
    exchangeRateToInr: 1,
    paidBy: { _id: 'u1', name: 'Aarav Sharma' },
    createdBy: 'u1',
    splitMode: 'equal',
    splits: [
      { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 400000 },
      { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 400000 },
    ],
    expenseDate: '2026-12-01T10:00:00.000Z',
    __v: 0,
  },
];

describe('Phase 7 Frontend: Multi-Currency, OCR Receipt Scan, Analytics & Shareable Summary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.me.mockResolvedValue({ user: USER });
    tripApi.list.mockResolvedValue(TRIPS);
    expenseApi.list.mockResolvedValue(EXPENSES);
  });

  it('supports foreign currency conversion and OCR receipt pre-filling in AddExpenseModal', async () => {
    const user = userEvent.setup();
    expenseApi.parseReceipt.mockResolvedValueOnce({
      extractedTitle: 'Krabi Kayak Rental',
      extractedAmountMajor: 20,
      detectedCurrency: 'USD',
      extractedDate: '2026-12-02',
      detectedCategory: 'Activities',
      confidence: 92,
    });
    expenseApi.create.mockResolvedValueOnce({
      _id: 'e2',
      tripId: 't1',
      title: 'Krabi Kayak Rental',
      category: 'Activities',
      amountPaise: 170000,
      originalCurrency: 'USD',
      originalAmountMinor: 2000,
      exchangeRateToInr: 85,
      paidBy: { _id: 'u1', name: 'Aarav Sharma' },
      createdBy: 'u1',
      splitMode: 'equal',
      splits: [
        { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 85000 },
        { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 85000 },
      ],
      expenseDate: '2026-12-02T10:00:00.000Z',
      __v: 0,
    });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/expenses']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/Resort Stay/i)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Add Expense/i })[0]);
    const dialog = await screen.findByRole('dialog');

    // Upload mock receipt PNG to trigger OCR scan
    const fileInput = within(dialog).getByLabelText(/Upload receipt image/i);
    const mockFile = new File(['fake-png'], 'receipt.png', { type: 'image/png' });
    await user.upload(fileInput, mockFile);

    expect(expenseApi.parseReceipt).toHaveBeenCalledWith(mockFile);
    expect(within(dialog).getByLabelText(/Expense Description/i)).toHaveValue('Krabi Kayak Rental');

    // Adjust explicit exchange rate to 85 -> 20 * 85 = ₹1,700 (170000 paise)
    const rateInput = within(dialog).getByLabelText(/Explicit Rate/i);
    await user.clear(rateInput);
    await user.type(rateInput, '85');
    expect(within(dialog).getByText(/₹1,700/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Save Expense/i }));
    expect(expenseApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Krabi Kayak Rental',
        originalCurrency: 'USD',
        originalAmountMinor: 2000,
        exchangeRateToInr: 85,
        amountPaise: 170000,
      })
    );
  });

  it('renders interactive AnalyticsPage insights and Shareable TripSummaryPage', async () => {
    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/analytics']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/Paid vs. Fair Share/i)).toBeInTheDocument();
    expect(screen.getByText(/Daily Spend Trend/i)).toBeInTheDocument();
    expect(screen.getByText(/Spending Insights/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy Summary/i })).toBeInTheDocument();
  });

  it('renders Shareable TripSummaryPage with member ledger and settlement plan', async () => {
    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/trips/t1/summary']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByRole('heading', { name: /Bangkok & Krabi/i })).toBeInTheDocument();
    expect(screen.getByText(/Member Ledger Breakdown/i)).toBeInTheDocument();
    expect(screen.getByText(/Minimum UPI Settlement Instructions/i)).toBeInTheDocument();
  });
});
