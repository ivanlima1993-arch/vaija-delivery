import { useLocation, useNavigate } from "react-router-dom";
import { Heart, Home, MapPin, Package, Wallet } from "lucide-react";
import CitySelector from "@/components/address/CitySelector";
import { useFavorites } from "@/contexts/FavoritesContext";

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

  if (hiddenRoutePrefixes.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  const items = [
    { label: "Início", path: "/", icon: Home },
    { label: "Favoritos", path: "/favoritos", icon: Heart },
    { label: "Carteira", path: "/carteira", icon: Wallet },
    { label: "Pedidos", path: "/perfil", icon: Package },
  ];

  const isActive = (path: string) => {
    if (path === "/") return pathname === "/";
    if (path === "/perfil") return pathname === "/perfil" || pathname.startsWith("/pedido/");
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
              trigger={
                <button
                  type="button"
                  aria-label="Selecionar cidade"
                  className="flex flex-col items-center justify-center gap-1 text-inherit"
                >
                  <MapPin className="h-5 w-5" />
                  <span>Endereço</span>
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
