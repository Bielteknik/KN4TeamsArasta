import React, { useEffect, useState } from 'react';

interface MediaFrameProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackTitle?: string;
}

export const MediaFrame: React.FC<MediaFrameProps> = ({
  src,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  fallbackTitle,
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] p-6 text-center border border-[var(--theme-border)] ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--theme-accent)"
          strokeWidth="1.25"
          className="mb-2"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M3 16l5-5 4 4 3-3 6 6" />
          <circle cx="9" cy="8.5" r="1.5" />
        </svg>
        <span className="font-editorial text-lg font-medium text-[var(--theme-text)]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[var(--theme-surface-muted)] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setHasError(true)}
        className={imgClassName}
      />
    </div>
  );
};
