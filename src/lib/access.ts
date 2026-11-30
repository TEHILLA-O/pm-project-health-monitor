import { cookies } from "next/headers";
import { authConfigured, readSessionToken, SESSION_COOKIE } from "./auth";
import { storageMode } from "./store";

export interface PageAccess {
  signedIn: boolean;
  authOn: boolean;
  canWrite: boolean;
  persistence: "memory" | "postgres";
  lockMessage: string | null;
  banner: string | null;
}

export async function pageAccess(): Promise<PageAccess> {
  const jar = await cookies();
  const session = await readSessionToken(jar.get(SESSION_COOKIE)?.value);
  const authOn = authConfigured();
  const signedIn = Boolean(session);
  const canWrite = signedIn;
  const lockMessage = canWrite ? null : authOn ? "Sign in to run a review or approve a draft." : "This demo is read only.";
  const banner = signedIn
    ? null
    : authOn
      ? "Sign in to run a review or approve a draft."
      : "This demo is read only. You can browse scores, reports, and the assistant. Reviews and draft approval stay off until an admin password is set.";
  return {
    signedIn,
    authOn,
    canWrite,
    persistence: storageMode(),
    lockMessage,
    banner,
  };
}
