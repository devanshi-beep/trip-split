import { asyncHandler } from '../utils/asyncHandler.js';
import { getAiStatus } from '../utils/aiProvider.js';
import {
  chatWithTripMate,
  clearConversationHistory,
  detectDuplicateExpenses,
  generateAiTripInsights,
  generateAiTripSummary,
  getConversationHistory,
  parseNaturalLanguageExpenseSearch,
  suggestExpenseDetails,
} from '../utils/aiService.js';

export const getAiProviderStatus = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    data: getAiStatus(),
  });
});

export const getTripConversation = asyncHandler(async (req, res) => {
  const data = await getConversationHistory({
    tripId: req.params.tripId,
    user: req.user,
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const deleteTripConversation = asyncHandler(async (req, res) => {
  const data = await clearConversationHistory({
    tripId: req.params.tripId,
    user: req.user,
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const postTripChat = asyncHandler(async (req, res) => {
  const data = await chatWithTripMate({
    tripId: req.params.tripId,
    user: req.user,
    message: req.body.message,
    regenerate: Boolean(req.body.regenerate),
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const getTripInsights = asyncHandler(async (req, res) => {
  const data = await generateAiTripInsights({
    tripId: req.params.tripId,
    user: req.user,
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const postTripSummary = asyncHandler(async (req, res) => {
  const data = await generateAiTripSummary({
    tripId: req.params.tripId,
    user: req.user,
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const postSuggestExpense = asyncHandler(async (req, res) => {
  const data = await suggestExpenseDetails({
    title: req.body.title,
    notes: req.body.notes,
    rawText: req.body.rawText,
    amountMajor: req.body.amountMajor,
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const postCheckDuplicate = asyncHandler(async (req, res) => {
  const data = await detectDuplicateExpenses({
    tripId: req.params.tripId,
    user: req.user,
    title: req.body.title,
    amountPaise: req.body.amountPaise,
    expenseDate: req.body.expenseDate,
    excludeExpenseId: req.body.excludeExpenseId,
  });
  res.status(200).json({
    success: true,
    data,
  });
});

export const postSearchExpenses = asyncHandler(async (req, res) => {
  const data = await parseNaturalLanguageExpenseSearch({
    tripId: req.params.tripId,
    user: req.user,
    query: req.body.query,
  });
  res.status(200).json({
    success: true,
    data,
  });
});
