import { useState } from 'react';

// Shows the car photo; if the link is empty or broken, shows an elegant placeholder instead.
export default function CarImage({ src, brand, model, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`bg-gradient-to-br from-steel via-coal to-black grid place-items-center text-center ${className}`}>
        <div>
          <div className="text-2xl font-black uppercase tracking-widest text-white/20">{brand}</div>
          <div className="text-xs uppercase tracking-widest text-brand/70 mt-1">{model}</div>
        </div>
      </div>
    );
  }
  return <img src={src} alt={`${brand} ${model}`} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}
