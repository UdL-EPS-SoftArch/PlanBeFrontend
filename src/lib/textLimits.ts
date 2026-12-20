/**
 * Maximum text lengths accepted by PlanBeBackend (`@Length` / column sizes, PlanBeBackend#115).
 * Forms use them for the input's `maxLength`, the validation rule and the character counter.
 * Comments and reports keep theirs next to their types (`COMMENT_MAX_LENGTH`, `REPORT_REASON_MAX_LENGTH`).
 */
export const TEXT_LIMITS = {
    user: { username: 255, email: 255, displayName: 50, bio: 500, city: 100, avatarUrl: 2048 },
    group: { name: 255, description: 500, avatarUrl: 512 },
    meetup: { title: 255, description: 2000 },
    location: { name: 255, address: 255, city: 255 },
    interest: { name: 50 },
    chatMessage: 500,
    review: 500,
} as const;

/**
 * react-hook-form `maxLength` rule. The input's `maxLength` attribute only stops typing and pasting;
 * this also covers values set by code (e.g. an address filled in from the user's location).
 */
export function maxLengthRule(limit: number): { value: number; message: string } {
    return { value: limit, message: `No puede superar los ${limit} caracteres.` };
}
