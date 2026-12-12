/**
 * Strictly decorative travel photography & trip cover backdrop helpers.
 * Used purely for atmosphere and visual framing—no destination recommendations or itineraries.
 */

export const HERO_MEDIA = {
  background:
    'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1800&q=80',
  groupTravel:
    'https://images.unsplash.com/photo-1539635278303-d4002c07eae3?auto=format&fit=crop&w=1000&q=80',
  authBackdrop:
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80',
  dashboardBanner:
    'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1600&q=80',
};

const CATEGORY_PHOTO_COVERS = {
  Mountains:
    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
  Forests:
    'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
  Coastal:
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
  Heritage:
    'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1200&q=80',
};

const DECORATIVE_COVER_MATCHES = [
  {
    pattern: /manali|solang|kasol|spiti|ladakh|leh|shimla/i,
    image:
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=900&q=78',
  },
  {
    pattern: /goa|gokarna|kumta|andaman|beach|pondicherry/i,
    image:
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=78',
  },
  {
    pattern: /coorg|kerala|munnar|alleppey|chikmagalur|wayanad/i,
    image:
      'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=900&q=78',
  },
  {
    pattern: /bali|ubud|canggu|krabi|phuket/i,
    image:
      'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=900&q=78',
  },
  {
    pattern: /switzerland|swiss|alps|zermatt|interlaken/i,
    image:
      'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=900&q=78',
  },
  {
    pattern: /paris|france|europe/i,
    image:
      'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=900&q=78',
  },
  {
    pattern: /dubai|abu dhabi|uae/i,
    image:
      'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=78',
  },
  {
    pattern: /london|uk|edinburgh/i,
    image:
      'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=900&q=78',
  },
];

export function resolveTripCoverImage(trip) {
  if (!trip) return CATEGORY_PHOTO_COVERS.Mountains;
  if (trip.coverImage) return trip.coverImage;

  const haystack = `${trip.title || ''} ${trip.location || ''} ${trip.subtitle || ''}`;
  for (const rule of DECORATIVE_COVER_MATCHES) {
    if (rule.pattern.test(haystack)) {
      return rule.image;
    }
  }

  return CATEGORY_PHOTO_COVERS[trip.category] || CATEGORY_PHOTO_COVERS.Mountains;
}
