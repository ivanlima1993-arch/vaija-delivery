import { createContext, useContext } from "react";
import type { Database } from "@/integrations/supabase/types";

export type SiteConfig = Database["public"]["Tables"]["public_site_config"]["Row"];

export const DEFAULT_CONFIG: SiteConfig = {
  id: 1,
  background_color: "#ff6600",
  border_color: "#e6e6e6",
  ticker_messages: ["Bem-vindo ao Vai Já!", "Novidades e ofertas todos os dias"],
  updated_at: "",
};

export const SiteConfigContext = createContext<SiteConfig>(DEFAULT_CONFIG);

export const useSiteConfig = () => useContext(SiteConfigContext);
