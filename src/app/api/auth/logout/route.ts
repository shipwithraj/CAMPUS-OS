import { COOKIE_NAME } from "@/lib/auth";
import { handler, ok } from "@/lib/http";

export const POST = handler(async () => {
  const res = ok(null, "Signed out");
  res.cookies.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
});
