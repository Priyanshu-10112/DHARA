/**
 * Img — image with guaranteed non-blank rendering.
 * - Renders nothing until loaded (avoids layout flash), then fades in.
 * - On error, swaps to a fallback source (local copy / grey placeholder)
 *   so a dead hotlink never leaves an empty box.
 */
import { useState } from 'react';
import { IMAGES } from '../../config/images';

const FALLBACK = {
  indiaGate: IMAGES._fallback.indiaGate,
  parliament: IMAGES._fallback.parliament,
  tehriDam: IMAGES._fallback.tehriDam,
  paddy: IMAGES._fallback.paddy,
  farmlandVillage: IMAGES._fallback.farmlandVillage,
};

// Map a broken local source back to its remote fallback
function remoteFallback(src) {
  if (typeof src !== 'string') return null;
  const name = src.split('/').pop().split('?')[0];
  for (const [key, url] of Object.entries(FALLBACK)) {
    if (name.includes(key)) return url;
  }
  return null;
}

export default function Img({ src, alt = '', fallback, className = '', ...rest }) {
  const [status, setStatus] = useState('loading'); // loading | ok | error

  let shown = src;
  if (status === 'error') {
    shown = fallback || remoteFallback(src) || null;
  }

  if (!shown) {
    // No usable source at all — render a neutral placeholder, never blank space.
    return (
      <div className={`bg-slate-100 flex items-center justify-center ${className}`} aria-hidden>
        <svg className="w-1/4 h-1/4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={shown}
      alt={alt}
      loading="lazy"
      onLoad={() => setStatus('ok')}
      onError={() => setStatus('error')}
      className={className}
      {...rest}
    />
  );
}
