/** What someone may do in Elevate. Kept apart from the session so that client code and scripts can use it. */

/** The Elevate department: the Elevate team, whose members can be given admin access. */
export const ELEVATE_DEPARTMENT = "dept_elevate";

/** Runs the admin page: an admin or the super admin. */
export const isAdmin = (role: string | null | undefined) =>
  role === "ADMIN" || role === "SUPER_ADMIN";

/** Gives and takes away admin access. */
export const isSuperAdmin = (role: string | null | undefined) => role === "SUPER_ADMIN";
