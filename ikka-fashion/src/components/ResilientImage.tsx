import { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

export function ResilientImage({ src, alt, className = '', eager = false }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F4E6E8] via-[#F6F1EC] to-[#E8CED2] text-[#7D1E38] p-6 text-center ${className}`}
      >
        <svg
          width="40"
          height="40"
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className="mb-2 opacity-60"
        >
          <circle cx="20" cy="20" r="17" stroke="currentColor" strokeWidth="1.2" />
          <path d="M12 20C15 14 25 14 28 20C25 26 15 26 12 20Z" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="20" cy="20" r="2.5" fill="currentColor" />
        </svg>
        <span className="font-display text-sm tracking-wide">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
