import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Camera, Check, Globe, IndianRupee, Sparkles, Users, X } from 'lucide-react';
import { useTrips } from '../../context/TripContext';
import { aiApi, expenseApi, extractApiErrorMessage } from '../../services/api';
import {
  SUPPORTED_CURRENCIES,
  calculateEqualSplit,
  convertForeignAmountToPaise,
  formatPaise,
  paiseToRupeesString,
  validateCustomSplits,
} from '../../utils/currency';

const CATEGORIES = ['Stay', 'Food', 'Transport', 'Activities', 'Shopping'];

export function AddExpenseModal({ isOpen, onClose, initialTripId }) {
  const { trips, computedByTrip, user, isPreviewMode, editingExpense, addExpense, updateExpense, loadTrips, showToast } = useTrips();
  const isEditing = Boolean(editingExpense);
  const fileInputRef = useRef(null);

  const [tripId, setTripId] = useState(initialTripId || trips[0]?.id || '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Food');
  const [currency, setCurrency] = useState('INR');
  const [exchangeRate, setExchangeRate] = useState('1');
  const [amountInput, setAmountInput] = useState('');
  const [paidBy, setPaidBy] = useState(user?.id || '');
  const [splitMode, setSplitMode] = useState('equal');
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [customRupeesMap, setCustomRupeesMap] = useState({});
  const [date, setDate] = useState('2026-08-14');
  const [notes, setNotes] = useState('');
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [ocrNotice, setOcrNotice] = useState('');
  const [lastOcrRawText, setLastOcrRawText] = useState('');
  const [suggestingAi, setSuggestingAi] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [conflictDetected, setConflictDetected] = useState(false);
  const [error, setError] = useState('');

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === tripId) || trips[0],
    [trips, tripId]
  );

  // Close modal cleanly with Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Initialize modal fields ONLY when opening or switching Add vs Edit (never reset on live socket trip updates)
  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setOcrNotice('');
    setLastOcrRawText('');
    setDuplicateMatches([]);
    setConflictDetected(false);
    if (editingExpense) {
      const origCurr = editingExpense.originalCurrency || 'INR';
      const spec = SUPPORTED_CURRENCIES[origCurr] || SUPPORTED_CURRENCIES.INR;
      const origMajor =
        origCurr === 'INR'
          ? paiseToRupeesString(editingExpense.amountPaise)
          : String(
              (editingExpense.originalAmountMinor || editingExpense.amountPaise) /
                spec.minorUnits
            );
      setTripId(editingExpense.tripId);
      setTitle(editingExpense.title || '');
      setCategory(editingExpense.category || 'Food');
      setCurrency(origCurr);
      setExchangeRate(String(editingExpense.exchangeRateToInr ?? spec.defaultRateToInr));
      setAmountInput(origMajor);
      setPaidBy(editingExpense.paidBy);
      setSplitMode(editingExpense.splitMode || 'equal');
      setDate(editingExpense.date || new Date().toISOString().slice(0, 10));
      setNotes(editingExpense.notes || '');
      setSelectedMemberIds(editingExpense.splits.map((s) => s.memberId));
      const cMap = {};
      editingExpense.splits.forEach((s) => {
        cMap[s.memberId] = paiseToRupeesString(s.amountPaise);
      });
      setCustomRupeesMap(cMap);
    } else {
      const targetTripId = initialTripId || trips[0]?.id || '';
      setTripId(targetTripId);
      setTitle('');
      setCategory('Food');
      setCurrency('INR');
      setExchangeRate('1');
      setAmountInput('');
      setSplitMode(user?.defaultSplitMode || 'equal');
      setDate(new Date().toISOString().slice(0, 10));
      setNotes('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingExpense, initialTripId]);

  useEffect(() => {
    if (!isOpen || !selectedTrip || editingExpense) return;
    const ids = selectedTrip.members.map((m) => m.id);
    setSelectedMemberIds(ids);
    setPaidBy(user?.id && ids.includes(user.id) ? user.id : ids[0] || '');
    const initialMap = {};
    ids.forEach((id) => {
      initialMap[id] = '';
    });
    setCustomRupeesMap(initialMap);
  }, [isOpen, selectedTrip?.id, user?.id, editingExpense]);

  const handleCurrencyChange = (nextCurr) => {
    setCurrency(nextCurr);
    const spec = SUPPORTED_CURRENCIES[nextCurr] || SUPPORTED_CURRENCIES.INR;
    setExchangeRate(String(spec.defaultRateToInr));
  };

  const conversion = useMemo(
    () =>
      convertForeignAmountToPaise({
        currency,
        amountInput,
        exchangeRateToInr: exchangeRate,
      }),
    [currency, amountInput, exchangeRate]
  );

  const totalPaise = conversion.amountPaise;

  const equalSplits = useMemo(
    () => calculateEqualSplit(totalPaise, selectedMemberIds),
    [totalPaise, selectedMemberIds]
  );

  const customSplits = useMemo(() => {
    if (!selectedTrip) return [];
    return selectedTrip.members.map((m) => ({
      memberId: m.id,
      amountPaise: Math.round(Number(customRupeesMap[m.id] || 0) * 100),
    }));
  }, [selectedTrip, customRupeesMap]);

  const customValidation = useMemo(
    () => validateCustomSplits(totalPaise, customSplits),
    [totalPaise, customSplits]
  );

  const toggleMember = (memberId) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const fillEqualIntoCustom = () => {
    if (!selectedTrip || totalPaise <= 0) return;
    const targetIds =
      selectedMemberIds.length > 0
        ? selectedMemberIds
        : selectedTrip.members.map((m) => m.id);
    const eq = calculateEqualSplit(totalPaise, targetIds);
    const nextMap = {};
    selectedTrip.members.forEach((m) => {
      nextMap[m.id] = '0';
    });
    eq.forEach((s) => {
      nextMap[s.memberId] = paiseToRupeesString(s.amountPaise);
    });
    setCustomRupeesMap(nextMap);
  };

  const handleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setOcrNotice('');
    if (file.size > 5 * 1024 * 1024) {
      setError('Receipt image must be 5 MB or smaller.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setScanningReceipt(true);
    try {
      const parsed = await expenseApi.parseReceipt(file);
      let nextTitle = parsed.extractedTitle || '';
      let nextCategory = parsed.detectedCategory || category;

      if (parsed.extractedTitle) setTitle(parsed.extractedTitle);
      if (parsed.detectedCategory) setCategory(parsed.detectedCategory);
      if (parsed.extractedDate) setDate(parsed.extractedDate);
      if (parsed.detectedCurrency && SUPPORTED_CURRENCIES[parsed.detectedCurrency]) {
        handleCurrencyChange(parsed.detectedCurrency);
      }
      if (parsed.extractedAmountMajor) {
        setAmountInput(String(parsed.extractedAmountMajor));
      }
      setLastOcrRawText(parsed.rawText || '');

      // Optional free AI enhancement using extracted OCR text (editable before saving)
      if (!isPreviewMode && parsed.rawText && typeof aiApi?.suggestExpense === 'function') {
        try {
          const enhanced = await aiApi.suggestExpense({
            title: parsed.extractedTitle || '',
            rawText: parsed.rawText,
            amountMajor: parsed.extractedAmountMajor || null,
          });
          if (enhanced?.suggestedTitle) {
            nextTitle = enhanced.suggestedTitle;
            setTitle(enhanced.suggestedTitle);
          }
          if (enhanced?.suggestedCategory) {
            nextCategory = enhanced.suggestedCategory;
            setCategory(enhanced.suggestedCategory);
          }
        } catch {
          // Keep deterministic OCR extraction intact if AI provider is temporarily unavailable
        }
      }

      const conf = parsed.confidence || 0;
      if (conf < 65 || !parsed.extractedAmountMajor) {
        setOcrNotice(
          `Scanned with ${conf}% confidence (${nextCategory}). Please review "${nextTitle || 'title'}" and amount before saving.`
        );
      } else {
        setOcrNotice(`Receipt scanned (${conf}% confidence · ${nextCategory}). Review details below before saving.`);
      }
      showToast(`Receipt scanned (${conf}% OCR confidence)`);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not scan receipt image.'));
    } finally {
      setScanningReceipt(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Debounced deterministic duplicate check on backend when adding a new expense
  useEffect(() => {
    if (
      !isOpen ||
      isEditing ||
      isPreviewMode ||
      !selectedTrip?.id ||
      !title.trim() ||
      totalPaise <= 0 ||
      typeof aiApi?.checkDuplicate !== 'function'
    ) {
      setDuplicateMatches([]);
      return undefined;
    }

    const timer = setTimeout(() => {
      aiApi
        .checkDuplicate(selectedTrip.id, {
          title: title.trim(),
          amountPaise: totalPaise,
          expenseDate: date,
        })
        .then((res) => {
          setDuplicateMatches(res?.matches || []);
        })
        .catch(() => {});
    }, 550);

    return () => clearTimeout(timer);
  }, [isOpen, isEditing, isPreviewMode, selectedTrip?.id, title, totalPaise, date]);

  const handleAiSuggest = async () => {
    if (suggestingAi) return;
    if (!title.trim() && !notes.trim() && !lastOcrRawText) {
      setError('Type a short description first (e.g. "Dinner at Baga") so AI can suggest title & category.');
      return;
    }
    if (isPreviewMode) {
      setOcrNotice('Sign in to use live TripMate AI categorization suggestions.');
      return;
    }
    setError('');
    setSuggestingAi(true);
    try {
      const suggestion = await aiApi.suggestExpense({
        title: title.trim(),
        notes: notes.trim(),
        rawText: lastOcrRawText,
        amountMajor: Number(amountInput) > 0 ? Number(amountInput) : null,
      });
      if (suggestion?.suggestedTitle) setTitle(suggestion.suggestedTitle);
      if (suggestion?.suggestedCategory) setCategory(suggestion.suggestedCategory);
      setOcrNotice(
        `AI suggested "${suggestion.suggestedCategory}" (${suggestion.reason || 'review and edit anytime before saving'}).`
      );
    } catch (err) {
      setError(extractApiErrorMessage(err, 'AI suggestion is temporarily unavailable.'));
    } finally {
      setSuggestingAi(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!selectedTrip) {
      setError('Please select a trip first.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter an expense description.');
      return;
    }
    if (totalPaise <= 0) {
      setError('Please enter a valid amount and positive exchange rate.');
      return;
    }

    let finalSplits = [];
    if (splitMode === 'equal') {
      if (selectedMemberIds.length === 0) {
        setError('Select at least one member for an equal split.');
        return;
      }
      finalSplits = equalSplits;
    } else {
      if (!customValidation.valid) {
        setError(customValidation.message);
        return;
      }
      finalSplits = customSplits.filter((s) => s.amountPaise > 0);
    }

    setSubmitting(true);
    try {
      const payload = {
        tripId: selectedTrip.id,
        title: title.trim(),
        category,
        amountPaise: totalPaise,
        originalCurrency: currency,
        originalAmountMinor: conversion.originalAmountMinor,
        exchangeRateToInr: conversion.exchangeRateToInr,
        paidBy,
        splitMode,
        date,
        notes: notes.trim(),
        splits: finalSplits,
      };

      if (isEditing) {
        await updateExpense(editingExpense.id, {
          ...payload,
          version: editingExpense.version,
        });
      } else {
        await addExpense(payload);
      }

      setTitle('');
      setAmountInput('');
      setNotes('');
      onClose();
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      if (err?.response?.status === 409 || code === 'CONCURRENT_MODIFICATION') {
        setConflictDetected(true);
      }
      setError(extractApiErrorMessage(err, 'Could not save expense.'));
    } finally {
      setSubmitting(false);
    }
  };

  const currencySpec = SUPPORTED_CURRENCIES[currency] || SUPPORTED_CURRENCIES.INR;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(20, 41, 38, 0.36)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-expense-heading"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 580,
              maxHeight: '90vh',
              overflowY: 'auto',
              background: 'var(--surface-soft)',
              borderRadius: 'var(--radius-xl)',
              padding: 'clamp(16px, 3.5vw, 26px)',
              boxShadow: 'var(--shadow-float)',
              border: '1px solid var(--border-medium)',
            }}
          >
            {/* Header + Scan Receipt Trigger */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div>
                <h2
                  id="add-expense-heading"
                  className="editorial-heading"
                  style={{ fontSize: '1.55rem' }}
                >
                  {isEditing ? (
                    <>
                      Edit <strong>Expense</strong>
                    </>
                  ) : (
                    <>
                      Add an <strong>Expense</strong>
                    </>
                  )}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  Enter what was spent, who paid, and who shared it.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {!isEditing && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      aria-label="Upload receipt image"
                      style={{ display: 'none' }}
                      onChange={handleReceiptUpload}
                    />
                    <button
                      type="button"
                      disabled={scanningReceipt}
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        border: '1px solid var(--border-medium)',
                        background: 'var(--surface-white)',
                        borderRadius: 'var(--radius-pill)',
                        padding: '8px 13px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Camera size={14} />
                      {scanningReceipt ? 'Scanning...' : 'Scan Receipt'}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="squircle-btn"
                  onClick={onClose}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 15 }}>
              {ocrNotice && (
                <div
                  role="status"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    border: '1px solid rgba(244, 193, 109, 0.35)',
                    color: 'var(--ink-primary)',
                    padding: '9px 13px',
                    borderRadius: 12,
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  {ocrNotice}
                </div>
              )}
              {selectedTrip && Number(selectedTrip.budgetPaise || 0) > 0 && (() => {
                const tripComp = computedByTrip?.[selectedTrip.id];
                const spentBefore = tripComp?.totalSpentPaise || 0;
                const projected = spentBefore + (isEditing ? 0 : totalPaise);
                const budget = Number(selectedTrip.budgetPaise);
                const overBy = projected - budget;
                const pct = Math.round((projected / budget) * 100);
                if (pct < 80) return null;
                return (
                  <div
                    role="note"
                    style={{
                      background: overBy > 0 ? 'var(--accent-danger-soft)' : '#FEF5DF',
                      color: overBy > 0 ? 'var(--accent-danger)' : '#9B6B16',
                      borderRadius: 12,
                      padding: '9px 12px',
                      fontSize: '0.79rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <AlertTriangle size={15} />
                    <span>
                      {overBy > 0
                        ? `Group budget warning: this brings spending to ${pct}% (${formatPaise(overBy)} over budget). Legitimate expenses are never blocked.`
                        : `Approaching group budget: ${pct}% of ${formatPaise(budget)} used.`}
                    </span>
                  </div>
                );
              })()}

              {/* Trip & Paid By */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 12 }}>
                <div>
                  <label className="ts-label" htmlFor="expense-trip">
                    Trip
                  </label>
                  <select
                    id="expense-trip"
                    className="ts-select"
                    value={tripId}
                    disabled={isEditing}
                    onChange={(e) => setTripId(e.target.value)}
                  >
                    {trips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="ts-label" htmlFor="expense-paid-by">
                    Paid By (who spent the money)
                  </label>
                  <select
                    id="expense-paid-by"
                    className="ts-select"
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value)}
                  >
                    {selectedTrip?.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description + AI Smart Categorize */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label className="ts-label" htmlFor="expense-title" style={{ marginBottom: 0 }}>
                    Expense Description
                  </label>
                  <button
                    type="button"
                    onClick={handleAiSuggest}
                    disabled={suggestingAi}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--surface-white)',
                      color: 'var(--accent-terracotta)',
                      borderRadius: 9999,
                      padding: '4px 10px',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <Sparkles size={12} />
                    {suggestingAi ? 'Suggesting...' : 'AI Suggest Title & Category'}
                  </button>
                </div>
                <input
                  id="expense-title"
                  className="ts-input"
                  placeholder="e.g., Cafeteria Breakfast & Chai"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {/* Currency, Amount & Date */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 12 }}>
                <div>
                  <label className="ts-label" htmlFor="expense-currency">
                    Currency
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Globe
                      size={15}
                      style={{
                        position: 'absolute',
                        left: 12,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--ink-muted)',
                      }}
                    />
                    <select
                      id="expense-currency"
                      className="ts-select"
                      style={{ paddingLeft: 34 }}
                      value={currency}
                      onChange={(e) => handleCurrencyChange(e.target.value)}
                    >
                      {Object.values(SUPPORTED_CURRENCIES).map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol.trim()})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="ts-label" htmlFor="expense-amount">
                    Amount ({currencySpec.symbol.trim()})
                  </label>
                  <div style={{ position: 'relative' }}>
                    <IndianRupee
                      size={16}
                      style={{
                        position: 'absolute',
                        left: 13,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--accent-terracotta)',
                      }}
                    />
                    <input
                      id="expense-amount"
                      type="number"
                      step="0.01"
                      min="0"
                      className="ts-input tabular-nums"
                      style={{ paddingLeft: 34, fontWeight: 700 }}
                      placeholder="1200.00"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="ts-label" htmlFor="expense-date">
                    Date
                  </label>
                  <input
                    id="expense-date"
                    type="date"
                    className="ts-input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Explicit Exchange Rate Panel for Foreign Currencies */}
              {currency !== 'INR' && (
                <div
                  style={{
                    background: 'var(--bg-apricot)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 14px',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <label className="ts-label" htmlFor="expense-fx-rate" style={{ marginBottom: 4 }}>
                      Explicit Rate (1 {currency} = ₹ INR)
                    </label>
                    <input
                      id="expense-fx-rate"
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="ts-input tabular-nums"
                      style={{ padding: '7px 10px' }}
                      value={exchangeRate}
                      onChange={(e) => setExchangeRate(e.target.value)}
                    />
                  </div>
                  <div style={{ fontSize: '0.84rem', textAlign: 'right' }}>
                    <div style={{ color: 'var(--ink-secondary)', fontSize: '0.75rem' }}>
                      Converted Ledger Total
                    </div>
                    <strong className="tabular-nums" style={{ fontSize: '1.08rem', color: 'var(--accent-terracotta)' }}>
                      {formatPaise(totalPaise)}
                    </strong>
                  </div>
                </div>
              )}

              {/* Category Chips */}
              <div>
                <span className="ts-label">Category</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`pill-chip ${category === cat ? 'active' : ''}`}
                      onClick={() => setCategory(cat)}
                      style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Split Mode Switcher */}
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 15,
                  border: '1px solid var(--border-subtle)',
                  display: 'grid',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.9rem' }}>
                    <Users size={16} />
                    How to split (in ₹ INR)
                  </span>

                  <div
                    style={{
                      display: 'inline-flex',
                      background: 'var(--bg-canvas)',
                      padding: 4,
                      borderRadius: 9999,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSplitMode('equal')}
                      style={{
                        border: 'none',
                        borderRadius: 9999,
                        padding: '6px 14px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        background: splitMode === 'equal' ? 'var(--btn-ink)' : 'transparent',
                        color: splitMode === 'equal' ? '#FFFFFF' : 'var(--ink-secondary)',
                      }}
                    >
                      Equal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSplitMode('custom');
                        if (!isEditing) fillEqualIntoCustom();
                      }}
                      style={{
                        border: 'none',
                        borderRadius: 9999,
                        padding: '6px 14px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        background: splitMode === 'custom' ? 'var(--btn-ink)' : 'transparent',
                        color: splitMode === 'custom' ? '#FFFFFF' : 'var(--ink-secondary)',
                      }}
                    >
                      Custom Amounts
                    </button>
                  </div>
                </div>

                {splitMode === 'equal' ? (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {selectedTrip?.members.map((m) => {
                      const checked = selectedMemberIds.includes(m.id);
                      const share = equalSplits.find((s) => s.memberId === m.id);
                      return (
                        <label
                          key={m.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            borderRadius: 12,
                            background: checked ? 'var(--bg-canvas)' : 'transparent',
                            cursor: 'pointer',
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleMember(m.id)}
                            />
                            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{m.name}</span>
                          </span>
                          <span className="tabular-nums" style={{ fontSize: '0.86rem', fontWeight: 700, color: checked ? 'var(--accent-terracotta)' : 'var(--ink-muted)' }}>
                            {checked && totalPaise > 0 ? formatPaise(share?.amountPaise || 0) : '₹0'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {selectedTrip?.members.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 130px',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{m.name}</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          aria-label={`Custom amount for ${m.name}`}
                          className="ts-input tabular-nums"
                          style={{ padding: '8px 10px', textAlign: 'right' }}
                          placeholder="0.00"
                          value={customRupeesMap[m.id] ?? ''}
                          onChange={(e) =>
                            setCustomRupeesMap((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                        />
                      </div>
                    ))}

                    {totalPaise > 0 && (
                      <div
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: customValidation.valid
                            ? 'var(--accent-success-soft)'
                            : 'var(--accent-terracotta-soft)',
                          color: customValidation.valid
                            ? 'var(--accent-success)'
                            : 'var(--accent-terracotta)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        {customValidation.valid && <Check size={14} />}
                        {customValidation.message}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="ts-label" htmlFor="expense-notes">
                  Notes (optional)
                </label>
                <input
                  id="expense-notes"
                  className="ts-input"
                  placeholder="Receipt details or split note"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {duplicateMatches.length > 0 && (
                <div
                  role="note"
                  style={{
                    background: 'var(--accent-gold-soft)',
                    border: '1px solid rgba(244, 193, 109, 0.45)',
                    color: 'var(--ink-primary)',
                    padding: '10px 13px',
                    borderRadius: 12,
                    fontSize: '0.8rem',
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--accent-gold)' }}>
                    <AlertTriangle size={14} />
                    Possible duplicate expense detected
                  </div>
                  {duplicateMatches.map((m) => (
                    <div key={m.expenseId} style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      • “{m.title}” — {m.amountInr} on {m.date} ({m.reason})
                    </div>
                  ))}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  style={{
                    background: 'var(--accent-danger-soft)',
                    color: 'var(--accent-danger)',
                    padding: '10px 14px',
                    borderRadius: 12,
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <span>{error}</span>
                  {conflictDetected && (
                    <button
                      type="button"
                      onClick={async () => {
                        await loadTrips();
                        onClose();
                      }}
                      style={{
                        width: 'fit-content',
                        border: 'none',
                        background: 'var(--btn-ink)',
                        color: '#FFFFFF',
                        borderRadius: 9999,
                        padding: '6px 13px',
                        fontSize: '0.77rem',
                        fontWeight: 700,
                      }}
                    >
                      Refresh Latest Trip Data
                    </button>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    border: '1px solid var(--border-medium)',
                    background: 'var(--surface-white)',
                    borderRadius: 'var(--radius-pill)',
                    padding: '11px 20px',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    border: 'none',
                    background: 'var(--btn-ink)',
                    color: '#FFFFFF',
                    borderRadius: 'var(--radius-pill)',
                    padding: '11px 24px',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    opacity: submitting ? 0.7 : 1,
                  }}
                >
                  {submitting
                    ? 'Saving...'
                    : isEditing
                    ? 'Update Expense'
                    : 'Save Expense'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
