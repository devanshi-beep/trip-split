import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseAndVerifyInviteToken } from '../utils/auth.js';
import { emitToTrip } from '../socket/index.js';
import { notifyActiveTripMembers } from '../utils/notifications.js';

async function resolveValidInviteTrip(token) {
  const parsed = parseAndVerifyInviteToken(token);
  if (!parsed) {
    throw new ApiError(400, 'Invalid or tampered invitation link', {
      code: 'INVALID_INVITE_TOKEN',
    });
  }

  const trip = await Trip.findById(parsed.tripId).populate('createdBy', 'name');
  if (!trip) {
    throw new ApiError(404, 'Trip not found for this invitation', {
      code: 'TRIP_NOT_FOUND',
    });
  }

  if (!trip.inviteEnabled) {
    throw new ApiError(403, 'Invitations are currently disabled for this trip', {
      code: 'INVITE_DISABLED',
    });
  }

  if (trip.inviteCode !== parsed.inviteCode) {
    throw new ApiError(410, 'This invitation link has been rotated or revoked', {
      code: 'INVITE_REVOKED',
    });
  }

  if (trip.inviteExpiresAt && trip.inviteExpiresAt.getTime() < Date.now()) {
    throw new ApiError(410, 'This invitation link has expired', {
      code: 'INVITE_EXPIRED',
    });
  }

  return trip;
}

export const previewInvite = asyncHandler(async (req, res) => {
  const trip = await resolveValidInviteTrip(req.params.token);
  const memberCount = await TripMember.countDocuments({
    tripId: trip._id,
    status: 'active',
  });

  res.status(200).json({
    success: true,
    data: {
      trip: {
        _id: trip._id,
        title: trip.title,
        subtitle: trip.subtitle,
        location: trip.location,
        category: trip.category,
        theme: trip.theme,
        illustration: trip.illustration,
        dateRange: trip.dateRange,
        organizerName: trip.createdBy?.name || 'Trip Organizer',
        memberCount,
        inviteExpiresAt: trip.inviteExpiresAt,
      },
    },
  });
});

export const joinViaInvite = asyncHandler(async (req, res) => {
  const trip = await resolveValidInviteTrip(req.params.token);

  const existing = await TripMember.findOne({
    tripId: trip._id,
    userId: req.user._id,
  });

  let alreadyMember = false;
  let membership;

  if (existing && existing.status === 'active') {
    alreadyMember = true;
    membership = existing;
  } else if (existing && existing.status === 'left') {
    existing.status = 'active';
    existing.joinedAt = new Date();
    membership = await existing.save();
  } else {
    membership = await TripMember.create({
      tripId: trip._id,
      userId: req.user._id,
      role: 'member',
    });
  }

  if (!alreadyMember) {
    await notifyActiveTripMembers({
      tripId: trip._id,
      actorId: req.user._id,
      category: 'member_joined',
      title: `New traveler joined ${trip.title}`,
      message: `${req.user.name} joined ${trip.title} via invite link.`,
      metadata: { tripId: String(trip._id), memberUserId: String(req.user._id) },
    }).catch(() => {});

    emitToTrip(trip._id, 'trip:member_updated', {
      tripId: String(trip._id),
      actorId: String(req.user._id),
    });
  }

  res.status(alreadyMember ? 200 : 201).json({
    success: true,
    data: {
      tripId: trip._id,
      tripTitle: trip.title,
      alreadyMember,
      membership,
    },
  });
});
