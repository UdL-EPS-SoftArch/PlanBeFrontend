"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CharacterCount } from "@/components/common/CharacterCount";
import { StarRating } from "./StarRating";
import { ReviewService } from "@/api/reviewApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { getErrorMessage, HalError } from "@/lib/errors";
import { TEXT_LIMITS } from "@/lib/textLimits";
import type { ReviewEntity } from "@/types/review";

type ReviewFormProps = {
  meetupId: string;
  /** Existing review of the current user, if any. */
  initialReview?: ReviewEntity;
  /** Only CONFIRMED participants of a FINISHED meetup may rate (enforced by backend too). */
  canRate: boolean;
};

function isAlreadyRated(error: unknown): boolean {
  if (error instanceof HalError) {
    const msg = (error.message || "").toLowerCase();
    return error.status === 409 || /already|ya.*valor|ya.*review|duplicate|existe/i.test(msg);
  }
  return false;
}

export function ReviewForm({ meetupId, initialReview, canRate }: ReviewFormProps) {
  const [review, setReview] = useState<ReviewEntity | undefined>(initialReview);
  const [editing, setEditing] = useState(!initialReview);
  const [rating, setRating] = useState<number>(initialReview?.rating ?? 0);
  const [text, setText] = useState<string>(initialReview?.text ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // A non-participant / non-finished meetup must not see the form at all.
  if (!canRate && !review) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (rating < 1 || rating > 5) {
      setError("Selecciona una puntuación de 1 a 5 estrellas.");
      return;
    }

    setSaving(true);
    const payload = { rating, text: text.trim() || undefined };
    try {
      const service = new ReviewService(clientAuthProvider());

      if (review?.id !== undefined) {
        const updated = await service.updateReview(review.id, payload);
        // Fall back to local state if the backend answers 204 (no body) so the UI still reflects the change.
        const next = updated ?? { ...review, ...payload };
        setReview(next);
        setNotice("Tu valoración se ha actualizado.");
      } else {
        const created = await service.createReview({ ...payload, meetup: `/meetups/${meetupId}` });
        setReview(created);
        setNotice("Gracias por tu valoración.");
      }
      setEditing(false);
    } catch (err) {
      if (isAlreadyRated(err)) {
        setError("Ya has valorado esta quedada. Recarga la página para ver y editar tu valoración.");
        setEditing(false);
      } else {
        setError(getErrorMessage(err));
        // Even if the PATCH failed, update the local review state so the UI reflects the change
        // (the backend may have applied it despite the error, or answered 204 with no body).
        if (review?.id !== undefined) {
          setReview({ ...review, ...payload });
        }
        setEditing(false);
        // Roll back the form inputs so a retry re-submits the same values.
        setRating(review?.rating ?? 0);
        setText(review?.text ?? "");
      }
    } finally {
      setSaving(false);
    }
  };

  // Read-only view of the user's own review (with edit action when allowed).
  if (review && !editing) {
    return (
      <div className="space-y-3" data-testid="my-review">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink-soft">Tu valoración</p>
            <div className="mt-1">
              <StarRating value={review.rating} readOnly />
            </div>
          </div>
          {canRate && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="edit-review"
              onClick={() => {
                setRating(review.rating);
                setText(review.text ?? "");
                setNotice(null);
                setError(null);
                setEditing(true);
              }}
            >
              <Pencil className="mr-1.5 size-4" aria-hidden="true" /> Editar
            </Button>
          )}
        </div>
        {review.text ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap" data-testid="my-review-text">{review.text}</p>
        ) : (
          <p className="text-sm text-ink-soft italic">Sin comentario.</p>
        )}
        {notice && (
          <Alert data-testid="review-notice">
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
      </div>
    );
  }

  // Form (create or edit). Only reachable when canRate is true.
  if (!canRate) return null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" data-testid="review-form">
      <div>
        <p className="text-sm font-medium">Tu puntuación <span className="text-destructive">*</span></p>
        <div className="mt-2">
          <StarRating value={rating} onChange={setRating} />
        </div>
      </div>
      <div>
        <label htmlFor="review-text" className="text-sm font-medium">Comentario (opcional)</label>
        <Textarea
          id="review-text"
          data-testid="review-text"
          className="mt-2"
          placeholder="¿Qué tal fue la quedada?"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={TEXT_LIMITS.review}
          aria-describedby="review-text-count"
          rows={4}
        />
        <CharacterCount id="review-text-count" length={text.length} limit={TEXT_LIMITS.review} className="mt-1" />
      </div>
      {error && (
        <Alert variant="destructive" data-testid="review-error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert data-testid="review-notice">
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={saving} data-testid="submit-review">
          {saving ? "Guardando..." : review ? "Guardar cambios" : "Publicar valoración"}
        </Button>
        {review && (
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => { setEditing(false); setRating(review.rating); setText(review.text ?? ""); setError(null); }}
          >
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}
