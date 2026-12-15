import { useCallback, useEffect, useState } from "react";
import { Bell, BellRing, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Announcement = Database["public"]["Tables"]["announcements"]["Row"];
const LAST_SEEN_KEY = "vaija-announcements-last-seen";

const AnnouncementBell = () => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [lastSeen, setLastSeen] = useState(() => localStorage.getItem(LAST_SEEN_KEY) ?? "");
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification === "undefined" ? "denied" : Notification.permission,
  );
  const unreadCount = announcements.filter(item => item.created_at > lastSeen).length;

  const loadAnnouncements = useCallback(async () => {
    const { data, error } = await supabase
      .from("announcements")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Could not load announcements:", error);
      return;
    }

    setAnnouncements(data ?? []);
  }, []);

  useEffect(() => {
    void loadAnnouncements();

    const channel = supabase
      .channel("public-announcements")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "announcements" }, payload => {
        const announcement = payload.new as Announcement;
        if (!announcement.is_active || (announcement.expires_at && new Date(announcement.expires_at) <= new Date())) return;

        setAnnouncements(current => [announcement, ...current.filter(item => item.id !== announcement.id)].slice(0, 20));
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          if ("serviceWorker" in navigator) {
            void navigator.serviceWorker.ready
              .then(registration => registration.showNotification(announcement.title, {
                body: announcement.message,
                icon: "/favicon.png",
              }))
              .catch(error => {
                console.error("Could not display announcement notification:", error);
              });
          }
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "announcements" }, () => {
        void loadAnnouncements();
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "announcements" }, () => {
        void loadAnnouncements();
      })
      .subscribe();

    const refresh = window.setInterval(() => void loadAnnouncements(), 60_000);
    return () => {
      window.clearInterval(refresh);
      void supabase.removeChannel(channel);
    };
  }, [loadAnnouncements]);

  const markAsSeen = () => {
    const latestCreatedAt = announcements[0]?.created_at;
    if (!latestCreatedAt) return;
    localStorage.setItem(LAST_SEEN_KEY, latestCreatedAt);
    setLastSeen(latestCreatedAt);
  };

  const enableBrowserNotifications = async () => {
    if (typeof Notification === "undefined") return;
    const nextPermission = await Notification.requestPermission();
    setPermission(nextPermission);
  };

  return (
    <Popover onOpenChange={open => { if (open) markAsSeen(); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Abrir notificações">
          {unreadCount > 0 ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b p-4">
          <div>
            <p className="font-semibold">Avisos Vai Já</p>
            <p className="text-xs text-muted-foreground">Novidades para todos</p>
          </div>
          {typeof Notification !== "undefined" && permission === "default" && (
            <Button size="sm" variant="outline" onClick={enableBrowserNotifications}>
              Ativar alertas
            </Button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {announcements.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              <Bell className="mx-auto mb-2 h-6 w-6 opacity-40" />
              Nenhum aviso no momento.
            </div>
          ) : announcements.map(announcement => (
            <article key={announcement.id} className="border-b p-4 last:border-0">
              <div className="mb-1 flex items-center gap-2">
                <Megaphone className="h-4 w-4 shrink-0 text-primary" />
                <h3 className="font-semibold">{announcement.title}</h3>
                {announcement.created_at > lastSeen && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-primary" aria-label="Não lido" />
                )}
              </div>
              <p className="whitespace-pre-wrap pl-6 text-sm text-muted-foreground">{announcement.message}</p>
              <time className="mt-2 block pl-6 text-xs text-muted-foreground">
                {new Date(announcement.created_at).toLocaleString("pt-BR")}
              </time>
            </article>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default AnnouncementBell;
