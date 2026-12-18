import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { AppRoutes } from '../App';

function renderAtRoute(route = '/') {
  return render(
    <TripProvider initialState={{ skipSessionCheck: true, isAuthenticated: true }}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </TripProvider>
  );
}

describe('Phase 1 Frontend Foundation — All 10 Pages & Flows', () => {
  it('1. renders Landing page with travel animations, stats, how-it-works, features, and footer (no destination planning)', () => {
    renderAtRoute('/');
    expect(screen.getByText(/Travel Together\./i)).toBeInTheDocument();
    expect(screen.getByText(/Split Smarter\./i)).toBeInTheDocument();
    expect(
      screen.getByText(
        /Every shared trip has expenses\. Trip Split makes tracking, splitting and settling them effortless\./i
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create Your Trip/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore Features/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Log in/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Simple expense clarity in/i)).toBeInTheDocument();
    const footer = screen.getByRole('contentinfo');
    expect(footer).toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: /How It Works/i })).not.toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: /^Features$/i })).not.toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: /Log in/i })).not.toBeInTheDocument();
    expect(within(footer).queryByRole('link', { name: /Get Started|Sign up/i })).not.toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: /Help Center/i })).toHaveAttribute('href', '/support');
    expect(within(footer).getByRole('link', { name: /FAQs/i })).toHaveAttribute('href', '/support#faq');
    expect(within(footer).getByRole('link', { name: /Contact Support/i })).toHaveAttribute('href', '/support#contact');
    expect(within(footer).getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute('href', '/privacy');
    expect(within(footer).getByRole('link', { name: /Terms of Service/i })).toHaveAttribute('href', '/terms');
    expect(screen.queryByText(/Curated Travel Inspiration/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Open Workspace/i })).not.toBeInTheDocument();
  });

  it('2a. renders Login page and navigates on valid submit', async () => {
    const user = userEvent.setup();
    renderAtRoute('/login');
    await user.type(screen.getByLabelText(/Email Address/i), 'aarav@tripsplit.in');
    await user.type(screen.getByLabelText(/^Password$/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /Sign In to Dashboard/i }));
    expect(await screen.findByText(/Let's travel/i, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('2b. renders Signup page with UPI validation', async () => {
    const user = userEvent.setup();
    renderAtRoute('/signup');
    await user.type(screen.getByLabelText(/Full Name/i), 'Diya Nair');
    await user.type(screen.getByLabelText(/Email Address/i), 'diya@tripsplit.in');
    await user.type(screen.getByLabelText(/Your UPI ID/i), 'bad-upi');
    await user.type(screen.getByLabelText(/^Password$/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /Create Account & Continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid UPI ID/i);
  });

  it('3. renders Main Dashboard with budget overview, active/completed tabs, category charts, activity feed & states', async () => {
    const user = userEvent.setup();
    renderAtRoute('/dashboard');
    expect(await screen.findByText(/Total Group Spend/i)).toBeInTheDocument();
    expect(screen.getByText(/Group Budget Overview/i)).toBeInTheDocument();
    expect(screen.getByText(/Remaining Budget:/i)).toBeInTheDocument();
    expect(screen.getByText(/Recent Group Activity/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Manali, Solang & Kasol/i).length).toBeGreaterThan(0);

    // Filter by Completed Trips
    await user.click(screen.getByRole('button', { name: /Completed Trips/i }));
    expect(screen.getByRole('heading', { name: /Udaipur & Kumbhalgarh/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Manali, Solang & Kasol/i })).not.toBeInTheDocument();

    // Switch back to All statuses, then filter by Coastal
    await user.click(screen.getByRole('button', { name: /^All \(/i }));
    await user.click(screen.getByRole('button', { name: /Coastal/i }));
    expect(screen.getByRole('heading', { name: /Gokarna & Kumta/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Manali, Solang & Kasol/i })).not.toBeInTheDocument();

    // Test Loading, Empty, and Error preview states
    await user.click(screen.getByRole('button', { name: 'Loading' }));
    expect(screen.getByRole('status')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Empty' }));
    expect(screen.getByText(/Your travel journal is empty/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Error' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('4. renders My Trips page and allows creating a new trip without destination & with budget', async () => {
    const user = userEvent.setup();
    renderAtRoute('/trips');
    expect(await screen.findByText(/Coorg & Chikmagalur/i)).toBeInTheDocument();
    expect(screen.queryByText(/Quick destination fill/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Trip/i }));
    await user.type(screen.getByLabelText(/Trip Title/i), 'Spiti Valley Expedition');
    await user.type(screen.getByLabelText(/Group Budget/i), '20000');
    await user.selectOptions(screen.getByLabelText(/Currency/i), 'USD');
    await user.click(screen.getByRole('button', { name: /^Create Trip$/i }));

    expect(screen.getByRole('heading', { name: /Spiti Valley Expedition/i })).toBeInTheDocument();
    expect(screen.getByText(/Budget ₹20,000/i)).toBeInTheDocument();
  });

  it('5. renders Trip Details page with Group Budget, Expense Audit History, Balances, and Settlements', async () => {
    const user = userEvent.setup();
    renderAtRoute('/trips/trip-manali');
    expect(await screen.findByRole('heading', { level: 2, name: /Manali, Solang & Kasol/i })).toBeInTheDocument();
    expect(screen.getByText(/Group Budget/i)).toBeInTheDocument();
    expect(screen.getByText(/Over budget by/i)).toBeInTheDocument();
    expect(screen.getByText(/Pinewood Chalet Stay/i)).toBeInTheDocument();

    // Expand expense details & audit history
    const detailBtns = screen.getAllByRole('button', { name: /Show split details/i });
    await user.click(detailBtns[0]);
    expect(screen.getByText(/Expense Audit History/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Member Balances/i }));
    expect(screen.getByText(/Zero-Sum Member Balances/i)).toBeInTheDocument();
    expect(screen.getByText(/Sum check: ₹0/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Minimum Settlement Plan/i }));
    expect(screen.getAllByText(/Recipient UPI:/i).length).toBeGreaterThan(0);
  });

  it('6 & 7. renders Expenses page and adds a new expense via Add Expense modal', async () => {
    const user = userEvent.setup();
    renderAtRoute('/expenses');
    expect(await screen.findByText(/Estate Homestay & Breakfast/i)).toBeInTheDocument();

    // Open Add Expense modal
    await user.click(screen.getAllByRole('button', { name: /Add Expense/i })[0]);
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Expense Description/i), 'Rohtang Pass Chai');
    await user.type(within(dialog).getByLabelText(/Amount/i), '400');
    await user.click(within(dialog).getByRole('button', { name: /Save Expense/i }));

    const matches = await screen.findAllByText(/Rohtang Pass Chai/i);
    expect(matches.length).toBeGreaterThan(0);
  });

  it('8. renders Settlements page, shows UPI IDs, and marks a payment completed', async () => {
    const user = userEvent.setup();
    renderAtRoute('/settlements');
    const markPaidButtons = await screen.findAllByRole('button', { name: /Mark Paid/i });
    const initialCount = markPaidButtons.length;
    expect(initialCount).toBeGreaterThan(0);

    await user.click(markPaidButtons[0]);
    await user.click(screen.getByRole('button', { name: /Confirm Payment/i }));
    await user.click(screen.getByRole('button', { name: /Completed \(/i }));
    expect(screen.getAllByText(/^Paid$/i).length).toBeGreaterThanOrEqual(2);
  });

  it('9. renders Analytics page with SVG donut chart and trip spend bars', async () => {
    renderAtRoute('/analytics');
    expect(await screen.findByLabelText(/Category spending donut chart/i)).toBeInTheDocument();
    expect(screen.getByText(/Trip-by-Trip Spend/i)).toBeInTheDocument();
  });

  it('10. renders Profile & Settings page and validates UPI ID updates', async () => {
    const user = userEvent.setup();
    renderAtRoute('/profile');
    const upiInput = await screen.findByLabelText(/UPI ID/i);
    await user.clear(upiInput);
    await user.type(upiInput, 'not-valid');
    await user.click(screen.getByRole('button', { name: /Save Profile & UPI Settings/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid UPI ID/i);

    await user.clear(upiInput);
    await user.type(upiInput, 'aarav.travel@oksbi');
    await user.click(screen.getByRole('button', { name: /Save Profile & UPI Settings/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
