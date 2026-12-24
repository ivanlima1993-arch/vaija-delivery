import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle, ChevronRight, Clock, Loader2, Package } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/layout/Header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Order = Database["public"]["Tables"]["orders"]["Row"];
type OrderStatus = Database["public"]["Enums"]["order_status"];

const statusConfig: Record<OrderStatus, { label: string; color: string }> = {
  pending: { label: "Aguardando", color: "bg-yellow-500" },
  confirmed: { label: "Confirmado", color: "bg-blue-500" },
  preparing: { label: "Preparando", color: "bg-orange-500" },
  ready: { label: "Pronto", color: "bg-purple-500" },
  out_for_delivery: { label: "Em entrega", color: "bg-green-500" },
  delivered: { label: "Entregue", color: "bg-green-700" },
  cancelled: { label: "Cancelado", color: "bg-red-500" },
};

const CustomerOrders = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
      return;
    }

    if (!user) return;

    const fetchOrders = async () => {
      try {
        const { data, error } = await supabase
          .from("orders")
          .select("*")
          .eq("customer_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10);

        if (error) throw error;

        const now = Date.now();
        const updatedOrders = await Promise.all((data || []).map(async (order) => {
          const dueAt = new Date(order.scheduled_at || order.created_at).getTime();
          const diff = Math.floor((now - dueAt) / 1000 / 60);

          if (order.status === "pending" && diff >= 30) {
            const cancelledAt = new Date().toISOString();
            const cancellationReason = "Cancelamento automático (timeout 30min - Pedidos)";
            const { error: updateError } = await supabase
              .from("orders")
              .update({
                status: "cancelled",
                cancelled_at: cancelledAt,
                cancellation_reason: cancellationReason,
              })
              .eq("id", order.id);

            if (updateError) throw updateError;

            return {
              ...order,
              status: "cancelled" as const,
              cancelled_at: cancelledAt,
              cancellation_reason: cancellationReason,
            };
          }
          return order;
        }));

        setOrders(updatedOrders);
      } catch (error) {
        console.error("Error fetching customer orders:", error);
        toast.error("Erro ao carregar seus pedidos");
      } finally {
        setLoading(false);
      }
    };

    void fetchOrders();
  }, [user, authLoading, navigate]);

  if (authLoading || (!user && loading)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-2xl px-4 py-8">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>

        <div className="mb-6">
          <h1 className="text-3xl font-bold">Meus Pedidos</h1>
          <p className="mt-1 text-muted-foreground">Acompanhe seus pedidos recentes</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-border bg-card py-12 text-center">
            <Package className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">Você ainda não fez nenhum pedido</p>
            <Link to="/">
              <Button variant="outline" className="mt-4">Explorar restaurantes</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const isActive = !["delivered", "cancelled"].includes(order.status);
              return (
                <Link
                  key={order.id}
                  to={`/pedido/${order.id}`}
                  className="flex items-center gap-4 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-accent/50"
                >
                  <div className={`rounded-full p-2 ${isActive ? "bg-primary/10" : "bg-muted"}`}>
                    {isActive ? (
                      <Clock className="h-5 w-5 text-primary" />
                    ) : order.status === "delivered" ? (
                      <CheckCircle className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <Package className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">Pedido #{order.order_number}</p>
                      <Badge className={`${statusConfig[order.status].color} text-xs`}>
                        {statusConfig[order.status].label}
                      </Badge>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {new Date(order.created_at).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}• R$ {Number(order.total).toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default CustomerOrders;
