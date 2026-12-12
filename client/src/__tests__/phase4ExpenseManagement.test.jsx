import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { AppRoutes } from '../App';
import { authApi, expenseApi, tripApi } from '../services/api';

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

const MOCK_USER = {
  _id: 'u1',
  name: 'Aarav Sharma',
  email: 'aarav@tripsplit.in',
  upiId: 'aarav@okicici',
  avatarColor: '#FCEAD7',
};

const MOCK_TRIPS = [
  {
    _id: 't1',
    title: 'Manali Retreat',
    subtitle: 'Snow Peaks',
    location: 'Himachal',
    theme: 'mint',
    illustration: 'mountains',
    category: 'Mountains',
    dateRange: 'Aug 10 – Aug 15',
    status: 'active',
    currentUserRole: 'organizer',
    members: [
      {
        _id: 'tm1',
        role: 'organizer',
        userId: { _id: 'u1', name: 'Aarav Sharma', email: 'aarav@tripsplit.in', upiId: 'aarav@okicici' },
      },
      {
        _id: 'tm2',
        role: 'member',
        userId: { _id: 'u2', name: 'Diya Nair', email: 'diya@tripsplit.in', upiId: 'diya@oksbi' },
      },
    ],
  },
];

const MOCK_EXPENSES = [
  {
    _id: 'e1',
    tripId: 't1',
    title: 'Pinewood Stay',
    category: 'Stay',
    amountPaise: 600000,
    paidBy: { _id: 'u1', name: 'Aarav Sharma' },
    createdBy: 'u1',
    splitMode: 'equal',
    splits: [
      { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 300000 },
      { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 300000 },
    ],
    expenseDate: '2026-08-10T10:00:00.000Z',
    __v: 0,
  },
  {
    _id: 'e2',
    tripId: 't1',
    title: 'Solang Taxi',
    category: 'Transport',
    amountPaise: 200000,
    paidBy: { _id: 'u2', name: 'Diya Nair' },
    createdBy: 'u2',
    splitMode: 'custom',
    splits: [
      { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 120000 },
      { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 80000 },
    ],
    expenseDate: '2026-08-12T12:00:00.000Z',
    __v: 0,
  },
];

describe('Phase 4 Frontend Expense Management (Add, Edit, Delete, Filter, Sort)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.me.mockResolvedValue({ user: MOCK_USER });
    tripApi.list.mockResolvedValue(MOCK_TRIPS);
    expenseApi.list.mockResolvedValue(MOCK_EXPENSES);
  });

  it('creates an expense via expenseApi.create with integer paise and custom split validation', async () => {
    const user = userEvent.setup();
    expenseApi.create.mockResolvedValueOnce({
      _id: 'e3',
      tripId: 't1',
      title: 'Trout Dinner',
      category: 'Food',
      amountPaise: 150000,
      paidBy: { _id: 'u2', name: 'Diya Nair' },
      createdBy: 'u1',
      splitMode: 'custom',
      splits: [
        { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 100000 },
        { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 50000 },
      ],
      expenseDate: '2026-08-13T19:00:00.000Z',
      __v: 0,
    });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/expenses']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/Pinewood Stay/i, {}, { timeout: 4000 })).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Add Expense/i })[0]);
    const dialog = await screen.findByRole('dialog');

    await user.selectOptions(within(dialog).getByLabelText(/Paid By/i), 'u2');
    await user.type(within(dialog).getByLabelText(/Expense Description/i), 'Trout Dinner');
    await user.type(within(dialog).getByLabelText(/Amount \(₹\)/i), '1500');
    await user.click(within(dialog).getByRole('button', { name: /Custom Amounts/i }));

    const aaravInput = within(dialog).getByLabelText(/Custom amount for Aarav Sharma/i);
    const diyaInput = within(dialog).getByLabelText(/Custom amount for Diya Nair/i);

    // Mismatched split blocks submit
    await user.clear(aaravInput);
    await user.type(aaravInput, '1000');
    await user.clear(diyaInput);
    await user.type(diyaInput, '200');
    await user.click(within(dialog).getByRole('button', { name: /Save Expense/i }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/₹300 left to assign/i);

    // Fix split to match exact ₹1,500
    await user.clear(diyaInput);
    await user.type(diyaInput, '500');
    await user.click(within(dialog).getByRole('button', { name: /Save Expense/i }));

    expect(expenseApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tripId: 't1',
        title: 'Trout Dinner',
        amountPaise: 150000,
        paidBy: 'u2',
        splitMode: 'custom',
      })
    );
    expect((await screen.findAllByText(/Trout Dinner/i)).length).toBeGreaterThan(0);
  });

  it('edits and deletes an expense via API and supports filtering & sorting', async () => {
    const user = userEvent.setup();
    expenseApi.update.mockResolvedValueOnce({
      ...MOCK_EXPENSES[0],
      title: 'Pinewood Deluxe Stay',
      amountPaise: 800000,
      splits: [
        { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 400000 },
        { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 400000 },
      ],
      __v: 1,
    });
    expenseApi.remove.mockResolvedValueOnce({ deletedExpenseId: 'e2' });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/expenses']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(await screen.findByText(/Pinewood Stay/i, {}, { timeout: 4000 })).toBeInTheDocument();

    // Filter by payer Diya
    await user.selectOptions(screen.getByLabelText(/Filter by payer/i), 'u2');
    expect(screen.getByText(/Solang Taxi/i)).toBeInTheDocument();
    expect(screen.queryByText(/Pinewood Stay/i)).not.toBeInTheDocument();

    // Reset payer filter and sort by amount ascending
    await user.selectOptions(screen.getByLabelText(/Filter by payer/i), 'all');
    await user.selectOptions(screen.getByLabelText(/Sort expenses/i), 'amount_asc');

    // Edit Pinewood Stay
    await user.click(screen.getByRole('button', { name: /Edit Pinewood Stay/i }));
    const dialog = await screen.findByRole('dialog');
    const titleInput = within(dialog).getByLabelText(/Expense Description/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Pinewood Deluxe Stay');
    const amtInput = within(dialog).getByLabelText(/Amount \(₹\)/i);
    await user.clear(amtInput);
    await user.type(amtInput, '8000');
    await user.click(within(dialog).getByRole('button', { name: /Update Expense/i }));

    expect(expenseApi.update).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({
        title: 'Pinewood Deluxe Stay',
        amountPaise: 800000,
        version: 0,
      })
    );
    expect((await screen.findAllByText(/Pinewood Deluxe Stay/i)).length).toBeGreaterThan(0);

    // Delete Solang Taxi with confirmation
    await user.click(screen.getByRole('button', { name: /Delete Solang Taxi/i }));
    await user.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    expect(expenseApi.remove).toHaveBeenCalledWith('e2');
  });
});
