import React, { useEffect, useState } from 'react';
import {
  DEFAULT_STUDENT_AVATAR,
  getAvatarInitials,
  resolveAssetUrl,
} from '../../utils/assetUrl.ts';

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  fallbackSrc?: string;
  className?: string;
  initialsClassName?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  fallbackSrc = DEFAULT_STUDENT_AVATAR,
  className = 'w-10 h-10 rounded-full object-cover',
  initialsClassName = 'text-xs font-extrabold',
}) => {
  const resolved = resolveAssetUrl(src, fallbackSrc);
  const [currentSrc, setCurrentSrc] = useState(resolved);
  const [showInitials, setShowInitials] = useState(false);

  useEffect(() => {
    setCurrentSrc(resolveAssetUrl(src, fallbackSrc));
    setShowInitials(false);
  }, [src, fallbackSrc]);

  if (showInitials || !currentSrc) {
    const roundedClass = className
      .split(/\s+/)
      .filter((token) => token !== 'object-cover' && token !== 'object-contain')
      .join(' ');
    return (
      <div
        role="img"
        aria-label={name || 'User avatar'}
        className={`${roundedClass} bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center select-none shrink-0 ${initialsClassName}`}
      >
        {getAvatarInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={name || 'Avatar'}
      referrerPolicy="no-referrer"
      onError={() => {
        if (currentSrc !== fallbackSrc && fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setShowInitials(true);
        }
      }}
      className={className}
    />
  );
};
