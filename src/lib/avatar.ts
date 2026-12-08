// Profile pictures. One uploaded here is in the media folder; one from company sign-in is a web address.

const MEDIA = /^[0-9a-f]{32}\.webp$/;

/** Where to show a user's picture from, or null to show their initials. */
export function avatarSrc(image: string | null | undefined) {
  if (!image) return null;
  if (MEDIA.test(image)) return `/api/media/${image}`;
  return /^https:\/\/[^\s"'<>]+$/.test(image) ? image : null;
}

/** "Sanal Mohanan" → "SM". */
export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("") || "?";
