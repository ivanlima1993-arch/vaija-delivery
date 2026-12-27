import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import EstablishmentSidebar from "@/components/establishment/EstablishmentSidebar";
import { Menu, Gift, Users, DollarSign } from "lucide-react";
import { useEstablishment } from "@/hooks/useEstablishment";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const EstablishmentLoyaltyCard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { establishment, loading } = useEstablishment();
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(false);
  const [stampsRequired, setStampsRequired] = useState("5");
  const [rewardAmount, setRewardAmount] = useState("");
  const [rewardDescription, setRewardDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingData, setLoadingData] = useState(true);

  const fetchSettings = useCallback(async () => {
    if (!establishment) return;

    const { data, error } = await supabase
      .from("establishment_settings")
      .select("*")
      .eq("establishment_id", establishment.id)
      .maybeSingle();

    if (error) {
      toast.error("Erro ao carregar configurações do cartão fidelidade");
      setLoadingData(false);
      return;
    }

    if (data) {
      setLoyaltyEnabled(data.loyalty_enabled);
      setStampsRequired(String(data.loyalty_stamps_required));
      setRewardDescription(data.loyalty_reward_description || "");
      setRewardAmount(data.loyalty_reward_amount > 0 ? String(data.loyalty_reward_amount) : "");
    }
    setLoadingData(false);
  }, [establishment]);

  useEffect(() => {
    if (establishment) void fetchSettings();
  }, [establishment, fetchSettings]);

  const saveSettings = async () => {
    const parsedStamps = Number(stampsRequired);
    const parsedRewardInput = Number(rewardAmount.replace(",", "."));
    const parsedReward = Number.isFinite(parsedRewardInput)
      ? Math.round((parsedRewardInput + Number.EPSILON) * 100) / 100
      : 0;

    if (!Number.isInteger(parsedStamps) || parsedStamps < 1 || parsedStamps > 5) {
      toast.error("Informe de 1 a 5 compras para completar o cartão");
      return;
    }

    if (loyaltyEnabled && parsedReward <= 0) {
      toast.error("Informe o valor da recompensa para ativar o cartão");
      return;
    }

    setSaving(true);
    try {
      const { data: existing, error: fetchError } = await supabase
        .from("establishment_settings")
        .select("id")
        .eq("establishment_id", establishment!.id)
        .maybeSingle();

      if (fetchError) throw fetchError;

      const payload = {
        establishment_id: establishment!.id,
        loyalty_enabled: loyaltyEnabled,
        loyalty_stamps_required: parsedStamps,
        loyalty_reward_amount: parsedReward > 0 ? parsedReward : 0,
        loyalty_reward_description: rewardDescription,
      };

      const { error } = existing
        ? await supabase.from("establishment_settings").update(payload).eq("id", existing.id)
        : await supabase.from("establishment_settings").insert(payload);

      if (error) throw error;
      toast.success("Configurações salvas!");
    } catch (error) {
      console.error("Error saving loyalty settings:", error);
      toast.error("Erro ao salvar configurações");
    } finally {
      setSaving(false);
    }
  };

  if (loading || loadingData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      <EstablishmentSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="flex-1 overflow-auto">
        <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b px-4 py-3">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2 hover:bg-muted rounded-lg" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-bold text-lg">Cartão Fidelidade</h1>
          </div>
        </header>

        <div className="p-4 lg:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
                    <Gift className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stampsRequired}</p>
                    <p className="text-sm text-muted-foreground">Compras para recompensa</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                    <Users className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{loyaltyEnabled ? "Ativo" : "Inativo"}</p>
                    <p className="text-sm text-muted-foreground">Status</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-xl">
                    <DollarSign className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">
                      R$ {Number(rewardAmount || 0).toFixed(2).replace(".", ",")}
                    </p>
                    <p className="text-sm text-muted-foreground">Crédito na carteira</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Configurações do Cartão Fidelidade</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Ativar Cartão Fidelidade</p>
                  <p className="text-sm text-muted-foreground">Cada pedido pago e entregue pelo app conta como uma compra</p>
                </div>
                <Switch checked={loyaltyEnabled} onCheckedChange={setLoyaltyEnabled} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Compras para receber a recompensa</label>
                <Input
                  type="number"
                  value={stampsRequired}
                  onChange={(e) => setStampsRequired(e.target.value)}
                  placeholder="5"
                  min="1"
                  max="5"
                  step="1"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Valor creditado na carteira (R$)</label>
                <Input
                  type="number"
                  value={rewardAmount}
                  onChange={(e) => setRewardAmount(e.target.value)}
                  placeholder="Ex: 10.00"
                  min="0.01"
                  step="0.01"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Detalhes do benefício (opcional)</label>
                <Input
                  value={rewardDescription}
                  onChange={(e) => setRewardDescription(e.target.value)}
                  placeholder="Ex: crédito válido para o próximo pedido"
                />
              </div>
              <Button className="w-full" onClick={saveSettings} disabled={saving}>
                {saving ? "Salvando..." : "Salvar Configurações"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default EstablishmentLoyaltyCard;
