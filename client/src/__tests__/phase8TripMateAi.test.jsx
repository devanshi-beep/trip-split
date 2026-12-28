import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TripProvider } from '../context/TripContext';
import { TripMateAiPage } from '../pages/TripMateAiPage';
import { AiMarkdownMessage, normalizeStreamingMarkdown } from '../components/ai/AiMarkdownMessage';
import { ExpensesPage } from '../pages/ExpensesPage';
import { AddExpenseModal } from '../components/expenses/AddExpenseModal';
import {
  aiApi,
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
    authApi: {
      me: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    },
    tripApi: {
      list: vi.fn(),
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
    },
    notificationApi: {
      list: vi.fn(),
    },
    aiApi: {
      status: vi.fn(),
      getConversation: vi.fn(),
      clearConversation: vi.fn(),
      chat: vi.fn(),
      getInsights: vi.fn(),
      generateSummary: vi.fn(),
      suggestExpense: vi.fn(),
      checkDuplicate: vi.fn(),
      searchExpenses: vi.fn(),
    },
  };
});

const MOCK_USER = {
  _id: 'u1',
  name: 'Aarav Sharma',
  email: 'aarav@ts.in',
  upiId: 'aarav@okicici',
  avatarColor: '#FCEAD7',
};

const MOCK_TRIPS = [
  {
    _id: 't1',
    title: 'Coorg Coffee Trail',
    location: 'Coorg',
    dateRange: 'Oct 10 - Oct 12',
    budgetPaise: 1000000,
    currency: 'INR',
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

const MOCK_EXPENSES = [
  {
    _id: 'e1',
    tripId: 't1',
    title: 'Estate Homestay',
    category: 'Stay',
    amountPaise: 600000,
    paidBy: { _id: 'u1', name: 'Aarav Sharma' },
    splitMode: 'equal',
    expenseDate: '2026-10-10T10:00:00.000Z',
    splits: [
      { userId: { _id: 'u1', name: 'Aarav Sharma' }, amountPaise: 300000 },
      { userId: { _id: 'u2', name: 'Diya Nair' }, amountPaise: 300000 },
    ],
    __v: 0,
  },
];

describe('TripMate AI Frontend Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.me.mockResolvedValue({ user: MOCK_USER });
    tripApi.list.mockResolvedValue(MOCK_TRIPS);
    expenseApi.list.mockResolvedValue(MOCK_EXPENSES);
    settlementApi.list.mockResolvedValue({ pending: [], completed: [], history: [] });
    notificationApi.list.mockResolvedValue({ notifications: [], unreadCount: 0 });

    aiApi.getConversation.mockResolvedValue({
      tripId: 't1',
      tripTitle: 'Coorg Coffee Trail',
      aiStatus: { provider: 'groq', model: 'openai/gpt-oss-20b', configured: true },
      messages: [],
      lastSummary: null,
    });
    aiApi.getInsights.mockResolvedValue({
      aiAvailable: true,
      aiError: null,
      advisor: {
        headline: 'Stay leads Coorg Coffee Trail spending at ₹6,000 (100%).',
        spendingInsights: ['Aarav paid 100% of logged expenses so far.'],
        budgetAdvice: '60% of your ₹10,000 budget used.',
        settlementHighlight: 'Diya owes Aarav ₹3,000.',
        watchouts: [],
      },
    });
    aiApi.checkDuplicate.mockResolvedValue({
      hasPotentialDuplicate: false,
      matches: [],
    });
  });

  it('renders TripMate AI chat, handles prompt submit, rate-limit Retry, and Trip Summary', async () => {
    const user = userEvent.setup();

    aiApi.chat
      .mockRejectedValueOnce({
        response: {
          data: {
            error: {
              message: 'AI service is temporarily unavailable. Please try again later.',
            },
          },
        },
      })
      .mockResolvedValueOnce({
        provider: 'groq',
        model: 'openai/gpt-oss-20b',
        messages: [
          { id: 'm1', role: 'user', content: 'Who owes me money?' },
          {
            id: 'm2',
            role: 'assistant',
            content: 'Diya Nair owes you ₹3,000 across 1 expense.',
            meta: { provider: 'groq', model: 'openai/gpt-oss-20b' },
          },
        ],
      });

    aiApi.generateSummary.mockResolvedValue({
      summary: {
        summaryText: 'Total spent is ₹6,000 out of ₹10,000 budget.',
        highlights: ['₹4,000 remaining budget'],
      },
    });

    render(
      <MemoryRouter initialEntries={['/assistant']}>
        <TripProvider>
          <TripMateAiPage />
        </TripProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Stay leads Coorg Coffee Trail/i)).toBeInTheDocument();

    // First click triggers graceful 429/error state + Retry button
    await user.click(screen.getByRole('button', { name: 'Who owes me money?' }));
    expect(
      await screen.findByText(/AI service is temporarily unavailable/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(
      await screen.findByText(/Diya Nair owes you ₹3,000/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Generate Summary/i }));
    expect(
      await screen.findByText(/Total spent is ₹6,000 out of ₹10,000 budget/i)
    ).toBeInTheDocument();
  });

  it('allows editable AI category/title suggestion inside AddExpenseModal', async () => {
    const user = userEvent.setup();
    aiApi.suggestExpense.mockResolvedValue({
      suggestedTitle: 'Blue Tokai Coffee',
      suggestedCategory: 'Food',
      reason: 'Cafe purchase maps to Food.',
    });

    render(
      <MemoryRouter>
        <TripProvider>
          <AddExpenseModal isOpen onClose={vi.fn()} initialTripId="t1" />
        </TripProvider>
      </MemoryRouter>
    );

    const titleInput = await screen.findByLabelText(/Expense Description/i);
    await user.type(titleInput, 'coffee bill at blue tokai');
    await user.click(screen.getByRole('button', { name: /AI Suggest Title & Category/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Expense Description/i)).toHaveValue('Blue Tokai Coffee');
    });
    expect(screen.getByText(/AI suggested "Food"/i)).toBeInTheDocument();
  });

  it('supports natural-language AI search in ExpensesPage', async () => {
    const user = userEvent.setup();
    aiApi.searchExpenses.mockResolvedValue({
      interpretation: 'Filtered Stay expenses above ₹5,000.',
      count: 1,
      totalMatchedPaise: 600000,
      expenses: MOCK_EXPENSES,
    });

    render(
      <MemoryRouter>
        <TripProvider>
          <ExpensesPage />
        </TripProvider>
      </MemoryRouter>
    );

    const nlInput = await screen.findByLabelText(/Natural-language AI expense search/i);
    await user.type(nlInput, 'Stay expenses above 5000');
    await user.click(screen.getByRole('button', { name: /AI Smart Search/i }));

    expect(
      await screen.findByText(/Filtered Stay expenses above ₹5,000/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/1 matches/i)).toBeInTheDocument();
  });

  it('renders ChatGPT-style Markdown (headings, GFM tables, lists, code blocks), sanitizes unsafe HTML, and supports message actions', async () => {
    const user = userEvent.setup();
    const copySpy = vi.spyOn(navigator.clipboard, 'writeText');

    const richMarkdownReply = [
      '## Trip Spending Summary',
      '',
      'Your group spent **₹18,500** across all logged bills.',
      '',
      '- **Food:** ₹7,000',
      '- **Stay:** ₹8,000',
      '',
      '### Settlement Breakdown',
      '',
      '| Member | Amount | Status |',
      '|---|---:|---|',
      '| Rahul | ₹500 | Pending |',
      '| Aman | ₹0 | Settled |',
      '',
      '```js',
      'const paise = 50000;',
      '```',
      '',
      '<script>alert("xss")</script>',
      '',
      '[Bad Link](javascript:alert(1)) [Safe Link](https://trip-split-three-gamma.vercel.app)',
    ].join('\n');

    aiApi.chat
      .mockResolvedValueOnce({
        provider: 'groq',
        model: 'openai/gpt-oss-20b',
        messages: [
          { id: 'u-msg-1', role: 'user', content: 'Show structured spending & settlements' },
          {
            id: 'a-msg-1',
            role: 'assistant',
            content: richMarkdownReply,
            meta: { provider: 'groq', model: 'openai/gpt-oss-20b' },
          },
        ],
      })
      .mockResolvedValueOnce({
        provider: 'groq',
        model: 'openai/gpt-oss-20b',
        messages: [
          { id: 'u-msg-1', role: 'user', content: 'Show structured spending & settlements' },
          {
            id: 'a-msg-2',
            role: 'assistant',
            content: '### Regenerated Reply\n\nAll balances equal **₹0**.',
            meta: { provider: 'groq', model: 'openai/gpt-oss-20b' },
          },
        ],
      });

    render(
      <MemoryRouter initialEntries={['/assistant']}>
        <TripProvider>
          <TripMateAiPage />
        </TripProvider>
      </MemoryRouter>
    );

    const input = await screen.findByLabelText(/Ask TripMate AI/i);
    await user.type(input, 'Show structured spending & settlements');
    await user.click(screen.getByRole('button', { name: /Send question/i }));

    // Structured Markdown headings, bold financial total, table & syntax-highlighted code
    expect(await screen.findByRole('heading', { name: /Trip Spending Summary/i })).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Rahul')).toBeInTheDocument();
    expect(screen.getByText('₹500')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy js code/i })).toBeInTheDocument();
    const highlightedCode = document.querySelector('code.hljs');
    expect(highlightedCode).not.toBeNull();
    expect(highlightedCode.textContent).toContain('const paise = 50000;');

    // Sanitizes unsafe script tags and javascript: links
    expect(document.querySelector('script')).toBeNull();
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.getByRole('link', { name: /Safe Link/i })).toHaveAttribute(
      'href',
      'https://trip-split-three-gamma.vercel.app'
    );

    // Subtle message actions: Copy, Like, Dislike, Regenerate
    await user.click(screen.getByRole('button', { name: /Copy response/i }));
    expect(copySpy).toHaveBeenCalledWith(richMarkdownReply);
    expect(screen.getByText('Copied')).toBeInTheDocument();

    const likeBtn = screen.getByRole('button', { name: /^Like response$/i });
    await user.click(likeBtn);
    expect(likeBtn).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /Regenerate response/i }));
    expect(aiApi.chat).toHaveBeenLastCalledWith('t1', 'Show structured spending & settlements', {
      regenerate: true,
    });
    expect(await screen.findByRole('heading', { name: /Regenerated Reply/i })).toBeInTheDocument();

    // Streaming unclosed fence helper auto-closes incomplete blocks safely
    const closedStream = normalizeStreamingMarkdown('```json\n{"total": 500', true);
    expect(closedStream.endsWith('```')).toBe(true);

    // Smoke-render direct AiMarkdownMessage with incomplete streaming chunk
    render(<AiMarkdownMessage content={'## Live\n```js\nconst x = 1'} isStreaming />);
    expect(screen.getByRole('heading', { name: 'Live' })).toBeInTheDocument();
  });
});
