import { prisma } from "./db";

// Self sign-up. Off unless SIGNUP_ENABLED is set, so a private install
// stays invite-only. A hosted install turns it on for the public.
// A fresh install with no accounts at all always lets one person sign
// up, and that first account becomes the admin.

export function signupEnabled() {
  const value = (process.env.SIGNUP_ENABLED || "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

export const USERNAME_RULE = /^[a-z0-9][a-z0-9._-]{2,31}$/;

export function normaliseUsername(raw: string) {
  return raw.trim().toLowerCase();
}

// Returns a message for the first problem found, or null when the
// pair is acceptable.
export function signupProblem(username: string, password: string): string | null {
  if (!USERNAME_RULE.test(username)) {
    return "Use 3 to 32 letters, numbers, dots, dashes or underscores, starting with a letter or number";
  }
  if (password.length < 10) return "Use a password of at least 10 characters";
  if (password.length > 200) return "That password is too long";
  if (password.toLowerCase() === username) return "Pick a password that is not your username";
  return null;
}

const attempts = new Map<string, { count: number; resetAt: number }>();

// Five new accounts per address per hour.
export function checkSignupRate(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 5;
}

// True while the install has no accounts, so the first visitor can
// create the admin account.
export async function isFirstRun() {
  return (await prisma.user.count({ where: { deletedAt: null } })) === 0;
}
