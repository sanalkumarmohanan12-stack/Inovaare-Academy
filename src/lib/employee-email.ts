/**
 * The email domains of Inovaare's own people: only they can make an employee account with the sign-up form.
 * EMPLOYEE_EMAIL_DOMAINS lists them, separated by commas; without it, inovaare.com.
 */
export const EMPLOYEE_DOMAINS = (process.env.EMPLOYEE_EMAIL_DOMAINS || "inovaare.com")
  .split(",")
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);

/** Whether this is an address of Inovaare's own people. */
export const isEmployeeEmail = (email: string) =>
  EMPLOYEE_DOMAINS.includes(email.trim().toLowerCase().split("@").at(-1) ?? "");
