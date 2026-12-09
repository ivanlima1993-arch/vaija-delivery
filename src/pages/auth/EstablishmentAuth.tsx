import { useState } from "react";
import { motion } from "framer-motion";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Store, Mail, Lock, User, Phone, ArrowLeft, FileText, MapPin, Search, ScrollText, ShieldCheck } from "lucide-react";
import { ESTABLISHMENT_CATEGORIES } from "@/constants/categories";
import { signInWithIdentifier } from "@/lib/authLogin";

type AuthMode = "login" | "register" | "forgot-password";

const EstablishmentAuth = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>("login");
  const [loading, setLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
    phone: "",
    establishmentName: "",
    cpfCnpj: "",
    category: "restaurant",
    cep: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
  });
  const [loadingCep, setLoadingCep] = useState(false);
  const [loginMethod, setLoginMethod] = useState<"email" | "phone">("email");
  const [loginIdentifier, setLoginIdentifier] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCepSearch = async () => {
    const cep = formData.cep.replace(/\D/g, "");
    if (cep.length !== 8) {
      toast.error("CEP inválido. Digite 8 dígitos.");
      return;
    }
    setLoadingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) {
        toast.error("CEP não encontrado.");
      } else {
        setFormData((prev) => ({
          ...prev,
          street: data.logradouro || prev.street,
          neighborhood: data.bairro || prev.neighborhood,
          city: data.localidade || prev.city,
          state: data.uf || prev.state,
        }));
        toast.success("Endereço preenchido automaticamente!");
      }
    } catch {
      toast.error("Erro ao buscar CEP. Verifique sua conexão.");
    } finally {
      setLoadingCep(false);
    }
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

      // Check if user has establishment role
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id);

      if (!roles?.some((r) => r.role === "establishment")) {
        await supabase.auth.signOut();
        toast.error("Esta conta não está vinculada a um estabelecimento.");
        setLoading(false);
        return;
      }

      toast.success("Login realizado com sucesso!");
      navigate("/estabelecimento");
    } catch (error: any) {
      toast.error(error.message || "Erro ao fazer login");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) {
      toast.error("Você precisa ler e aceitar os Termos de Uso para prosseguir.");
      return;
    }
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: formData.fullName,
          },
        },
      });

      if (error) throw error;

        if (data.user) {
          // Add establishment role
          await supabase.from("user_roles").insert({
            user_id: data.user.id,
            role: "establishment",
          });

          // Create establishment
          const fullAddress = [formData.street, formData.number, formData.complement].filter(Boolean).join(", ");
          await supabase.from("establishments").insert({
            owner_id: data.user.id,
            name: formData.establishmentName,
            phone: formData.phone,
            cpf_cnpj: formData.cpfCnpj,
            category: formData.category,
            address: fullAddress || null,
            neighborhood: formData.neighborhood || null,
            city: formData.city || null,
          });

          // Force a small delay to ensure DB consistency and check session
          const { data: sessionData } = await supabase.auth.getSession();
          
          if (!sessionData.session) {
            // If No session (can happen if confirm email is required), we can't show analysis
            toast.success("Cadastro realizado! Por favor, verifique seu e-mail para ativar sua conta.");
            setMode("login");
          } else {
            toast.success("Cadastro realizado com sucesso! Sua análise começou.");
            // Use window.location to force a full context refresh if navigate is failing
            window.location.href = "#/estabelecimento";
          }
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-background to-orange-100/30 dark:from-orange-950/20 dark:via-background dark:to-orange-900/20 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-3 rounded-xl shadow-lg">
              <Store className="w-8 h-8 text-white" />
            </div>
          </div>
          <h1 className="text-2xl font-black text-foreground tracking-tight mb-1">
            Portal do Estabelecimento
          </h1>
          <p className="text-muted-foreground">
            {mode === "login" ? "Acesse sua conta" : mode === "register" ? "Cadastre seu estabelecimento" : "Recuperar senha"}
          </p>
        </div>

        {/* Card */}
        <div className="bg-card text-card-foreground rounded-2xl shadow-xl p-6 border border-orange-200/50 dark:border-orange-800/30">
          <form onSubmit={
            mode === "login" ? handleLogin : 
            mode === "forgot-password" ? handleForgotPassword : 
            handleRegister
          }>
            <div className="space-y-4">
              {mode === "register" && (
                <>
                  <div>
                    <Label htmlFor="fullName" className="flex items-center gap-2 mb-2">
                      <User className="w-4 h-4 text-orange-500" />
                      Nome do Responsável
                    </Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      placeholder="Seu nome"
                      value={formData.fullName}
                      onChange={handleChange}
                      required
                      className="h-12 focus-visible:ring-orange-500"
                    />
                  </div>
                  <div>
                    <Label htmlFor="establishmentName" className="flex items-center gap-2 mb-2">
                      <Store className="w-4 h-4 text-orange-500" />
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
                      className="h-12 focus-visible:ring-orange-500"
                    />
                  </div>
                  <div>
                    <Label htmlFor="category" className="flex items-center gap-2 mb-2">
                      <Store className="w-4 h-4 text-orange-500" />
                      Categoria
                    </Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) =>
                        setFormData({ ...formData, category: value })
                      }
                    >
                      <SelectTrigger className="h-12 focus:ring-orange-500">
                        <SelectValue placeholder="Selecione a categoria" />
                      </SelectTrigger>
                      <SelectContent>
                        {ESTABLISHMENT_CATEGORIES.map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="phone" className="flex items-center gap-2 mb-2">
                      <Phone className="w-4 h-4 text-orange-500" />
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
                      className="h-12 focus-visible:ring-orange-500"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cpfCnpj" className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-orange-500" />
                      CPF ou CNPJ
                    </Label>
                    <Input
                      id="cpfCnpj"
                      name="cpfCnpj"
                      type="text"
                      placeholder="000.000.000-00 ou 00.000.000/0000-00"
                      value={formData.cpfCnpj}
                      onChange={handleChange}
                      required
                      className="h-12 focus-visible:ring-orange-500"
                    />
                  </div>

                  {/* Endereço */}
                  <div className="pt-2 pb-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-orange-600">
                      <MapPin className="w-4 h-4" />
                      Endereço do Estabelecimento
                    </p>
                  </div>

                  {/* CEP */}
                  <div>
                    <Label htmlFor="cep" className="flex items-center gap-2 mb-2">
                      <MapPin className="w-4 h-4 text-orange-500" />
                      CEP
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="cep"
                        name="cep"
                        type="text"
                        placeholder="00000-000"
                        value={formData.cep}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 8);
                          const formatted = val.length > 5 ? val.slice(0,5) + "-" + val.slice(5) : val;
                          setFormData({ ...formData, cep: formatted });
                        }}
                        className="h-12 focus-visible:ring-orange-500"
                        maxLength={9}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="h-12 px-4 border-orange-300 text-orange-600 hover:bg-orange-50"
                        onClick={handleCepSearch}
                        disabled={loadingCep}
                      >
                        {loadingCep ? (
                          <span className="animate-spin">⏳</span>
                        ) : (
                          <Search className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Rua e Número */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <Label htmlFor="street" className="flex items-center gap-2 mb-2">
                        Rua / Av.
                      </Label>
                      <Input
                        id="street"
                        name="street"
                        type="text"
                        placeholder="Nome da rua"
                        value={formData.street}
                        onChange={handleChange}
                        className="h-12 focus-visible:ring-orange-500"
                      />
                    </div>
                    <div>
                      <Label htmlFor="number" className="flex items-center gap-2 mb-2">
                        Número
                      </Label>
                      <Input
                        id="number"
                        name="number"
                        type="text"
                        placeholder="Nº"
                        value={formData.number}
                        onChange={handleChange}
                        className="h-12 focus-visible:ring-orange-500"
                      />
                    </div>
                  </div>

                  {/* Complemento */}
                  <div>
                    <Label htmlFor="complement" className="flex items-center gap-2 mb-2">
                      Complemento (opcional)
                    </Label>
                    <Input
                      id="complement"
                      name="complement"
                      type="text"
                      placeholder="Sala, loja, bloco..."
                      value={formData.complement}
                      onChange={handleChange}
                      className="h-12 focus-visible:ring-orange-500"
                    />
                  </div>

                  {/* Bairro e Cidade */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="neighborhood" className="flex items-center gap-2 mb-2">
                        Bairro
                      </Label>
                      <Input
                        id="neighborhood"
                        name="neighborhood"
                        type="text"
                        placeholder="Bairro"
                        value={formData.neighborhood}
                        onChange={handleChange}
                        className="h-12 focus-visible:ring-orange-500"
                      />
                    </div>
                    <div>
                      <Label htmlFor="city" className="flex items-center gap-2 mb-2">
                        Cidade
                      </Label>
                      <Input
                        id="city"
                        name="city"
                        type="text"
                        placeholder="Cidade"
                        value={formData.city}
                        onChange={handleChange}
                        className="h-12 focus-visible:ring-orange-500"
                      />
                    </div>
                  </div>

                  {/* Estado */}
                  <div>
                    <Label htmlFor="state" className="flex items-center gap-2 mb-2">
                      Estado (UF)
                    </Label>
                    <Input
                      id="state"
                      name="state"
                      type="text"
                      placeholder="Ex: SP"
                      value={formData.state}
                      onChange={handleChange}
                      maxLength={2}
                      className="h-12 focus-visible:ring-orange-500 uppercase"
                    />
                  </div>
                </>
              )}

              {mode === "login" && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
                  <button type="button" onClick={() => setLoginMethod("email")} className={`h-9 rounded-lg text-sm font-medium ${loginMethod === "email" ? "bg-background shadow text-foreground" : "text-muted-foreground"}`}>
                    E-mail
                  </button>
                  <button type="button" onClick={() => setLoginMethod("phone")} className={`h-9 rounded-lg text-sm font-medium ${loginMethod === "phone" ? "bg-background shadow text-foreground" : "text-muted-foreground"}`}>
                    Telefone
                  </button>
                </div>
              )}

              <div>
                <Label htmlFor={mode === "login" ? "loginIdentifier" : "email"} className="flex items-center gap-2 mb-2">
                  {mode === "login" && loginMethod === "phone" ? (
                    <><Phone className="w-4 h-4 text-orange-500" />Telefone</>
                  ) : (
                    <><Mail className="w-4 h-4 text-orange-500" />E-mail</>
                  )}
                </Label>
                <Input
                  id={mode === "login" ? "loginIdentifier" : "email"}
                  name={mode === "login" ? "loginIdentifier" : "email"}
                  type={mode === "login" && loginMethod === "phone" ? "tel" : "email"}
                  placeholder={mode === "login" && loginMethod === "phone" ? "(00) 00000-0000" : "seu@email.com"}
                  value={mode === "login" ? loginIdentifier : formData.email}
                  onChange={mode === "login" ? (e) => setLoginIdentifier(e.target.value) : handleChange}
                  required
                  className="h-12 focus-visible:ring-orange-500"
                />
              </div>

              {mode !== "forgot-password" && (
                <div>
                  <Label htmlFor="password" className="flex items-center gap-2 mb-2">
                    <Lock className="w-4 h-4 text-orange-500" />
                    Senha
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
                    className="h-12 focus-visible:ring-orange-500"
                  />
                </div>
              )}

              {/* Contract acceptance block - only shown in register mode */}
              {mode === "register" && (
                <div className="space-y-3">
                  {/* Contract scroll area */}
                  <div className="rounded-xl border border-orange-200 dark:border-orange-800/50 overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-2 bg-orange-50 dark:bg-orange-950/30 border-b border-orange-200 dark:border-orange-800/50">
                      <ScrollText className="w-4 h-4 text-orange-500 shrink-0" />
                      <p className="text-xs font-bold text-orange-700 dark:text-orange-400 uppercase tracking-widest">
                        Contrato de Adesão — Leia antes de prosseguir
                      </p>
                    </div>
                    <div className="h-48 overflow-y-auto p-4 bg-white dark:bg-card text-[11px] text-muted-foreground leading-relaxed space-y-3">
                      <p className="font-bold text-foreground text-xs">TERMOS DE USO PARA ESTABELECIMENTOS PARCEIROS</p>
                      <p>Este instrumento regula a relação entre <strong>VAI JA DELIVERY LTDA</strong> (CNPJ nº 30.086.202/0001-69, doravante &quot;Vai Já Delivery&quot;) e o Estabelecimento ora cadastrado (doravante &quot;Parceiro&quot;).</p>
                      <p><strong>1. Natureza da Parceria.</strong> A plataforma atua exclusivamente como intermediária, conectando o Parceiro ao consumidor final. Não há relação de emprego, sociedade ou exclusividade entre as partes.</p>
                      <p><strong>2. Cadastro e Documentação.</strong> O Parceiro declara que as informações fornecidas são verdadeiras, incluindo CNPJ/CPF ativo e regular, dados bancários de mesma titularidade e licenças sanitárias/alvarás quando exigíveis por lei.</p>
                      <p><strong>3. Gestão de Cardápio e Preços.</strong> É de exclusiva responsabilidade do Parceiro manter fotos reais, descrições fidedignas e preços atualizados, garantindo compatibilidade com os praticados no balcão.</p>
                      <p><strong>4. Taxas e Comissões.</strong> O Vai Já Delivery cobrará uma porcentagem sobre o valor bruto de cada pedido, conforme plano contratado. O repasse (deduzida a comissão) ocorrerá no prazo acordado na conta bancária cadastrada.</p>
                      <p><strong>5. Responsabilidade Civil.</strong> O Parceiro é o único responsável pela qualidade, validade, temperatura e segurança alimentar dos produtos fornecidos. O Vai Já Delivery não responde por danos ao consumidor decorrentes de itens impróprios ou erros na montagem do pedido.</p>
                      <p><strong>6. Proteção de Dados (LGPD).</strong> O Parceiro compromete-se a não utilizar dados de clientes (telefone, endereço etc.) para fins além da entrega do pedido específico, sendo vedado o marketing direto não autorizado e o compartilhamento com terceiros.</p>
                      <p><strong>7. Rescisão.</strong> Qualquer das partes pode encerrar a parceria mediante comunicação prévia. Em caso de descumprimento grave por parte do Parceiro, o Vai Já Delivery pode suspender ou encerrar o acesso imediatamente.</p>
                      <p><strong>8. Foro.</strong> Fica eleito o foro da Comarca de Aracaju/SE para dirimir quaisquer controvérsias oriundas deste instrumento, com renúncia expressa a qualquer outro.</p>
                      <p className="text-orange-600 font-semibold">Ao marcar a caixa abaixo, o Parceiro declara ter lido, compreendido e aceito integralmente os termos acima, bem como a Política de Privacidade da plataforma.</p>
                    </div>
                  </div>

                  {/* Acceptance checkbox */}
                  <div className={`flex items-start gap-3 p-3 rounded-xl border-2 transition-all ${acceptedTerms ? 'border-orange-400 bg-orange-50 dark:bg-orange-950/20' : 'border-border bg-muted/30'}`}>
                    <Checkbox
                      id="acceptTerms"
                      checked={acceptedTerms}
                      onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
                      className="mt-0.5 data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500"
                    />
                    <label htmlFor="acceptTerms" className="text-xs text-muted-foreground cursor-pointer leading-relaxed">
                      Li, compreendi e <strong className="text-foreground">aceito e assino eletronicamente</strong> os{" "}
                      <Link to="/termos-estabelecimento" target="_blank" className="text-orange-600 hover:underline font-semibold">
                        Termos de Uso para Estabelecimentos
                      </Link>{" "}e a{" "}
                      <Link to="/privacidade" target="_blank" className="text-orange-600 hover:underline font-semibold">
                        Política de Privacidade
                      </Link>{" "}da VAI JA DELIVERY LTDA (CNPJ 30.086.202/0001-69).
                    </label>
                  </div>

                  {acceptedTerms && (
                    <div className="flex items-center gap-2 text-emerald-600 text-xs">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Assinatura eletrônica registrada com data, hora e IP desta sessão.</span>
                    </div>
                  )}
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                className={`w-full h-12 text-white transition-all ${
                  mode === "register" && !acceptedTerms
                    ? 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed'
                    : 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700'
                }`}
                disabled={loading || (mode === "register" && !acceptedTerms)}
              >
                {loading ? "Carregando..." : 
                 mode === "login" ? "Entrar" : 
                 mode === "forgot-password" ? "Enviar E-mail" :
                 "Assinar e Cadastrar"}
              </Button>
              
              {mode === "login" && (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setMode("forgot-password")}
                    className="text-xs text-muted-foreground hover:text-orange-600 transition-colors"
                  >
                    Esqueceu sua senha?
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Mode Switchers */}
          <div className="mt-6 space-y-3">
            {mode === "login" ? (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="text-orange-600 hover:underline text-sm"
                >
                  Não tem conta? Cadastre seu estabelecimento
                </button>
              </div>
            ) : (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-orange-600 hover:underline text-sm inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Voltar para login
                </button>
              </div>
            )}
          </div>
        </div>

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
    </div>
  );
};

export default EstablishmentAuth;
