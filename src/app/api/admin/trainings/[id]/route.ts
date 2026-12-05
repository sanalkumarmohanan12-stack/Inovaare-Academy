import { requireAdmin } from "@/lib/session";
import { getState } from "@/lib/studio/state";
import { getTraining } from "@/lib/studio/training";

/** The admin page asks for this every few seconds while something is being made. `?version` is the one it has. */
export async function GET(request: Request, { params }: RouteContext<"/api/admin/trainings/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const training = await getTraining({ id });
  if (!training) return new Response(null, { status: 404 });
  const state = await getState(training);
  const known = Number(new URL(request.url).searchParams.get("version"));
  if (state.version !== known) state.draft = training.draft;
  return Response.json(state);
}
