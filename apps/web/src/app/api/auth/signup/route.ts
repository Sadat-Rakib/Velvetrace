import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { createToken, hashPassword, publicUser, SESSION_COOKIE } from "@/server/auth";
import { ApiError, errorResponse, readJson } from "@/server/errors";
import { clientIp } from "@/server/ingestion";
import { checkSignupRate, isFirstRun, normaliseUsername, signupEnabled, signupProblem } from "@/server/signup";

const RESERVED = new Set(["admin", "root", "demo", "pulse", "velvetrace", "system", "support", "api"]);

export async function POST(req: Request) {
  try {
    if (process.env.DISABLE_LOGIN || (!signupEnabled() && !(await isFirstRun()))) {
      throw new ApiError(403, "forbidden", "Sign-up is closed on this server");
    }
    const body = z.object({
      username: z.string(), password: z.string(), displayName: z.string().max(80).optional(),
    }).parse(await readJson(req));
    const username = normaliseUsername(body.username);
    const problem = signupProblem(username, body.password);
    if (problem) throw new ApiError(400, "bad-request", problem);
    if (RESERVED.has(username) && username !== "admin") throw new ApiError(409, "conflict", "That username is taken");
    if (!checkSignupRate(clientIp(req) || "unknown")) {
      throw new ApiError(429, "rate-limited", "Too many new accounts from this address. Try again later.");
    }
    // The count and the insert share one serializable transaction, so
    // two people racing on a fresh install cannot both become admin.
    const user = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { username } });
      if (existing) throw new ApiError(409, "conflict", "That username is taken");
      const first = (await tx.user.count({ where: { deletedAt: null } })) === 0;
      if (!first && (!signupEnabled() || username === "admin")) {
        throw new ApiError(username === "admin" ? 409 : 403,
          username === "admin" ? "conflict" : "forbidden",
          username === "admin" ? "That username is taken" : "Sign-up is closed on this server");
      }
      return tx.user.create({
        data: {
          username,
          passwordHash: hashPassword(body.password),
          role: first ? "admin" : "user",
          displayName: body.displayName?.trim() || null,
        },
      });
    }, { isolationLevel: "Serializable" });
    const token = await createToken(user);
    const res = NextResponse.json({ token, user: { ...publicUser(user), twoFactorSetupRequired: false } }, { status: 201 });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 86400,
    });
    return res;
  } catch (error) {
    if (error instanceof z.ZodError) return errorResponse(new ApiError(400, "bad-request", "Username and password are required"));
    if ((error as { code?: string })?.code === "P2002") return errorResponse(new ApiError(409, "conflict", "That username is taken"));
    return errorResponse(error);
  }
}
