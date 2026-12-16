import type { Resource } from "halfred";
import { deleteHal, followLink, getEmbedded, getHal, mergeHal, patchHal, postHal, withQuery } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import type { AverageRating, Review, ReviewEntity, ReviewView } from "@/types/review";
import type { MeetupEntity } from "@/types/meetup";
import type { UserEntity } from "@/types/user";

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

function lastSegment(value: string | number | undefined): string | undefined {
  if (value === undefined || value === null) return undefined;
  return String(value).replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").filter(Boolean).pop() || undefined;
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
   * Reviews for a meetup enriched with reviewer and meetup info for display.
   * Follows HAL links (`reviewer`, `meetup`) when present.
   */
  async getReviewViewsByMeetup(meetupId: string | number): Promise<ReviewView[]> {
    const reviews = await this.getReviewsByMeetup(meetupId);
    return Promise.all(reviews.map((r) => this.toView(r as ReviewEntity & Resource, String(meetupId))));
  }

  private async toView(review: ReviewEntity & Resource, fallbackMeetupId?: string): Promise<ReviewView> {
    let reviewerUsername: string | undefined;
    let reviewerDisplayName: string | undefined;
    let meetupId: string | undefined = fallbackMeetupId;
    let meetupTitle: string | undefined;

    const reviewerHref = review.link?.("reviewer")?.href;
    if (reviewerHref) {
      try {
        const user = await followLink<UserEntity>(review, "reviewer", this.authProvider);
        reviewerUsername = user.username ?? lastSegment(user.uri);
        reviewerDisplayName = user.displayName;
      } catch { /* reviewer link not readable */ }
    } else {
      reviewerUsername = lastSegment(review.reviewer);
    }

    const meetupHref = review.link?.("meetup")?.href;
    if (meetupHref) {
      try {
        const meetup = await followLink<MeetupEntity>(review, "meetup", this.authProvider);
        meetupId = String(meetup.id ?? lastSegment(meetup.uri) ?? meetupId ?? "");
        meetupTitle = meetup.title;
      } catch {
        meetupId = lastSegment(review.meetup as string | number | undefined) ?? meetupId;
      }
    } else {
      meetupId = lastSegment(review.meetup as string | number | undefined) ?? meetupId;
    }

    return {
      id: Number(review.id ?? lastSegment(review.uri) ?? 0),
      rating: Number(review.rating),
      text: review.text,
      created: review.created,
      reviewerUsername,
      reviewerDisplayName,
      meetupId,
      meetupTitle,
    };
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
