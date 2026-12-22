import { NextResponse } from "next/server";
import { PROMPT_COOKIE, SITE } from "@/lib/google";

export async function POST() {
  const res = NextResponse.redirect(`${SITE}/`, 303);
  res.cookies.delete(PROMPT_COOKIE);
  return res;
}
