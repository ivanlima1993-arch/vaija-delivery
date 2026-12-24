import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Plus, Minus, Trash2, Clock, Bike, Loader2, QrCode, Store, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import DeliveryAddressSelector, { DeliveryAddress } from "@/components/cart/DeliveryAddressSelector";
import { CouponInput, calculateCouponDiscount } from "@/components/cart/CouponInput";
import { RegionalPromotions } from "@/components/cart/RegionalPromotions";
import PaymentMethodSelector from "@/components/cart/PaymentMethodSelector";
import AsaasPixModal from "@/components/cart/AsaasPixModal";
import AsaasCreditCardModal, { type CardData } from "@/components/cart/AsaasCreditCardModal";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { isEstablishmentCurrentlyOpen, isWithinOpeningHours } from "@/lib/businessHours";
import type { Database } from "@/integrations/supabase/types";

type CheckoutEstablishment = Pick<
  Database["public"]["Tables"]["establishments"]["Row"],
  | "id"
  | "name"
  | "address"
  | "neighborhood"
  | "city"
  | "city_id"
  | "is_open"
  | "opening_hours"
  | "pickup_enabled"
  | "scheduled_orders_enabled"
>;

const fetchCheckoutEstablishment = async (id: string) => {
  const { data, error } = await supabase
    .from("establishments")
    .select("id, name, address, neighborhood, city, city_id, is_open, opening_hours, pickup_enabled, scheduled_orders_enabled")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
};

const formatDateTimeLocal = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_value: number | null;
  max_discount: number | null;
}

interface Promotion {
  id: string;
  title: string;
  description: string | null;
  discount_type: "percentage" | "fixed" | "free_delivery";
  discount_value: number;
  min_order_value: number | null;
}

const Cart = () => {
  const { items, updateQuantity, removeItem, total, clearCart, establishmentId } = useCart();
  const [selectedPayment, setSelectedPayment] = useState("pix");
  const [fulfillmentType, setFulfillmentType] = useState<"delivery" | "pickup">("delivery");
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [checkoutEstablishment, setCheckoutEstablishment] = useState<CheckoutEstablishment | null>(null);
  const [checkoutEstablishmentLoading, setCheckoutEstablishmentLoading] = useState(true);
  const [cashChangeNeeded, setCashChangeNeeded] = useState(false);
  const [cashReceived, setCashReceived] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddress | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [appliedPromotion, setAppliedPromotion] = useState<Promotion | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pixModalOpen, setPixModalOpen] = useState(false);
  const [pixData, setPixData] = useState<{ paymentId: string; pixQrCode: string; pixCopyPaste: string } | null>(null);
  const [creditCardModalOpen, setCreditCardModalOpen] = useState(false);
  const [processingCard, setProcessingCard] = useState(false);
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);
  const [cpf, setCpf] = useState("");
  const [userProfileLoading, setUserProfileLoading] = useState(false);
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const deliveryFee = deliveryAddress?.deliveryFee ?? 0;
  const couponDiscount = calculateCouponDiscount(appliedCoupon, total);

  const getPromotionDiscount = () => {
    if (!appliedPromotion) return { discount: 0, freeDelivery: false };
    if (appliedPromotion.discount_type === "free_delivery") return { discount: 0, freeDelivery: true };
    if (appliedPromotion.discount_type === "percentage") return { discount: (total * appliedPromotion.discount_value) / 100, freeDelivery: false };
    return { discount: appliedPromotion.discount_value, freeDelivery: false };
  };

  const { discount: promotionDiscount, freeDelivery } = getPromotionDiscount();
  const totalDiscount = couponDiscount + promotionDiscount;
  const finalDeliveryFee = fulfillmentType === "pickup" || freeDelivery ? 0 : deliveryFee;
  const finalTotal = Math.max(0, total - totalDiscount) + finalDeliveryFee;
  const cashReceivedAmount = Number(cashReceived.replace(",", "."));
  const cashChange = cashReceivedAmount - finalTotal;
  const getVariantQuantityInCart = (variantId: string) =>
    items
      .filter((cartItem) => cartItem.options?.some((option) => option.isVariant && option.id === variantId))
      .reduce((quantity, cartItem) => quantity + cartItem.quantity, 0);
  const getProductQuantityInCart = (productId: string) =>
    items
      .filter((cartItem) => cartItem.id === productId)
      .reduce((quantity, cartItem) => quantity + cartItem.quantity, 0);

  const isOnlinePayment = selectedPayment === "pix" || selectedPayment === "credit_card";
  const storeIsOpen = checkoutEstablishment
    ? isEstablishmentCurrentlyOpen(checkoutEstablishment.is_open, checkoutEstablishment.opening_hours)
    : false;
  const isScheduledOrder = !!checkoutEstablishment && (
    !storeIsOpen || (checkoutEstablishment.scheduled_orders_enabled && scheduleMode)
  );
  const minimumScheduledAt = formatDateTimeLocal(new Date());

  useEffect(() => {
    let active = true;

    if (!establishmentId) {
      setCheckoutEstablishment(null);
      setCheckoutEstablishmentLoading(false);
      return () => { active = false; };
    }

    setCheckoutEstablishmentLoading(true);
    fetchCheckoutEstablishment(establishmentId)
      .then((data) => {
        if (active) setCheckoutEstablishment(data);
      })
      .catch((error) => {
        console.error("Erro ao verificar o estabelecimento:", error);
        if (active) setCheckoutEstablishment(null);
      })
      .finally(() => {
        if (active) setCheckoutEstablishmentLoading(false);
      });

    return () => { active = false; };
  }, [establishmentId]);

  const createOrder = async (
    paymentStatus: string,
    store: CheckoutEstablishment,
    scheduledFor: string | null,
  ) => {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("user_id", user!.id)
      .single();

    const fullAddress = fulfillmentType === "pickup"
      ? `Retirada no estabelecimento - ${[store.address, store.neighborhood, store.city].filter(Boolean).join(", ")}`
      : `${deliveryAddress!.street}, ${deliveryAddress!.number}${deliveryAddress!.complement ? ` - ${deliveryAddress!.complement}` : ""}, ${deliveryAddress!.neighborhoodName}, ${deliveryAddress!.cityName}`;

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        customer_id: user!.id,
        customer_name: profile?.full_name || "Cliente",
        customer_phone: profile?.phone || "",
        establishment_id: establishmentId!,
        delivery_address: fullAddress,
        delivery_latitude: fulfillmentType === "delivery" ? deliveryAddress!.coordinates?.latitude || null : null,
        delivery_longitude: fulfillmentType === "delivery" ? deliveryAddress!.coordinates?.longitude || null : null,
        subtotal: total,
        delivery_fee: finalDeliveryFee,
        discount: totalDiscount,
        total: finalTotal,
        fulfillment_type: fulfillmentType,
        scheduled_at: scheduledFor,
        payment_method: selectedPayment as "pix" | "credit_card" | "debit_card" | "cash" | "wallet" | "pix_on_delivery",
        notes: selectedPayment === "cash" && cashChangeNeeded
          ? `Troco para R$ ${cashReceivedAmount.toFixed(2).replace(".", ",")} (troco: R$ ${cashChange.toFixed(2).replace(".", ",")})`
          : null,
        status: "pending",
        payment_status: paymentStatus,
      })
      .select()
      .single();

    if (orderError) throw orderError;

    const orderItems = items.map((item) => ({
      order_id: order.id,
      product_id: item.id,
      product_name: item.name,
      product_price: item.price,
      quantity: item.quantity,
      subtotal: (item.price + (item.options?.reduce((sum, opt) => sum + opt.price, 0) || 0)) * item.quantity,
      notes: item.notes || null,
      options: item.options || [],
    }));

    const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
    if (itemsError) {
      const { error: cleanupError } = await supabase.rpc("delete_empty_order_after_item_failure", {
        p_order_id: order.id,
      });
      if (cleanupError) {
        console.error("Não foi possível remover o pedido sem itens:", cleanupError);
      }
      throw itemsError;
    }

    return order;
  };

  const [userBalance, setUserBalance] = useState(0);

  useEffect(() => {
    if (user) fetchBalance();
  }, [user]);

  const fetchBalance = async () => {
    setUserProfileLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("wallet_balance, cpf_cnpj")
      .eq("user_id", user!.id)
      .single();
    if (data) {
      setUserBalance(Number(data.wallet_balance));
      setCpf(data.cpf_cnpj || "");
    }
    setUserProfileLoading(false);
  };

  const handleCheckout = async () => {
    if (authLoading) return;
    if (!user) {
      toast.error("Faça login para finalizar o pedido");
      navigate("/auth");
      return;
    }
    if (!establishmentId) {
      toast.error("Erro ao identificar o estabelecimento");
      return;
    }

    if (fulfillmentType === "delivery" && !deliveryAddress) {
      toast.error("Selecione um endereço de entrega");
      return;
    }

    if (selectedPayment === "wallet" && finalTotal > userBalance) {
      toast.error("Saldo insuficiente na carteira digital");
      return;
    }

    if (selectedPayment === "cash" && cashChangeNeeded) {
      if (!Number.isFinite(cashReceivedAmount) || cashReceivedAmount <= 0) {
        toast.error("Informe o valor para o qual precisa de troco");
        return;
      }
      if (cashReceivedAmount < finalTotal) {
        toast.error("O valor informado precisa ser igual ou maior que o total do pedido");
        return;
      }
    }

    if (isOnlinePayment && (!cpf || cpf.length < 11)) {
      toast.error("CPF/CNPJ é obrigatório para pagamentos online");
      return;
    }

    try {
      setIsSubmitting(true);
      const store = await fetchCheckoutEstablishment(establishmentId);
      setCheckoutEstablishment(store);

      if (fulfillmentType === "pickup" && !store.pickup_enabled) {
        toast.error("A retirada não está disponível neste estabelecimento.");
        return;
      }

      const openNow = isEstablishmentCurrentlyOpen(store.is_open, store.opening_hours);
      const shouldSchedule = !openNow || (store.scheduled_orders_enabled && scheduleMode);
      if (!openNow && !store.scheduled_orders_enabled) {
        toast.error("O estabelecimento está fechado e não está aceitando pedidos.");
        return;
      }

      let scheduledFor: string | null = null;
      if (shouldSchedule) {
        const requestedTime = scheduledAt ? new Date(scheduledAt) : null;
        if (!store.scheduled_orders_enabled) {
          toast.error("O estabelecimento não aceita pedidos agendados.");
          return;
        }
        if (!requestedTime || !Number.isFinite(requestedTime.getTime()) || requestedTime <= new Date()) {
          toast.error("Escolha uma data e horário futuros para o pedido.");
          return;
        }
        if (!isWithinOpeningHours(requestedTime, store.opening_hours)) {
          toast.error("Escolha um horário dentro do funcionamento do estabelecimento.");
          return;
        }
        scheduledFor = requestedTime.toISOString();
      }

      if (selectedPayment === "pix") {
        // Create order first with pending payment
        const order = await createOrder("awaiting_payment", store, scheduledFor);
        setCurrentOrderId(order.id);

        // Create PIX payment via Asaas
        const { data, error } = await supabase.functions.invoke("asaas-payment", {
          body: {
            action: "create_pix",
            orderId: order.id,
            amount: finalTotal,
            cpfCnpj: cpf,
          },
        });

        if (error || data?.error) throw new Error(data?.error || "Erro ao criar pagamento PIX");

        setPixData({
          paymentId: data.paymentId,
          pixQrCode: data.pixQrCode,
          pixCopyPaste: data.pixCopyPaste,
        });
        setPixModalOpen(true);
      } else if (selectedPayment === "credit_card") {
        // Show credit card form
        const order = await createOrder("awaiting_payment", store, scheduledFor);
        setCurrentOrderId(order.id);
        setCreditCardModalOpen(true);
      } else if (selectedPayment === "wallet") {
        // Create the order as pending and atomically debit through a trusted database function.
        const order = await createOrder("pending", store, scheduledFor);
        const { error: paymentError } = await supabase.rpc("pay_order_with_wallet", {
          p_order_id: order.id,
          p_amount: finalTotal,
        });

        if (paymentError) throw paymentError;

        toast.success("Pedido pago com saldo digital! 🎉");
        clearCart();
        navigate(`/pedido/${order.id}`);
      } else {
        // Offline payment
        const order = await createOrder("pending", store, scheduledFor);
        toast.success("Pedido realizado com sucesso! 🎉", {
          description: "Você receberá atualizações sobre seu pedido.",
        });
        clearCart();
        navigate(`/pedido/${order.id}`);
      }
    } catch (error: any) {
      console.error("Erro ao criar pedido:", error);
      const message = error?.message || "Erro ao finalizar pedido. Tente novamente.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreditCardSubmit = async (cardData: CardData) => {
    if (!currentOrderId) return;
    setProcessingCard(true);

    try {
      const { data, error } = await supabase.functions.invoke("asaas-payment", {
        body: {
          action: "create_credit_card",
          orderId: currentOrderId,
          amount: finalTotal,
          cardHolder: cardData.cardHolder,
          cardNumber: cardData.cardNumber,
          expiryMonth: cardData.expiryMonth,
          expiryYear: cardData.expiryYear,
          ccv: cardData.ccv,
          holderInfo: {
            cpfCnpj: cardData.cpfCnpj,
            phone: cardData.phone,
            postalCode: cardData.postalCode,
            addressNumber: cardData.addressNumber,
          },
        },
      });

      if (error || data?.error) throw new Error(data?.error || "Erro no pagamento");

      if (data.status === "CONFIRMED" || data.status === "RECEIVED") {
        toast.success("Pagamento aprovado! 🎉");
        clearCart();
        navigate(`/pedido/${currentOrderId}`);
      } else if (data.status === "PENDING") {
        toast.success("Pedido realizado! Pagamento em processamento.");
        clearCart();
        navigate(`/pedido/${currentOrderId}`);
      } else {
        toast.error("Pagamento recusado. Verifique os dados do cartão.");
      }
    } catch (error) {
      console.error("Credit card payment error:", error);
      toast.error("Erro no pagamento. Verifique os dados e tente novamente.");
    } finally {
      setProcessingCard(false);
    }
  };

  const handlePixConfirmed = async () => {
    if (currentOrderId) {
      clearCart();
      navigate(`/pedido/${currentOrderId}`);
    }
  };

  const handlePixClosed = () => {
    setPixModalOpen(false);
    if (currentOrderId) {
      clearCart();
      navigate(`/pedido/${currentOrderId}`);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-lg border-b border-border text-card-foreground">
          <div className="container flex items-center gap-4 h-16">
            <Link to="/"><Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button></Link>
            <h1 className="font-display font-bold text-lg">Carrinho</h1>
          </div>
        </header>
        <div className="container py-20 text-center">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="max-w-sm mx-auto">
            <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-muted flex items-center justify-center">
              <Bike className="w-12 h-12 text-muted-foreground" />
            </div>
            <h2 className="font-display text-xl font-bold mb-2">Carrinho vazio</h2>
            <p className="text-muted-foreground mb-6">Adicione itens de um restaurante para começar seu pedido.</p>
            <Link to="/"><Button variant="hero" size="lg">Explorar restaurantes</Button></Link>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-40">
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-lg border-b border-border text-card-foreground">
        <div className="container flex items-center gap-4 h-16">
          <Link to="/"><Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button></Link>
          <h1 className="font-display font-bold text-lg">Carrinho</h1>
        </div>
      </header>

      <div className="container py-6 space-y-6 text-card-foreground">
        {checkoutEstablishment && (
          <div className="bg-card rounded-xl shadow-soft p-4 space-y-3">
            <h2 className="font-display font-bold">Como deseja receber?</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                type="button"
                variant={fulfillmentType === "delivery" ? "default" : "outline"}
                onClick={() => setFulfillmentType("delivery")}
              >
                <Bike className="w-4 h-4 mr-2" />
                Entrega
              </Button>
              {checkoutEstablishment.pickup_enabled && (
                <Button
                  type="button"
                  variant={fulfillmentType === "pickup" ? "default" : "outline"}
                  onClick={() => setFulfillmentType("pickup")}
                >
                  <Store className="w-4 h-4 mr-2" />
                  Retirada na loja
                </Button>
              )}
            </div>
            {fulfillmentType === "pickup" && (
              <p className="text-sm text-muted-foreground">
                Retire seu pedido em {[
                  checkoutEstablishment.address,
                  checkoutEstablishment.neighborhood,
                  checkoutEstablishment.city,
                ].filter(Boolean).join(", ")}.
              </p>
            )}
          </div>
        )}

        {fulfillmentType === "delivery" && (
          <DeliveryAddressSelector
            selectedAddress={deliveryAddress}
            onAddressChange={setDeliveryAddress}
            registeredAddress={user?.user_metadata?.delivery_address}
            registeredUserId={user?.id ?? null}
          />
        )}

        {checkoutEstablishment && !storeIsOpen && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
            <p className="font-semibold text-destructive">Estabelecimento fechado no momento.</p>
            <p className="mt-1 text-muted-foreground">
              {checkoutEstablishment.scheduled_orders_enabled
                ? "Agende entrega ou retirada para um horário de funcionamento."
                : "O estabelecimento não está aceitando pedidos agora."}
            </p>
          </div>
        )}

        {checkoutEstablishment?.scheduled_orders_enabled && storeIsOpen && (
          <div className="bg-card rounded-xl shadow-soft p-4 space-y-3">
            <h2 className="font-display font-bold">Quando deseja receber?</h2>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant={!scheduleMode ? "default" : "outline"}
                onClick={() => {
                  setScheduleMode(false);
                  setScheduledAt("");
                }}
              >
                Assim que possível
              </Button>
              <Button
                type="button"
                variant={scheduleMode ? "default" : "outline"}
                onClick={() => setScheduleMode(true)}
              >
                <Calendar className="w-4 h-4 mr-2" />
                Agendar
              </Button>
            </div>
          </div>
        )}

        {checkoutEstablishment?.scheduled_orders_enabled && isScheduledOrder && (
          <div className="bg-card rounded-xl shadow-soft p-4 space-y-3">
            <label htmlFor="scheduled-at" className="font-display font-bold">
              {fulfillmentType === "pickup" ? "Data e horário da retirada" : "Data e horário da entrega"}
            </label>
            <input
              id="scheduled-at"
              type="datetime-local"
              min={minimumScheduledAt}
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <p className="text-xs text-muted-foreground">
              O horário escolhido deve estar dentro do horário de funcionamento da loja.
            </p>
            {scheduledAt
              && Number.isFinite(new Date(scheduledAt).getTime())
              && !isWithinOpeningHours(new Date(scheduledAt), checkoutEstablishment.opening_hours) && (
                <p className="text-sm text-destructive">
                  Esse horário está fora do funcionamento do estabelecimento.
                </p>
              )}
          </div>
        )}

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="flex items-center gap-3 p-4 bg-accent/50 rounded-xl">
          <Clock className="w-5 h-5 text-accent-foreground" />
          <p className="text-sm text-accent-foreground">
            {fulfillmentType === "pickup" ? "Tempo estimado de preparo: " : "Tempo estimado: "}
            <span className="font-semibold">25-35 min</span>
          </p>
        </motion.div>

        {/* Cart Items */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card rounded-xl shadow-soft overflow-hidden">
          <div className="p-4 border-b border-border"><h2 className="font-display font-bold">Seu pedido</h2></div>
          <div className="divide-y divide-border">
            <AnimatePresence>
              {items.map((item) => (
                <motion.div key={item.id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="p-4 flex gap-4">
                  <img src={item.image} alt={item.name} className="w-16 h-16 rounded-lg object-cover" />
                  <div className="flex-1">
                    <h3 className="font-semibold">{item.name}</h3>
                    {item.options && item.options.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {item.options.map((opt, i) => (
                          <p key={i} className="text-[10px] text-muted-foreground">
                            {opt.isVariant ? `Variação: ${opt.name}` : `+ ${opt.name} ${opt.price > 0 ? `(R$ ${opt.price.toFixed(2)})` : ""}`}
                          </p>
                        ))}
                      </div>
                    )}
                    <p className="text-primary font-display font-bold mt-1">
                      R$ {((item.price + (item.options?.reduce((sum, opt) => sum + opt.price, 0) || 0)) * item.quantity).toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className="w-8 h-8" 
                      onClick={() => updateQuantity(item.id, item.quantity - 1, JSON.stringify(item.options?.sort((a, b) => a.id.localeCompare(b.id)) || []))}
                    >
                      {item.quantity === 1 ? <Trash2 className="w-4 h-4 text-destructive" /> : <Minus className="w-4 h-4" />}
                    </Button>
                    <span className="w-8 text-center font-semibold">{item.quantity}</span>
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className="w-8 h-8" 
                      onClick={() => updateQuantity(item.id, item.quantity + 1, JSON.stringify(item.options?.sort((a, b) => a.id.localeCompare(b.id)) || []))}
                      disabled={item.options?.some((option) =>
                        option.isVariant
                        && option.stockQuantity !== null
                        && option.stockQuantity !== undefined
                        && getVariantQuantityInCart(option.id) >= option.stockQuantity
                      ) || (
                        !item.options?.some((option) => option.isVariant)
                        && item.stockQuantity !== null
                        && item.stockQuantity !== undefined
                        && getProductQuantityInCart(item.id) >= item.stockQuantity
                      )}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </motion.div>

        <RegionalPromotions
          cityId={deliveryAddress?.cityId ?? checkoutEstablishment?.city_id ?? undefined}
          neighborhoodId={deliveryAddress?.neighborhoodId}
          establishmentId={establishmentId}
          subtotal={total}
          onPromotionApply={setAppliedPromotion}
        />
        <CouponInput
          subtotal={total}
          cityId={deliveryAddress?.cityId ?? checkoutEstablishment?.city_id ?? undefined}
          neighborhoodId={deliveryAddress?.neighborhoodId}
          establishmentId={establishmentId}
          appliedCoupon={appliedCoupon}
          onApplyCoupon={setAppliedCoupon}
        />

        {/* Payment Method - Dynamic from establishment */}
        <PaymentMethodSelector
          establishmentId={establishmentId}
          selectedPayment={selectedPayment}
          onSelect={(method) => {
            setSelectedPayment(method);
            if (method !== "cash") {
              setCashChangeNeeded(false);
              setCashReceived("");
            }
          }}
          userBalance={userBalance}
        />

        {selectedPayment === "cash" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card rounded-xl shadow-soft p-4 space-y-4"
          >
            <h2 className="font-display font-bold">Vai precisar de troco?</h2>
            <div className="flex gap-3">
              <Button
                type="button"
                variant={!cashChangeNeeded ? "default" : "outline"}
                onClick={() => {
                  setCashChangeNeeded(false);
                  setCashReceived("");
                }}
              >
                Não
              </Button>
              <Button
                type="button"
                variant={cashChangeNeeded ? "default" : "outline"}
                onClick={() => setCashChangeNeeded(true)}
              >
                Sim
              </Button>
            </div>
            {cashChangeNeeded && (
              <div className="space-y-2">
                <label htmlFor="cash-received" className="text-sm font-medium">
                  Troco para quanto?
                </label>
                <p className="text-xs text-muted-foreground">
                  Total do pedido: R$ {finalTotal.toFixed(2).replace(".", ",")}
                </p>
                <input
                  id="cash-received"
                  type="text"
                  inputMode="decimal"
                  value={cashReceived}
                  onChange={(event) => setCashReceived(event.target.value)}
                  placeholder="Ex.: 50,00"
                  className="w-full h-12 px-4 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {cashReceived !== "" && cashReceivedAmount >= finalTotal && (
                  <p className="text-sm font-medium text-primary">
                    Troco: R$ {cashChange.toFixed(2).replace(".", ",")}
                  </p>
                )}
                {cashReceived !== "" && cashReceivedAmount < finalTotal && (
                  <p className="text-sm text-destructive">
                    O valor precisa ser igual ou maior que o total do pedido.
                  </p>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* CPF/CNPJ for Online Payment */}
        {isOnlinePayment && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card rounded-xl shadow-soft p-4 space-y-4"
          >
            <div className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-primary" />
              <h2 className="font-display font-bold">Dados para pagamento</h2>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">CPF ou CNPJ (apenas números)</label>
              <input
                type="text"
                value={cpf}
                onChange={(e) => setCpf(e.target.value.replace(/\D/g, ""))}
                placeholder="000.000.000-00"
                maxLength={14}
                className="w-full h-12 px-4 rounded-xl border border-input bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 placeholder:text-muted-foreground/75 focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <p className="text-[10px] text-muted-foreground italic">
                Necessário para emissão do comprovante de pagamento via Asaas.
              </p>
            </div>
          </motion.div>
        )}

        {/* Order Summary */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-card rounded-xl shadow-soft p-4 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span>R$ {total.toFixed(2).replace(".", ",")}</span>
          </div>
          {couponDiscount > 0 && (
            <div className="flex justify-between text-sm text-success">
              <span>Cupom ({appliedCoupon?.code})</span>
              <span>-R$ {couponDiscount.toFixed(2).replace(".", ",")}</span>
            </div>
          )}
          {promotionDiscount > 0 && (
            <div className="flex justify-between text-sm text-success">
              <span>Promoção</span>
              <span>-R$ {promotionDiscount.toFixed(2).replace(".", ",")}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <span>{fulfillmentType === "pickup" ? "Retirada no local" : "Taxa de entrega"}</span>
              {fulfillmentType === "delivery" && deliveryAddress?.distanceKm && (
                <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{deliveryAddress.distanceKm.toFixed(1)} km</span>
              )}
            </div>
            <span className={finalDeliveryFee === 0 ? "text-success" : ""}>
              {fulfillmentType === "pickup"
                ? "Sem taxa"
                : deliveryAddress
                  ? (finalDeliveryFee === 0 ? (freeDelivery ? "Grátis (promoção)" : "Grátis") : `R$ ${finalDeliveryFee.toFixed(2).replace(".", ",")}`)
                  : "Selecione o endereço"}
            </span>
          </div>
          {totalDiscount > 0 && (
            <div className="flex justify-between text-sm font-medium text-success bg-success/10 -mx-4 px-4 py-2">
              <span>Você está economizando</span>
              <span>R$ {(totalDiscount + (fulfillmentType === "delivery" && freeDelivery ? deliveryFee : 0)).toFixed(2).replace(".", ",")}</span>
            </div>
          )}
          <div className="border-t border-border pt-3 flex justify-between">
            <span className="font-semibold">Total</span>
            <span className="font-display font-bold text-lg text-primary">R$ {finalTotal.toFixed(2).replace(".", ",")}</span>
          </div>
        </motion.div>
      </div>

      {/* Checkout Footer */}
      <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-0 right-0 border-t border-border bg-card/95 p-4 backdrop-blur-lg md:bottom-0">
        <div className="container">
          {authLoading ? (
            <Button variant="hero" size="lg" className="w-full" disabled>
              Verificando login...
            </Button>
          ) : !user ? (
            <Link to="/auth">
              <Button variant="hero" size="lg" className="w-full">
                Entre para finalizar seu pedido
              </Button>
            </Link>
          ) : (
            <Button
              variant="hero"
              size="lg"
              className="w-full"
              onClick={handleCheckout}
              disabled={
                checkoutEstablishmentLoading
                || !checkoutEstablishment
                || isSubmitting
                || (fulfillmentType === "delivery" && !deliveryAddress)
                || (!storeIsOpen && !checkoutEstablishment.scheduled_orders_enabled)
              }
            >
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Finalizando...</>
              ) : (
                `Finalizar pedido • R$ ${finalTotal.toFixed(2).replace(".", ",")}`
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Asaas PIX Modal */}
      <AsaasPixModal open={pixModalOpen} onClose={handlePixClosed} pixData={pixData} onPaymentConfirmed={handlePixConfirmed} />

      {/* Asaas Credit Card Modal */}
      <AsaasCreditCardModal open={creditCardModalOpen} onClose={() => setCreditCardModalOpen(false)} onSubmit={handleCreditCardSubmit} isProcessing={processingCard} />
    </div>
  );
};

export default Cart;
