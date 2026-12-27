import { useEffect, useState } from "react";
import { CheckCircle2, Lightbulb, Loader2, MapPin, Store } from "lucide-react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface City {
  id: string;
  name: string;
  state: string;
}

const SuggestEstablishment = () => {
  const [cities, setCities] = useState<City[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(true);
  const [citiesError, setCitiesError] = useState(false);
  const [name, setName] = useState("");
  const [cityId, setCityId] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [referencePoint, setReferencePoint] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const fetchCities = async () => {
      const { data, error } = await supabase
        .from("cities")
        .select("id, name, state")
        .eq("is_active", true)
        .not("franchisee_id", "is", null)
        .order("name")
        .order("state");

      if (error) {
        console.error("Error loading cities for establishment suggestion:", error);
        setCitiesError(true);
      } else {
        setCities(data || []);
      }
      setCitiesLoading(false);
    };

    void fetchCities();
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const establishmentName = name.trim();
    const selectedCity = cities.find((city) => city.id === cityId);

    if (establishmentName.length < 2) {
      toast.error("Informe o nome do estabelecimento");
      return;
    }

    if (!selectedCity) {
      toast.error("Selecione uma cidade");
      return;
    }

    const notes = [
      "Sugestão enviada por cliente.",
      neighborhood.trim() ? `Bairro: ${neighborhood.trim()}` : null,
      referencePoint.trim() ? `Ponto de referência: ${referencePoint.trim()}` : null,
    ].filter(Boolean).join("\n");

    setSubmitting(true);
    try {
      const { error } = await supabase.from("prospects").insert({
        name: establishmentName,
        type: "customer_suggestion",
        contact_info: "",
        city: selectedCity.name,
        city_id: selectedCity.id,
        status: "Novo",
        notes,
      });

      if (error) throw error;

      setName("");
      setCityId("");
      setNeighborhood("");
      setReferencePoint("");
      setSubmitted(true);
      toast.success("Sugestão enviada com sucesso!");
    } catch (error) {
      console.error("Error submitting establishment suggestion:", error);
      toast.error("Não foi possível enviar a sugestão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container max-w-3xl py-8 md:py-12">
        <section className="mb-6 rounded-3xl bg-gradient-to-br from-primary to-orange-700 p-6 text-primary-foreground shadow-lg md:p-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <Lightbulb className="h-6 w-6" />
          </div>
          <h1 className="font-display text-3xl font-bold">Sugira um estabelecimento</h1>
          <p className="mt-3 max-w-2xl text-sm text-white/90 md:text-base">
            Conhece um comércio que combina com o Vai Já? Envie os dados para nossa equipe e para
            o franqueado responsável pela cidade.
          </p>
        </section>

        <Card className="border-border/70 shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="h-5 w-5 text-primary" />
              Conte para a gente
            </CardTitle>
            <CardDescription>
              O nome e a cidade são necessários. Bairro e ponto de referência ajudam a localizar o estabelecimento.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {submitted && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Recebemos sua sugestão!</p>
                  <p className="mt-1 text-sm">
                    Ela ficará disponível para o admin e para o franqueado da cidade informada.
                  </p>
                </div>
              </div>
            )}

            {citiesError ? (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
                Não foi possível carregar as cidades. Atualize a página para tentar novamente.
              </div>
            ) : cities.length === 0 && !citiesLoading ? (
              <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                No momento, não há cidades disponíveis para receber sugestões.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="establishment-name">Nome do estabelecimento *</Label>
                  <Input
                    id="establishment-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ex.: Restaurante Sabor da Praça"
                    maxLength={120}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="establishment-city">Cidade *</Label>
                  <Select value={cityId} onValueChange={setCityId} disabled={citiesLoading}>
                    <SelectTrigger id="establishment-city">
                      <SelectValue placeholder={citiesLoading ? "Carregando cidades..." : "Selecione a cidade"} />
                    </SelectTrigger>
                    <SelectContent>
                      {cities.map((city) => (
                        <SelectItem key={city.id} value={city.id}>
                          {city.name} - {city.state}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="establishment-neighborhood">Bairro (opcional)</Label>
                  <Input
                    id="establishment-neighborhood"
                    value={neighborhood}
                    onChange={(event) => setNeighborhood(event.target.value)}
                    placeholder="Ex.: Centro"
                    maxLength={100}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="establishment-reference">Ponto de referência (opcional)</Label>
                  <Textarea
                    id="establishment-reference"
                    value={referencePoint}
                    onChange={(event) => setReferencePoint(event.target.value)}
                    placeholder="Ex.: próximo à praça principal, ao lado da farmácia..."
                    maxLength={300}
                    rows={3}
                  />
                </div>

                <div className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <p>
                    Ao enviar, sua sugestão aparecerá no CRM do admin e na área de leads do franqueado
                    responsável pela cidade. O cadastro do estabelecimento depende de análise da equipe.
                  </p>
                </div>

                <Button type="submit" className="w-full" disabled={submitting || citiesLoading || cities.length === 0}>
                  {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lightbulb className="mr-2 h-4 w-4" />}
                  {submitting ? "Enviando..." : "Enviar sugestão"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default SuggestEstablishment;
