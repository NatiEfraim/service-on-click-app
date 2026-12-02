'use client';

import { Button } from './Button';

export function ClearFilters({ onClick, closing = false, disabled = false }) {
  return (
    <Button
      size="sm"
      variant="ghost"
      className="clear-filters"
      data-closing={closing || undefined}
      disabled={disabled || closing}
      aria-label="ניקוי הסינון"
      onClick={onClick}
    >
      ניקוי
    </Button>
  );
}
