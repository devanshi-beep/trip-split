import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CURRENT_USER,
  INITIAL_COMPLETED_SETTLEMENTS,
  INITIAL_EXPENSES,
  INITIAL_TRIPS,
} from '../data/mockTrips';
import {
  authApi,
  expenseApi,
  extractApiErrorMessage,
  settlementApi,
  tripApi,
  userApi,
} from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import {
  normalizeCompletedSettlement,
  normalizeExpense,
  normalizeTrip,
  normalizeUser,
} from '../utils/normalizers';
import {
  calculateMemberBalances,
  calculateMinimumSettlements,
} from '../utils/settlements';

const TripContext = createContext(null);

export function TripProvider({ children, initialState = {} }) {
  const skipSessionCheck = Boolean(initialState.skipSessionCheck);

  const [user, setUser] = useState(
    initialState.user || (skipSessionCheck ? CURRENT_USER : null)
  );
  const [isAuthenticated, setIsAuthenticated] = useState(
    initialState.isAuthenticated ?? false
  );
  const [authLoading, setAuthLoading] = useState(
    skipSessionCheck ? false : (initialState.authLoading ?? true)
  );

  const [trips, setTrips] = useState(
    initialState.trips || (skipSessionCheck ? INITIAL_TRIPS : [])
  );
  const [expenses, setExpenses] = useState(
    initialState.expenses || (skipSessionCheck ? INITIAL_EXPENSES : [])
  );
  const [completedSettlements, setCompletedSettlements] = useState(
    initialState.completedSettlements ||
      (skipSessionCheck ? INITIAL_COMPLETED_SETTLEMENTS : [])
  );

  const [viewState, setViewState] = useState(initialState.viewState || 'ready');
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [defaultExpenseTripId, setDefaultExpenseTripId] = useState(
    (initialState.trips || INITIAL_TRIPS)[0]?.id || ''
  );
  const [toast, setToast] = useState(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ id: Date.now(), message, tone });
    window.clearTimeout(window.__tsToastTimer);
    window.__tsToastTimer = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  const loadTripsAndExpenses = useCallback(async () => {
    setViewState('loading');
    try {
      const [rawTrips, rawExpenses, settlementData] = await Promise.all([
        tripApi.list(),
        expenseApi.list().catch(() => []),
        settlementApi.list().catch(() => ({ completed: [] })),
      ]);
      const normalizedTrips = rawTrips.map(normalizeTrip);
      const normalizedExpenses = Array.isArray(rawExpenses)
        ? rawExpenses.map(normalizeExpense)
        : [];
      const normalizedCompleted = Array.isArray(settlementData?.completed)
        ? settlementData.completed.map(normalizeCompletedSettlement)
        : [];

      setTrips(normalizedTrips);
      setExpenses(normalizedExpenses);
      setCompletedSettlements(normalizedCompleted);
      if (normalizedTrips[0]?.id) {
        setDefaultExpenseTripId(normalizedTrips[0].id);
      }
      setViewState('ready');
      return normalizedTrips;
    } catch (err) {
      setViewState('error');
      showToast(extractApiErrorMessage(err, 'Failed to load trips'), 'error');
      return [];
    }
  }, [showToast]);

  // Hydrate authenticated session via HTTP-only JWT cookie on mount
  useEffect(() => {
    if (skipSessionCheck) return;
    let active = true;

    (async () => {
      try {
        const data = await authApi.me();
        if (!active) return;
        setUser(normalizeUser(data.user));
        setIsAuthenticated(true);
        await loadTripsAndExpenses();
      } catch {
        if (!active) return;
        setUser(null);
        setIsAuthenticated(false);
        setTrips([]);
        setExpenses([]);
        setCompletedSettlements([]);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [skipSessionCheck, loadTripsAndExpenses]);

  // Real-time Socket.IO subscription when authenticated
  useEffect(() => {
    if (skipSessionCheck || !isAuthenticated || !user?.id) {
      setRealtimeConnected(false);
      disconnectSocket();
      return;
    }

    const socket = connectSocket();
    setRealtimeConnected(Boolean(socket?.connected));

    const handleConnect = () => setRealtimeConnected(true);
    const handleDisconnect = () => setRealtimeConnected(false);

    // Ensure rooms joined for any newly created trips
    for (const t of trips) {
      socket.emit('trip:join', t.id);
    }

    const handleExpenseCreated = (payload) => {
      if (!payload?.expense) return;
      const normalized = normalizeExpense(payload.expense);
      setExpenses((prev) =>
        prev.some((e) => e.id === normalized.id) ? prev : [normalized, ...prev]
      );
      if (payload.actorId && String(payload.actorId) !== String(user.id) && user.notifyOnExpense !== false) {
        showToast(`${payload.actorName || 'A traveler'} added "${normalized.title}"`);
      }
    };

    const handleExpenseUpdated = (payload) => {
      if (!payload?.expense) return;
      const normalized = normalizeExpense(payload.expense);
      setExpenses((prev) =>
        prev.map((e) => (e.id === normalized.id ? normalized : e))
      );
      if (payload.actorId && String(payload.actorId) !== String(user.id) && user.notifyOnExpense !== false) {
        showToast(`${payload.actorName || 'A traveler'} updated "${normalized.title}"`);
      }
    };

    const handleExpenseDeleted = (payload) => {
      if (!payload?.expenseId) return;
      setExpenses((prev) => prev.filter((e) => e.id !== String(payload.expenseId)));
      if (payload.actorId && String(payload.actorId) !== String(user.id)) {
        showToast(`${payload.actorName || 'A traveler'} deleted "${payload.title || 'an expense'}"`);
      }
    };

    const handleSettlementConfirmed = (payload) => {
      if (!payload?.settlement) return;
      const normalized = normalizeCompletedSettlement(payload.settlement);
      setCompletedSettlements((prev) =>
        prev.some((s) => s.id === normalized.id) ? prev : [normalized, ...prev]
      );
      if (payload.settlementVersion !== undefined) {
        setTrips((prev) =>
          prev.map((t) =>
            t.id === normalized.tripId
              ? { ...t, settlementVersion: payload.settlementVersion }
              : t
          )
        );
      }
      if (
        payload.actorId &&
        String(payload.actorId) !== String(user.id) &&
        user.notifyOnSettlement !== false
      ) {
        showToast(`${payload.actorName || 'A traveler'} confirmed a UPI settlement`);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('expense:created', handleExpenseCreated);
    socket.on('expense:updated', handleExpenseUpdated);
    socket.on('expense:deleted', handleExpenseDeleted);
    socket.on('settlement:confirmed', handleSettlementConfirmed);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('expense:created', handleExpenseCreated);
      socket.off('expense:updated', handleExpenseUpdated);
      socket.off('expense:deleted', handleExpenseDeleted);
      socket.off('settlement:confirmed', handleSettlementConfirmed);
    };
  }, [skipSessionCheck, isAuthenticated, user?.id, user?.notifyOnExpense, user?.notifyOnSettlement, trips, showToast]);

  const openAddExpense = (tripId) => {
    setEditingExpense(null);
    if (tripId) setDefaultExpenseTripId(tripId);
    else if (!defaultExpenseTripId && trips[0]?.id) setDefaultExpenseTripId(trips[0].id);
    setIsAddExpenseOpen(true);
  };

  const openEditExpense = (expense) => {
    setEditingExpense(expense);
    if (expense?.tripId) setDefaultExpenseTripId(expense.tripId);
    setIsAddExpenseOpen(true);
  };

  const closeAddExpense = () => {
    setIsAddExpenseOpen(false);
    setEditingExpense(null);
  };

  const canModifyExpense = useCallback(
    (expense) => {
      if (!expense || !user) return false;
      const trip = trips.find((t) => t.id === expense.tripId);
      if (trip?.currentUserRole === 'organizer') return true;
      return (
        String(expense.paidBy) === String(user.id) ||
        String(expense.createdBy) === String(user.id)
      );
    },
    [trips, user]
  );

  const addExpense = async (newExpense) => {
    if (skipSessionCheck) {
      const id = `exp-${Date.now()}`;
      const created = {
        ...newExpense,
        id,
        createdBy: user?.id,
        version: 0,
        auditTrail: [
          {
            action: 'created',
            actorName: user?.name || 'Member',
            summary: `Logged (${newExpense.splitMode || 'equal'} split)`,
            timestamp: new Date().toISOString(),
          },
        ],
        timeLabel:
          newExpense.timeLabel ||
          new Date().toLocaleTimeString('en-IN', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }),
      };
      setExpenses((prev) => [created, ...prev]);
      showToast(`Added "${created.title}"`);
      return created;
    }

    const payload = {
      tripId: newExpense.tripId,
      title: newExpense.title,
      category: newExpense.category,
      amountPaise: newExpense.amountPaise,
      originalCurrency: newExpense.originalCurrency || 'INR',
      originalAmountMinor: newExpense.originalAmountMinor ?? newExpense.amountPaise,
      exchangeRateToInr: newExpense.exchangeRateToInr ?? 1,
      paidBy: newExpense.paidBy,
      splitMode: newExpense.splitMode,
      expenseDate: newExpense.date,
      notes: newExpense.notes,
      ...(newExpense.splitMode === 'equal'
        ? { participantIds: newExpense.splits.map((s) => s.memberId) }
        : {
            splits: newExpense.splits.map((s) => ({
              userId: s.memberId,
              amountPaise: s.amountPaise,
            })),
          }),
    };

    const raw = await expenseApi.create(payload);
    const normalized = normalizeExpense(raw);
    setExpenses((prev) =>
      prev.some((e) => e.id === normalized.id) ? prev : [normalized, ...prev]
    );
    showToast(`Added "${normalized.title}"`);
    return normalized;
  };

  const updateExpense = async (expenseId, updates) => {
    if (skipSessionCheck) {
      setExpenses((prev) =>
        prev.map((e) =>
          e.id === expenseId
            ? {
                ...e,
                ...updates,
                version: (e.version ?? 0) + 1,
                auditTrail: [
                  ...(Array.isArray(e.auditTrail) ? e.auditTrail : []),
                  {
                    action: 'updated',
                    actorName: user?.name || 'Member',
                    summary: 'Updated expense details',
                    timestamp: new Date().toISOString(),
                  },
                ],
              }
            : e
        )
      );
      showToast(`Updated "${updates.title || 'expense'}"`);
      return updates;
    }

    const payload = {
      title: updates.title,
      category: updates.category,
      amountPaise: updates.amountPaise,
      originalCurrency: updates.originalCurrency || 'INR',
      originalAmountMinor: updates.originalAmountMinor ?? updates.amountPaise,
      exchangeRateToInr: updates.exchangeRateToInr ?? 1,
      paidBy: updates.paidBy,
      splitMode: updates.splitMode,
      expenseDate: updates.date,
      notes: updates.notes,
      version: updates.version,
      ...(updates.splitMode === 'equal'
        ? { participantIds: updates.splits.map((s) => s.memberId) }
        : {
            splits: updates.splits.map((s) => ({
              userId: s.memberId,
              amountPaise: s.amountPaise,
            })),
          }),
    };

    const raw = await expenseApi.update(expenseId, payload);
    const normalized = normalizeExpense(raw);
    setExpenses((prev) =>
      prev.map((e) => (e.id === expenseId ? normalized : e))
    );
    showToast(`Updated "${normalized.title}"`);
    return normalized;
  };

  const deleteExpense = async (expenseId) => {
    if (!skipSessionCheck) {
      await expenseApi.remove(expenseId);
    }
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
    showToast('Expense deleted');
  };

  const addTrip = async (tripInput) => {
    if (skipSessionCheck) {
      const id = `trip-${Date.now()}`;
      const newTrip = {
        id,
        title: tripInput.title,
        subtitle: tripInput.subtitle || 'Group Travel Ledger',
        location: tripInput.location?.trim() || '',
        budgetPaise: Number.isInteger(tripInput.budgetPaise) ? tripInput.budgetPaise : 0,
        currency: tripInput.currency || 'INR',
        theme: tripInput.theme || 'mint',
        illustration: 'mountains',
        category: tripInput.category || 'Mountains',
        dateRange: tripInput.dateRange || 'Upcoming Trip',
        status: 'active',
        rating: '5.0',
        inviteCode: `TRIP-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        inviteToken: `demo-token-${id}`,
        settlementVersion: 0,
        currentUserRole: 'organizer',
        members: [
          {
            id: user?.id || 'u-demo',
            name: user?.name || 'Aarav Sharma',
            initials: user?.initials || 'AS',
            upiId: user?.upiId || 'aarav@okicici',
            upiVerified: true,
            color: user?.avatarColor || '#FCEAD7',
            role: 'organizer',
          },
          ...(tripInput.extraMembers || []),
        ],
      };
      setTrips((prev) => [newTrip, ...prev]);
      showToast(`Created trip "${newTrip.title}"`);
      return newTrip;
    }

    const illustrations = {
      Mountains: 'mountains',
      Forests: 'forests',
      Coastal: 'coastal',
      Heritage: 'heritage',
    };
    const themes = {
      Mountains: 'mint',
      Forests: 'sage',
      Coastal: 'slate',
      Heritage: 'blush',
    };
    const category = tripInput.category || 'Mountains';

    const data = await tripApi.create({
      title: tripInput.title,
      subtitle: tripInput.subtitle || 'Group Travel Ledger',
      location: tripInput.location?.trim() || '',
      budgetPaise: Number.isInteger(tripInput.budgetPaise) ? tripInput.budgetPaise : 0,
      currency: tripInput.currency || 'INR',
      category,
      theme: tripInput.theme || themes[category] || 'mint',
      illustration: illustrations[category] || 'mountains',
      dateRange: tripInput.dateRange || 'Upcoming Trip',
      memberEmails: tripInput.memberEmails || [],
    });

    const normalized = normalizeTrip(data);
    setTrips((prev) => [normalized, ...prev]);
    showToast(`Created trip "${normalized.title}"`);
    return normalized;
  };

  const updateTrip = async (tripId, updates) => {
    if (skipSessionCheck) {
      setTrips((prev) =>
        prev.map((t) => (t.id === tripId ? { ...t, ...updates } : t))
      );
      showToast('Trip updated');
      return;
    }
    const updated = await tripApi.update(tripId, updates);
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              title: updated.title ?? t.title,
              subtitle: updated.subtitle ?? t.subtitle,
              location: updated.location ?? t.location,
              budgetPaise: updated.budgetPaise ?? t.budgetPaise,
              currency: updated.currency ?? t.currency,
              dateRange: updated.dateRange ?? t.dateRange,
              status: updated.status ?? t.status,
            }
          : t
      )
    );
    showToast('Trip details updated');
  };

  const deleteTrip = async (tripId) => {
    if (!skipSessionCheck) {
      await tripApi.remove(tripId);
    }
    setTrips((prev) => prev.filter((t) => t.id !== tripId));
    setExpenses((prev) => prev.filter((e) => e.tripId !== tripId));
    showToast('Trip deleted');
  };

  const addTripMember = async (tripId, { email }) => {
    if (skipSessionCheck) return null;
    const rawMember = await tripApi.addMember(tripId, { email });
    const refreshed = await tripApi.getById(tripId);
    const normalized = normalizeTrip(refreshed);
    setTrips((prev) => prev.map((t) => (t.id === tripId ? normalized : t)));
    showToast(`Added ${rawMember.userId?.name || email} to the trip`);
    return normalized;
  };

  const removeTripMember = async (tripId, memberUserId) => {
    if (!skipSessionCheck) {
      await tripApi.removeMember(tripId, memberUserId);
    }
    if (String(memberUserId) === String(user?.id)) {
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      setExpenses((prev) => prev.filter((e) => e.tripId !== tripId));
      showToast('You left the trip');
      return { leftTrip: true };
    }
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? { ...t, members: t.members.filter((m) => m.id !== memberUserId) }
          : t
      )
    );
    showToast('Member removed from trip');
    return { leftTrip: false };
  };

  const rotateTripInvite = async (tripId, options = { regenerate: true }) => {
    if (skipSessionCheck) return null;
    const result = await tripApi.manageInvite(tripId, options);
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              inviteToken: result.inviteToken || '',
              inviteEnabled: result.inviteEnabled,
            }
          : t
      )
    );
    showToast(
      options.regenerate
        ? 'Generated a new invite link (old link revoked)'
        : result.inviteEnabled
        ? 'Invitation link enabled'
        : 'Invitation link disabled'
    );
    return result;
  };

  const markSettlementCompleted = async (transfer, { upiRef = '', note = '' } = {}) => {
    if (skipSessionCheck) {
      const record = {
        id: `stl-done-${Date.now()}`,
        tripId: transfer.tripId,
        tripTitle: transfer.tripTitle || '',
        fromMemberId: transfer.fromMember.id,
        toMemberId: transfer.toMember.id,
        amountPaise: transfer.amountPaise,
        status: 'completed',
        completedAt: new Date().toISOString().slice(0, 10),
        upiRef: upiRef || `MANUAL-${Math.floor(10000000 + Math.random() * 89999999)}`,
        note,
        confirmedByName: user?.name || 'Member',
        fromName: transfer.fromMember.name,
        toName: transfer.toMember.name,
        toUpiId: transfer.upiId,
        auditTrail: [
          {
            action: 'confirmed',
            actorName: user?.name || 'Member',
            note: note || 'Manual UPI settlement confirmed',
            timestamp: new Date().toISOString(),
          },
        ],
      };

      setCompletedSettlements((prev) => [record, ...prev]);
      showToast(`Marked settlement to ${transfer.toMember.name} as paid`);
      return record;
    }

    const trip = trips.find((t) => t.id === transfer.tripId);
    const data = await settlementApi.confirm({
      tripId: transfer.tripId,
      fromUserId: transfer.fromMember.id,
      toUserId: transfer.toMember.id,
      amountPaise: transfer.amountPaise,
      upiRef,
      note,
      expectedSettlementVersion: trip?.settlementVersion,
    });

    const normalized = normalizeCompletedSettlement({
      ...data.settlement,
      tripTitle: trip?.title || transfer.tripTitle || '',
    });

    setCompletedSettlements((prev) =>
      prev.some((s) => s.id === normalized.id) ? prev : [normalized, ...prev]
    );
    if (data.settlementVersion !== undefined) {
      setTrips((prev) =>
        prev.map((t) =>
          t.id === transfer.tripId
            ? { ...t, settlementVersion: data.settlementVersion }
            : t
        )
      );
    }
    showToast(`Confirmed settlement to ${transfer.toMember.name}`);
    return normalized;
  };

  const verifyUpi = async (upiId) => {
    if (skipSessionCheck) {
      setUser((prev) =>
        normalizeUser({
          ...prev,
          upiId: upiId || prev.upiId,
          upiVerified: true,
          upiVerificationStatus: 'verified',
          upiVerifiedAt: new Date().toISOString(),
        })
      );
      showToast('UPI ID verified!');
      return;
    }
    const data = await userApi.verifyUpi(upiId);
    const normalized = normalizeUser(data.user);
    setUser(normalized);
    showToast('UPI ID verified for receiving settlements!');
    return normalized;
  };

  const loginUser = async ({ email, password }) => {
    if (skipSessionCheck) {
      setIsAuthenticated(true);
      showToast('Welcome back to Trip Split!');
      return user;
    }
    const data = await authApi.login({ email, password });
    const normalized = normalizeUser(data.user);
    setUser(normalized);
    setIsAuthenticated(true);
    await loadTripsAndExpenses();
    showToast(`Welcome back, ${normalized.firstName}!`);
    return normalized;
  };

  const signupUser = async ({ name, email, upiId, password }) => {
    if (skipSessionCheck) {
      setIsAuthenticated(true);
      showToast('Account created!');
      return user;
    }
    const data = await authApi.register({ name, email, upiId, password });
    const normalized = normalizeUser(data.user);
    setUser(normalized);
    setIsAuthenticated(true);
    await loadTripsAndExpenses();
    showToast('Account created! Your travel journal is ready.');
    return normalized;
  };

  const logoutUser = async () => {
    if (!skipSessionCheck) {
      try {
        await authApi.logout();
      } catch {
        // Proceed with local cleanup
      }
      disconnectSocket();
    }
    setUser(null);
    setIsAuthenticated(false);
    setTrips([]);
    setExpenses([]);
    setCompletedSettlements([]);
    showToast('Signed out of Trip Split', 'info');
  };

  const updateProfile = async (updates) => {
    if (skipSessionCheck) {
      setUser((prev) => normalizeUser({ ...prev, ...updates }));
      showToast('Profile & UPI preferences saved');
      return;
    }
    const data = await userApi.updateMe(updates);
    const normalized = normalizeUser(data.user);
    setUser(normalized);
    showToast('Profile & UPI preferences saved');
    return normalized;
  };

  const computedByTrip = useMemo(() => {
    const map = {};
    for (const trip of trips) {
      const tripExpenses = expenses.filter((e) => e.tripId === trip.id);
      const tripCompleted = completedSettlements.filter(
        (s) => s.tripId === trip.id
      );
      const totalSpentPaise = tripExpenses.reduce(
        (acc, e) => acc + e.amountPaise,
        0
      );
      const balances = calculateMemberBalances(
        trip.members,
        tripExpenses,
        tripCompleted
      );
      const pendingTransfers = calculateMinimumSettlements(balances, trip.id);
      const userBalanceObj = balances.find((b) => b.id === user?.id);

      const budgetPaise = Number(trip.budgetPaise || 0);
      const remainingBudgetPaise = budgetPaise > 0 ? budgetPaise - totalSpentPaise : 0;
      const budgetUsedPercent =
        budgetPaise > 0 ? Math.round((totalSpentPaise / budgetPaise) * 100) : 0;
      const budgetStatus =
        budgetPaise <= 0
          ? 'none'
          : totalSpentPaise > budgetPaise
          ? 'exceeded'
          : budgetUsedPercent >= 80
          ? 'warning'
          : 'healthy';

      const catTotalsMap = new Map();
      for (const exp of tripExpenses) {
        catTotalsMap.set(exp.category, (catTotalsMap.get(exp.category) || 0) + exp.amountPaise);
      }
      const categoryTotals = Array.from(catTotalsMap.entries())
        .map(([category, amountPaise]) => ({ category, amountPaise }))
        .sort((a, b) => b.amountPaise - a.amountPaise);

      map[trip.id] = {
        tripExpenses,
        tripCompleted,
        totalSpentPaise,
        budgetPaise,
        remainingBudgetPaise,
        budgetUsedPercent,
        budgetStatus,
        categoryTotals,
        balances,
        pendingTransfers,
        userNetPaise: userBalanceObj ? userBalanceObj.netPaise : 0,
      };
    }
    return map;
  }, [trips, expenses, completedSettlements, user?.id]);

  const globalMetrics = useMemo(() => {
    let totalSpentPaise = 0;
    let totalOwedToUserPaise = 0;
    let totalUserOwesPaise = 0;
    let totalBudgetPaise = 0;
    let budgetedSpentPaise = 0;
    let activeTripsCount = 0;
    let completedTripsCount = 0;
    const allPendingTransfers = [];

    for (const trip of trips) {
      if (trip.status === 'settled') {
        completedTripsCount += 1;
      } else {
        activeTripsCount += 1;
      }

      const comp = computedByTrip[trip.id];
      if (!comp) continue;
      totalSpentPaise += comp.totalSpentPaise;

      const tripBudget = Number(trip.budgetPaise || 0);
      if (tripBudget > 0) {
        totalBudgetPaise += tripBudget;
        budgetedSpentPaise += comp.totalSpentPaise;
      }

      if (comp.userNetPaise > 0) totalOwedToUserPaise += comp.userNetPaise;
      if (comp.userNetPaise < 0) totalUserOwesPaise += -comp.userNetPaise;
      for (const t of comp.pendingTransfers) {
        allPendingTransfers.push({ ...t, tripTitle: trip.title, tripTheme: trip.theme });
      }
    }

    const remainingBudgetPaise = totalBudgetPaise - budgetedSpentPaise;
    const budgetUsedPercent =
      totalBudgetPaise > 0 ? Math.round((budgetedSpentPaise / totalBudgetPaise) * 100) : 0;

    return {
      totalSpentPaise,
      totalOwedToUserPaise,
      totalUserOwesPaise,
      totalBudgetPaise,
      budgetedSpentPaise,
      remainingBudgetPaise,
      budgetUsedPercent,
      activeTripsCount,
      completedTripsCount,
      allPendingTransfers,
    };
  }, [trips, computedByTrip]);

  const simulateRefresh = () => {
    if (skipSessionCheck) {
      setViewState('loading');
      window.setTimeout(() => {
        setViewState('ready');
      }, 450);
      return;
    }
    loadTripsAndExpenses();
  };

  const value = {
    user: user || CURRENT_USER,
    isAuthenticated,
    authLoading,
    trips,
    expenses,
    completedSettlements,
    computedByTrip,
    globalMetrics,
    viewState,
    setViewState,
    simulateRefresh,
    loadTrips: loadTripsAndExpenses,
    isAddExpenseOpen,
    editingExpense,
    defaultExpenseTripId,
    openAddExpense,
    openEditExpense,
    closeAddExpense,
    canModifyExpense,
    addExpense,
    updateExpense,
    deleteExpense,
    addTrip,
    updateTrip,
    deleteTrip,
    addTripMember,
    removeTripMember,
    rotateTripInvite,
    markSettlementCompleted,
    verifyUpi,
    loginUser,
    signupUser,
    logoutUser,
    updateProfile,
    toast,
    showToast,
    realtimeConnected,
    isPreviewMode: skipSessionCheck,
  };

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTrips() {
  const ctx = useContext(TripContext);
  if (!ctx) {
    throw new Error('useTrips must be used inside a TripProvider');
  }
  return ctx;
}
