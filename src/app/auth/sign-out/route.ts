import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function signOut(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const reason = request.nextUrl.searchParams.get("error");
  const to = new URL(reason === "domain" ? "/sign-in?error=domain" : "/sign-in", request.nextUrl.origin);
  return NextResponse.redirect(to, { status: 303 });
}

export const POST = signOut;
// GET is used only by the app layout to drop a session that has no campus profile.
export const GET = signOut;
