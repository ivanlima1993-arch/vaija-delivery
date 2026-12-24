import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import RestaurantCard from "@/components/home/RestaurantCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useFavorites } from "@/contexts/FavoritesContext";
import { supabase } from "@/integrations/supabase/client";

interface FavoriteEstablishment {
  id: string;
  name: string;
  cover_url: string | null;
  category: string;
  rating: number | null;
  min_delivery_time: number | null;
  max_delivery_time: number | null;
  delivery_fee: number | null;
  is_open: boolean | null;
}

const Favorites = () => {
  const { favoriteIds } = useFavorites();
  const [establishments, setEstablishments] = useState<FavoriteEstablishment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let isCurrentRequest = true;

    const fetchFavorites = async () => {
      setHasError(false);

      if (favoriteIds.length === 0) {
        setEstablishments([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const { data, error } = await supabase
        .from("establishments")
        .select("id, name, cover_url, category, rating, min_delivery_time, max_delivery_time, delivery_fee, is_open")
        .eq("is_approved", true)
        .in("id", favoriteIds);

      if (!isCurrentRequest) return;

      if (error) {
        console.error("Error fetching favorite establishments:", error);
        setHasError(true);
        setEstablishments([]);
      } else {
        setEstablishments(data ?? []);
      }
      setIsLoading(false);
    };

    fetchFavorites();
    return () => {
      isCurrentRequest = false;
    };
  }, [favoriteIds]);

  const formatDeliveryTime = (min: number | null, max: number | null) => {
    if (!min && !max) return "30-45 min";
    if (!max) return `${min} min`;
    return `${min}-${max} min`;
  };

  const restaurants = establishments.map((establishment) => ({
    id: establishment.id,
    name: establishment.name,
    image: establishment.cover_url || "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500&h=300&fit=crop",
    category: establishment.category,
    rating: establishment.rating || 0,
    deliveryTime: formatDeliveryTime(establishment.min_delivery_time, establishment.max_delivery_time),
    deliveryFee: !establishment.delivery_fee
      ? "Grátis"
      : `R$ ${establishment.delivery_fee.toFixed(2).replace(".", ",")}`,
    isOpen: establishment.is_open ?? false,
  }));

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container py-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold">Meus Favoritos</h1>
          <p className="text-muted-foreground">Estabelecimentos salvos neste aparelho</p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((index) => (
              <div key={index} className="overflow-hidden rounded-2xl bg-card">
                <Skeleton className="aspect-[16/10] w-full" />
                <div className="space-y-3 p-4">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : hasError ? (
          <p role="alert" className="py-12 text-center text-destructive">
            Não foi possível carregar seus favoritos. Tente novamente mais tarde.
          </p>
        ) : restaurants.length === 0 ? (
          <div className="py-12 text-center">
            <Heart className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">Você ainda não adicionou estabelecimentos aos favoritos.</p>
            <Button asChild className="mt-4">
              <Link to="/restaurantes">Explorar estabelecimentos</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3 xl:grid-cols-4">
            {restaurants.map((restaurant, index) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} index={index} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Favorites;
