/**
 * Builds deterministic member metadata & member ID lists for financial calculations.
 * Includes active members PLUS any former ('left') or deleted members referenced by
 * expenses or completed settlements so historical balances never lose zero-sum integrity.
 */
export function buildLedgerMembers(tripMembers = [], expenses = [], completedSettlements = []) {
  const memberMetaMap = new Map();
  const seenIds = new Set();
  const memberIds = [];

  for (const m of tripMembers) {
    const rawUser = m.userId;
    const isObj = rawUser && typeof rawUser === 'object';
    const uid = String(isObj ? rawUser._id : rawUser || '');
    if (!uid || uid === 'null' || uid === 'undefined') continue;

    if (!seenIds.has(uid)) {
      seenIds.add(uid);
      memberIds.push(uid);
    }

    memberMetaMap.set(uid, {
      name: isObj && rawUser.name ? rawUser.name : 'Former Member',
      email: isObj && rawUser.email ? rawUser.email : '',
      upiId: isObj && rawUser.upiId ? rawUser.upiId : '',
      upiVerified: Boolean(isObj && rawUser.upiVerified),
      avatarColor: (isObj && rawUser.avatarColor) || '#FCEAD7',
      role: m.role || 'member',
      status: m.status || 'active',
    });
  }

  const ensureReferencedMember = (ref) => {
    if (!ref) return;
    const isObj = typeof ref === 'object';
    const uid = String(isObj ? ref._id || ref : ref);
    if (!uid || uid === 'null' || uid === 'undefined' || seenIds.has(uid)) return;

    seenIds.add(uid);
    memberIds.push(uid);
    memberMetaMap.set(uid, {
      name: isObj && ref.name ? ref.name : 'Former Member',
      email: isObj && ref.email ? ref.email : '',
      upiId: isObj && ref.upiId ? ref.upiId : '',
      upiVerified: Boolean(isObj && ref.upiVerified),
      avatarColor: (isObj && ref.avatarColor) || '#CBD5E1',
      role: 'member',
      status: 'left',
    });
  };

  for (const exp of expenses) {
    ensureReferencedMember(exp.paidBy);
    for (const s of exp.splits || []) {
      ensureReferencedMember(s.userId);
    }
  }

  for (const stl of completedSettlements) {
    ensureReferencedMember(stl.fromUserId);
    ensureReferencedMember(stl.toUserId);
  }

  return { memberIds, memberMetaMap };
}
