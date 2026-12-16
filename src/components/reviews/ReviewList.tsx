"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { StarRating } from "./StarRating";
import { EmptyState } from "@/components/common/EmptyState";
import { ReportDialog } from "@/components/moderation/ReportDialog";
import type { ReviewView } from "@/types/review";

type Props = {
  reviews: ReviewView[];
  /** Signed-in user: «Reportar» is shown on everyone else's reviews. */
  viewerUsername?: string;
};

function formatDate(iso?: string) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" });
}

export function ReviewList({ reviews, viewerUsername }: Props) {
  if (reviews.length === 0) {
    return (
      <div data-testid="reviews-empty">
        <EmptyState
          icon={<Star className="size-5" />}
          title="Sin valoraciones todavía"
          description="Cuando los participantes valoren esta quedada, aparecerán aquí."
        />
      </div>
    );
  }

  return (
    <ul className="space-y-4" data-testid="review-list">
      {reviews.map((review) => {
        const authorLabel = review.reviewerDisplayName?.trim() || review.reviewerUsername || "Usuario";
        const authorHref = review.reviewerUsername ? `/users/${review.reviewerUsername}` : undefined;
        const date = formatDate(review.created);
        return (
          <li key={review.id} className="rounded-lg border p-4" data-testid="review-item">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {authorHref ? (
                    <Link href={authorHref} className="font-medium hover:underline" data-testid="review-author">
                      {authorLabel}
                    </Link>
                  ) : (
                    <span className="font-medium" data-testid="review-author">{authorLabel}</span>
                  )}
                  {date && <span className="text-xs text-ink-soft">{date}</span>}
                </div>
                <div className="mt-1">
                  <StarRating value={review.rating} readOnly size="sm" />
                </div>
              </div>
              <div className="flex items-center gap-2">
              {viewerUsername && review.reviewerUsername !== viewerUsername && (
                <ReportDialog targetUri={`/reviews/${review.id}`} targetLabel="esta valoración" />
              )}
              {review.meetupId && (
                <Link
                  href={`/meetups/${review.meetupId}`}
                  className="text-xs text-primary hover:underline"
                  data-testid="review-meetup-link"
                >
                  {review.meetupTitle ? `Ver: ${review.meetupTitle}` : "Ver quedada"}
                </Link>
              )}
              </div>
            </div>
            {review.text ? (
              <p className="mt-3 text-sm leading-relaxed text-ink-soft whitespace-pre-wrap" data-testid="review-text">
                {review.text}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
