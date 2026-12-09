import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const jsonResponse = (body: object, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      throw new Error("Supabase environment variables are not configured.");
    }

    const { phone, password } = await req.json();
    if (typeof phone !== "string" || typeof password !== "string" || !password) {
      return jsonResponse({ error: "Telefone ou senha inválidos." }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: email, error: lookupError } = await adminClient.rpc(
      "resolve_login_email",
      { p_identifier: phone },
    );

    if (lookupError) throw lookupError;
    if (!email) {
      return jsonResponse({ error: "Telefone ou senha inválidos." }, 401);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session) {
      return jsonResponse({ error: "Telefone ou senha inválidos." }, 401);
    }

    return jsonResponse({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    }, 200);
  } catch (error) {
    console.error("Phone login failed:", error);
    return jsonResponse({ error: "Não foi possível fazer login. Tente novamente." }, 500);
  }
});
