import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Plus, Check, Home, Briefcase, Map, Navigation, Route } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAddress } from "@/contexts/AddressContext";
import MapPicker from "@/components/map/MapPicker";
import { GeocodedAddress, Coordinates } from "@/hooks/useMapbox";
import { useDeliveryFee } from "@/hooks/useDeliveryFee";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";

export interface DeliveryAddress {
  id: string;
  label: string;
  street: string;
  number: string;
  complement?: string;
  neighborhoodId?: string;
  neighborhoodName: string;
  cityId: string;
  cityName: string;
  deliveryFee: number;
  type: "home" | "work" | "other";
  coordinates?: Coordinates;
  distanceKm?: number;
  durationMinutes?: number;
}

interface Neighborhood {
  id: string;
  name: string;
  delivery_fee: number | null;
  city_id: string;
}

interface SignupAddress {
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  coordinates: Coordinates | null;
}

interface DeliveryAddressSelectorProps {
  selectedAddress: DeliveryAddress | null;
  onAddressChange: (address: DeliveryAddress | null) => void;
  registeredAddress: unknown;
  registeredUserId: string | null;
}

const parseSignupAddress = (value: unknown): SignupAddress | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const address = value as Record<string, unknown>;
  const street = typeof address.street === "string" ? address.street.trim() : "";
  const number = typeof address.number === "string" ? address.number.trim() : "";
  const neighborhood = typeof address.neighborhood === "string" ? address.neighborhood.trim() : "";
  const city = typeof address.city === "string" ? address.city.trim() : "";
  const complement = typeof address.complement === "string" ? address.complement.trim() : "";
  const state = typeof address.state === "string" ? address.state.trim() : "";

  if (!street || !number || !neighborhood || !city) return null;

  let coordinates: Coordinates | null = null;
  if (address.coordinates && typeof address.coordinates === "object" && !Array.isArray(address.coordinates)) {
    const rawCoordinates = address.coordinates as Record<string, unknown>;
    if (
      typeof rawCoordinates.latitude === "number" &&
      Number.isFinite(rawCoordinates.latitude) &&
      typeof rawCoordinates.longitude === "number" &&
      Number.isFinite(rawCoordinates.longitude)
    ) {
      coordinates = {
        latitude: rawCoordinates.latitude,
        longitude: rawCoordinates.longitude,
      };
    }
  }

  return { street, number, complement, neighborhood, city, state, coordinates };
};

const normalizeAddressPart = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const DeliveryAddressSelector = ({
  selectedAddress,
  onAddressChange,
  registeredAddress,
  registeredUserId,
}: DeliveryAddressSelectorProps) => {
  const [open, setOpen] = useState(false);
  const [addresses, setAddresses] = useState<DeliveryAddress[]>(() => {
    const saved = localStorage.getItem("deliveryAddresses");
    return saved ? JSON.parse(saved) : [];
  });
  const [signupDeliveryAddress, setSignupDeliveryAddress] = useState<DeliveryAddress | null>(null);
  const initializedSignupUserId = useRef<string | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [neighborhoodsLoadedForCityId, setNeighborhoodsLoadedForCityId] = useState<string | null>(null);
  const [loadingNeighborhoods, setLoadingNeighborhoods] = useState(false);
  const {
    selectedCityId,
    selectedCityName,
    cities,
    setSelectedCityId,
    isLoading: citiesLoading,
  } = useAddress();
  const [addressMode, setAddressMode] = useState<"manual" | "map">("manual");
  const [mapAddress, setMapAddress] = useState<GeocodedAddress | null>(null);
  const { calculateFee } = useDeliveryFee();
  const { establishmentId } = useCart();

  const [newAddress, setNewAddress] = useState<{
    label: string;
    street: string;
    number: string;
    complement: string;
    neighborhoodId: string;
    neighborhoodName: string;
    type: "home" | "work" | "other";
  }>({
    label: "",
    street: "",
    number: "",
    complement: "",
    neighborhoodId: "",
    neighborhoodName: "",
    type: "home",
  });


  // Fetch neighborhoods when city changes
  useEffect(() => {
    const fetchNeighborhoods = async () => {
      if (!selectedCityId) return;

      setLoadingNeighborhoods(true);
      setNeighborhoodsLoadedForCityId(null);
      const { data, error } = await supabase
        .from("neighborhoods")
        .select("id, name, delivery_fee, city_id")
        .eq("city_id", selectedCityId)
        .eq("is_active", true)
        .order("name");

      if (!error && data) {
        setNeighborhoods(data);
      } else if (error) {
        console.error("Erro ao carregar bairros:", error);
        setNeighborhoods([]);
      }
      setNeighborhoodsLoadedForCityId(selectedCityId);
      setLoadingNeighborhoods(false);
    };

    fetchNeighborhoods();
  }, [selectedCityId]);

  // Save addresses to localStorage
  useEffect(() => {
    localStorage.setItem("deliveryAddresses", JSON.stringify(addresses));
  }, [addresses]);

  const getIcon = (type: DeliveryAddress["type"]) => {
    switch (type) {
      case "home":
        return Home;
      case "work":
        return Briefcase;
      default:
        return MapPin;
    }
  };

  const handleSelectAddress = useCallback(async (address: DeliveryAddress) => {
    // If address has coordinates and we have an establishment, try to calculate distance-based fee
    if (address.coordinates && establishmentId) {
      const result = await calculateFee(establishmentId, address.coordinates);
      if (result) {
        const updatedAddress: DeliveryAddress = {
          ...address,
          deliveryFee: result.fee,
          distanceKm: result.distanceKm,
          durationMinutes: result.durationMinutes,
        };
        onAddressChange(updatedAddress);
        setOpen(false);
        return;
      }
    }

    onAddressChange(address);
    setOpen(false);
  }, [establishmentId, calculateFee, onAddressChange]);

  useEffect(() => {
    if (
      !registeredUserId ||
      citiesLoading ||
      !selectedCityId ||
      neighborhoodsLoadedForCityId !== selectedCityId ||
      initializedSignupUserId.current === registeredUserId
    ) {
      return;
    }

    const signupAddress = parseSignupAddress(registeredAddress);
    if (!signupAddress) return;

    const matchingCities = cities.filter(
      (city) => normalizeAddressPart(city.name) === normalizeAddressPart(signupAddress.city)
    );
    const matchedCity =
      matchingCities.find((city) => normalizeAddressPart(city.state) === normalizeAddressPart(signupAddress.state)) ||
      matchingCities[0];

    if (matchedCity && matchedCity.id !== selectedCityId) {
      setSelectedCityId(matchedCity.id);
      return;
    }

    const cityId = matchedCity?.id || selectedCityId;
    const normalizedNeighborhood = normalizeAddressPart(signupAddress.neighborhood);
    const matchingNeighborhood = neighborhoods.find(
      (neighborhood) =>
        neighborhood.city_id === cityId &&
        normalizeAddressPart(neighborhood.name) === normalizedNeighborhood
    );
    const address: DeliveryAddress = {
      id: `signup-${registeredUserId}`,
      label: `${signupAddress.street}, ${signupAddress.number}`,
      street: signupAddress.street,
      number: signupAddress.number,
      complement: signupAddress.complement || undefined,
      neighborhoodId: matchingNeighborhood?.id,
      neighborhoodName: matchingNeighborhood?.name || signupAddress.neighborhood,
      cityId,
      cityName: [signupAddress.city, signupAddress.state].filter(Boolean).join(" - "),
      deliveryFee: matchingNeighborhood?.delivery_fee ?? 5,
      type: "home",
      coordinates: signupAddress.coordinates || undefined,
    };

    initializedSignupUserId.current = registeredUserId;
    setSignupDeliveryAddress(address);
    void handleSelectAddress(address);
  }, [
    registeredAddress,
    registeredUserId,
    citiesLoading,
    selectedCityId,
    neighborhoodsLoadedForCityId,
    cities,
    setSelectedCityId,
    neighborhoods,
    handleSelectAddress,
  ]);

  const handleMapLocationSelect = useCallback((geocoded: GeocodedAddress) => {
    setMapAddress(geocoded);

    // Auto-fill the form fields
    setNewAddress((prev) => ({
      ...prev,
      street: geocoded.street || geocoded.address.split(",")[0] || "",
      neighborhoodName: geocoded.neighborhood || prev.neighborhoodName,
      number: geocoded.number || prev.number,
    }));

    // Auto-select neighborhood if detected and matches
    if (geocoded.neighborhood) {
      const detectedNeighborhood = geocoded.neighborhood.toLowerCase().trim();
      const matchingNeighborhood = neighborhoods.find((n) => {
        const nName = n.name.toLowerCase().trim();
        return nName.includes(detectedNeighborhood) || detectedNeighborhood.includes(nName);
      });

      if (matchingNeighborhood) {
        setNewAddress((prev) => ({
          ...prev,
          neighborhoodId: matchingNeighborhood.id,
          neighborhoodName: matchingNeighborhood.name,
        }));
      } else {
        // If no match in database, still keep the name for the manual input fallback
        setNewAddress((prev) => ({
          ...prev,
          neighborhoodId: "", // Reset ID so user must select one or we use the name
          neighborhoodName: geocoded.neighborhood,
        }));
      }
    }
  }, [neighborhoods]);

  const handleAddAddressManual = () => {
    const hasNeighborhoodList = neighborhoods.length > 0;
    const neighborhood = hasNeighborhoodList
      ? neighborhoods.find((n) => n.id === newAddress.neighborhoodId)
      : null;

    const neighborhoodName = hasNeighborhoodList ? neighborhood?.name : newAddress.neighborhoodName.trim();

    if (newAddress.street && newAddress.number && neighborhoodName && selectedCityId) {
      const address: DeliveryAddress = {
        id: Date.now().toString(),
        label: newAddress.label || `${newAddress.street}, ${newAddress.number}`,
        street: newAddress.street,
        number: newAddress.number,
        complement: newAddress.complement || undefined,
        neighborhoodId: neighborhood?.id,
        neighborhoodName,
        cityId: selectedCityId,
        cityName: selectedCityName || "",
        deliveryFee: neighborhood?.delivery_fee || 0,
        type: newAddress.type,
      };

      saveAddress(address);
    }
  };

  const handleAddAddressFromMap = async () => {
    if (!mapAddress || !selectedCityId) {
      toast.error("Selecione um local no mapa");
      return;
    }

    if (!newAddress.number) {
      toast.error("Informe o número do endereço");
      return;
    }

    const hasNeighborhoodList = neighborhoods.length > 0;
    const neighborhood = hasNeighborhoodList
      ? neighborhoods.find((n) => n.id === newAddress.neighborhoodId)
      : null;

    const neighborhoodName = hasNeighborhoodList
      ? neighborhood?.name
      : (newAddress.neighborhoodName || mapAddress.neighborhood || "").trim();

    if (!neighborhoodName) {
      toast.error("Informe o bairro");
      return;
    }

    let deliveryFee = neighborhood?.delivery_fee || 5;
    let distanceKm: number | undefined;
    let durationMinutes: number | undefined;

    // Calculate distance-based fee if we have establishment
    if (establishmentId && mapAddress.coordinates) {
      const result = await calculateFee(establishmentId, mapAddress.coordinates);
      if (result) {
        deliveryFee = result.fee;
        distanceKm = result.distanceKm;
        durationMinutes = result.durationMinutes;
      }
    }

    const address: DeliveryAddress = {
      id: Date.now().toString(),
      label: newAddress.label || `${mapAddress.street}, ${newAddress.number}`,
      street: mapAddress.street || mapAddress.address.split(",")[0],
      number: newAddress.number,
      complement: newAddress.complement || undefined,
      neighborhoodId: neighborhood?.id,
      neighborhoodName,
      cityId: selectedCityId,
      cityName: mapAddress.city || selectedCityName || "",
      deliveryFee,
      type: newAddress.type,
      coordinates: mapAddress.coordinates,
      distanceKm,
      durationMinutes,
    };

    saveAddress(address);
  };

  const saveAddress = (address: DeliveryAddress) => {
    setAddresses(prev => [...prev, address]);
    onAddressChange(address);
    resetForm();
    setOpen(false);
    toast.success("Endereço salvo com sucesso!");
  };

  const resetForm = () => {
    setNewAddress({
      label: "",
      street: "",
      number: "",
      complement: "",
      neighborhoodId: "",
      neighborhoodName: "",
      type: "home",
    });
    setMapAddress(null);
    setIsAddingNew(false);
    setAddressMode("manual");
  };

  const filteredAddresses = [
    ...addresses,
    ...(signupDeliveryAddress && !addresses.some((address) => address.id === signupDeliveryAddress.id)
      ? [signupDeliveryAddress]
      : []),
  ].filter((address) => address.cityId === selectedCityId);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-4 bg-card rounded-xl shadow-soft"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Entregar em</p>
              {selectedAddress ? (
                <p className="font-semibold text-sm">
                  {selectedAddress.street}, {selectedAddress.number}
                  {selectedAddress.complement && ` - ${selectedAddress.complement}`}
                </p>
              ) : (
                <p className="font-semibold text-destructive">Selecione um endereço</p>
              )}
              {selectedAddress && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{selectedAddress.neighborhoodName}</span>
                  {selectedAddress.distanceKm && (
                    <>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Route className="w-3 h-3" />
                        {selectedAddress.distanceKm.toFixed(1)} km
                      </span>
                    </>
                  )}
                  <span>•</span>
                  <span className="text-success font-medium">
                    R$ {selectedAddress.deliveryFee.toFixed(2).replace(".", ",")}
                  </span>
                </div>
              )}
            </div>
          </div>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => setOpen(true)}>
            {selectedAddress ? "Alterar" : "Selecionar"}
          </Button>
        </div>
      </motion.div>

      <Dialog open={open} onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) resetForm();
      }}>
        <DialogContent className="sm:max-w-lg bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">
              {isAddingNew ? "Novo Endereço" : "Onde você quer receber?"}
            </DialogTitle>
          </DialogHeader>

          <AnimatePresence mode="wait">
            {isAddingNew ? (
              <motion.div
                key="new-address"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <Tabs value={addressMode} onValueChange={(v) => setAddressMode(v as "manual" | "map")}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="manual" className="gap-2">
                      <MapPin className="w-4 h-4" />
                      Manual
                    </TabsTrigger>
                    <TabsTrigger value="map" className="gap-2">
                      <Map className="w-4 h-4" />
                      No mapa
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="map" className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Navigation className="w-4 h-4" />
                        Arraste o pino ou clique no mapa
                      </Label>
                      <MapPicker
                        onLocationSelect={handleMapLocationSelect}
                        height="250px"
                        cityName={selectedCityName}
                      />
                    </div>

                    {mapAddress && (
                      <div className="p-3 bg-accent/50 rounded-lg text-sm">
                        <p className="font-medium">{mapAddress.address}</p>
                        {mapAddress.neighborhood && (
                          <p className="text-muted-foreground">Detectado: {mapAddress.neighborhood}</p>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="street-map">Rua *</Label>
                      <Input
                        id="street-map"
                        placeholder="Nome da rua"
                        value={newAddress.street}
                        onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                        className="bg-background"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="neighborhood-map">Bairro *</Label>

                      {loadingNeighborhoods ? (
                        <div className="p-3 rounded-lg bg-muted text-sm text-muted-foreground">Carregando bairros...</div>
                      ) : neighborhoods.length > 0 ? (
                        <Select
                          value={newAddress.neighborhoodId}
                          onValueChange={(value) => {
                            const n = neighborhoods.find((neighborhood) => neighborhood.id === value);
                            setNewAddress({
                              ...newAddress,
                              neighborhoodId: value,
                              neighborhoodName: n?.name || ""
                            });
                          }}
                        >
                          <SelectTrigger className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50">
                            <SelectValue placeholder="Selecione o bairro" />
                          </SelectTrigger>
                          <SelectContent className="bg-popover border border-border z-50 max-h-[200px]">
                            {/* Show suggested neighborhood first if detected from map */}
                            {mapAddress?.neighborhood && (() => {
                              const suggestedNeighborhood = neighborhoods.find(
                                (n) =>
                                  n.name.toLowerCase().includes(mapAddress.neighborhood?.toLowerCase() || "") ||
                                  mapAddress.neighborhood?.toLowerCase().includes(n.name.toLowerCase())
                              );
                              if (suggestedNeighborhood) {
                                return (
                                  <SelectItem
                                    key={`suggested-${suggestedNeighborhood.id}`}
                                    value={suggestedNeighborhood.id}
                                    className="bg-primary/10 font-medium"
                                  >
                                    ⭐ {suggestedNeighborhood.name} (Sugerido)
                                  </SelectItem>
                                );
                              }
                              return null;
                            })()}
                            {neighborhoods
                              .filter((n) => {
                                // Don't show duplicate if already suggested
                                if (mapAddress?.neighborhood) {
                                  const isSuggested =
                                    n.name.toLowerCase().includes(mapAddress.neighborhood?.toLowerCase() || "") ||
                                    mapAddress.neighborhood?.toLowerCase().includes(n.name.toLowerCase());
                                  return !isSuggested;
                                }
                                return true;
                              })
                              .map((neighborhood) => (
                                <SelectItem key={neighborhood.id} value={neighborhood.id}>
                                  {neighborhood.name} - R$ {(neighborhood.delivery_fee || 0).toFixed(2).replace(".", ",")}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id="neighborhood-map"
                          placeholder={mapAddress?.neighborhood ? mapAddress.neighborhood : "Ex: Centro"}
                          value={newAddress.neighborhoodName}
                          onChange={(e) =>
                            setNewAddress({ ...newAddress, neighborhoodName: e.target.value, neighborhoodId: "" })
                          }
                        />
                      )}

                      {mapAddress?.neighborhood && neighborhoods.length > 0 &&
                        !neighborhoods.some(
                          (n) =>
                            n.name.toLowerCase().includes(mapAddress.neighborhood?.toLowerCase() || "") ||
                            mapAddress.neighborhood?.toLowerCase().includes(n.name.toLowerCase())
                        ) && (
                          <p className="text-xs text-muted-foreground">
                            Bairro "{mapAddress.neighborhood}" não encontrado. Selecione o mais próximo.
                          </p>
                        )}

                      {!loadingNeighborhoods && neighborhoods.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          Não há bairros cadastrados para esta cidade — você pode digitar o bairro.
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="number-map">Número *</Label>
                        <Input
                          id="number-map"
                          placeholder="123"
                          value={newAddress.number}
                          onChange={(e) => setNewAddress({ ...newAddress, number: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="complement-map">Complemento</Label>
                        <Input
                          id="complement-map"
                          placeholder="Apto, Bloco..."
                          value={newAddress.complement}
                          onChange={(e) => setNewAddress({ ...newAddress, complement: e.target.value })}
                        />
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="manual" className="space-y-4 mt-4">
                    <div className="space-y-2">
                      <Label>Cidade</Label>
                      <div className="p-3 rounded-lg bg-muted text-sm text-zinc-900 dark:text-zinc-50">
                        {selectedCityName || "Nenhuma cidade selecionada"}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="neighborhood">Bairro *</Label>

                      {loadingNeighborhoods ? (
                        <div className="p-3 rounded-lg bg-muted text-sm text-muted-foreground">Carregando bairros...</div>
                      ) : neighborhoods.length > 0 ? (
                        <Select
                          value={newAddress.neighborhoodId}
                          onValueChange={(value) =>
                            setNewAddress({ ...newAddress, neighborhoodId: value, neighborhoodName: "" })
                          }
                        >
                          <SelectTrigger className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50">
                            <SelectValue placeholder="Selecione o bairro" />
                          </SelectTrigger>
                          <SelectContent className="bg-popover border border-border z-50">
                            {neighborhoods.map((neighborhood) => (
                              <SelectItem key={neighborhood.id} value={neighborhood.id}>
                                {neighborhood.name} - Taxa: R$ {(neighborhood.delivery_fee || 0).toFixed(2).replace(".", ",")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id="neighborhood"
                          placeholder="Ex: Centro"
                          value={newAddress.neighborhoodName}
                          onChange={(e) =>
                            setNewAddress({ ...newAddress, neighborhoodName: e.target.value, neighborhoodId: "" })
                          }
                        />
                      )}

                      {!loadingNeighborhoods && neighborhoods.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          Não há bairros cadastrados para esta cidade — você pode digitar o bairro.
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2 space-y-2">
                        <Label htmlFor="street">Rua *</Label>
                        <Input
                          id="street"
                          placeholder="Nome da rua"
                          value={newAddress.street}
                          onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="number">Nº *</Label>
                        <Input
                          id="number"
                          placeholder="123"
                          value={newAddress.number}
                          onChange={(e) => setNewAddress({ ...newAddress, number: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="complement">Complemento</Label>
                      <Input
                        id="complement"
                        placeholder="Apto, Bloco, Casa..."
                        value={newAddress.complement}
                        onChange={(e) => setNewAddress({ ...newAddress, complement: e.target.value })}
                      />
                    </div>
                  </TabsContent>
                </Tabs>

                {/* Common fields for both modes */}
                <div className="space-y-2">
                  <Label htmlFor="label">Apelido</Label>
                  <Input
                    id="label"
                    placeholder="Ex: Casa, Trabalho..."
                    value={newAddress.label}
                    onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <div className="flex gap-2">
                    {([
                      { value: "home" as const, label: "Casa", icon: Home },
                      { value: "work" as const, label: "Trabalho", icon: Briefcase },
                      { value: "other" as const, label: "Outro", icon: MapPin },
                    ]).map((type) => (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() => setNewAddress({ ...newAddress, type: type.value })}
                        className={`flex-1 p-2 rounded-lg border-2 transition-all ${newAddress.type === type.value
                          ? "border-primary bg-primary/10"
                          : "border-transparent bg-muted"
                          }`}
                      >
                        <type.icon className={`w-4 h-4 mx-auto mb-1 ${newAddress.type === type.value ? "text-primary" : "text-muted-foreground"
                          }`} />
                        <p className="text-xs">{type.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={resetForm}
                  >
                    Cancelar
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={addressMode === "map" ? handleAddAddressFromMap : handleAddAddressManual}
                    disabled={
                      addressMode === "map"
                        ? !mapAddress || !newAddress.number || (neighborhoods.length > 0 ? !newAddress.neighborhoodId : !newAddress.neighborhoodName.trim() && !(mapAddress?.neighborhood || "").trim())
                        : !newAddress.street || !newAddress.number || (neighborhoods.length > 0 ? !newAddress.neighborhoodId : !newAddress.neighborhoodName.trim())
                    }
                  >
                    Salvar Endereço
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="address-list"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-3"
              >
                {filteredAddresses.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Endereços salvos em {selectedCityName}
                    </p>
                    {filteredAddresses.map((address) => {
                      const Icon = getIcon(address.type);
                      const isSelected = selectedAddress?.id === address.id;
                      return (
                        <button
                          key={address.id}
                          onClick={() => handleSelectAddress(address)}
                          className={`w-full flex items-center gap-3 p-4 rounded-xl transition-colors text-left ${isSelected
                            ? "bg-primary/10 ring-2 ring-primary"
                            : "bg-muted hover:bg-accent"
                            }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isSelected ? "bg-primary text-primary-foreground" : "bg-card"
                              }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">{address.label}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {address.street}, {address.number}
                              {address.complement ? ` - ${address.complement}` : ""} • {address.neighborhoodName}
                            </p>
                            <div className="flex items-center gap-2 text-xs">
                              {address.distanceKm && (
                                <span className="text-muted-foreground flex items-center gap-1">
                                  <Route className="w-3 h-3" />
                                  {address.distanceKm.toFixed(1)} km
                                </span>
                              )}
                              <span className="text-success font-medium">
                                R$ {address.deliveryFee.toFixed(2).replace(".", ",")}
                              </span>
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-5 h-5 text-primary shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {filteredAddresses.length === 0 && (
                  <div className="text-center py-6">
                    <MapPin className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                    <p className="text-muted-foreground text-sm">
                      Nenhum endereço salvo em {selectedCityName}
                    </p>
                  </div>
                )}

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setIsAddingNew(true)}
                  disabled={!selectedCityId}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Adicionar novo endereço
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DeliveryAddressSelector;
