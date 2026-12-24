import { createContext, useContext, useState, type ReactNode } from "react";
import { toast } from "sonner";

const FAVORITES_STORAGE_KEY = "favoriteEstablishmentIds";

interface FavoritesContextValue {
  favoriteIds: string[];
  toggleFavorite: (establishmentId: string) => void;
}

const FavoritesContext = createContext<FavoritesContextValue | undefined>(undefined);

const readFavoriteIds = (): string[] => {
  try {
    const storedValue = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!storedValue) return [];

    const parsedValue: unknown = JSON.parse(storedValue);
    if (Array.isArray(parsedValue) && parsedValue.every((id) => typeof id === "string")) {
      return parsedValue;
    }
    console.error("Invalid favorite establishment IDs in local storage.");
  } catch (error) {
    console.error("Failed to read favorite establishment IDs from local storage:", error);
  }

  return [];
};

export const FavoritesProvider = ({ children }: { children: ReactNode }) => {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(readFavoriteIds);

  const toggleFavorite = (establishmentId: string) => {
    const nextFavoriteIds = favoriteIds.includes(establishmentId)
      ? favoriteIds.filter((id) => id !== establishmentId)
      : [...favoriteIds, establishmentId];

    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextFavoriteIds));
      setFavoriteIds(nextFavoriteIds);
    } catch (error) {
      console.error("Failed to save favorite establishment IDs:", error);
      toast.error("Não foi possível salvar seus favoritos neste aparelho.");
    }
  };

  return (
    <FavoritesContext.Provider value={{ favoriteIds, toggleFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites must be used within a FavoritesProvider");
  }
  return context;
};
