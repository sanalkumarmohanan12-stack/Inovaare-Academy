import { avatarSrc, initialsOf } from "@/lib/avatar";

/** A round picture of the user, or their initials on a blue circle. */
export function Avatar({
  name,
  image,
  className = "size-8 text-sm",
}: {
  name: string;
  image: string | null | undefined;
  className?: string;
}) {
  const src = avatarSrc(image);
  return src ? (
    // The media route needs the user's cookies, which Next's image optimizer doesn't send.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={`${className} shrink-0 rounded-full object-cover`} />
  ) : (
    <span
      aria-hidden="true"
      className={`${className} grid shrink-0 place-items-center rounded-full bg-brand font-bold text-white`}
    >
      {initialsOf(name)}
    </span>
  );
}
