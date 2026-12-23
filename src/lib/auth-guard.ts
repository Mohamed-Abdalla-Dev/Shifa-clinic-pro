import { headers } from "next/headers";
import { auth, type AuthSession } from "@/lib/auth";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function getServerSession(): Promise<AuthSession | null> {
  return auth.api.getSession({
    headers: await headers(),
  });
}

/**
 * Ensures the caller is signed in as an authorized clinic staff member (`admin` or `staff`).
 */
export async function requireClinicStaff(): Promise<AuthSession> {
  const session = await getServerSession();

  if (!session) {
    throw new AuthError("Authentication required", 401);
  }

  const role = session.user.role;
  if (role !== "admin" && role !== "staff") {
    throw new AuthError("Clinic staff permissions required", 403);
  }

  return session;
}

/**
 * Strictly requires Clinic Director (`admin`) role for sensitive operations.
 */
export async function requireClinicAdmin(): Promise<AuthSession> {
  const session = await requireClinicStaff();
  if (session.user.role !== "admin") {
    throw new AuthError("Clinic administrator access required", 403);
  }
  return session;
}
