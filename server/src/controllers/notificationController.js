import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listMyNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly, category, page = 1, limit = 30 } = req.query;

  const filter = { userId: req.user._id };
  if (unreadOnly === 'true') filter.read = false;
  if (category && category !== 'all') filter.category = category;

  const skip = (Number(page) - 1) * Number(limit);

  const [notifications, unreadCount, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Notification.countDocuments({ userId: req.user._id, read: false }),
    Notification.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      notifications,
      unreadCount,
      total,
      page: Number(page),
      limit: Number(limit),
    },
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, userId: req.user._id },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'Notification not found', {
      code: 'NOTIFICATION_NOT_FOUND',
    });
  }

  const unreadCount = await Notification.countDocuments({
    userId: req.user._id,
    read: false,
  });

  res.status(200).json({
    success: true,
    data: {
      notification: updated,
      unreadCount,
    },
  });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const now = new Date();
  await Notification.updateMany(
    { userId: req.user._id, read: false },
    { $set: { read: true, readAt: now } }
  );

  res.status(200).json({
    success: true,
    data: {
      unreadCount: 0,
      markedAt: now.toISOString(),
    },
  });
});
