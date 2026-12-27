import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingBag,
  User,
  Menu,
  X,
  Search,
  LogOut,
  Wallet,
  Headset,
  FileText,
  ShieldCheck,
  CircleHelp,
  Store,
  Gift,
  Tag,
  Lightbulb,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "@/contexts/CartContext";
import CitySelector from "@/components/address/CitySelector";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import logo from "@/assets/logo.png";
import { useSiteConfig } from "@/contexts/siteConfig";
import AnnouncementBell from "@/components/layout/AnnouncementBell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Profile {
  full_name: string;
  avatar_url: string | null;
}

const publicMenuLinks = [
  { label: "Termos de Uso", path: "/termos-de-uso", icon: FileText },
  { label: "Política de Privacidade", path: "/politica-de-privacidade", icon: ShieldCheck },
  { label: "Ajuda", path: "/ajuda", icon: Headset },
  { label: "Cashback e Perguntas", path: "/ajuda", icon: CircleHelp },
  { label: "Seja Parceiro", path: "/parceiros", icon: Store },
  { label: "Cartão Vai Já Fidelidade", path: "/ajuda", icon: Gift },
  { label: "Cupom de Desconto", path: "/cart", icon: Tag },
  { label: "Venda ou Aluguel de Imóveis", path: "/imoveis", icon: Building2 },
];

const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const { items } = useCart();
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { ticker_messages: tickerMessages } = useSiteConfig();
  const [tickerIndex, setTickerIndex] = useState(0);

  useEffect(() => {
    if (tickerMessages.length < 2) {
      setTickerIndex(0);
      return;
    }

    const timer = window.setInterval(() => {
      setTickerIndex(index => (index + 1) % tickerMessages.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [tickerMessages]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) {
        setProfile(null);
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("user_id", user.id)
        .single();

      if (data) {
        setProfile(data);
      }
    };

    fetchProfile();
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const getInitials = (name: string | null) => {
    if (!name) return "U";
    return name
      .split(" ")
      .filter(n => n.length > 0)
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/buscar?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery("");
      setMobileMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-background/20 backdrop-blur-2xl border-b border-white/10">
      <div className="container">
        <div className="flex items-center justify-between h-18 md:h-20">
          {/* Logo */}
          <div className="flex min-w-0 flex-1 items-center">
            <Link to="/" className="flex shrink-0 items-center group">
              <motion.img
                whileHover={{ scale: 1.05 }}
                src={logo}
                alt="Vai Já Delivery"
                className="h-12 md:h-16 w-auto object-contain transition-transform"
              />
            </Link>
            {tickerMessages.length > 0 && (
              <div className="ml-2 min-w-0 max-w-[130px] overflow-hidden border-l border-border pl-2 sm:ml-3 sm:max-w-[190px] sm:pl-3 md:max-w-[220px]" aria-live="polite">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={`${tickerIndex}-${tickerMessages[tickerIndex]}`}
                    initial={{ opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 14 }}
                    transition={{ duration: 0.35 }}
                    className="block truncate text-[10px] font-semibold leading-tight sm:text-xs"
                  >
                    {tickerMessages[tickerIndex]}
                  </motion.span>
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Location Picker */}
          <div className="hidden md:flex flex-1 max-w-[240px] px-6">
            <CitySelector />
          </div>

          {/* Search - Desktop Refined */}
          <form onSubmit={handleSearch} className="hidden lg:flex flex-1 max-w-xl mx-4">
            <div className="relative w-full group">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                <Search className="w-4 h-4 text-primary" />
                <div className="w-[1px] h-4 bg-border" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Busque por restaurantes ou pratos..."
                className="w-full h-12 pl-12 pr-4 rounded-[18px] bg-muted/50 border-transparent text-sm font-medium focus:bg-white focus:ring-4 focus:ring-primary/10 transition-all border border-transparent focus:border-primary/20"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden group-focus-within:block">
                <kbd className="px-2 py-1 text-[10px] bg-muted rounded border border-border text-muted-foreground font-sans">ESC</kbd>
              </div>
            </div>
          </form>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <AnnouncementBell />
            <Link to="/cart" className="relative">
              <Button variant="ghost" size="icon" className="relative">
                <ShoppingBag className="w-5 h-5" />
                {itemCount > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 w-5 h-5 gradient-primary rounded-full text-[10px] font-bold text-primary-foreground flex items-center justify-center"
                  >
                    {itemCount}
                  </motion.span>
                )}
              </Button>
            </Link>

            <Link to="/perfil">
              <Button variant="ghost" size="icon" className="hidden sm:flex">
                <User className="w-5 h-5" />
              </Button>
            </Link>

            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>

            {user && profile ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="hidden sm:flex items-center gap-2 px-2">
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={profile.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                        {getInitials(profile.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium max-w-[100px] truncate">
                      {profile.full_name ? profile.full_name.split(" ")[0] : "Usuário"}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem asChild>
                    <Link to="/perfil" className="cursor-pointer">
                      <User className="w-4 h-4 mr-2" />
                      Meu Perfil
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/carteira" className="cursor-pointer">
                      <Wallet className="w-4 h-4 mr-2" />
                      Minha Carteira
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/ajuda" className="cursor-pointer">
                      <Headset className="w-4 h-4 mr-2" />
                      Central de Ajuda
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer text-destructive">
                    <LogOut className="w-4 h-4 mr-2" />
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link to="/auth">
                <Button variant="hero" size="sm" className="hidden sm:flex">
                  Entrar
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Additional navigation */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain py-4 space-y-3 md:max-h-[calc(100dvh-5rem)]">
                <nav aria-label="Mais opções" className="space-y-2">
                  <p className="px-1 text-xs font-semibold uppercase tracking-wide text-[#6f5739]">
                    Mais opções
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {publicMenuLinks.map(({ label, path, icon: Icon }) => (
                      <Link
                        key={label}
                        to={path}
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex min-h-9 w-full items-center gap-2.5 rounded-lg border border-[#e7d8bd] bg-[#f4ead9] px-3 py-1.5 text-[13px] font-medium leading-tight text-[#59472f] transition-colors hover:bg-[#ecdfca] active:bg-[#e6d5b8]"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-[#96764f]" />
                        <span>{label}</span>
                      </Link>
                    ))}
                    <a
                      href={`https://wa.me/5579988320546?text=${encodeURIComponent("Olá! Gostaria de sugerir um estabelecimento para o Vai Já Delivery.")}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-lg border border-[#e7d8bd] bg-[#f4ead9] px-3 py-1.5 text-[13px] font-medium leading-tight text-[#59472f] transition-colors hover:bg-[#ecdfca] active:bg-[#e6d5b8]"
                    >
                      <Lightbulb className="h-4 w-4 shrink-0 text-[#96764f]" />
                      <span>Sugira um Estabelecimento</span>
                    </a>
                  </div>
                </nav>

                <form onSubmit={handleSearch} className="relative md:hidden">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar restaurantes, pratos..."
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-muted border-0 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </form>

                <div className="w-full md:hidden">
                  <CitySelector />
                </div>

                <div className="md:hidden">
                  {user && profile ? (
                    <>
                      <div className="flex items-center gap-3 p-3 bg-muted rounded-xl mb-2">
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={profile.avatar_url || undefined} />
                          <AvatarFallback className="bg-primary text-primary-foreground">
                            {getInitials(profile.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{profile.full_name || "Usuário"}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                      <Link to="/perfil" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="outline" className="w-full mb-2">
                          <User className="w-4 h-4 mr-2" />
                          Meu Perfil
                        </Button>
                      </Link>
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => {
                          handleSignOut();
                          setMobileMenuOpen(false);
                        }}
                      >
                        <LogOut className="w-4 h-4 mr-2" />
                        Sair
                      </Button>
                    </>
                  ) : (
                    <>
                      <Link to="/perfil" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="outline" className="w-full mb-2">
                          <User className="w-4 h-4 mr-2" />
                          Meu Perfil
                        </Button>
                      </Link>
                      <Link to="/ajuda" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="outline" className="w-full mb-2">
                          <Headset className="w-4 h-4 mr-2" />
                          Central de Ajuda
                        </Button>
                      </Link>
                      <Link to="/auth" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="hero" className="w-full">
                          Entrar ou Cadastrar
                        </Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
};

export default Header;
