import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/env/public";

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (
  pathname === "/api/cron/announcement-push" ||
  pathname === "/manifest.webmanifest"
) {
  return NextResponse.next();
}

  let supabaseResponse = NextResponse.next({
    request,
  });
  const { supabaseUrl, supabasePublishableKey } =
    getPublicSupabaseEnv();

  const supabase = createServerClient(
    supabaseUrl,
    supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const { data, error } = await supabase.auth.getClaims();

const claims = data?.claims ?? null;

if (error) {
  console.error("[Supabase Auth getClaims hatası]", {
    message: error.message,
    status: error.status,
  });
}

  const isLoginPage = pathname === "/giris" || pathname.startsWith("/giris/");

  if (!claims && !isLoginPage) {
    const loginUrl = request.nextUrl.clone();

    loginUrl.pathname = "/giris";
    loginUrl.searchParams.set(
      "next",
      `${request.nextUrl.pathname}${request.nextUrl.search}`
    );

    return NextResponse.redirect(loginUrl);
  }

  if (claims && isLoginPage) {
    const appUrl = request.nextUrl.clone();

    appUrl.pathname = "/";
    appUrl.search = "";

    return NextResponse.redirect(appUrl);
  }

  return supabaseResponse;
}