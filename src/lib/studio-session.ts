import "server-only";
import { cookies } from "next/headers";
import { UserError } from "./data";
import { STUDIO_COOKIE, isStudioToken } from "./studio-auth";

/** Throws unless the request carries a valid studio cookie. Use in team-only server actions. */
export async function requireStudio(): Promise<void> {
  const value = (await cookies()).get(STUDIO_COOKIE)?.value;
  if (!(await isStudioToken(value))) throw new UserError("Your session has expired. Reload the page and sign in again.");
}
