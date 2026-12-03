import Image from "next/image";
import Link from "next/link";
import { PRODUCT } from "@/lib/brand";

export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 sm:gap-3">
      <Image
        src={onDark ? "/inovaare-on-dark.svg" : "/inovaare.svg"}
        alt="Inovaare"
        width={155}
        height={18}
        unoptimized
        loading="eager"
        className="h-auto w-30 sm:w-39"
      />
      <span className="border-l border-current/30 pl-2.5 text-lg leading-6 font-semibold sm:pl-3">
        {PRODUCT}
      </span>
    </Link>
  );
}
