import { useLocation, useNavigate } from "react-router-dom";
import { Heart, Home, MapPin, Package, Wallet } from "lucide-react";
import CitySelector from "@/components/address/CitySelector";
import { useFavorites } from "@/contexts/FavoritesContext";
import { useAuth } from "@/hooks/useAuth";

const formatRegisteredAddress = (value: unknown): string => {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  const address = value as Record<string, unknown>;
  if (typeof address.formatted === "string" && address.formatted.trim()) {
    return address.formatted.trim();
  }

  const street = [address.street, address.number]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .map((part) => part.trim())
    .join(", ");
  const city = [address.city, address.state]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .map((part) => part.trim())
    .join(" - ");

  return [street, address.complement, address.neighborhood, city]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .map((part) => part.trim())
    .join(", ");
};

const hiddenRoutePrefixes = [
  "/admin",
  "/estabelecimento",
  "/entregador",
  "/franqueado",
  "/corretor",
  "/auth",
  "/imoveis",
  "/seja-franqueado",
  "/parceiros",
  "/instalar",
];

const BottomNavigation = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { favoriteIds } = useFavorites();
  const { user } = useAuth();
  const registeredAddress = formatRegisteredAddress(user?.user_metadata?.delivery_address);

  if (hiddenRoutePrefixes.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const items = [
    { label: "Início", path: "/", icon: Home },
    { label: "Favoritos", path: "/favoritos", icon: Heart },
    { label: "Carteira", path: "/carteira", icon: Wallet },
    { label: "Pedidos", path: "/pedidos", icon: Package },
  ];

  const isActive = (path: string) => {
    if (path === "/") return pathname === "/";
    if (path === "/pedidos") return pathname === "/pedidos" || pathname.startsWith("/pedido/");
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const itemClass = (active: boolean) =>
    `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors ${
      active ? "text-primary" : "text-muted-foreground"
    }`;

  return (
    <>
      <div className="h-[calc(4.5rem+env(safe-area-inset-bottom))] md:hidden" aria-hidden="true" />
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.08)] md:hidden"
      >
        <div className="mx-auto flex h-[4.5rem] max-w-lg items-stretch px-2">
          <button
            type="button"
            onClick={() => navigate("/")}
            aria-current={isActive("/") ? "page" : undefined}
            className={itemClass(isActive("/"))}
          >
            <Home className="h-5 w-5" />
            <span>Início</span>
          </button>

          <div className={itemClass(false)}>
            <CitySelector
              addressLabel={registeredAddress}
              trigger={
                <button
                  type="button"
                  aria-label={registeredAddress ? `Endereço cadastrado: ${registeredAddress}` : "Selecionar cidade"}
                  title={registeredAddress || "Selecionar cidade"}
                  className="flex max-w-full flex-col items-center justify-center gap-1 text-inherit"
                >
                  <MapPin className="h-5 w-5" />
                  <span className="line-clamp-2 max-w-[76px] text-center text-[9px] leading-tight">
                    {registeredAddress || "Endereço"}
                  </span>
                </button>
              }
            />
          </div>

          <button
            type="button"
            onClick={() => navigate("/favoritos")}
            aria-current={isActive("/favoritos") ? "page" : undefined}
            className={itemClass(isActive("/favoritos"))}
          >
            <span className="relative">
              <Heart className="h-5 w-5" />
              {favoriteIds.length > 0 && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                  {favoriteIds.length}
                </span>
              )}
            </span>
            <span>Favoritos</span>
          </button>

          {items.slice(2).map(({ label, path, icon: Icon }) => (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path)}
              aria-current={isActive(path) ? "page" : undefined}
              className={itemClass(isActive(path))}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
};

export default BottomNavigation;
