import { useState } from 'react';
import { Compass } from 'lucide-react';

interface MediaImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function MediaImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-blue-900 via-blue-700 to-sky-600 p-6 text-white ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="mb-2 h-8 w-8 opacity-90" />
        {fallbackTitle && (
          <span className="text-center text-sm font-semibold">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
