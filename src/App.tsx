import { useState, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { AddressProvider } from "@/contexts/AddressContext";
import { FavoritesProvider } from "@/contexts/FavoritesContext";
import SplashScreen from "@/components/SplashScreen";
import BottomNavigation from "@/components/layout/BottomNavigation";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import EstablishmentAuth from "./pages/auth/EstablishmentAuth";
import DriverAuth from "./pages/auth/DriverAuth";
import Profile from "./pages/Profile";
import CustomerOrders from "./pages/CustomerOrders";
import Search from "./pages/Search";
import Categories from "./pages/Categories";
import Restaurants from "./pages/Restaurants";
import EstablishmentDashboard from "./pages/establishment/Dashboard";
import EstablishmentOrders from "./pages/establishment/Orders";
import EstablishmentMenu from "./pages/establishment/Menu";
import EstablishmentSettings from "./pages/establishment/Settings";
import EstablishmentReviews from "./pages/establishment/Reviews";
import EstablishmentPaymentMethods from "./pages/establishment/PaymentMethods";
import EstablishmentCashback from "./pages/establishment/Cashback";
import EstablishmentLoyaltyCard from "./pages/establishment/LoyaltyCard";
import LoyaltyPrograms from "./pages/LoyaltyPrograms";
import SuggestEstablishment from "./pages/SuggestEstablishment";
import EstablishmentInvoices from "./pages/establishment/Invoices";
import EstablishmentWithdrawals from "./pages/establishment/Withdrawals";
import EstablishmentStatements from "./pages/establishment/Statements";
import EstablishmentBankAccount from "./pages/establishment/BankAccount";
import EstablishmentDeliveryStatements from "./pages/establishment/DeliveryStatements";
import EstablishmentDrivers from "./pages/establishment/Drivers";
import EstablishmentDeliveries from "./pages/establishment/Deliveries";
import EstablishmentWhatsApp from "./pages/establishment/WhatsApp";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminEstablishments from "./pages/admin/Establishments";
import AdminCreateEstablishment from "./pages/admin/CreateEstablishment";
import AdminEditEstablishment from "./pages/admin/EditEstablishment";
import AdminUsers from "./pages/admin/Users";
import AdminReports from "./pages/admin/Reports";
import AdminSettings from "./pages/admin/Settings";
import AdminRegions from "./pages/admin/Regions";
import AdminCoupons from "./pages/admin/Coupons";
import AdminPromotions from "./pages/admin/Promotions";
import AdminInvoices from "./pages/admin/Invoices";
import AdminWithdrawals from "./pages/admin/Withdrawals";
import AdminRealtors from "./pages/admin/Realtors";
import AdminProspects from "./pages/admin/Prospects";
import AdminFranchisees from "./pages/admin/Franchisees";
import AdminBanners from "./pages/admin/Banners";
import DriverDashboard from "./pages/driver/Dashboard";
import AvailableOrders from "./pages/driver/AvailableOrders";
import InRoute from "./pages/driver/InRoute";
import DriverHistory from "./pages/driver/History";
import DriverEarnings from "./pages/driver/Earnings";
import DriverSettings from "./pages/driver/Settings";
import OrderTracking from "./pages/OrderTracking";
import Install from "./pages/Install";
import NotFound from "./pages/NotFound";
import TermsOfUse from "./pages/TermsOfUse";
import EstablishmentTerms from "./pages/EstablishmentTerms";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import AboutUs from "./pages/AboutUs";
import RealtorTerms from "./pages/RealtorTerms";
import { GlobalOrderNotifications } from "./components/GlobalOrderNotifications";
import { GlobalChatNotifications } from "./components/GlobalChatNotifications";
import { ConditionalSupportButton } from "./components/ConditionalSupportButton";
import { SiteConfigProvider } from "@/contexts/SiteConfigContext";

import Restaurant from "./pages/Restaurant";
import Cart from "./pages/Cart";
import Wallet from "./pages/Wallet";
import Favorites from "./pages/Favorites";
import Partners from "./pages/Partners";
import RealEstate from "./pages/RealEstate";
import RealEstateProperties from "./pages/provider/RealEstateProperties";
import RealtorAuth from "./pages/auth/RealtorAuth";
import FranchiseeAuth from "./pages/auth/FranchiseeAuth";
import PropertyDetails from "./pages/PropertyDetails";
import Help from "./pages/Help";
import Coupons from "./pages/Coupons";
import FranchiseeLanding from "./pages/FranchiseeLanding";
import FranchiseeDashboard from "./pages/franchisee/Dashboard";
import CreateFranchiseeEstablishment from "./pages/franchisee/establishments/Create";
import EditFranchiseeEstablishment from "./pages/franchisee/establishments/Edit";
import ManageFranchiseeMenu from "./pages/franchisee/ManageMenu";
import ManageFranchiseeOrders from "./pages/franchisee/ManageOrders";
import ManageFranchiseePromotions from "./pages/franchisee/ManagePromotions";
import ManageFranchiseeRealtors from "./pages/franchisee/ManageRealtors";
import ManageFranchiseeDrivers from "./pages/franchisee/ManageDrivers";
import ManageFranchiseeFinancial from "./pages/franchisee/ManageFinancial";

const queryClient = new QueryClient();

const App = () => {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    // Check if splash was already shown in this session
    const splashShown = sessionStorage.getItem("splashShown");
    if (splashShown) {
      setShowSplash(false);
    }

    // Android Hardware Back Button Support
    import("@capacitor/app").then(({ App: CapApp }) => {
      CapApp.addListener("backButton", ({ canGoBack }) => {
        if (canGoBack) {
          window.history.back();
        } else {
          CapApp.exitApp();
        }
      }).catch(() => {
        // Ignored on standard web browsers
      });
    }).catch(() => {});
  }, []);

  const handleSplashComplete = () => {
    sessionStorage.setItem("splashShown", "true");
  };

  return (
    <QueryClientProvider client={queryClient}>
      <SiteConfigProvider>
        <AddressProvider>
          <CartProvider>
            <FavoritesProvider>
              <TooltipProvider>
            {showSplash && !sessionStorage.getItem("splashShown") && (
              <SplashScreen onComplete={handleSplashComplete} duration={3000} />
            )}
            <Toaster />
            <Sonner />
            <HashRouter>
              <GlobalOrderNotifications />
              <GlobalChatNotifications />
              <ConditionalSupportButton />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/restaurant/:id" element={<Restaurant />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/carteira" element={<Wallet />} />
                <Route path="/favoritos" element={<Favorites />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/estabelecimento/auth" element={<EstablishmentAuth />} />
                <Route path="/entregador/auth" element={<DriverAuth />} />
                <Route path="/perfil" element={<Profile />} />
                <Route path="/pedidos" element={<CustomerOrders />} />
                <Route path="/buscar" element={<Search />} />
                <Route path="/categorias" element={<Categories />} />
                <Route path="/categorias/:slug" element={<Categories />} />
                <Route path="/restaurantes" element={<Restaurants />} />
                <Route path="/estabelecimento" element={<EstablishmentDashboard />} />
                <Route path="/estabelecimento/pedidos" element={<EstablishmentOrders />} />
                <Route path="/estabelecimento/cardapio" element={<EstablishmentMenu />} />
                <Route path="/estabelecimento/avaliacoes" element={<EstablishmentReviews />} />
                <Route path="/estabelecimento/pagamentos" element={<EstablishmentPaymentMethods />} />
                <Route path="/estabelecimento/cashback" element={<EstablishmentCashback />} />
                <Route path="/estabelecimento/fidelidade" element={<EstablishmentLoyaltyCard />} />
                <Route path="/fidelidade" element={<LoyaltyPrograms />} />
                <Route path="/sugerir-estabelecimento" element={<SuggestEstablishment />} />
                <Route path="/estabelecimento/faturas" element={<EstablishmentInvoices />} />
                <Route path="/estabelecimento/saques" element={<EstablishmentWithdrawals />} />
                <Route path="/estabelecimento/extratos" element={<EstablishmentStatements />} />
                <Route path="/estabelecimento/conta-bancaria" element={<EstablishmentBankAccount />} />
                <Route path="/estabelecimento/extrato-entregas" element={<EstablishmentDeliveryStatements />} />
                <Route path="/estabelecimento/entregadores" element={<EstablishmentDrivers />} />
                <Route path="/estabelecimento/entregas" element={<EstablishmentDeliveries />} />
                <Route path="/estabelecimento/whatsapp" element={<EstablishmentWhatsApp />} />
                <Route path="/estabelecimento/configuracoes" element={<EstablishmentSettings />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/estabelecimentos" element={<AdminEstablishments />} />
                <Route path="/admin/estabelecimentos/novo" element={<AdminCreateEstablishment />} />
                <Route path="/admin/estabelecimentos/:id/editar" element={<AdminEditEstablishment />} />
                <Route path="/admin/usuarios" element={<AdminUsers />} />
                <Route path="/admin/franqueados" element={<AdminFranchisees />} />
                <Route path="/admin/regioes" element={<AdminRegions />} />
                <Route path="/admin/cupons" element={<AdminCoupons />} />
                <Route path="/admin/promocoes" element={<AdminPromotions />} />
                <Route path="/admin/faturas" element={<AdminInvoices />} />
                <Route path="/admin/saques" element={<AdminWithdrawals />} />
                <Route path="/admin/relatorios" element={<AdminReports />} />
                <Route path="/admin/corretores" element={<AdminRealtors />} />
                <Route path="/admin/prospeccao" element={<AdminProspects />} />
                <Route path="/admin/configuracoes" element={<AdminSettings />} />
                <Route path="/admin/banners" element={<AdminBanners />} />
                <Route path="/entregador" element={<DriverDashboard />} />
                <Route path="/entregador/disponiveis" element={<AvailableOrders />} />
                <Route path="/entregador/em-rota" element={<InRoute />} />
                <Route path="/entregador/historico" element={<DriverHistory />} />
                <Route path="/entregador/ganhos" element={<DriverEarnings />} />
                <Route path="/entregador/configuracoes" element={<DriverSettings />} />
                <Route path="/pedido/:orderId" element={<OrderTracking />} />
                <Route path="/corretor/auth" element={<RealtorAuth />} />
                <Route path="/corretor/imoveis" element={<RealEstateProperties />} />
                <Route path="/instalar" element={<Install />} />
                <Route path="/ajuda" element={<Help />} />
                <Route path="/cupons" element={<Coupons />} />
                <Route path="/termos-de-uso" element={<TermsOfUse />} />
                <Route path="/termos-estabelecimento" element={<EstablishmentTerms />} />
                <Route path="/politica-de-privacidade" element={<PrivacyPolicy />} />
                <Route path="/sobre-nos" element={<AboutUs />} />
                <Route path="/parceiros" element={<Partners />} />
                <Route path="/imoveis" element={<RealEstate />} />
                <Route path="/imoveis/:id" element={<PropertyDetails />} />
                <Route path="/termos-corretor" element={<RealtorTerms />} />
                <Route path="/seja-franqueado" element={<FranchiseeLanding />} />
                <Route path="/franqueado/auth" element={<FranchiseeAuth />} />
                <Route path="/franqueado" element={<FranchiseeDashboard />} />
                <Route path="/franqueado/estabelecimentos/novo" element={<CreateFranchiseeEstablishment />} />
                <Route path="/franqueado/estabelecimentos/:id/editar" element={<EditFranchiseeEstablishment />} />
                <Route path="/franqueado/cardapio/:establishmentId" element={<ManageFranchiseeMenu />} />
                <Route path="/franqueado/pedidos" element={<ManageFranchiseeOrders />} />
                <Route path="/franqueado/promocoes" element={<ManageFranchiseePromotions />} />
                <Route path="/franqueado/corretores" element={<ManageFranchiseeRealtors />} />
                <Route path="/franqueado/entregadores" element={<ManageFranchiseeDrivers />} />
                <Route path="/franqueado/financeiro" element={<ManageFranchiseeFinancial />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <BottomNavigation />
            </HashRouter>
              </TooltipProvider>
            </FavoritesProvider>
          </CartProvider>
        </AddressProvider>
      </SiteConfigProvider>
    </QueryClientProvider>
  );
};

export default App;
