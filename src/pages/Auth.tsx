import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Mail, Lock, User, Phone, Store, ArrowLeft, Clock, Cloud, Check, MapPin } from "lucide-react";
import logo from "@/assets/logo.png";
import { signInWithIdentifier } from "@/lib/authLogin";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import MapPicker from "@/components/map/MapPicker";
import { Coordinates, GeocodedAddress } from "@/hooks/useMapbox";
import { useAddress } from "@/contexts/AddressContext";

type AuthMode = "login" | "register" | "register-establishment" | "forgot-password" | "update-password";

interface CustomerAddress {
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  coordinates: Coordinates | null;
}

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { selectedCityName } = useAddress();
  const initialMode = searchParams.get("mode") as AuthMode || "login";

  const [mode, setMode] = useState<AuthMode>(initialMode);

  useEffect(() => {
    // Detect password recovery mode from Supabase redirect
    if (window.location.href.includes("type=recovery") || window.location.hash.includes("type=recovery")) {
      setMode("update-password");
    }
  }, []);

  const [loading, setLoading] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [welcomeName, setWelcomeName] = useState("");
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [loginMethod, setLoginMethod] = useState<"email" | "phone">("email");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [addressMode, setAddressMode] = useState<"manual" | "map">("manual");
  const [customerAddress, setCustomerAddress] = useState<CustomerAddress>({
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    coordinates: null,
  });
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
    phone: "",
    establishmentName: "",
  });

  useEffect(() => {
    if (!registrationSuccess) return;

    const timer = window.setTimeout(() => {
      setRegistrationSuccess(false);
      navigate("/");
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [registrationSuccess, navigate]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleMapAddressSelect = (address: GeocodedAddress) => {
    setCustomerAddress((current) => ({
      ...current,
      street: address.street || address.address.split(",")[0] || "",
      number: address.number || "",
      neighborhood: address.neighborhood || "",
      city: address.city || "",
      state: address.state || "",
      coordinates: address.coordinates,
    }));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data, error } = await signInWithIdentifier({
        type: loginMethod,
        value: loginIdentifier,
        password: formData.password,
      });

      if (error) throw error;

      // Check user roles to redirect properly
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id);

      toast.success("Login realizado com sucesso!");

      // Redirect based on role
      const isEstablishment = roles?.some((r) => r.role === "establishment");
      
      if (isEstablishment) {
        const { data: est, error: estError } = await supabase
          .from("establishments")
          .select("is_approved, created_at")
          .eq("owner_id", data.user.id)
          .maybeSingle();

        if (estError) {
          console.error("Erro ao verificar estabelecimento:", estError);
        }

        // Se não existir registro de estabelecimento ou não estiver aprovado (incluindo null), bloqueia
        if (!est || est.is_approved !== true) {
          await supabase.auth.signOut();
          setCreatedAt(est?.created_at || new Date().toISOString());
          setPendingApproval(true);
          toast.error("Acesso restrito: Seu estabelecimento ainda não foi aprovado.");
          return;
        }
        navigate("/estabelecimento");
      } else if (roles?.some((r) => r.role === "admin")) {
        navigate("/admin");
      } else if (roles?.some((r) => r.role === "driver")) {
        navigate("/entregador");
      } else if (roles?.some((r) => r.role === "franchisee")) {
        navigate("/franqueado");
      } else {
        navigate("/");
      }
    } catch (error: any) {
      toast.error(error.message || "Erro ao fazer login");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === "register") {
      const { street, number, neighborhood, city, coordinates } = customerAddress;
      if (!street.trim() || !number.trim() || !neighborhood.trim() || !city.trim()) {
        toast.error("Preencha rua, número, bairro e cidade do endereço.");
        return;
      }
      if (addressMode === "map" && !coordinates) {
        toast.error("Selecione seu endereço no mapa.");
        return;
      }
    }

    setLoading(true);

    try {
      const isEstablishment = mode === "register-establishment";
      const deliveryAddress = isEstablishment
        ? null
        : {
            ...customerAddress,
            coordinates: addressMode === "map" ? customerAddress.coordinates : null,
            formatted: [
              `${customerAddress.street}, ${customerAddress.number}`,
              customerAddress.complement,
              customerAddress.neighborhood,
              [customerAddress.city, customerAddress.state].filter(Boolean).join(" - "),
            ]
              .filter(Boolean)
              .join(", "),
          };
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: formData.fullName,
            role: isEstablishment ? "establishment" : "customer",
            establishment_name: isEstablishment ? formData.establishmentName : null,
            phone: formData.phone,
            delivery_address: deliveryAddress,
          },
        },
      });

      if (error) throw error;

      // If registering as establishment, the role and record will be created via DB Trigger
      if (mode === "register-establishment" && data.user) {
        // Tentamos criar o papel e o registro via frontend como fallback, 
        // mas o gatilho SQL no backend é o que garante o sucesso.
        try {
          await supabase.from("user_roles").insert({
            user_id: data.user.id,
            role: "establishment",
          });

          await supabase.from("establishments").insert({
            owner_id: data.user.id,
            name: formData.establishmentName,
            phone: formData.phone,
            is_approved: false,
          });
        } catch (e) {
          console.log("Aguardando gatilho do banco de dados...");
        }

        await supabase.auth.signOut();
        setCreatedAt(new Date().toISOString());
        setPendingApproval(true);
        toast.success("Cadastro realizado! Aguarde a aprovação administrativa.");
      } else {
        const firstName = formData.fullName.trim().split(/\s+/)[0] || "cliente";
        setWelcomeName(firstName);
        setRegistrationSuccess(true);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "";
      if (/already registered|already exists/i.test(message)) {
        setLoginIdentifier(formData.email);
        setLoginMethod("email");
        setMode("login");
        toast.info("Este e-mail já está cadastrado. Entre na sua conta ou use “Esqueceu sua senha?” para recuperar o acesso.");
      } else {
        toast.error(message || "Erro ao realizar cadastro");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(formData.email, {
        redirectTo: `${window.location.origin}/#/auth?mode=update-password`,
      });

      if (error) throw error;

      toast.success("E-mail de recuperação enviado! Verifique sua caixa de entrada.");
      setMode("login");
    } catch (error: any) {
      toast.error(error.message || "Erro ao enviar e-mail de recuperação");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: formData.password,
      });

      if (error) throw error;

      toast.success("Senha atualizada com sucesso!");
      setMode("login");
      navigate("/auth?mode=login");
    } catch (error: any) {
      toast.error(error.message || "Erro ao atualizar senha");
    } finally {
      setLoading(false);
    }
  };

  const ApprovalTimer = ({ createdAt }: { createdAt: string }) => {
    const [timeLeft, setTimeLeft] = useState("");

    useEffect(() => {
      const target = new Date(createdAt);
      target.setHours(target.getHours() + 24);

      const updateTimer = () => {
        const now = new Date();
        const diff = target.getTime() - now.getTime();

        if (diff <= 0) {
          setTimeLeft("00:00:00");
          return;
        }

        const h = Math.floor(diff / (1000 * 60 * 60));
        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((diff % (1000 * 60)) / 1000);

        setTimeLeft(`${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`);
      };

      const timer = setInterval(updateTimer, 1000);
      updateTimer();
      return () => clearInterval(timer);
    }, [createdAt]);

    return (
      <div className="flex flex-col items-center gap-4 p-8 bg-card rounded-2xl shadow-xl border border-border text-center">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center animate-pulse">
          <Clock className="w-10 h-10 text-primary" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold font-display">Aprovação em Andamento</h2>
          <p className="text-sm text-muted-foreground px-4">
            Seu cadastro como estabelecimento está sendo revisado por nossa equipe. O prazo médio de aprovação é de 24 horas.
          </p>
        </div>
        <div className="bg-muted px-6 py-4 rounded-2xl w-full">
          <p className="text-[10px] uppercase font-black tracking-widest text-muted-foreground mb-1">Tempo Estimado Restante</p>
          <p className="text-3xl font-black font-mono text-primary">{timeLeft}</p>
        </div>
        <Button
          variant="outline"
          className="w-full h-12 rounded-xl"
          onClick={() => setPendingApproval(false)}
        >
          Voltar para Login
        </Button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/20 to-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <img
            src={logo}
            alt="Vai Já Delivery"
            className="h-24 w-auto object-contain mx-auto mb-4 animate-logo-pulse"
          />
          <p className="text-muted-foreground">
            {mode === "login" && "Entre na sua conta"}
            {mode === "register" && "Crie sua conta"}
            {mode === "register-establishment" && "Cadastre seu estabelecimento"}
            {mode === "forgot-password" && "Recuperar senha"}
            {mode === "update-password" && "Defina sua nova senha"}
          </p>
        </div>

        {/* Card */}
        {pendingApproval && createdAt ? (
          <ApprovalTimer createdAt={createdAt} />
        ) : (
          <div className="bg-card text-card-foreground rounded-2xl shadow-xl p-6 border border-border">
            <form onSubmit={
              mode === "login" ? handleLogin : 
              mode === "forgot-password" ? handleForgotPassword : 
              mode === "update-password" ? handleUpdatePassword :
              handleRegister
            }>
              <div className="space-y-4">
                {mode !== "login" && (
                  <div>
                    <Label htmlFor="fullName" className="flex items-center gap-2 mb-2">
                      <User className="w-4 h-4 text-primary" />
                      Nome Completo
                    </Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      placeholder="Seu nome"
                      value={formData.fullName}
                      onChange={handleChange}
                      required
                      className="h-12"
                    />
                  </div>
                )}

                {mode === "register-establishment" && (
                  <>
                    <div>
                      <Label htmlFor="establishmentName" className="flex items-center gap-2 mb-2">
                        <Store className="w-4 h-4 text-primary" />
                        Nome do Estabelecimento
                      </Label>
                      <Input
                        id="establishmentName"
                        name="establishmentName"
                        type="text"
                        placeholder="Nome do seu negócio"
                        value={formData.establishmentName}
                        onChange={handleChange}
                        required
                        className="h-12"
                      />
                    </div>
                  </>
                )}

                {(mode === "register" || mode === "register-establishment") && (
                  <div>
                    <Label htmlFor="phone" className="flex items-center gap-2 mb-2">
                      <Phone className="w-4 h-4 text-primary" />
                      Telefone/WhatsApp
                    </Label>
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      placeholder="(00) 00000-0000"
                      value={formData.phone}
                      onChange={handleChange}
                      required
                      className="h-12"
                    />
                  </div>
                )}

                {mode === "register" && (
                  <section className="space-y-3 rounded-xl border border-border p-4">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary" />
                      <h2 className="text-sm font-semibold">Endereço de entrega</h2>
                    </div>
                    <Tabs
                      value={addressMode}
                      onValueChange={(value) => setAddressMode(value as "manual" | "map")}
                    >
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="manual">Digitar endereço</TabsTrigger>
                        <TabsTrigger value="map">Escolher no mapa</TabsTrigger>
                      </TabsList>
                      <TabsContent value="manual" className="space-y-3 pt-3">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="col-span-2 space-y-2">
                            <Label htmlFor="customerStreet">Rua</Label>
                            <Input
                              id="customerStreet"
                              value={customerAddress.street}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, street: e.target.value })}
                              placeholder="Nome da rua"
                              className="h-11"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="customerAddressNumber">Número</Label>
                            <Input
                              id="customerAddressNumber"
                              value={customerAddress.number}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, number: e.target.value })}
                              placeholder="123"
                              className="h-11"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="customerAddressComplement">Complemento (opcional)</Label>
                          <Input
                            id="customerAddressComplement"
                            value={customerAddress.complement}
                            onChange={(e) => setCustomerAddress({ ...customerAddress, complement: e.target.value })}
                            placeholder="Apartamento, bloco, referência..."
                            className="h-11"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label htmlFor="customerNeighborhood">Bairro</Label>
                            <Input
                              id="customerNeighborhood"
                              value={customerAddress.neighborhood}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, neighborhood: e.target.value })}
                              placeholder="Bairro"
                              className="h-11"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="customerCity">Cidade</Label>
                            <Input
                              id="customerCity"
                              value={customerAddress.city}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, city: e.target.value })}
                              placeholder="Cidade"
                              className="h-11"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="customerState">Estado (opcional)</Label>
                          <Input
                            id="customerState"
                            value={customerAddress.state}
                            onChange={(e) => setCustomerAddress({ ...customerAddress, state: e.target.value })}
                            placeholder="Estado"
                            className="h-11"
                          />
                        </div>
                      </TabsContent>
                      <TabsContent value="map" className="space-y-3 pt-3">
                        <p className="text-xs text-muted-foreground">
                          Arraste a seta ou toque no mapa. O endereço será preenchido automaticamente.
                        </p>
                        <MapPicker
                          cityName={selectedCityName}
                          onLocationSelect={handleMapAddressSelect}
                          requireUserSelection
                          height="240px"
                        />
                        <div className="space-y-2">
                          <Label htmlFor="customerMapAddress">
                            Endereço encontrado
                          </Label>
                          <Input
                            id="customerMapAddress"
                            value={[
                              customerAddress.street,
                              customerAddress.neighborhood,
                              [customerAddress.city, customerAddress.state].filter(Boolean).join(" - "),
                            ]
                              .filter(Boolean)
                              .join(", ")}
                            readOnly
                            placeholder="Selecione um ponto no mapa"
                            className="h-11"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label htmlFor="customerMapNeighborhood">Bairro</Label>
                            <Input
                              id="customerMapNeighborhood"
                              value={customerAddress.neighborhood}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, neighborhood: e.target.value })}
                              placeholder="Informe o bairro se não foi encontrado"
                              className="h-11"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="customerMapCity">Cidade</Label>
                            <Input
                              id="customerMapCity"
                              value={customerAddress.city}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, city: e.target.value })}
                              placeholder="Cidade"
                              className="h-11"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label htmlFor="customerMapNumber">Número</Label>
                            <Input
                              id="customerMapNumber"
                              value={customerAddress.number}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, number: e.target.value })}
                              placeholder="123"
                              className="h-11"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="customerMapComplement">Complemento (opcional)</Label>
                            <Input
                              id="customerMapComplement"
                              value={customerAddress.complement}
                              onChange={(e) => setCustomerAddress({ ...customerAddress, complement: e.target.value })}
                              placeholder="Apto, bloco..."
                              className="h-11"
                            />
                          </div>
                        </div>
                      </TabsContent>
                    </Tabs>
                  </section>
                )}

                {mode === "login" && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
                    <button
                      type="button"
                      onClick={() => setLoginMethod("email")}
                      className={`h-9 rounded-lg text-sm font-medium transition-colors ${
                        loginMethod === "email" ? "bg-background shadow text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      E-mail
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoginMethod("phone")}
                      className={`h-9 rounded-lg text-sm font-medium transition-colors ${
                        loginMethod === "phone" ? "bg-background shadow text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      Telefone
                    </button>
                  </div>
                )}

                <div>
                  <Label htmlFor={mode === "login" ? "loginIdentifier" : "email"} className="flex items-center gap-2 mb-2">
                    {mode === "login" && loginMethod === "phone" ? (
                      <><Phone className="w-4 h-4 text-primary" />Telefone</>
                    ) : (
                      <><Mail className="w-4 h-4 text-primary" />E-mail</>
                    )}
                  </Label>
                  <Input
                    id={mode === "login" ? "loginIdentifier" : "email"}
                    name={mode === "login" ? "loginIdentifier" : "email"}
                    type={mode === "login" && loginMethod === "phone" ? "tel" : "email"}
                    placeholder={mode === "login" && loginMethod === "phone" ? "(00) 00000-0000" : "seu@email.com"}
                    value={mode === "login" && loginMethod === "phone" ? loginIdentifier : mode === "login" ? loginIdentifier : formData.email}
                    onChange={mode === "login" && loginMethod === "email"
                      ? (e) => setLoginIdentifier(e.target.value)
                      : mode === "login"
                        ? (e) => setLoginIdentifier(e.target.value)
                        : handleChange}
                    required
                    className="h-12"
                  />
                </div>

                {mode !== "forgot-password" && (
                  <div>
                    <Label htmlFor="password" className="flex items-center gap-2 mb-2">
                      <Lock className="w-4 h-4 text-primary" />
                      {mode === "update-password" ? "Nova Senha" : "Senha"}
                    </Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      minLength={6}
                      className="h-12"
                    />
                  </div>
                )}

                  <Button
                    type="submit"
                    variant="hero"
                    size="lg"
                    className="w-full h-12"
                    disabled={loading}
                  >
                    {loading ? "Carregando..." : 
                     mode === "login" ? "Entrar" : 
                     mode === "forgot-password" ? "Enviar E-mail" :
                     mode === "update-password" ? "Atualizar Senha" :
                     "Cadastrar"}
                  </Button>
                </div>
              </form>

              {mode === "login" && (
                <>
                  <div className="mt-4 text-center">
                    <button
                      type="button"
                      onClick={() => setMode("forgot-password")}
                      className="text-xs text-muted-foreground hover:text-primary transition-colors"
                    >
                      Esqueceu sua senha?
                    </button>
                  </div>

                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">Ou entre com</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <Button
                      variant="outline"
                      type="button"
                      className="h-11 rounded-xl"
                      onClick={() => supabase.auth.signInWithOAuth({ provider: "google" })}
                    >
                      <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                        <path
                          fill="currentColor"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="currentColor"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="currentColor"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                        />
                        <path
                          fill="currentColor"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      Google
                    </Button>
                  </div>
                </>
              )}

            {/* Mode Switchers */}
            <div className="mt-6 space-y-3">
              {mode === "login" ? (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className="text-primary hover:underline text-sm"
                  >
                    Não tem conta? Cadastre-se
                  </button>
                </div>
              ) : (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setMode("login")}
                    className="text-primary hover:underline text-sm inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Voltar para login
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Back to home */}
        <div className="text-center mt-6">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="text-muted-foreground hover:text-foreground text-sm"
          >
            Voltar para o início
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {registrationSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Cadastro realizado"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.75, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
              className="relative w-full max-w-sm overflow-hidden rounded-[2rem] border border-white/60 bg-white px-7 py-9 text-center shadow-2xl"
            >
              <motion.div
                initial={{ x: -120, y: 20, opacity: 0 }}
                animate={{ x: [0, 8, 0], y: [0, -8, 0], opacity: 1 }}
                transition={{
                  opacity: { duration: 0.4 },
                  x: { delay: 0.4, duration: 2.5, repeat: Infinity, ease: "easeInOut" },
                  y: { delay: 0.4, duration: 2.5, repeat: Infinity, ease: "easeInOut" },
                }}
                className="relative mx-auto mb-5 h-28 w-40"
              >
                <Cloud className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 fill-primary/10 text-primary" strokeWidth={1.4} />
                <motion.div
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.45, type: "spring", stiffness: 260, damping: 16 }}
                  className="absolute left-1/2 top-[58%] flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-success text-success-foreground shadow-lg"
                >
                  <Check className="h-8 w-8" strokeWidth={3} />
                </motion.div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
              >
                <h2 className="font-display text-2xl font-bold text-gray-900">
                  Cadastro confirmado!
                </h2>
                <p className="mt-2 text-base text-gray-600">
                  Seja bem-vindo(a), <strong className="text-primary">{welcomeName}</strong>!
                </p>
                <p className="mt-2 text-sm text-gray-500">
                  Sua conta foi criada com sucesso.
                </p>
              </motion.div>

              <Button
                type="button"
                variant="hero"
                className="mt-7 h-12 w-full rounded-xl"
                onClick={() => {
                  setRegistrationSuccess(false);
                  navigate("/");
                }}
              >
                Começar agora
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Auth;
