"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type StarRatingProps = {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  label?: string;
  size?: "sm" | "md";
};

const SIZES = {
  sm: "size-4",
  md: "size-6",
};

/** Accessible 1-5 star rating input/display. */
export function StarRating({ value, onChange, readOnly = false, label = "Valoración", size = "md" }: StarRatingProps) {
  const iconSize = SIZES[size];

  if (readOnly) {
    return (
      <div className="flex items-center gap-1" aria-label={`${label}: ${value} de 5`} data-testid="star-rating">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= value;
          return (
            <Star
              key={star}
              aria-hidden="true"
              className={cn(iconSize, filled ? "fill-amber-400 text-amber-400" : "fill-transparent text-muted-foreground/40")}
            />
          );
        })}
        <span className="ml-2 text-sm text-ink-soft">{value}/5</span>
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1" data-testid="star-rating-input">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
            data-testid={`rating-star-${star}`}
            onClick={() => onChange?.(star)}
            className={cn(
              "rounded-sm p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              "hover:scale-105"
            )}
          >
            <Star
              aria-hidden="true"
              className={cn(iconSize, filled ? "fill-amber-400 text-amber-400" : "fill-transparent text-muted-foreground/50 hover:text-amber-300")}
            />
          </button>
        );
      })}
      <span className="ml-2 text-sm text-ink-soft" aria-live="polite">{value > 0 ? `${value}/5` : "Sin valorar"}</span>
    </div>
  );
}
