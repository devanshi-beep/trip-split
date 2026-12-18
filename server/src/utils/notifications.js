import { Notification } from '../models/Notification.js';
import { TripMember } from '../models/TripMember.js';
import { User } from '../models/User.js';
import { emitToUser } from '../socket/index.js';

const CATEGORY_PREFERENCE_MAP = {
  expense_added: 'notifyOnExpense',
  expense_edited: 'notifyOnExpense',
  settlement_requested: 'notifyOnSettlement',
  settlement_confirmed: 'notifyOnSettlement',
  settlement_disputed: 'notifyOnSettlement',
  payment_reminder: 'notifyOnReminder',
  budget_warning: 'notifyOnBudget',
};

function isUserOptedIn(userDoc, category) {
  const prefKey = CATEGORY_PREFERENCE_MAP[category];
  if (!prefKey) return true;
  return userDoc?.[prefKey] !== false;
}

/**
 * Persists private in-app notifications for explicit recipient userIds
 * and pushes them via Socket.IO strictly to each recipient's private user room.
 */
export async function dispatchNotifications({
  recipientIds = [],
  tripId = null,
  actorId = null,
  category,
  title,
  message,
  metadata = {},
  dedupeKey = null,
  dedupeWindowMs = 0,
}) {
  const uniqueIds = Array.from(
    new Set(
      recipientIds
        .map((id) => String(id))
        .filter((id) => id && (!actorId || id !== String(actorId)))
    )
  );

  if (uniqueIds.length === 0) return [];

  const users = await User.find({ _id: { $in: uniqueIds } })
    .select('_id notifyOnExpense notifyOnSettlement notifyOnReminder notifyOnBudget')
    .lean();

  const optedInIds = users
    .filter((u) => isUserOptedIn(u, category))
    .map((u) => String(u._id));

  if (optedInIds.length === 0) return [];

  let filteredIds = optedInIds;
  if (dedupeKey && dedupeWindowMs > 0) {
    const cutoff = new Date(Date.now() - dedupeWindowMs);
    const existing = await Notification.find({
      userId: { $in: optedInIds },
      dedupeKey,
      createdAt: { $gte: cutoff },
    })
      .select('userId')
      .lean();
    const recentlyNotified = new Set(existing.map((n) => String(n.userId)));
    filteredIds = optedInIds.filter((id) => !recentlyNotified.has(id));
  }

  if (filteredIds.length === 0) return [];

  const docs = await Notification.insertMany(
    filteredIds.map((uid) => ({
      userId: uid,
      tripId,
      actorId,
      category,
      title: String(title).slice(0, 140),
      message: String(message).slice(0, 360),
      metadata,
      dedupeKey,
      read: false,
    }))
  );

  for (const doc of docs) {
    emitToUser(doc.userId, 'notification:new', doc.toJSON ? doc.toJSON() : doc);
  }

  return docs;
}

/**
 * Convenience helper to notify all active members of a trip except the actor.
 */
export async function notifyActiveTripMembers({
  tripId,
  actorId = null,
  category,
  title,
  message,
  metadata = {},
  dedupeKey = null,
  dedupeWindowMs = 0,
}) {
  const members = await TripMember.find({
    tripId,
    status: 'active',
  })
    .select('userId')
    .lean();

  return dispatchNotifications({
    recipientIds: members.map((m) => String(m.userId)),
    tripId,
    actorId,
    category,
    title,
    message,
    metadata,
    dedupeKey,
    dedupeWindowMs,
  });
}
