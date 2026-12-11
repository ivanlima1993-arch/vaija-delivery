import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_CONFIG, SiteConfigContext, type SiteConfig } from "@/contexts/siteConfig";

const toHsl = (hex: string) => {
  const value = hex.replace("#", "");
  const red = parseInt(value.slice(0, 2), 16) / 255;
  const green = parseInt(value.slice(2, 4), 16) / 255;
  const blue = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
  }

  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  return `${hue} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%`;
};

const getForeground = (hex: string) => {
  const channels = hex.slice(1).match(/.{2}/g)?.map(channel => parseInt(channel, 16) / 255);
  if (!channels || channels.length !== 3) return "0 0% 100%";

  const luminance = channels
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);

  return luminance > 0.179 ? "0 0% 8%" : "0 0% 100%";
};

const isValidHex = (value: string) => /^#[0-9a-fA-F]{6}$/.test(value);

export const SiteConfigProvider = ({ children }: { children: ReactNode }) => {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  useEffect(() => {
    let active = true;
    const applyConfig = (next: SiteConfig) => {
      if (!isValidHex(next.background_color) || !isValidHex(next.border_color)) return;
      setConfig(next);
    };

    const loadConfig = async () => {
      const { data, error } = await supabase
        .from("public_site_config")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (error) {
        console.error("Could not load public site appearance:", error);
        return;
      }
      if (active && data) applyConfig(data);
    };

    void loadConfig();

    const channel = supabase
      .channel("public-site-appearance")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "public_site_config" },
        payload => {
          if (active && payload.new && "background_color" in payload.new) {
            applyConfig(payload.new as SiteConfig);
          }
        },
      )
      .subscribe();

    const refresh = window.setInterval(() => void loadConfig(), 60_000);
    return () => {
      active = false;
      window.clearInterval(refresh);
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--background", toHsl(config.background_color));
    root.style.setProperty("--foreground", getForeground(config.background_color));
    root.style.setProperty("--border", toHsl(config.border_color));
    root.style.setProperty("--input", toHsl(config.border_color));
  }, [config]);

  return (
    <SiteConfigContext.Provider value={config}>
      {children}
    </SiteConfigContext.Provider>
  );
};
