<<<<<<< HEAD

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    console.error("Supabase configuration check:", {
      urlExists: Boolean(url),
      keyExists: Boolean(key),
    });

    throw new Error(
      "Supabase configuration missing. Check .env.local in the project root."
    );
  }

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Cookie updates are handled by middleware.
        }
      },
    },
  });
}
=======
import {
    createServerClient,
    type CookieOptions,
} from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
    const cookieStore = await cookies();

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

    if (!url || !key) {
        console.error("Supabase configuration check:", {
            urlExists: Boolean(url),
            keyExists: Boolean(key),
        });

        throw new Error(
            "Supabase configuration missing. Check .env.local in the project root."
        );
    }

    return createServerClient(url, key, {
        cookies: {
            getAll() {
                return cookieStore.getAll();
            },

            setAll(
                cookiesToSet: {
                    name: string;
                    value: string;
                    options: CookieOptions;
                }[]
            ) {
                try {
                    cookiesToSet.forEach(({ name, value, options }) => {
                        cookieStore.set(name, value, options);
                    });
                } catch {
                    // Cookie updates are handled by middleware.
                }
            },
        },
    });
}
>>>>>>> d328ae022601ce40b31a090d1ad3ceff9f517666
