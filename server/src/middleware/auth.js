import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAuthToken } from '../utils/auth.js';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

  const token = cookieToken || bearerToken;
  if (!token) {
    throw new ApiError(401, 'Authentication required. Please log in.', {
      code: 'UNAUTHORIZED',
    });
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch {
    throw new ApiError(401, 'Session expired or invalid. Please log in again.', {
      code: 'INVALID_TOKEN',
    });
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User account no longer exists.', {
      code: 'UNAUTHORIZED',
    });
  }

  if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new ApiError(401, 'Session has been invalidated. Please log in again.', {
      code: 'SESSION_INVALIDATED',
    });
  }

  req.user = user;
  next();
});

export function requireTripRole(allowedRoles = ['organizer', 'member']) {
  return asyncHandler(async (req, _res, next) => {
    const tripId = req.params.tripId || req.body.tripId || req.query.tripId;
    if (!tripId) {
      throw new ApiError(400, 'tripId is required', { code: 'TRIP_ID_REQUIRED' });
    }

    const trip = await Trip.findById(tripId);
    if (!trip) {
      throw new ApiError(404, 'Trip not found', { code: 'TRIP_NOT_FOUND' });
    }

    const membership = await TripMember.findOne({
      tripId,
      userId: req.user._id,
      status: 'active',
    });

    if (!membership) {
      throw new ApiError(403, 'You are not a member of this trip.', {
        code: 'FORBIDDEN_NOT_MEMBER',
      });
    }

    if (!allowedRoles.includes(membership.role)) {
      throw new ApiError(
        403,
        'Only the trip owner can perform this action.',
        { code: 'FORBIDDEN_INSUFFICIENT_ROLE' }
      );
    }

    req.trip = trip;
    req.tripMembership = membership;
    next();
  });
}
