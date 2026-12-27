import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Gift, Loader2, MapPin, Store } from "lucide-react";
import Header from "@/components/layout/Header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface LoyaltyProgram {
  establishmentId: string;
  establishmentName: string;
  coverUrl: string | null;
  category: string;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  stampsRequired: number;
  rewardAmount: number;
  rewardDescription: string | null;
  stampsCollected: number;
  rewardsEarned: number;
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(amount);

const LoyaltyPrograms = () => {
  const { user, loading: authLoading } = useAuth();
  const [programs, setPrograms] = useState<LoyaltyProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchPrograms = useCallback(async () => {
    setLoading(true);
    setError(false);

    try {
      const { data: establishments, error: establishmentsError } = await supabase
        .from("establishments")
        .select("id, name, cover_url, category, address, neighborhood, city")
        .eq("is_approved", true)
        .order("name");

      if (establishmentsError) throw establishmentsError;
      if (!establishments?.length) {
        setPrograms([]);
        return;
      }

      const establishmentIds = establishments.map((establishment) => establishment.id);
      const { data: settings, error: settingsError } = await supabase
        .from("establishment_settings")
        .select("establishment_id, loyalty_stamps_required, loyalty_reward_amount, loyalty_reward_description")
        .in("establishment_id", establishmentIds)
        .eq("loyalty_enabled", true)
        .gt("loyalty_reward_amount", 0);

      if (settingsError) throw settingsError;
      if (!settings?.length) {
        setPrograms([]);
        return;
      }

      const progressByEstablishment = new Map<string, { stampsCollected: number; rewardsEarned: number }>();
      if (user) {
        const { data: progress, error: progressError } = await supabase
          .from("loyalty_card_progress")
          .select("establishment_id, stamps_collected, rewards_earned")
          .eq("customer_id", user.id)
          .in("establishment_id", settings.map((setting) => setting.establishment_id));

        if (progressError) throw progressError;
        progress?.forEach((item) => {
          progressByEstablishment.set(item.establishment_id, {
            stampsCollected: item.stamps_collected,
            rewardsEarned: item.rewards_earned,
          });
        });
      }

      const establishmentsById = new Map(establishments.map((item) => [item.id, item]));
      setPrograms(settings.flatMap((setting) => {
        const establishment = establishmentsById.get(setting.establishment_id);
        if (!establishment) return [];

        const progress = progressByEstablishment.get(establishment.id);
        return [{
          establishmentId: establishment.id,
          establishmentName: establishment.name,
          coverUrl: establishment.cover_url,
          category: establishment.category,
          address: establishment.address,
          neighborhood: establishment.neighborhood,
          city: establishment.city,
          stampsRequired: setting.loyalty_stamps_required,
          rewardAmount: Number(setting.loyalty_reward_amount),
          rewardDescription: setting.loyalty_reward_description,
          stampsCollected: progress?.stampsCollected ?? 0,
          rewardsEarned: progress?.rewardsEarned ?? 0,
        }];
      }));
    } catch (fetchError) {
      console.error("Error loading loyalty programs:", fetchError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) void fetchPrograms();
  }, [authLoading, fetchPrograms]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container py-8">
        <section className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-orange-700 p-6 text-primary-foreground shadow-lg md:p-10">
          <div className="max-w-3xl">
            <Badge className="mb-4 border-white/30 bg-white/15 text-white hover:bg-white/15">
              <Gift className="mr-1.5 h-3.5 w-3.5" />
              Vai Já Fidelidade
            </Badge>
            <h1 className="font-display text-3xl font-bold md:text-4xl">Compre, acumule e ganhe</h1>
            <p className="mt-3 max-w-2xl text-sm text-white/90 md:text-base">
              Cada pedido pago e entregue pelo app conta para o cartão do estabelecimento.
              Ao completar as compras necessárias, o valor do benefício é creditado automaticamente
              na sua carteira Vai Já.
            </p>
          </div>
        </section>

        {!user && !authLoading && (
          <Card className="mb-6 border-primary/20 bg-primary/5">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold">Entre para acompanhar seus cartões</h2>
                <p className="text-sm text-muted-foreground">
                  Você pode ver os benefícios disponíveis e entrar na sua conta para acompanhar o progresso.
                </p>
              </div>
              <Button asChild>
                <Link to="/auth">Entrar na conta</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="mb-5">
          <h2 className="font-display text-2xl font-bold">Estabelecimentos participantes</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Confira quantas compras faltam para receber crédito na carteira.
          </p>
        </div>

        {loading || authLoading ? (
          <div className="flex justify-center py-16" role="status" aria-label="Carregando cartões fidelidade">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
              <p>Não foi possível carregar os cartões fidelidade.</p>
              <Button variant="outline" onClick={() => void fetchPrograms()}>Tentar novamente</Button>
            </CardContent>
          </Card>
        ) : programs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
              <Store className="h-10 w-10 text-muted-foreground" />
              <p className="font-medium">Nenhum estabelecimento está com o cartão fidelidade ativo.</p>
              <p className="text-sm text-muted-foreground">Volte em breve para conferir os novos benefícios.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {programs.map((program) => {
              const visibleStamps = Math.min(program.stampsCollected, program.stampsRequired);
              const progressPercent = (visibleStamps / program.stampsRequired) * 100;

              return (
                <Card key={program.establishmentId} className="overflow-hidden">
                  <div className="relative h-40 bg-muted">
                    {program.coverUrl ? (
                      <img
                        src={program.coverUrl}
                        alt={program.establishmentName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Store className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}
                    <Badge className="absolute right-3 top-3 bg-white text-slate-900 hover:bg-white">
                      {program.category}
                    </Badge>
                  </div>
                  <CardContent className="space-y-5 p-5">
                    <div>
                      <h3 className="text-lg font-bold">{program.establishmentName}</h3>
                      {(program.neighborhood || program.city) && (
                        <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-4 w-4 shrink-0" />
                          {[program.neighborhood, program.city].filter(Boolean).join(", ")}
                        </p>
                      )}
                      {program.address && (
                        <p className="mt-1 text-xs text-muted-foreground">{program.address}</p>
                      )}
                    </div>

                    <div className="rounded-xl bg-primary/5 p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Complete {program.stampsRequired} {program.stampsRequired === 1 ? "compra" : "compras"}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-primary">
                        {formatCurrency(program.rewardAmount)}
                      </p>
                      <p className="text-sm text-muted-foreground">de crédito na carteira Vai Já</p>
                      {program.rewardDescription && (
                        <p className="mt-2 text-sm">{program.rewardDescription}</p>
                      )}
                    </div>

                    {user ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium">Seu progresso</span>
                          <span className="text-muted-foreground">
                            {visibleStamps} de {program.stampsRequired}
                          </span>
                        </div>
                        <Progress value={progressPercent} aria-label={`${visibleStamps} de ${program.stampsRequired} compras`} />
                        <div className="flex flex-wrap gap-1.5" aria-hidden="true">
                          {Array.from({ length: program.stampsRequired }, (_, index) => (
                            <span
                              key={index}
                              className={`flex h-7 w-7 items-center justify-center rounded-full ${
                                index < visibleStamps ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {index < visibleStamps ? <Check className="h-4 w-4" /> : index + 1}
                            </span>
                          ))}
                        </div>
                        {program.rewardsEarned > 0 && (
                          <p className="text-xs text-muted-foreground">
                            {program.rewardsEarned} {program.rewardsEarned === 1 ? "recompensa creditada" : "recompensas creditadas"} na sua carteira.
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Entre na sua conta para acompanhar seu progresso.</p>
                    )}

                    <Button asChild variant="outline" className="w-full">
                      <Link to={`/restaurant/${program.establishmentId}`}>
                        Ver estabelecimento <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default LoyaltyPrograms;
