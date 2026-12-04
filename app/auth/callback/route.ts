import { NextRequest, NextResponse } from "next/server";
import { database } from "../../../lib/supabase";
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const lang = request.nextUrl.searchParams.get("lang") === "en" ? "en" : "vi";
  if (code) {
    const db = await database();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL("/workspace?lang=" + lang, request.url),
      );
  }
  return NextResponse.redirect(
    new URL("/auth?status=error&lang=" + lang, request.url),
  );
}
