import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, isAdminRequest, SESSION_COOKIE, sessionCookieOptions, verifyAdminPassword } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: isAdminRequest(request) }, {
    status: isAdminRequest(request) ? 200 : 401,
    headers: { "Cache-Control": "no-store" }
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const password = typeof body.password === "string" ? body.password : "";
    if (!password || password.length > 256 || !verifyAdminPassword(password)) {
      return NextResponse.json({ error: "Incorrect admin password." }, { status: 401 });
    }
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(SESSION_COOKIE, createSessionToken(), sessionCookieOptions());
    return response;
  } catch (error) {
    const message = error instanceof Error && error.message.includes("not configured")
      ? error.message : "Unable to sign in. Check the server configuration.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}