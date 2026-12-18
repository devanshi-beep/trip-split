import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { AppRoutes } from '../App';

vi.mock('../services/api', () => ({
  extractApiErrorMessage: (err, fallback) =>
    err?.response?.data?.error?.message || err?.message || fallback,
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
  userApi: {
    updateMe: vi.fn(),
    verifyUpi: vi.fn(),
    changePassword: vi.fn(),
    exportData: vi.fn(),
    deleteAccount: vi.fn(),
  },
  tripApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addMember: vi.fn(),
    removeMember: vi.fn(),
    manageInvite: vi.fn(),
    downloadPdfReport: vi.fn(),
    downloadCsvReport: vi.fn(),
  },
  expenseApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    parseReceipt: vi.fn(),
  },
  settlementApi: {
    list: vi.fn(),
    confirm: vi.fn(),
    initiate: vi.fn(),
    submitProof: vi.fn(),
    verify: vi.fn(),
    cancel: vi.fn(),
    remind: vi.fn(),
  },
  notificationApi: {
    list: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
  analyticsApi: {
    get: vi.fn(),
  },
  inviteApi: {
    preview: vi.fn(),
    join: vi.fn(),
  },
}));

vi.mock('../services/socket', () => ({
  connectSocket: vi.fn(() => ({
    connected: true,
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
  })),
  disconnectSocket: vi.fn(),
}));

import {
  authApi,
  expenseApi,
  notificationApi,
  settlementApi,
  tripApi,
} from '../services/api';

describe('Settlement History Workflow, Notifications Center & 3D PDF/CSV Export', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    authApi.me.mockResolvedValue({
      user: {
        _id: 'u1',
        name: 'Aarav Sharma',
        email: 'aarav@tripsplit.in',
        upiId: 'aarav@okicici',
        upiVerified: true,
      },
    });

    tripApi.list.mockResolvedValue([
      {
        _id: 't1',
        title: 'Meghalaya Bridges',
        location: 'Shillong',
        budgetPaise: 500000,
        currency: 'INR',
        settlementVersion: 0,
        currentUserRole: 'organizer',
        members: [
          {
            userId: { _id: 'u1', name: 'Aarav Sharma', upiId: 'aarav@okicici', upiVerified: true },
            role: 'organizer',
            status: 'active',
          },
          {
            userId: { _id: 'u2', name: 'Diya Nair', upiId: 'diya@oksbi', upiVerified: true },
            role: 'member',
            status: 'active',
          },
        ],
      },
    ]);

    expenseApi.list.mockResolvedValue([
      {
        _id: 'e1',
        tripId: 't1',
        title: 'Bamboo Cottages',
        category: 'Stay',
        amountPaise: 300000,
        paidBy: { _id: 'u1', name: 'Aarav Sharma' },
        splitMode: 'equal',
        splits: [
          { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 150000 },
          { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 150000 },
        ],
        expenseDate: '2026-12-10T10:00:00.000Z',
      },
    ]);

    settlementApi.list.mockResolvedValue({
      pending: [],
      completed: [],
      history: [
        {
          _id: 's1',
          tripId: 't1',
          tripTitle: 'Meghalaya Bridges',
          fromUserId: { _id: 'u2', name: 'Diya Nair', upiId: 'diya@oksbi' },
          toUserId: { _id: 'u1', name: 'Aarav Sharma', upiId: 'aarav@okicici' },
          amountPaise: 150000,
          status: 'awaiting_verification',
          paymentMethod: 'upi',
          upiId: 'aarav@okicici',
          upiRef: 'UTR-778899',
          createdAt: '2026-12-15T12:00:00.000Z',
          auditTrail: [
            {
              action: 'proof_submitted',
              actorName: 'Diya Nair',
              note: 'Submitted UPI Ref UTR-778899',
              timestamp: '2026-12-15T12:00:00.000Z',
            },
          ],
        },
      ],
      reminderStatus: {},
    });

    notificationApi.list.mockResolvedValue({
      unreadCount: 1,
      notifications: [
        {
          _id: 'n1',
          category: 'settlement_requested',
          title: 'Verify UPI payment on Meghalaya Bridges',
          message: 'Diya Nair submitted UPI Ref UTR-778899 for ₹1,500.',
          read: false,
          metadata: { tripId: 't1' },
          createdAt: '2026-12-15T12:01:00.000Z',
        },
      ],
    });
    notificationApi.markRead.mockResolvedValue({
      unreadCount: 0,
      notification: {
        _id: 'n1',
        category: 'settlement_requested',
        title: 'Verify UPI payment on Meghalaya Bridges',
        message: 'Diya Nair submitted UPI Ref UTR-778899 for ₹1,500.',
        read: true,
        metadata: { tripId: 't1' },
        createdAt: '2026-12-15T12:01:00.000Z',
      },
    });
    notificationApi.markAllRead.mockResolvedValue({ unreadCount: 0 });
  });

  it('opens interactive Notification Center, displays unread count, and marks notifications read', async () => {
    const user = userEvent.setup();
    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/settlements']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    const bellBtn = await screen.findByRole('button', { name: /Notifications/i });
    expect(within(bellBtn).getByText('1')).toBeInTheDocument();

    await user.click(bellBtn);
    const dialog = await screen.findByRole('dialog', { name: /Notification Center/i });
    expect(within(dialog).getByText(/Verify UPI payment on Meghalaya Bridges/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Mark read/i }));
    expect(notificationApi.markRead).toHaveBeenCalledWith('n1');
  });

  it('supports recipient verification, reminders, and settlement history filtering on SettlementsPage', async () => {
    const user = userEvent.setup();
    settlementApi.remind.mockResolvedValue({
      reminded: true,
      lastRemindedAt: '2026-12-16T09:00:00.000Z',
      cooldownEndsAt: '2026-12-16T15:00:00.000Z',
    });
    settlementApi.verify.mockResolvedValue({
      settlementVersion: 1,
      settlement: {
        _id: 's1',
        tripId: 't1',
        tripTitle: 'Meghalaya Bridges',
        fromUserId: { _id: 'u2', name: 'Diya Nair', upiId: 'diya@oksbi' },
        toUserId: { _id: 'u1', name: 'Aarav Sharma', upiId: 'aarav@okicici' },
        amountPaise: 150000,
        status: 'completed',
        paymentMethod: 'upi',
        upiId: 'aarav@okicici',
        upiRef: 'UTR-778899',
        completedAt: '2026-12-16T10:00:00.000Z',
        auditTrail: [],
      },
    });

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/settlements']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    // Aarav is recipient owed ₹1,500 -> can send polite reminder
    const remindBtn = await screen.findByRole('button', { name: /Send Reminder/i });
    await user.click(remindBtn);
    expect(settlementApi.remind).toHaveBeenCalledWith(
      expect.objectContaining({
        tripId: 't1',
        fromUserId: 'u2',
        toUserId: 'u1',
        amountPaise: 150000,
      })
    );

    // Switch to History tab and approve receipt
    await user.click(screen.getByRole('button', { name: /^History \(1\)/i }));
    expect(await screen.findByText(/Awaiting Verification/i)).toBeInTheDocument();
    expect(screen.getByText(/UTR-778899/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Verify Receipt/i }));
    expect(settlementApi.verify).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ decision: 'approve', expectedSettlementVersion: 0 })
    );
  });

  it('triggers real backend PDF and CSV exports on TripSummaryPage 3D preview', async () => {
    const user = userEvent.setup();
    global.URL.createObjectURL = vi.fn(() => 'blob:mock-report');
    global.URL.revokeObjectURL = vi.fn();

    tripApi.downloadPdfReport.mockResolvedValue(new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }));
    tripApi.downloadCsvReport.mockResolvedValue(new Blob(['a,b\n1,2'], { type: 'text/csv' }));

    render(
      <TripProvider>
        <MemoryRouter initialEntries={['/trips/t1/summary']}>
          <AppRoutes />
        </MemoryRouter>
      </TripProvider>
    );

    expect(
      await screen.findByRole('heading', { name: /Meghalaya Bridges/i })
    ).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /^Download PDF Report$/i })[1]);
    expect(tripApi.downloadPdfReport).toHaveBeenCalledWith('t1');

    await user.click(screen.getByRole('button', { name: /CSV Spreadsheet Preview/i }));
    const csvBtn = await screen.findByRole('button', { name: /^Download CSV Export$/i });
    await user.click(csvBtn);
    expect(tripApi.downloadCsvReport).toHaveBeenCalledWith('t1');
  });
});
