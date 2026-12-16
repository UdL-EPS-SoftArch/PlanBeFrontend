import { Resource } from "halfred";
import type { Audited } from "@/types/hal";

/**
 * Review entity (RF-8). Reviews rate a finished meetup.
 *
 * Only a user with a CONFIRMED participation in a FINISHED meetup can create a review
 * for that meetup (enforced by the backend). The backend also sets the reviewer from the
 * authenticated user and the creation timestamp.
 */
export interface ReviewEntity extends Audited {
  uri?: string;
  id?: number;
  /** Rating value (e.g. 1-5) given by the reviewer. */
  rating: number;
  /** Optional review text/comment. */
  text?: string;
  /** ISO-8601 instant set by the backend. */
  created?: string;
  /**
   * Reviewer association. When writing, send a user URI (e.g. `/users/{username}`) if needed;
   * when reading from HAL, this may come as a link instead of an inline value.
   */
  reviewer?: string;
  /**
   * Meetup association. When writing, send a meetup URI (e.g. `/meetups/{id}`).
   */
  meetup?: string | number;
}

export type Review = ReviewEntity & Resource;

/** Plain view model for listing reviews (no HAL resources cross into UI). */
export type ReviewView = {
  id: number;
  rating: number;
  text?: string;
  created?: string;
  reviewerUsername?: string;
  reviewerDisplayName?: string;
  meetupId?: string;
  meetupTitle?: string;
};

/**
 * Average rating projection returned by
 * `GET /reviews/search/findAverageRatingByOrganizer?organizerId=...`
 *
 * The backend computes the organizer's average from reviews of their meetups.
 * Field names follow the backend projection; optional fields are tolerated for compatibility.
 */
export interface AverageRating {
  organizerId?: string | number;
  organizer?: string;
  /** Average rating value, or null when there are no reviews. */
  averageRating: number | null;
  /** Number of reviews used to compute the average, when provided by the backend. */
  reviewCount?: number;
  /** Some projections may expose the count as `count`. */
  count?: number;
}
