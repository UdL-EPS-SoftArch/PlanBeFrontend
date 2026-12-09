import type { Resource } from "halfred";
import { deleteHal, getEmbedded, getHal, mergeHal, patchHal, postHal, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { AverageRating, Review, ReviewEntity } from "@/types/review";

export type ReviewPayload = {
  rating: number;
  text?: string;
  /** Meetup URI or id reference as accepted by the backend (e.g. `/meetups/{id}`). */
  meetup: string;
  /** Reviewer URI (e.g. `/users/{username}`) when the client needs to send it explicitly. */
  reviewer?: string;
};

function toReview(resource: Resource): Review {
  return mergeHal<ReviewEntity>(resource);
}

function readAverageRating(resource: Resource): AverageRating {
  const data = resource.original() as Record<string, unknown>;
  const averageRaw = data.averageRating ?? data.average ?? data.rating ?? null;
  const averageRating =
    averageRaw === null || averageRaw === undefined || averageRaw === ""
      ? null
      : Number(averageRaw);

  const countRaw = data.reviewCount ?? data.count ?? data.totalReviews;
  const count =
    countRaw === null || countRaw === undefined || countRaw === ""
      ? undefined
      : Number(countRaw);

  return {
    organizerId: (data.organizerId as string | number | undefined) ?? undefined,
    organizer: (data.organizer as string | undefined) ?? undefined,
    averageRating: Number.isFinite(averageRating as number) ? (averageRating as number) : null,
    reviewCount: Number.isFinite(count as number) ? (count as number) : undefined,
    count: Number.isFinite(count as number) ? (count as number) : undefined,
  };
}

/**
 * HAL service for reviews (RF-8).
 *
 * Business rule (backend-enforced): a review can only be created when the meetup is FINISHED
 * and the reviewer's participation is CONFIRMED. The UI/service should only attempt creation
 * in that state and surface backend validation errors otherwise.
 */
export class ReviewService {
  constructor(private authProvider: AuthProvider) {}

  /** `GET /reviews/search/findByMeetupId?meetupId=...` */
  async getReviewsByMeetup(meetupId: string | number): Promise<Review[]> {
    const resource = await getHal(
      withQuery("/reviews/search/findByMeetupId", { meetupId }),
      this.authProvider,
    );
    return getEmbedded<ReviewEntity>(resource, "reviews").map(toReview);
  }

  /**
   * `GET /reviews/search/findByReviewerIdAndMeetupId?reviewerId=...&meetupId=...`
   * Returns the current user's review for a meetup, or null when none exists.
   */
  async getMyReview(reviewerId: string, meetupId: string | number): Promise<Review | null> {
    const resource = await getHal(
      withQuery("/reviews/search/findByReviewerIdAndMeetupId", { reviewerId, meetupId }),
      this.authProvider,
    );
    const reviews = getEmbedded<ReviewEntity>(resource, "reviews");
    if (reviews.length > 0) return toReview(reviews[0]);

    // Some backends may return a single resource instead of a collection.
    const single = toReview(resource);
    return single.rating !== undefined && (single.uri || single.id !== undefined) ? single : null;
  }

  /**
   * `POST /reviews`.
   * Only allowed by the backend when the meetup is FINISHED and the reviewer participation is CONFIRMED.
   */
  async createReview(review: ReviewPayload): Promise<Review> {
    return toReview(await postHal("/reviews", review, this.authProvider));
  }

  /** `PATCH /reviews/{id}` */
  async updateReview(id: string | number, changes: Partial<Pick<ReviewEntity, "rating" | "text">>): Promise<Review | null> {
    const resource = await patchHal(`/reviews/${id}`, changes, this.authProvider);
    return resource ? toReview(resource) : null;
  }

  /** `DELETE /reviews/{id}` */
  async deleteReview(id: string | number): Promise<void> {
    await deleteHal(`/reviews/${id}`, this.authProvider);
  }

  /** `GET /reviews/search/findAverageRatingByOrganizer?organizerId=...` */
  async getAverageByOrganizer(organizerId: string | number): Promise<AverageRating> {
    const resource = await getHal(
      withQuery("/reviews/search/findAverageRatingByOrganizer", { organizerId }),
      this.authProvider,
    );
    return readAverageRating(resource);
  }
}
