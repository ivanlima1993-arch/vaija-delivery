import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Search, Store, Tag } from "lucide-react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAddress } from "@/contexts/AddressContext";

interface CouponOffer {
  id: string;
  code: string;
  description: string | null;
  discount_value: number;
  min_order_value: number | null;
  max_discount: number | null;
  establishment_id: string;
  city_id: string | null;
  establishment: {
    id: string;
    name: string;
    cover_url: string | null;
    category: string | null;
    city_id: string | null;
    is_approved: boolean | null;
  };
}

const Coupons = () => {
  const navigate = useNavigate();
  const { selectedCityId, selectedCityName, isLoading: isCityLoading } = useAddress();
  const [offers, setOffers] = useState<CouponOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchOffers = async () => {
      if (isCityLoading) return;
      setLoading(true);

      const now = new Date().toISOString();
      let query = supabase
        .from("coupons")
        .select(`
          id,
          code,
          description,
          discount_value,
          min_order_value,
          max_discount,
          usage_limit,
          usage_count,
          city_id,
          establishment_id,
          establishment:establishments (
            id,
            name,
            cover_url,
            category,
            city_id,
            is_approved
          )
        `)
        .eq("is_active", true)
        .eq("discount_type", "percentage")
        .not("establishment_id", "is", null)
        .lte("valid_from", now)
        .or(`valid_until.is.null,valid_until.gte.${now}`);

      const { data, error } = await query;
      if (error) {
        console.error("Erro ao carregar cupons:", error);
        setOffers([]);
        setLoading(false);
        return;
      }

      const validOffers = (data || [])
        .filter((coupon: any) => {
          const usageAvailable =
            coupon.usage_limit == null ||
            (coupon.usage_count ?? 0) < coupon.usage_limit;
          return (
            usageAvailable &&
            Number(coupon.discount_value) > 0 &&
            coupon.establishment &&
            coupon.establishment.id &&
            coupon.establishment.is_approved === true &&
            (!selectedCityId ||
              coupon.city_id == null ||
              coupon.city_id === selectedCityId) &&
            (!selectedCityId ||
              coupon.establishment.city_id === selectedCityId)
          );
        })
        .map((coupon: any) => ({
          ...coupon,
          discount_value: Number(coupon.discount_value),
          establishment_id: coupon.establishment_id,
          establishment: coupon.establishment,
        }));

      setOffers(validOffers);
      setLoading(false);
    };

    fetchOffers();
  }, [selectedCityId, isCityLoading]);

  const filteredOffers = offers.filter((offer) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      offer.establishment.name.toLowerCase().includes(term) ||
      offer.code.toLowerCase().includes(term) ||
      (offer.description || "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="min-h-screen bg-background pb-20">
      <Header />
      <header className="sticky top-[64px] z-40 border-b bg-card/95 backdrop-blur">
        <div className="container mx-auto flex h-16 items-center gap-3 px-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold">Cupons de Desconto</h1>
            <p className="text-xs text-muted-foreground">
              {selectedCityName || "Sua cidade"}
            </p>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar loja ou cupom"
            className="pl-10"
          />
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-64 rounded-2xl" />
            ))}
          </div>
        ) : filteredOffers.length === 0 ? (
          <div className="rounded-2xl border bg-card py-16 text-center">
            <Tag className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="font-semibold">Nenhum cupom disponível</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Não há cupons percentuais ativos nesta cidade no momento.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredOffers.map((offer) => (
              <article
                key={offer.id}
                className="overflow-hidden rounded-2xl border bg-card shadow-soft"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/restaurant/${offer.establishment.id}`)}
                  className="w-full text-left"
                >
                  {offer.establishment.cover_url ? (
                    <img
                      src={offer.establishment.cover_url}
                      alt={offer.establishment.name}
                      className="h-40 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-40 items-center justify-center bg-muted">
                      <Store className="h-12 w-12 text-muted-foreground/40" />
                    </div>
                  )}
                  <div className="p-4">
                    <p className="mb-1 text-xs text-muted-foreground">
                      {offer.establishment.category || "Estabelecimento"}
                    </p>
                    <h2 className="text-lg font-bold">{offer.establishment.name}</h2>
                    <div className="mt-4 rounded-xl bg-primary/10 px-4 py-3">
                      <p className="text-2xl font-black text-primary">
                        {offer.discount_value}% OFF
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold">
                        {offer.code}
                      </p>
                      {offer.description && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {offer.description}
                        </p>
                      )}
                    </div>
                    {offer.min_order_value != null && offer.min_order_value > 0 && (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Pedido mínimo: R$ {Number(offer.min_order_value).toFixed(2).replace(".", ",")}
                      </p>
                    )}
                  </div>
                </button>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Coupons;
