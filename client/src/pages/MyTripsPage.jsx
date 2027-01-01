import React, { useMemo, useState } from 'react';
import { Copy, Plus, Search, X } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { TripCard } from '../components/trips/TripCard';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { SUPPORTED_CURRENCIES, rupeesToPaise } from '../utils/currency';
import { extractApiErrorMessage } from '../services/api';

export function MyTripsPage() {
  const { trips, computedByTrip, viewState, setViewState, simulateRefresh, addTrip, showToast } =
    useTrips();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newBudget, setNewBudget] = useState('');
  const [newCurrency, setNewCurrency] = useState('INR');
  const [newCategory, setNewCategory] = useState('Mountains');
  const [newDateRange, setNewDateRange] = useState('');
  const [friendEmails, setFriendEmails] = useState('');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    return trips.filter((t) => {
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [trips, statusFilter, search]);

  const handleCreateTrip = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!newTitle.trim()) return;

    const parsedEmails = friendEmails
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    setCreating(true);
    try {
      const budgetPaise = newBudget.trim() ? rupeesToPaise(newBudget) : 0;
      await addTrip({
        title: newTitle.trim(),
        location: newLocation.trim(),
        budgetPaise,
        currency: newCurrency,
        category: newCategory,
        dateRange: newDateRange.trim() || 'Upcoming Trip',
        memberEmails: parsedEmails,
      });

      setNewTitle('');
      setNewLocation('');
      setNewBudget('');
      setNewCurrency('INR');
      setNewDateRange('');
      setFriendEmails('');
      setShowCreateForm(false);
    } catch (err) {
      setFormError(extractApiErrorMessage(err, 'Could not create trip.'));
    } finally {
      setCreating(false);
    }
  };

  const copyInvite = (trip) => {
    const tokenOrCode = trip.inviteToken || trip.inviteCode;
    const link = `${window.location.origin}/invite/${tokenOrCode}`;
    navigator.clipboard?.writeText(link);
    showToast(`Copied invite link for ${trip.title}`);
  };

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          My <strong>Trips</strong>
        </h1>
      }
      subtitle="Create a trip, set an optional group budget, and invite friends with a link."
      headerActions={
        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            border: 'none',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--btn-ink)',
            color: '#FFFFFF',
            padding: '10px 18px',
            fontWeight: 600,
            fontSize: '0.86rem',
          }}
        >
          {showCreateForm ? <X size={16} /> : <Plus size={16} />}
          {showCreateForm ? 'Close Form' : 'New Trip'}
        </button>
      }
    >
      {viewState === 'loading' && <LoadingState rows={3} />}
      {viewState === 'error' && <ErrorState onRetry={simulateRefresh} />}
      {viewState === 'empty' && (
        <EmptyState
          title="No trips yet"
          description="Create your first trip and share the invite link with your friends."
          actionLabel="Show Trips"
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <div style={{ display: 'grid', gap: 22 }}>
          {/* Inline Create Trip Drawer */}
          {showCreateForm && (
            <form
              onSubmit={handleCreateTrip}
              style={{
                background: 'var(--surface-white)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-xl)',
                padding: 22,
                boxShadow: 'var(--shadow-card)',
                display: 'grid',
                gap: 14,
              }}
            >
              <div>
                <h2 className="editorial-heading" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                  Create a Trip
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  Enter a trip name to get started. Destination, budget, and friend emails are optional—you can also invite people with a link later.
                </p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 12 }}>
                  <div>
                    <label className="ts-label" htmlFor="trip-title-input">
                      Trip Title
                    </label>
                    <input
                      id="trip-title-input"
                      className="ts-input"
                      placeholder="e.g., Goa Weekend Trip"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="ts-label" htmlFor="trip-location-input">
                      Destination (optional)
                    </label>
                    <input
                      id="trip-location-input"
                      className="ts-input"
                      placeholder="e.g., North Goa"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="ts-label" htmlFor="trip-budget-input">
                      Group Budget (₹ INR, optional)
                    </label>
                    <input
                      id="trip-budget-input"
                      type="number"
                      min="0"
                      step="0.01"
                      className="ts-input"
                      placeholder="e.g. 25000"
                      value={newBudget}
                      onChange={(e) => setNewBudget(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="ts-label" htmlFor="trip-currency-input">
                      Currency
                    </label>
                    <select
                      id="trip-currency-input"
                      className="ts-select"
                      value={newCurrency}
                      onChange={(e) => setNewCurrency(e.target.value)}
                    >
                      {Object.keys(SUPPORTED_CURRENCIES).map((code) => (
                        <option key={code} value={code}>
                          {code} ({SUPPORTED_CURRENCIES[code].symbol.trim()})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="ts-label" htmlFor="trip-category-input">
                      Cover Theme
                    </label>
                    <select
                      id="trip-category-input"
                      className="ts-select"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                    >
                      <option value="Mountains">Mountains</option>
                      <option value="Forests">Forests</option>
                      <option value="Coastal">Coastal</option>
                      <option value="Heritage">Heritage</option>
                    </select>
                  </div>
                  <div>
                    <label className="ts-label" htmlFor="trip-dates-input">
                      Dates
                    </label>
                    <input
                      id="trip-dates-input"
                      className="ts-input"
                      placeholder="Oct 12 – Oct 18"
                      value={newDateRange}
                      onChange={(e) => setNewDateRange(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="ts-label" htmlFor="trip-friend-emails">
                    Add Friends by Email (optional, separate with commas)
                  </label>
                  <input
                    id="trip-friend-emails"
                    className="ts-input"
                    placeholder="diya@example.com, kabir@example.com"
                    value={friendEmails}
                    onChange={(e) => setFriendEmails(e.target.value)}
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    style={{
                      background: 'var(--accent-danger-soft)',
                      color: 'var(--accent-danger)',
                      padding: '10px 14px',
                      borderRadius: 12,
                      fontSize: '0.84rem',
                      fontWeight: 600,
                    }}
                  >
                    {formError}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    type="submit"
                    disabled={creating}
                    style={{
                      border: 'none',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--accent-terracotta)',
                      color: '#FFFFFF',
                      padding: '11px 22px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      opacity: creating ? 0.7 : 1,
                    }}
                  >
                    {creating ? 'Creating...' : 'Create Trip'}
                  </button>
                </div>
            </form>
          )}

          {/* Filter + Search Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'settling', label: 'Settling Up' },
                { id: 'settled', label: 'Settled' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className={`pill-chip ${statusFilter === st.id ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st.id)}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div style={{ position: 'relative', minWidth: 250, flex: '0 1 320px' }}>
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
                aria-label="Search trips"
                className="ts-input"
                style={{ paddingLeft: 38, borderRadius: 9999 }}
                placeholder="Search trips or labels..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No trips yet"
              description={
                trips.length === 0
                  ? 'Click New Trip above to create your first trip and share the invite link with friends.'
                  : 'No trips match your search. Try clearing the search box or filter.'
              }
              actionLabel={trips.length === 0 ? 'Create Your First Trip' : 'Reset Filters'}
              onAction={() => {
                if (trips.length === 0) {
                  setShowCreateForm(true);
                } else {
                  setSearch('');
                  setStatusFilter('all');
                }
              }}
            />
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
                gap: 20,
              }}
            >
              {filtered.map((trip) => {
                const comp = computedByTrip[trip.id];
                return (
                  <div key={trip.id} style={{ display: 'grid', gap: 8 }}>
                    <TripCard
                      trip={trip}
                      totalSpentPaise={comp?.totalSpentPaise || 0}
                      userNetPaise={comp?.userNetPaise || 0}
                    />
                    <button
                      type="button"
                      onClick={() => copyInvite(trip)}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--surface-white)',
                        borderRadius: 'var(--radius-pill)',
                        padding: '8px 14px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        color: 'var(--ink-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Copy size={13} />
                      Copy Invite ({trip.currentUserRole === 'organizer' ? 'Owner' : 'Member'})
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
