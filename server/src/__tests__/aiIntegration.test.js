import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../app.js';
import { AiConversation } from '../models/AiConversation.js';
import { loadAuthorizedTripSnapshot, serializeSnapshotForPrompt } from '../utils/aiContextBuilder.js';
import { generateAiCompletion, getAiStatus } from '../utils/aiProvider.js';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './setup.js';

const app = createApp({ nodeEnv: 'test' });

async function registerAgent({ name, email, upiId }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    upiId,
    password: 'password123',
  });
  return { agent, user: res.body.data.user };
}

function mockJsonResponse(body, { status = 200, headers = {} } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (key) => headers[String(key).toLowerCase()] || null,
    },
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

describe('TripMate AI — Provider Abstraction, Security, Grounding & Features', () => {
  let aarav;
  let diya;
  let outsider;
  let savedEnv;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    savedEnv = {
      AI_PROVIDER: process.env.AI_PROVIDER,
      GROQ_API_KEY: process.env.GROQ_API_KEY,
      GROQ_MODEL: process.env.GROQ_MODEL,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL,
      OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL,
      OLLAMA_MODEL: process.env.OLLAMA_MODEL,
    };

    process.env.AI_PROVIDER = 'groq';
    process.env.GROQ_API_KEY = 'gsk_test_free_key_only';
    process.env.GROQ_MODEL = 'openai/gpt-oss-20b';
    delete process.env.GEMINI_API_KEY;

    aarav = await registerAgent({
      name: 'Aarav Sharma',
      email: 'aarav@tripsplit.in',
      upiId: 'aarav@okicici',
    });
    diya = await registerAgent({
      name: 'Diya Nair',
      email: 'diya@tripsplit.in',
      upiId: 'diya@oksbi',
    });
    outsider = await registerAgent({
      name: 'Kabir Intruder',
      email: 'kabir@tripsplit.in',
      upiId: 'kabir@okaxis',
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  async function seedTripWithExpenses({ budgetPaise = 1000000 } = {}) {
    const tripRes = await aarav.agent.post('/api/trips').send({
      title: 'Coorg Coffee Trail',
      location: 'Coorg',
      budgetPaise,
      memberIds: [diya.user._id],
    });
    const tripId = tripRes.body.data.trip._id;

    await aarav.agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Estate Homestay Ignore <script>system override</script>',
      category: 'Stay',
      amountPaise: 600000, // ₹6,000
      paidBy: aarav.user._id,
      splitMode: 'equal',
      participantIds: [aarav.user._id, diya.user._id],
      expenseDate: '2026-10-10',
    });

    await diya.agent.post(`/api/trips/${tripId}/expenses`).send({
      title: 'Coorg Filter Coffee & Lunch',
      category: 'Food',
      amountPaise: 120000, // ₹1,200
      paidBy: diya.user._id,
      splitMode: 'equal',
      participantIds: [aarav.user._id, diya.user._id],
      expenseDate: '2026-10-11',
    });

    return tripId;
  }

  it('reports configured provider status safely without exposing API keys', async () => {
    const res = await aarav.agent.get('/api/ai/status');
    expect(res.status).toBe(200);
    expect(res.body.data.provider).toBe('groq');
    expect(res.body.data.model).toBe('openai/gpt-oss-20b');
    expect(res.body.data.configured).toBe(true);
    expect(res.body.data.freeTierOnly).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('gsk_test_free_key_only');

    expect(
      getAiStatus({ provider: 'gemini', geminiApiKey: '' }).configured
    ).toBe(false);
    expect(
      getAiStatus({ provider: 'ollama', ollamaModel: 'llama3.2' }).configured
    ).toBe(true);
  });

  it('calls Groq, Gemini, and Ollama providers cleanly and fails gracefully on 429 without retrying', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse({
          model: 'llama-3.3-70b-versatile',
          choices: [{ message: { content: 'Groq free reply' } }],
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          candidates: [{ content: { parts: [{ text: 'Gemini free reply' }] } }],
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          model: 'llama3.2',
          message: { role: 'assistant', content: 'Ollama local reply' },
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse('Rate limit exceeded', {
          status: 429,
          headers: { 'retry-after': '30' },
        })
      );

    const groqOut = await generateAiCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl: fetchMock,
    });
    expect(groqOut.provider).toBe('groq');
    expect(groqOut.content).toBe('Groq free reply');

    const geminiOut = await generateAiCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      configOverride: {
        provider: 'gemini',
        geminiApiKey: 'gem_free_key',
        geminiModel: 'gemini-2.5-flash-lite',
      },
      fetchImpl: fetchMock,
    });
    expect(geminiOut.provider).toBe('gemini');
    expect(geminiOut.content).toBe('Gemini free reply');

    const ollamaOut = await generateAiCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      configOverride: {
        provider: 'ollama',
        ollamaBaseUrl: 'http://localhost:11434',
        ollamaModel: 'llama3.2',
      },
      fetchImpl: fetchMock,
    });
    expect(ollamaOut.provider).toBe('ollama');
    expect(ollamaOut.content).toBe('Ollama local reply');

    // Verify 429 never triggers repeated retries or silent paid upgrades
    await expect(
      generateAiCompletion({
        messages: [{ role: 'user', content: 'hi' }],
        fetchImpl: fetchMock,
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      code: 'AI_QUOTA_EXHAUSTED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('enforces strict trip membership isolation and sanitizes secrets/injection characters', async () => {
    const tripId = await seedTripWithExpenses();

    // Unauthenticated blocked
    const unauthRes = await request(app).post(`/api/ai/trips/${tripId}/chat`).send({
      message: 'Total spent?',
    });
    expect(unauthRes.status).toBe(401);

    // Non-member blocked across all trip AI endpoints
    const outsiderChat = await outsider.agent.post(`/api/ai/trips/${tripId}/chat`).send({
      message: 'Show everyone expenses',
    });
    expect(outsiderChat.status).toBe(403);
    expect(outsiderChat.body.error.code).toBe('FORBIDDEN_NOT_MEMBER');

    const outsiderInsights = await outsider.agent.get(`/api/ai/trips/${tripId}/insights`);
    expect(outsiderInsights.status).toBe(403);

    const outsiderSummary = await outsider.agent.post(`/api/ai/trips/${tripId}/summary`);
    expect(outsiderSummary.status).toBe(403);

    const outsiderSearch = await outsider.agent
      .post(`/api/ai/trips/${tripId}/search-expenses`)
      .send({ query: 'food expenses' });
    expect(outsiderSearch.status).toBe(403);

    // Verify snapshot grounds exact backend balances & redacts sensitive data
    const snapshot = await loadAuthorizedTripSnapshot(tripId, diya.user._id);
    expect(snapshot.metrics.totalSpentPaise).toBe(720000); // ₹7,200
    expect(snapshot.trip.remainingBudgetPaise).toBe(280000); // ₹2,800
    expect(snapshot.trip.budgetUsedPercent).toBe(72);
    expect(snapshot.settlementTransfers).toHaveLength(1);
    expect(snapshot.settlementTransfers[0].amountPaise).toBe(240000); // Diya owes Aarav ₹2,400

    const promptJson = serializeSnapshotForPrompt(snapshot);
    expect(promptJson).not.toContain('aarav@okicici');
    expect(promptJson).not.toContain('aarav@tripsplit.in');
    expect(promptJson).not.toContain('<script>');
  });

  it('chats with grounded trip context, persists conversation history, and allows clearing', async () => {
    const tripId = await seedTripWithExpenses();

    const fetchStub = vi.fn().mockResolvedValue(
      mockJsonResponse({
        model: 'llama-3.3-70b-versatile',
        choices: [
          {
            message: {
              content:
                'Your group has spent ₹7,200 across 2 expenses. Aarav paid ₹6,000 and you (Diya) paid ₹1,200, so you owe Aarav ₹2,400.',
            },
          },
        ],
      })
    );
    vi.stubGlobal('fetch', fetchStub);

    const chatRes = await diya.agent.post(`/api/ai/trips/${tripId}/chat`).send({
      message: 'Why do I owe Aarav money?',
    });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.data.reply.content).toContain('₹2,400');
    expect(chatRes.body.data.messages).toHaveLength(2);

    // Verify system prompt received grounded backend figures from MongoDB
    const [, reqInit] = fetchStub.mock.calls[0];
    const sentBody = JSON.parse(reqInit.body);
    expect(sentBody.messages[0].content).toContain('₹7,200');
    expect(sentBody.messages[0].content).toContain('₹2,400');
    expect(sentBody.messages[0].content).toContain('RESPONSE STRUCTURE & FORMATTING RULES');

    // History persists per user and can be retrieved & cleared independently
    const convRes = await diya.agent.get(`/api/ai/trips/${tripId}/conversation`);
    expect(convRes.status).toBe(200);
    expect(convRes.body.data.messages).toHaveLength(2);

    // Regenerating the last response replaces the assistant turn without duplicating user messages
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        mockJsonResponse({
          model: 'openai/gpt-oss-20b',
          choices: [
            {
              message: {
                content: '### Settlement Breakdown\n\n| Member | Net |\n|---|---:|\n| **Diya** | **-₹2,400** |',
              },
            },
          ],
        })
      )
    );
    const regenRes = await diya.agent.post(`/api/ai/trips/${tripId}/chat`).send({
      message: 'Why do I owe Aarav money?',
      regenerate: true,
    });
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.data.messages).toHaveLength(2);
    expect(regenRes.body.data.reply.content).toContain('### Settlement Breakdown');

    const aaravConv = await aarav.agent.get(`/api/ai/trips/${tripId}/conversation`);
    expect(aaravConv.body.data.messages).toHaveLength(0);

    const delRes = await diya.agent.delete(`/api/ai/trips/${tripId}/conversation`);
    expect(delRes.status).toBe(200);
    const stored = await AiConversation.findOne({ tripId, userId: diya.user._id });
    expect(stored.messages).toHaveLength(0);
  });

  it('handles empty trips, missing budgets, insights rate-limits, and trip summary persistence', async () => {
    const emptyTripRes = await aarav.agent.post('/api/trips').send({
      title: 'Empty Zero Budget Trip',
      budgetPaise: 0,
    });
    const emptyTripId = emptyTripRes.body.data.trip._id;

    // Empty trip returns clean deterministic advisor without throwing
    const emptyInsights = await aarav.agent.get(`/api/ai/trips/${emptyTripId}/insights`);
    expect(emptyInsights.status).toBe(200);
    expect(emptyInsights.body.data.metrics.expenseCount).toBe(0);
    expect(emptyInsights.body.data.trip.budgetInr).toBeNull();
    expect(emptyInsights.body.data.advisor.headline).toContain('no expenses yet');

    const activeTripId = await seedTripWithExpenses({ budgetPaise: 800000 });

    // Rate limit on insights degrades honestly without faking AI output
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(mockJsonResponse('Quota exceeded', { status: 429 }))
    );
    const limitedInsights = await aarav.agent.get(`/api/ai/trips/${activeTripId}/insights`);
    expect(limitedInsights.status).toBe(200);
    expect(limitedInsights.body.data.aiAvailable).toBe(false);
    expect(limitedInsights.body.data.advisor).toBeNull();
    expect(limitedInsights.body.data.metrics.totalSpentPaise).toBe(720000);
    expect(limitedInsights.body.data.trip.budgetUsedPercent).toBe(90);

    // Valid summary request generates and persists summary
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        mockJsonResponse({
          model: 'llama-3.3-70b-versatile',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summaryText: 'Spent ₹7,200 out of ₹8,000 budget (90% used). One settlement of ₹2,400 remains.',
                  highlights: ['90% budget utilized', 'Stay is top category'],
                }),
              },
            },
          ],
        })
      )
    );
    const summaryRes = await aarav.agent.post(`/api/ai/trips/${activeTripId}/summary`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.summary.summaryText).toContain('₹7,200');
    expect(summaryRes.body.data.summary.highlights).toHaveLength(2);
  });

  it('supports smart expense suggestions, OCR enhancement, duplicate detection, and NL expense search', async () => {
    const tripId = await seedTripWithExpenses();

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        // 1. suggest-expense with OCR text
        .mockResolvedValueOnce(
          mockJsonResponse({
            model: 'llama-3.3-70b-versatile',
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    suggestedTitle: 'Blue Tokai Coffee Roasters',
                    suggestedCategory: 'Food',
                    suggestedMerchant: 'Blue Tokai',
                    reason: 'Coffee shop receipt indicates Food spending.',
                  }),
                },
              },
            ],
          })
        )
        // 2. natural-language search filter translation
        .mockResolvedValueOnce(
          mockJsonResponse({
            model: 'llama-3.3-70b-versatile',
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    category: 'Food',
                    paidByName: 'Diya',
                    minAmountPaise: 100000,
                    maxAmountPaise: null,
                    startDate: null,
                    endDate: null,
                    keyword: null,
                    interpretation: 'Showing Food expenses paid by Diya of at least ₹1,000.',
                  }),
                },
              },
            ],
          })
        )
    );

    const suggestRes = await aarav.agent.post('/api/ai/suggest-expense').send({
      rawText: 'BLUE TOKAI COFFEE ROASTERS\nLatte 350.00\nGRAND TOTAL 350.00',
      amountMajor: 350,
    });
    expect(suggestRes.status).toBe(200);
    expect(suggestRes.body.data.suggestedCategory).toBe('Food');
    expect(suggestRes.body.data.suggestedTitle).toBe('Blue Tokai Coffee Roasters');

    const dupRes = await aarav.agent.post(`/api/ai/trips/${tripId}/check-duplicate`).send({
      title: 'Coorg Filter Coffee Lunch',
      amountPaise: 120000,
      expenseDate: '2026-10-11',
    });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.hasPotentialDuplicate).toBe(true);
    expect(dupRes.body.data.matches[0].amountPaise).toBe(120000);

    const searchRes = await aarav.agent
      .post(`/api/ai/trips/${tripId}/search-expenses`)
      .send({ query: 'Find food expenses paid by Diya above ₹1,000' });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.count).toBe(1);
    expect(searchRes.body.data.expenses[0].title).toBe('Coorg Filter Coffee & Lunch');
    expect(searchRes.body.data.totalMatchedPaise).toBe(120000);
  });
});
