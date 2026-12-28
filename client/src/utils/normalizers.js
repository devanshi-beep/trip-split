function safeIsoDate(val, fallback = '') {
  if (!val) return fallback;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString().slice(0, 10);
}

function safeIsoTimestamp(val, fallback = '') {
  if (!val) return fallback;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

function safeTimeLabel(val, fallback = '12:00 p.m.') {
  if (!val) return fallback;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function getInitials(name = '') {
  return (
    String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'TS'
  );
}

export function normalizeUser(rawUser) {
  if (!rawUser) return null;
  const name = rawUser.name || 'Traveler';
  const id = String(rawUser._id || rawUser.id);
  return {
    id,
    _id: id,
    name,
    firstName: name.split(' ')[0],
    email: rawUser.email || '',
    upiId: rawUser.upiId || '',
    upiVerified: Boolean(rawUser.upiVerified),
    upiVerificationStatus: rawUser.upiVerificationStatus || 'unverified',
    upiVerifiedAt: rawUser.upiVerifiedAt || null,
    avatarColor: rawUser.avatarColor || '#FCEAD7',
    initials: getInitials(name),
    defaultSplitMode: rawUser.defaultSplitMode || 'equal',
    notifyOnExpense: rawUser.notifyOnExpense ?? true,
    notifyOnSettlement: rawUser.notifyOnSettlement ?? true,
    notifyOnReminder: rawUser.notifyOnReminder ?? true,
    notifyOnBudget: rawUser.notifyOnBudget ?? true,
    allowInviteLinks: rawUser.allowInviteLinks ?? true,
  };
}

export function normalizeMember(rawMember) {
  if (!rawMember || typeof rawMember !== 'object') {
    return {
      id: 'unknown-member',
      _id: 'unknown-member',
      name: 'Former Member',
      email: '',
      upiId: '',
      upiVerified: false,
      color: '#CBD5E1',
      initials: 'FM',
      role: 'member',
      status: 'left',
    };
  }
  const userObj = rawMember.userId && typeof rawMember.userId === 'object' ? rawMember.userId : rawMember;
  const id = String(userObj?._id || userObj?.id || rawMember._id || 'unknown-member');
  const name = userObj?.name || 'Member';
  return {
    id,
    _id: id,
    membershipId: rawMember._id ? String(rawMember._id) : undefined,
    name,
    email: userObj?.email || '',
    upiId: userObj?.upiId || '',
    upiVerified: Boolean(userObj?.upiVerified),
    color: userObj?.avatarColor || rawMember.color || '#FCEAD7',
    initials: getInitials(name),
    role: rawMember.role || 'member',
    status: rawMember.status || 'active',
  };
}

export function normalizeTrip(rawTripData) {
  if (!rawTripData || typeof rawTripData !== 'object') return null;
  const tripDoc = rawTripData.trip || rawTripData;
  const id = String(tripDoc?._id || tripDoc?.id || '');
  const membersSource = Array.isArray(rawTripData.members)
    ? rawTripData.members
    : Array.isArray(tripDoc?.members)
    ? tripDoc.members
    : [];

  return {
    id,
    _id: id,
    title: tripDoc?.title || 'Untitled Trip',
    subtitle: tripDoc?.subtitle || 'Group Travel Adventure',
    location: tripDoc?.location || '',
    budgetPaise: Number.isInteger(tripDoc?.budgetPaise) ? tripDoc.budgetPaise : 0,
    currency: tripDoc?.currency || 'INR',
    theme: tripDoc?.theme || 'mint',
    illustration: tripDoc?.illustration || 'mountains',
    category: tripDoc?.category || 'Mountains',
    dateRange: tripDoc?.dateRange || 'Upcoming Trip',
    status: tripDoc?.status || 'active',
    rating: tripDoc?.rating || '5.0',
    inviteCode: tripDoc?.inviteCode || '',
    inviteToken: rawTripData.inviteToken ?? tripDoc?.inviteToken ?? '',
    inviteEnabled: tripDoc?.inviteEnabled ?? true,
    settlementVersion: tripDoc?.settlementVersion ?? 0,
    currentUserRole: rawTripData.currentUserRole ?? tripDoc?.currentUserRole ?? 'organizer',
    members: membersSource.filter(Boolean).map(normalizeMember),
  };
}

export function normalizeExpense(rawExpense) {
  if (!rawExpense || typeof rawExpense !== 'object') return null;
  const id = String(rawExpense._id || rawExpense.id || '');
  const tripId = String(rawExpense.tripId?._id || rawExpense.tripId || '');
  const paidByObj = rawExpense.paidBy;
  const paidBy = paidByObj ? String(paidByObj?._id || paidByObj) : '';
  const createdBy = rawExpense.createdBy
    ? String(rawExpense.createdBy?._id || rawExpense.createdBy)
    : paidBy;

  const todayIso = new Date().toISOString().slice(0, 10);
  const isoDate = rawExpense.expenseDate
    ? safeIsoDate(rawExpense.expenseDate, todayIso)
    : rawExpense.date || todayIso;

  const timeLabel = rawExpense.expenseDate
    ? safeTimeLabel(rawExpense.expenseDate, '12:00 p.m.')
    : rawExpense.timeLabel || '12:00 p.m.';

  const splits = (Array.isArray(rawExpense.splits) ? rawExpense.splits : [])
    .filter(Boolean)
    .map((s) => ({
      memberId: String(s.userId?._id || s.userId || s.memberId || ''),
      amountPaise: Number(s.amountPaise || 0),
    }));

  return {
    id,
    _id: id,
    tripId,
    title: rawExpense.title,
    category: rawExpense.category || 'Food',
    amountPaise: rawExpense.amountPaise,
    originalCurrency: rawExpense.originalCurrency || 'INR',
    originalAmountMinor: rawExpense.originalAmountMinor ?? rawExpense.amountPaise,
    exchangeRateToInr: rawExpense.exchangeRateToInr ?? 1,
    paidBy,
    createdBy,
    splitMode: rawExpense.splitMode || 'equal',
    splits,
    date: isoDate,
    timeLabel,
    notes: rawExpense.notes || '',
    version: rawExpense.__v ?? rawExpense.version ?? 0,
    auditTrail: Array.isArray(rawExpense.auditTrail) ? rawExpense.auditTrail : [],
  };
}

export function normalizeCompletedSettlement(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw._id || raw.id || '');
  const fromObj = raw.fromUserId && typeof raw.fromUserId === 'object' ? raw.fromUserId : null;
  const toObj = raw.toUserId && typeof raw.toUserId === 'object' ? raw.toUserId : null;
  const confirmedByObj =
    raw.confirmedBy && typeof raw.confirmedBy === 'object' ? raw.confirmedBy : null;
  const initiatedByObj =
    raw.initiatedBy && typeof raw.initiatedBy === 'object' ? raw.initiatedBy : null;
  const submittedByObj =
    raw.submittedBy && typeof raw.submittedBy === 'object' ? raw.submittedBy : null;
  const verifiedByObj =
    raw.verifiedBy && typeof raw.verifiedBy === 'object' ? raw.verifiedBy : null;
  const cancelledByObj =
    raw.cancelledBy && typeof raw.cancelledBy === 'object' ? raw.cancelledBy : null;

  const primaryTs = raw.completedAt || raw.updatedAt || raw.createdAt || null;

  return {
    id,
    _id: id,
    tripId: String(raw.tripId?._id || raw.tripId),
    tripTitle: raw.tripTitle || '',
    fromMemberId: String(fromObj?._id || raw.fromUserId || raw.fromMemberId),
    toMemberId: String(toObj?._id || raw.toUserId || raw.toMemberId),
    fromName: fromObj?.name || raw.fromName || '',
    toName: toObj?.name || raw.toName || '',
    toUpiId: toObj?.upiId || raw.upiId || raw.toUpiId || '',
    amountPaise: raw.amountPaise,
    status: raw.status || 'completed',
    paymentMethod: raw.paymentMethod || 'upi',
    upiRef: raw.upiRef || '',
    note: raw.note || '',
    disputeReason: raw.disputeReason || '',
    confirmedByName: confirmedByObj?.name || verifiedByObj?.name || raw.confirmedByName || '',
    initiatedByName: initiatedByObj?.name || '',
    submittedByName: submittedByObj?.name || '',
    verifiedByName: verifiedByObj?.name || '',
    cancelledByName: cancelledByObj?.name || '',
    completedAt: safeIsoDate(raw.completedAt, ''),
    dateTimeIso: safeIsoTimestamp(primaryTs, ''),
    createdAt: safeIsoTimestamp(raw.createdAt, ''),
    updatedAt: safeIsoTimestamp(raw.updatedAt, ''),
    auditTrail: Array.isArray(raw.auditTrail) ? raw.auditTrail : [],
  };
}

export const normalizeSettlementRecord = normalizeCompletedSettlement;
