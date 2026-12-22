import React from 'react';

export const Logo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showText?: boolean }> = ({
  size = 'md',
  showText = true,
}) => {
  const box =
    size === 'sm'
      ? 'w-7 h-7 text-xs rounded-lg'
      : size === 'lg'
      ? 'w-12 h-12 text-2xl rounded-2xl'
      : 'w-8 h-8 text-sm rounded-xl';
  const text =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-2xl' : 'text-[15px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${box} bg-[var(--accent)] text-[var(--accent-fg)] font-extrabold flex items-center justify-center tracking-tight shadow-sm`}
      >
        <span>N</span>
        <span className="-ml-0.5 text-[0.72em] -mt-1 font-black">+</span>
      </div>
      {showText && (
        <span className={`${text} font-semibold tracking-tight text-[var(--text-primary)]`}>
          Notation<span className="text-[var(--accent)] font-bold">+</span>
        </span>
      )}
    </div>
  );
};
