import React, { useMemo, useState } from 'react';
import { Bot, Plus, Search, X } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { ExpenseTimelineRow } from '../components/expenses/ExpenseTimelineRow';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { aiApi, extractApiErrorMessage } from '../services/api';
import { formatPaise } from '../utils/currency';
import { normalizeExpense } from '../utils/normalizers';

const CATEGORIES = ['All', 'Stay', 'Food', 'Transport', 'Activities', 'Shopping'];

export function ExpensesPage() {
  const {
    trips,
    expenses,
    isPreviewMode,
    viewState,
    setViewState,
    simulateRefresh,
    openAddExpense,
    openEditExpense,
    deleteExpense,
    canModifyExpense,
    showToast,
  } = useTrips();

  const [search, setSearch] = useState('');
  const [selectedTripId, setSelectedTripId] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPayerId, setSelectedPayerId] = useState('all');
  const [selectedSplitMode, setSelectedSplitMode] = useState('all');
  const [sortBy, setSortBy] = useState('date_desc');
  const [aiQuery, setAiQuery] = useState('');
  const [aiSearching, setAiSearching] = useState(false);
  const [aiSearchResult, setAiSearchResult] = useState(null);
  const [aiSearchError, setAiSearchError] = useState('');

  const tripMap = useMemo(() => new Map(trips.map((t) => [t.id, t])), [trips]);

  const allUniqueMembers = useMemo(() => {
    const map = new Map();
    for (const t of trips) {
      for (const m of t.members || []) {
        if (!map.has(m.id)) map.set(m.id, m);
      }
    }
    return Array.from(map.values());
  }, [trips]);

  const filtered = useMemo(() => {
    const list = expenses.filter((exp) => {
      const matchTrip = selectedTripId === 'all' || exp.tripId === selectedTripId;
      const matchCat = selectedCategory === 'All' || exp.category === selectedCategory;
      const matchPayer = selectedPayerId === 'all' || exp.paidBy === selectedPayerId;
      const matchSplit = selectedSplitMode === 'all' || exp.splitMode === selectedSplitMode;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        exp.title.toLowerCase().includes(q) ||
        (exp.notes && exp.notes.toLowerCase().includes(q));
      return matchTrip && matchCat && matchPayer && matchSplit && matchSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amount_desc') return b.amountPaise - a.amountPaise;
      if (sortBy === 'amount_asc') return a.amountPaise - b.amountPaise;
      return b.date.localeCompare(a.date);
    });
  }, [expenses, selectedTripId, selectedCategory, selectedPayerId, selectedSplitMode, search, sortBy]);

  const filteredTotalPaise = useMemo(
    () => filtered.reduce((acc, e) => acc + e.amountPaise, 0),
    [filtered]
  );

  const handleDelete = async (expenseId) => {
    try {
      await deleteExpense(expenseId);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not delete expense'), 'error');
    }
  };

  const targetAiTripId = selectedTripId !== 'all' ? selectedTripId : trips[0]?.id || '';

  const handleAiSearch = async (e) => {
    e.preventDefault();
    const q = aiQuery.trim();
    if (!q || !targetAiTripId || aiSearching) return;
    if (isPreviewMode) {
      setAiSearchError('Sign in to search live trip expenses with TripMate AI.');
      return;
    }
    setAiSearching(true);
    setAiSearchError('');
    try {
      const res = await aiApi.searchExpenses(targetAiTripId, q);
      setAiSearchResult({
        ...res,
        normalizedExpenses: (res.expenses || []).map(normalizeExpense),
      });
    } catch (err) {
      setAiSearchError(extractApiErrorMessage(err, 'AI smart search is temporarily unavailable.'));
    } finally {
      setAiSearching(false);
    }
  };

  const activeExpensesList = aiSearchResult ? aiSearchResult.normalizedExpenses : filtered;
  const activeTotalPaise = aiSearchResult
    ? aiSearchResult.totalMatchedPaise
    : filteredTotalPaise;

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          Trip <strong>Expenses</strong>
        </h1>
      }
      subtitle="Inspect every bill, payer, and equal or custom split across trips."
      headerActions={
        <button
          type="button"
          onClick={() => openAddExpense(selectedTripId !== 'all' ? selectedTripId : undefined)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            border: 'none',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--accent-terracotta)',
            color: '#FFFFFF',
            padding: '10px 18px',
            fontWeight: 700,
            fontSize: '0.86rem',
          }}
        >
          <Plus size={16} />
          Add Expense
        </button>
      }
    >
      {viewState === 'loading' && <LoadingState rows={5} />}
      {viewState === 'error' && <ErrorState onRetry={simulateRefresh} />}
      {viewState === 'empty' && (
        <EmptyState
          title="No expenses recorded yet"
          description="Log your first hotel, flight, or chai bill to start splitting automatically."
          actionLabel="Show Expenses"
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <div style={{ display: 'grid', gap: 20 }}>
          {/* Filter & Sort Controls */}
          <div
            style={{
              background: 'var(--bg-blush)',
              borderRadius: 'var(--radius-xl)',
              padding: 18,
              display: 'grid',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--ink-muted)',
                  }}
                />
                <input
                  type="search"
                  aria-label="Search expenses"
                  className="ts-input"
                  style={{ paddingLeft: 38, borderRadius: 9999 }}
                  placeholder="Search bills or notes..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: '1 1 280px', maxWidth: '100%' }}>
                <select
                  aria-label="Filter by trip"
                  className="ts-select"
                  style={{ width: 'auto', flex: '1 1 150px', minWidth: 0, borderRadius: 9999 }}
                  value={selectedTripId}
                  onChange={(e) => setSelectedTripId(e.target.value)}
                >
                  <option value="all">All Trips ({trips.length})</option>
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by payer"
                  className="ts-select"
                  style={{ width: 'auto', flex: '1 1 135px', minWidth: 0, borderRadius: 9999 }}
                  value={selectedPayerId}
                  onChange={(e) => setSelectedPayerId(e.target.value)}
                >
                  <option value="all">All Payers</option>
                  {allUniqueMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      Paid by {m.name.split(' ')[0]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by split mode"
                  className="ts-select"
                  style={{ width: 'auto', flex: '1 1 125px', minWidth: 0, borderRadius: 9999 }}
                  value={selectedSplitMode}
                  onChange={(e) => setSelectedSplitMode(e.target.value)}
                >
                  <option value="all">All Splits</option>
                  <option value="equal">Equal Only</option>
                  <option value="custom">Custom Only</option>
                </select>

                <select
                  aria-label="Sort expenses"
                  className="ts-select"
                  style={{ width: 'auto', flex: '1 1 140px', minWidth: 0, borderRadius: 9999 }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="date_desc">Newest First</option>
                  <option value="date_asc">Oldest First</option>
                  <option value="amount_desc">Highest Amount</option>
                  <option value="amount_asc">Lowest Amount</option>
                </select>

                <div
                  style={{
                    background: 'var(--surface-white)',
                    borderRadius: 9999,
                    padding: '9px 16px',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                  }}
                >
                  Showing:{' '}
                  <span className="tabular-nums" style={{ color: 'var(--accent-terracotta)' }}>
                    {formatPaise(filteredTotalPaise)}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`pill-chip ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Natural-Language AI Search Bar */}
            {trips.length > 0 && (
              <form
                onSubmit={handleAiSearch}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  alignItems: 'center',
                  paddingTop: 6,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ position: 'relative', flex: '1 1 min(100%, 240px)', minWidth: 0 }}>
                  <Bot
                    size={15}
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--accent-terracotta)',
                    }}
                  />
                  <input
                    type="text"
                    aria-label="Natural-language AI expense search"
                    className="ts-input"
                    style={{ paddingLeft: 38, borderRadius: 9999 }}
                    placeholder={`Ask AI in ${tripMap.get(targetAiTripId)?.title || 'trip'}: e.g. "food expenses above ₹500" or "paid by Rahul"`}
                    value={aiQuery}
                    onChange={(e) => setAiQuery(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={aiSearching || !aiQuery.trim()}
                  style={{
                    border: 'none',
                    borderRadius: 9999,
                    background: 'var(--btn-ink)',
                    color: '#FFFFFF',
                    padding: '9px 16px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                  }}
                >
                  {aiSearching ? 'Searching...' : 'AI Smart Search'}
                </button>
                {aiSearchResult && (
                  <button
                    type="button"
                    onClick={() => {
                      setAiSearchResult(null);
                      setAiQuery('');
                      setAiSearchError('');
                    }}
                    style={{
                      border: '1px solid var(--border-medium)',
                      borderRadius: 9999,
                      background: 'var(--surface-white)',
                      color: 'var(--ink-secondary)',
                      padding: '8px 13px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <X size={13} />
                    Clear AI Filter
                  </button>
                )}
              </form>
            )}

            {aiSearchError && (
              <div style={{ fontSize: '0.8rem', color: 'var(--accent-danger)', fontWeight: 600 }}>
                {aiSearchError}
              </div>
            )}

            {aiSearchResult && (
              <div
                role="status"
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 12,
                  padding: '9px 14px',
                  fontSize: '0.81rem',
                  color: 'var(--ink-primary)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  <strong>TripMate AI Filter:</strong> {aiSearchResult.interpretation}
                </span>
                <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                  {aiSearchResult.count} matches · {formatPaise(activeTotalPaise)}
                </span>
              </div>
            )}
          </div>

          {activeExpensesList.length === 0 ? (
            <EmptyState
              title="No expenses match these filters"
              description="Clear your search or log a new expense to get started."
              actionLabel="Reset Filters"
              onAction={() => {
                setSearch('');
                setSelectedTripId('all');
                setSelectedCategory('All');
                setSelectedPayerId('all');
                setSelectedSplitMode('all');
                setSortBy('date_desc');
                setAiSearchResult(null);
                setAiQuery('');
              }}
            />
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {activeExpensesList.map((exp) => {
                const trip = tripMap.get(exp.tripId);
                return (
                  <ExpenseTimelineRow
                    key={exp.id}
                    expense={exp}
                    members={trip?.members || []}
                    tripTitle={trip?.title}
                    canModify={canModifyExpense(exp)}
                    onEdit={openEditExpense}
                    onDelete={handleDelete}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
