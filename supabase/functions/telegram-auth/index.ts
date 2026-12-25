import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const encoder = new TextEncoder();

async function hmacSha256(key: ArrayBuffer | Uint8Array, message: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

interface VerifiedTgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  language_code?: string;
}

async function verifyMiniAppInitData(initData: string, botToken: string): Promise<VerifiedTgUser> {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash") || "";
  if (!hash) throw new Error("Missing hash in initData");

  const authDate = Number(params.get("auth_date") || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || Math.abs(nowSec - authDate) > 86400) {
    throw new Error("Telegram auth_date expired");
  }

  const pairs: string[] = [];
  params.forEach((v, k) => {
    if (k !== "hash") pairs.push(`${k}=${v}`);
  });
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = await hmacSha256(encoder.encode("WebAppData"), botToken);
  const computed = toHex(await hmacSha256(secretKey, dataCheckString));
  if (!timingSafeEqual(computed, hash.toLowerCase())) {
    throw new Error("Invalid Telegram Mini App signature");
  }

  const userJson = params.get("user");
  if (!userJson) throw new Error("Missing user in initData");
  return JSON.parse(userJson) as VerifiedTgUser;
}

async function verifyLoginWidget(widgetData: Record<string, unknown>, botToken: string): Promise<VerifiedTgUser> {
  const hash = String(widgetData.hash || "");
  if (!hash) throw new Error("Missing hash in widget data");

  const authDate = Number(widgetData.auth_date || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || Math.abs(nowSec - authDate) > 86400) {
    throw new Error("Telegram auth_date expired");
  }

  const pairs: string[] = [];
  for (const [k, v] of Object.entries(widgetData)) {
    if (k !== "hash" && v !== undefined && v !== null && v !== "") {
      pairs.push(`${k}=${String(v)}`);
    }
  }
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = await crypto.subtle.digest("SHA-256", encoder.encode(botToken));
  const computed = toHex(await hmacSha256(secretKey, dataCheckString));
  if (!timingSafeEqual(computed, hash.toLowerCase())) {
    throw new Error("Invalid Telegram Login Widget signature");
  }

  return {
    id: Number(widgetData.id),
    first_name: String(widgetData.first_name || ""),
    last_name: String(widgetData.last_name || ""),
    username: String(widgetData.username || ""),
    photo_url: String(widgetData.photo_url || ""),
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!botToken || !supabaseUrl || !serviceRoleKey) {
      throw new Error("Missing required Supabase secrets");
    }

    const body = await req.json();
    let tgUser: VerifiedTgUser;

    if (body && typeof body.initData === "string" && body.initData.length > 0) {
      tgUser = await verifyMiniAppInitData(body.initData, botToken);
    } else if (body && body.widgetData && typeof body.widgetData === "object") {
      tgUser = await verifyLoginWidget(body.widgetData, botToken);
    } else {
      throw new Error("Expected initData or widgetData");
    }

    if (!tgUser.id) throw new Error("Invalid Telegram user id");

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Deterministic synthetic email for Telegram-only accounts (real email stays nullable in profiles)
    const email = `tg_${tgUser.id}@telegram.mypet.uz`;
    const derivedPasswordBuf = await hmacSha256(encoder.encode(serviceRoleKey), `tg_auth:${tgUser.id}`);
    const password = toHex(derivedPasswordBuf).slice(0, 40);

    // Ensure Auth user exists
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("telegram_id", tgUser.id)
      .maybeSingle();

    let userId: string;
    if (existingProfile && existingProfile.id) {
      userId = existingProfile.id;
    } else {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          telegram_id: tgUser.id,
          first_name: tgUser.first_name || "",
          last_name: tgUser.last_name || "",
          username: tgUser.username || "",
          photo_url: tgUser.photo_url || "",
        },
      });
      if (createErr && !createErr.message.toLowerCase().includes("already")) {
        throw createErr;
      }
      if (created && created.user) {
        userId = created.user.id;
      } else {
        const { data: signInFallback, error: sfErr } = await admin.auth.signInWithPassword({ email, password });
        if (sfErr || !signInFallback.user) throw sfErr || new Error("Unable to locate user");
        userId = signInFallback.user.id;
      }
    }

    // Upsert profile row
    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .upsert(
        {
          id: userId,
          telegram_id: tgUser.id,
          first_name: tgUser.first_name || "",
          last_name: tgUser.last_name || "",
          username: tgUser.username || "",
          photo_url: tgUser.photo_url || "",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();
    if (profErr) throw profErr;

    // Sign in and return real session tokens to the client
    const { data: sessionData, error: sessionErr } = await admin.auth.signInWithPassword({
      email,
      password,
    });
    if (sessionErr || !sessionData.session) {
      throw sessionErr || new Error("Failed to create session");
    }

    return new Response(
      JSON.stringify({
        session: sessionData.session,
        user: sessionData.user,
        profile,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Authentication failed" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
