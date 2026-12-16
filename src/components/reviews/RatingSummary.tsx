"use client";

import { StarRating } from "./StarRating";
import type { AverageRating } from "@/types/review";

type Props = {
  average: AverageRating | null;
  className?: string;
};

/** Shows organizer average rating and review count. */
export function RatingSummary({ average, className }: Props) {
  const value = average?.averageRating;
  const count = average?.reviewCount ?? average?.count ?? 0;

  return (
    <div className={className} data-testid="rating-summary">
      <div className="flex items-center gap-3">
        <div className="flex items-baseline gap-1">
          <span className="font-display text-3xl font-bold" data-testid="rating-average">
            {value !== null && value !== undefined ? value.toFixed(1) : "—"}
          </span>
          <span className="text-sm text-ink-soft">/ 5</span>
        </div>
        <div>
          <StarRating value={value ? Math.round(value) : 0} readOnly size="sm" />
          <p className="mt-1 text-sm text-ink-soft" data-testid="rating-count">
            {count === 1 ? "1 valoración" : `${count} valoraciones`}
          </p>
        </div>
      </div>
      {(value === null || value === undefined) && (
        <p className="mt-2 text-sm text-ink-soft">Aún no hay valoraciones como organizador.</p>
      )}
    </div>
  );
}
