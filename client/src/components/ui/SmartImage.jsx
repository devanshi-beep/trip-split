import React, { useState } from 'react';
import { TripArtwork } from '../illustrations/TravelIllustrations';

/**
 * Lazy-loaded destination photo component with explicit sizing (preventing CLS)
 * and graceful fallback to custom editorial SVG artwork if offline.
 */
export function SmartImage({
  src,
  alt,
  fallbackVariant = 'mountains',
  height = 170,
  priority = false,
  className = '',
  style = {},
}) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(!src);

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height,
        overflow: 'hidden',
        background: 'var(--bg-canvas)',
        ...style,
      }}
    >
      {errored ? (
        <TripArtwork variant={fallbackVariant} height={height} />
      ) : (
        <>
          {!loaded && (
            <div
              className="ts-skeleton"
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: 0,
              }}
            />
          )}
          <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              opacity: loaded ? 1 : 0,
              transition: 'opacity 0.35s ease',
            }}
          />
        </>
      )}
    </div>
  );
}
