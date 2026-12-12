"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ReviewService } from "@/api/reviewApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { ReviewForm } from "./ReviewForm";
import { ReviewList } from "./ReviewList";
import type { ReviewEntity, ReviewView } from "@/types/review";

type Props = {
  meetupId: string;
  initialReview?: ReviewEntity;
  canRate: boolean;
  isFinished: boolean;
  /** Signed-in user: may report other people's reviews (RF-11). */
  viewerUsername?: string;
};

/**
 * Client-side reviews block for the meetup detail.
 * Loads the review list and the organizer-relevant state is refreshed on router.refresh().
 */
export function MeetupReviews({ meetupId, initialReview, canRate, isFinished, viewerUsername }: Props) {
  const [reviews, setReviews] = useState<ReviewView[] | null>(null);

  useEffect(() => {
    let active = true;
    const service = new ReviewService(clientAuthProvider());
    service.getReviewViewsByMeetup(meetupId)
      .then((data) => { if (active) setReviews(data); })
      .catch(() => { if (active) setReviews([]); });
    return () => { active = false; };
  }, [meetupId, initialReview?.id, initialReview?.rating, initialReview?.text]);

  return (
    <div className="space-y-6">
      {(canRate || initialReview) ? (
        <ReviewForm meetupId={meetupId} initialReview={initialReview} canRate={canRate} />
      ) : (
        <p className="text-sm text-ink-soft" data-testid="review-not-allowed">
          {isFinished
            ? "Solo pueden valorar las personas que participaron con plaza confirmada."
            : "Podrás valorar esta quedada cuando haya finalizado y hayas participado con plaza confirmada."}
        </p>
      )}

      <div className="border-t pt-5">
        <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.06em] text-ink-soft">Valoraciones de la quedada</h3>
        {reviews === null ? (
          <p className="text-sm text-ink-soft">Cargando valoraciones…</p>
        ) : (
          <ReviewList reviews={reviews} viewerUsername={viewerUsername} />
        )}
      </div>
    </div>
  );
}
