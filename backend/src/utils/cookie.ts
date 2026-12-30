import { CookieOptions } from "express";
import { env } from "../config/env";

const isProd = env.NODE_ENV === "production";

export const refreshCookieOptions: CookieOptions = {
    httpOnly: true,
    secure: isProd,
    domain: isProd? ".gembirapancing.com" : undefined,
    sameSite: isProd ? "none" : "lax",
    path: "/api/auth",
    maxAge: 1 * 24 * 60 * 60 * 1000,
};