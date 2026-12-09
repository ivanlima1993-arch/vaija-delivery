import { supabase } from "@/integrations/supabase/client";

type LoginIdentifier = {
  type: "email" | "phone";
  value: string;
  password: string;
};

export const signInWithIdentifier = async ({
  type,
  value,
  password,
}: LoginIdentifier) => {
  let email = value.trim();

  if (type === "phone") {
    const { data, error } = await supabase.functions.invoke("phone-login", {
      body: { phone: value, password },
    });

    if (error) throw error;
    if (data?.error) throw new Error(data.error);

    return supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });
  }

  return supabase.auth.signInWithPassword({
    email,
    password,
  });
};
