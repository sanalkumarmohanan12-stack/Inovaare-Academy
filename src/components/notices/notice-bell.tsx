import { myNotices, teamNotices } from "@/lib/notifications";
import { leadsTeam } from "@/lib/teams";
import { BellMenu } from "./bell-menu";

/**
 * The bell at the top of the page: notifications from the Elevate team about trainings. A manager also sees the ones
 * sent to their team.
 */
export async function NoticeBell({ userId }: { userId: string }) {
  const [mine, team] = await Promise.all([
    myNotices(userId),
    leadsTeam(userId).then((yes) => (yes ? teamNotices(userId) : null)),
  ]);
  return <BellMenu unread={mine.unread} items={mine.items} team={team} />;
}
