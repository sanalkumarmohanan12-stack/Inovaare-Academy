import { NextResponse } from "next/server";
import { openDelivery } from "@/lib/notifications";
import { getUser } from "@/lib/session";

/**
 * A personal link from a notification's email or the bell: it records that the person opened it, and takes them to
 * the training. Someone signed out goes through sign-in first, which then takes them on to the training. The link
 * never signs anyone in by itself.
 */
export async function GET(request: Request, { params }: RouteContext<"/go/[token]">) {
  const { token } = await params;
  const opened = /^[\w-]{20,64}$/.test(token) ? await openDelivery(token) : null;
  const training = opened ? `/products/${opened.slug}` : "/welcome";
  const to = (await getUser()) ? training : `/sign-in?next=${encodeURIComponent(training)}`;
  return NextResponse.redirect(new URL(to, request.url));
}
