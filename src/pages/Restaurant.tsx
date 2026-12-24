import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Star, Clock, Bike, Info, Plus, Store, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CartItem, CartOption, useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { isEstablishmentCurrentlyOpen } from "@/lib/businessHours";

type Establishment = Database["public"]["Tables"]["establishments"]["Row"];
type Product = Database["public"]["Tables"]["products"]["Row"];
type ProductCategory = Database["public"]["Tables"]["product_categories"]["Row"];

interface OpeningHours {
  [key: string]: {
    isOpen: boolean;
    openTime: string;
    closeTime: string;
  };
}

const DAYS_PT: Record<string, string> = {
  monday: "Segunda",
  tuesday: "Terça",
  wednesday: "Quarta",
  thursday: "Quinta",
  friday: "Sexta",
  saturday: "Sábado",
  sunday: "Domingo",
};

const Restaurant = () => {
  const { id } = useParams();
  const { addItem, items, total } = useCart();
  const [establishment, setEstablishment] = useState<Establishment | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showHours, setShowHours] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productOptions, setProductOptions] = useState<any[]>([]);
  const [selectedOptions, setSelectedOptions] = useState<any[]>([]);
  const [showProductModal, setShowProductModal] = useState(false);

  const itemCount = items.reduce((sum: number, item: CartItem) => sum + item.quantity, 0);

  useEffect(() => {
    if (id) {
      fetchEstablishment();
      fetchProducts();
      fetchCategories();
    }
  }, [id]);

  const fetchEstablishment = async () => {
    if (!id) return;
    try {
      const { data, error } = await supabase
        .from("establishments")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      setEstablishment(data);
    } catch (error) {
      console.error("Erro ao carregar estabelecimento:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    if (!id) return;
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("establishment_id", id)
        .eq("is_available", true)
        .or("stock_quantity.is.null,stock_quantity.gt.0")
        .order("sort_order");

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Erro ao carregar produtos:", error);
    }
  };

  const fetchCategories = async () => {
    if (!id) return;
    try {
      const { data, error } = await supabase
        .from("product_categories")
        .select("*")
        .eq("establishment_id", id)
        .eq("is_active", true)
        .order("sort_order");

      if (error) throw error;
      setCategories(data || []);
      if (data && data.length > 0) {
        setSelectedCategory(data[0].id);
      }
    } catch (error) {
      console.error("Erro ao carregar categorias:", error);
    }
  };

  const fetchProductDetails = async (productId: string) => {
    try {
      const { data: groups, error } = await supabase
        .from("product_option_groups")
        .select(`
          *,
          product_options (*)
        `)
        .eq("product_id", productId)
        .order("sort_order");

      if (error) throw error;
      setProductOptions(groups || []);
      setSelectedOptions([]);
    } catch (error) {
      console.error("Erro ao carregar opcionais:", error);
    }
  };

  const selectedVariant = selectedOptions.find((option) => option.isVariant);
  const selectedOptionsTotal = selectedOptions.reduce(
    (sum, option) => sum + (option.isVariant ? 0 : Number(option.price)),
    0,
  );
  const selectedProductPrice = selectedVariant?.price ?? Number(selectedProduct?.price || 0);

  const handleProductClick = async (product: Product) => {
    setSelectedProduct(product);
    await fetchProductDetails(product.id);
    setShowProductModal(true);
  };

  const handleConfirmAdd = () => {
    if (!selectedProduct || !id) return;
    if (!canAcceptOrders()) {
      toast.error("O estabelecimento está fechado e não está aceitando pedidos.");
      return;
    }

    if (selectedVariant?.stock_quantity !== null && selectedVariant?.stock_quantity !== undefined) {
      const quantityInCart = items
        .filter((item) => item.id === selectedProduct.id)
        .filter((item) => item.options?.some((option) => option.isVariant && option.id === selectedVariant.id))
        .reduce((quantity, item) => quantity + item.quantity, 0);
      if (quantityInCart >= selectedVariant.stock_quantity) {
        toast.error("Essa variação não tem mais unidades disponíveis.");
        return;
      }
    } else if (selectedProduct.stock_quantity !== null) {
      const quantityInCart = items
        .filter((item) => item.id === selectedProduct.id)
        .reduce((quantity, item) => quantity + item.quantity, 0);
      if (quantityInCart >= selectedProduct.stock_quantity) {
        toast.error("Esse produto não tem mais unidades disponíveis.");
        return;
      }
    }

    // Check required options
    for (const group of productOptions) {
      const selectedInGroup = selectedOptions.filter(opt => opt.groupId === group.id);
      if (group.is_required && selectedInGroup.length < group.min_options) {
        toast.error(`Por favor, selecione pelo menos ${group.min_options} em "${group.name}"`);
        return;
      }
    }

    addItem({
      id: selectedProduct.id,
      name: selectedProduct.name,
      price: selectedVariant?.price ?? Number(selectedProduct.price),
      image: selectedVariant?.image_url || selectedProduct.image_url || "",
      stockQuantity: selectedVariant ? null : selectedProduct.stock_quantity,
      establishmentId: id,
      options: selectedOptions.map((opt): CartOption => ({
        id: opt.id,
        name: opt.name,
        price: opt.isVariant ? 0 : Number(opt.price),
        isVariant: !!opt.isVariant,
        sku: opt.sku || null,
        stockQuantity: opt.stock_quantity ?? null,
        imageUrl: opt.image_url || null,
      }))
    });

    toast.success(`${selectedProduct.name} adicionado ao carrinho!`, {
      position: "bottom-center",
    });
    setShowProductModal(false);
  };

  const toggleOption = (group: any, option: any) => {
    if (!option.is_available || option.stock_quantity === 0) return;

    setSelectedOptions(prev => {
      const isSelected = prev.find(o => o.id === option.id);
      const selectedInGroup = prev.filter(o => o.groupId === group.id);

      if (isSelected) {
        return prev.filter(o => o.id !== option.id);
      }

      if (group.max_options === 1) {
        return [...prev.filter(o => o.groupId !== group.id), {
          ...option,
          groupId: group.id,
          isVariant: group.is_variant_group,
        }];
      }

      if (selectedInGroup.length < group.max_options) {
        return [...prev, { ...option, groupId: group.id, isVariant: group.is_variant_group }];
      }

      return prev;
    });
  };

  const handleAddItem = (product: Product) => {
    if (!id) return;
    if (!canAcceptOrders()) {
      toast.error("O estabelecimento está fechado e não está aceitando pedidos.");
      return;
    }

    // Check if there are items from a different establishment
    const differentEstablishment = items.length > 0 && items.some(item => item.establishmentId !== id);

    if (differentEstablishment) {
      toast.error("Você já possui itens de outro restaurante no carrinho. Limpe o carrinho para adicionar itens deste restaurante.", {
        position: "bottom-center",
        duration: 4000,
      });
      return;
    }

    handleProductClick(product);
  };

  const getOpeningHours = (): OpeningHours | null => {
    if (!establishment?.opening_hours) return null;
    return establishment.opening_hours as unknown as OpeningHours;
  };

  const getCurrentDayStatus = () => {
    const hours = getOpeningHours();
    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const today = days[new Date().getDay()];
    const todayHours = hours?.[today];
    const isOpen = isEstablishmentCurrentlyOpen(establishment?.is_open ?? false, hours);

    return {
      isOpen,
      text: isOpen
        ? todayHours?.isOpen ? `${todayHours.openTime} - ${todayHours.closeTime}` : "Aberto agora"
        : todayHours?.isOpen ? `${todayHours.openTime} - ${todayHours.closeTime}` : "Fechado hoje",
    };
  };

  const canAcceptOrders = () =>
    !!establishment && (
      isEstablishmentCurrentlyOpen(establishment.is_open, establishment.opening_hours)
      || establishment.scheduled_orders_enabled
    );

  const filteredProducts = selectedCategory
    ? products.filter((p: Product) => p.category_id === selectedCategory)
    : products;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-primary"></div>
      </div>
    );
  }

  if (!establishment) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <Store className="w-16 h-16 text-muted-foreground" />
        <h1 className="text-xl font-semibold">Estabelecimento não encontrado</h1>
        <Link to="/">
          <Button>Voltar para início</Button>
        </Link>
      </div>
    );
  }

  const currentStatus = getCurrentDayStatus();
  const openingHours = getOpeningHours();
  const canAddItems = canAcceptOrders();

  return (
    <div className="min-h-screen bg-background">
      {/* Header Image */}
      <div className="relative h-48 md:h-64">
        {establishment.cover_url ? (
          <img
            src={establishment.cover_url}
            alt={establishment.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 to-transparent" />

        {/* Back Button */}
        <Link to="/">
          <Button
            variant="secondary"
            size="icon"
            className="absolute top-4 left-4 rounded-full bg-card/90 backdrop-blur-sm"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
      </div>

      {/* Restaurant Info */}
      <div className="container relative -mt-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-2xl shadow-card p-6"
        >
          <div className="flex gap-4">
            {establishment.logo_url ? (
              <img
                src={establishment.logo_url}
                alt={establishment.name}
                className="w-20 h-20 rounded-xl object-cover shadow-soft"
              />
            ) : (
              <div className="w-20 h-20 rounded-xl bg-muted flex items-center justify-center shadow-soft">
                <Store className="w-8 h-8 text-muted-foreground" />
              </div>
            )}
            <div className="flex-1">
              <h1 className="font-display text-xl md:text-2xl font-bold mb-1">
                {establishment.name}
              </h1>
              <p className="text-sm text-muted-foreground mb-2 capitalize">
                {establishment.category}
              </p>

              <div className="flex flex-wrap items-center gap-3 text-sm">
                <div className="flex items-center gap-1">
                  <Star className="w-4 h-4 fill-warning text-warning" />
                  <span className="font-semibold">{establishment.rating || 0}</span>
                  <span className="text-muted-foreground">
                    ({establishment.total_reviews || 0})
                  </span>
                </div>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>
                    {establishment.min_delivery_time}-{establishment.max_delivery_time} min
                  </span>
                </div>
                <div className="flex items-center gap-1 text-success">
                  <Bike className="w-4 h-4" />
                  <span className="font-medium">
                    {Number(establishment.delivery_fee) === 0
                      ? "Grátis"
                      : `R$ ${Number(establishment.delivery_fee).toFixed(2).replace(".", ",")}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Description */}
          {establishment.description && (
            <div className="flex items-center gap-2 mt-4 p-3 rounded-xl bg-accent/50">
              <Info className="w-4 h-4 text-accent-foreground shrink-0" />
              <p className="text-sm text-accent-foreground">{establishment.description}</p>
            </div>
          )}

          {/* Opening Hours */}
          {openingHours && (
            <div className="mt-4">
              <button
                onClick={() => setShowHours(!showHours)}
                className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <Clock className="w-4 h-4" />
                <span>
                  {currentStatus?.isOpen ? "Aberto" : "Fechado"}
                  {currentStatus?.text && ` • ${currentStatus.text}`}
                </span>
                <span className="text-muted-foreground">
                  {showHours ? "▲" : "▼"}
                </span>
              </button>

              <AnimatePresence>
                {showHours && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 p-3 bg-muted/50 rounded-lg space-y-1">
                      {Object.entries(DAYS_PT).map(([key, label]) => {
                        const dayHours = openingHours[key];
                        return (
                          <div
                            key={key}
                            className="flex justify-between text-sm"
                          >
                            <span className="text-muted-foreground">{label}</span>
                            <span className={dayHours?.isOpen ? "" : "text-muted-foreground"}>
                              {dayHours?.isOpen
                                ? `${dayHours.openTime} - ${dayHours.closeTime}`
                                : "Fechado"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {!currentStatus.isOpen && (
            <p className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {establishment.scheduled_orders_enabled
                ? "Fechado no momento. Você pode agendar seu pedido para o próximo horário de funcionamento."
                : "Fechado no momento e não está aceitando pedidos."}
            </p>
          )}
          {establishment.pickup_enabled && (
            <p className="mt-2 text-sm text-muted-foreground">
              Retirada no estabelecimento disponível
            </p>
          )}

          {/* Address */}
          {(establishment.address || establishment.neighborhood) && (
            <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
              <MapPin className="w-4 h-4" />
              <span>
                {establishment.address}
                {establishment.address && establishment.neighborhood && ", "}
                {establishment.neighborhood}
                {establishment.city && ` - ${establishment.city}`}
              </span>
            </div>
          )}
        </motion.div>

        {/* Category Tabs */}
        {categories.length > 0 && (
          <div className="sticky top-16 z-40 bg-background py-4 -mx-4 px-4 md:mx-0 md:px-0">
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 ${selectedCategory === category.id
                      ? "gradient-primary text-primary-foreground shadow-glow"
                      : "bg-muted text-muted-foreground hover:bg-accent"
                    }`}
                >
                  {(category as any).icon && <span>{(category as any).icon}</span>}
                  {category.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Menu Items */}
        <div className="py-4 space-y-4 pb-32">
          {filteredProducts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Store className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Nenhum produto disponível no momento</p>
            </div>
          ) : (
            filteredProducts.map((product: Product, index: number) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex gap-4 p-4 bg-card rounded-xl shadow-soft hover:shadow-card transition-shadow"
              >
                <div className="flex-1">
                  <div className="flex items-start gap-2">
                    <h3 className="font-semibold">{product.name}</h3>
                    {product.is_featured && (
                      <span className="px-2 py-0.5 text-[10px] font-bold gradient-primary text-primary-foreground rounded-full">
                        TOP
                      </span>
                    )}
                    {(product as any).label_type === "best_seller" && (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-orange-500 text-white rounded-full">
                        MAIS VENDIDO
                      </span>
                    )}
                    {(product as any).label_type === "new" && (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-green-500 text-white rounded-full">
                        NOVO
                      </span>
                    )}
                  </div>
                  {product.description && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {product.description}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    {product.original_price && Number(product.original_price) > Number(product.price) && (
                      <span className="text-sm text-muted-foreground line-through">
                        R$ {Number(product.original_price).toFixed(2).replace(".", ",")}
                      </span>
                    )}
                    <p className="font-display font-bold text-lg text-primary">
                      R$ {Number(product.price).toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                </div>

                <div className="relative shrink-0">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-24 h-24 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-xl bg-muted flex items-center justify-center">
                      <Store className="w-8 h-8 text-muted-foreground" />
                    </div>
                  )}
                  <Button
                    size="icon"
                    variant="hero"
                    className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full"
                    onClick={() => handleAddItem(product)}
                    disabled={!canAddItems}
                    aria-label={canAddItems ? `Adicionar ${product.name}` : "Estabelecimento fechado"}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>

      {/* Cart Footer */}
      <AnimatePresence>
        {itemCount > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-0 right-0 border-t border-border bg-card/95 p-4 backdrop-blur-lg md:bottom-0"
          >
            <div className="container">
              <Link to="/cart">
                <Button variant="hero" size="lg" className="w-full justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-primary-foreground/20 flex items-center justify-center text-sm font-bold">
                      {itemCount}
                    </div>
                    <span>Ver carrinho</span>
                  </div>
                  <span className="font-display font-bold">
                    R$ {total.toFixed(2).replace(".", ",")}
                  </span>
                </Button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Product Details Modal */}
      <AnimatePresence>
        {showProductModal && selectedProduct && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="bg-card w-full max-w-lg rounded-t-3xl md:rounded-3xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="relative h-48 shrink-0">
                {selectedVariant?.image_url || selectedProduct.image_url ? (
                  <img src={selectedVariant?.image_url || selectedProduct.image_url || ""} alt={selectedProduct.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    <Store className="w-12 h-12 text-muted-foreground opacity-20" />
                  </div>
                )}
                <Button 
                  variant="secondary" 
                  size="icon" 
                  className="absolute top-4 right-4 rounded-full"
                  onClick={() => setShowProductModal(false)}
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </Button>
              </div>

              <div className="p-6 overflow-y-auto">
                <h2 className="text-2xl font-bold mb-2">{selectedProduct.name}</h2>
                <p className="text-muted-foreground text-sm mb-4">{selectedProduct.description}</p>
                
                <div className="space-y-6">
                  {productOptions.map((group) => (
                    <div key={group.id} className="space-y-3">
                      <div className="flex items-center justify-between bg-muted/30 p-3 rounded-xl">
                        <div>
                          <h4 className="font-bold">{group.name}</h4>
                          <p className="text-[10px] text-muted-foreground uppercase">
                            {group.is_required ? `Obrigatório • Selecione ${group.min_options}` : `Opcional • Máximo ${group.max_options}`}
                          </p>
                        </div>
                        {group.is_required && (
                          <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-1 rounded">OBRIGATÓRIO</span>
                        )}
                      </div>
                      
                      <div className="space-y-2">
                        {group.product_options?.map((option: any) => {
                          const isSelected = selectedOptions.find(o => o.id === option.id);
                          const outOfStock = option.stock_quantity !== null && option.stock_quantity <= 0;
                          return (
                            <button
                              key={option.id}
                              disabled={!option.is_available || outOfStock}
                              onClick={() => toggleOption(group, option)}
                              className={`w-full flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
                                isSelected ? "border-primary bg-primary/5" : "border-border/50 bg-card hover:border-border"
                              } ${!option.is_available || outOfStock ? "opacity-50 grayscale cursor-not-allowed" : ""}`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${isSelected ? "border-primary bg-primary" : "border-muted-foreground/30"}`}>
                                  {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                                </div>
                                {group.is_variant_group && option.image_url && (
                                  <img src={option.image_url} alt="" className="w-12 h-12 rounded-lg object-cover" />
                                )}
                                <div className="text-left">
                                  <span className="font-medium">{option.name}</span>
                                  {group.is_variant_group && option.stock_quantity !== null && (
                                    <span className="block text-xs text-muted-foreground">
                                      {outOfStock ? "Sem estoque" : `${option.stock_quantity} disponível(is)`}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {(group.is_variant_group || option.price > 0) && (
                                <span className="text-sm font-bold text-primary">
                                  {group.is_variant_group ? "R$ " : "+ R$ "}
                                  {Number(option.price).toFixed(2).replace(".", ",")}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-card border-t shrink-0">
                <Button variant="hero" size="lg" className="w-full h-14 rounded-2xl text-lg font-bold" onClick={handleConfirmAdd} disabled={!canAddItems}>
                  Adicionar • R$ {(selectedProductPrice + selectedOptionsTotal).toFixed(2).replace(".", ",")}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Restaurant;
