import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "./components/layout";
import { AuthProvider, useAuth } from "./contexts/auth-context";
import LoginPage from "./pages/login";

// Pages
import Dashboard from "./pages/dashboard";
import Products from "./pages/products";
import ProductFormPage from "./pages/product-form";
import StockMovements from "./pages/stock-movements";
import StockEntryList from "./pages/stock-entry-list";
import StockEntryForm from "./pages/stock-entry-form";
import { Inventory, CriticalStock } from "./pages/inventory";
import Warehouses from "./pages/warehouses";
import Orders from "./pages/orders";
import OrdersOnline from "./pages/orders-online";
import OrdersConfirmed from "./pages/orders-confirmed";
import OrdersShipments from "./pages/orders-shipments";
import OrdersFatura from "./pages/orders-fatura";
import OrderForm from "./pages/order-form";
import IrsaliyeForm from "./pages/irsaliye-form";
import FaturaForm from "./pages/fatura-form";
import Reports from "./pages/reports";
import { Categories, Suppliers } from "./pages/definitions";
import WarehouseReceiptsList from "./pages/warehouse-receipts-list";
import WarehouseReceiptForm from "./pages/warehouse-receipt-form";
import WarehouseTransfers from "./pages/warehouse-transfers";
import StockCount from "./pages/stock-count";
import StockCountDetail from "./pages/stock-count-detail";
import BulkPrice from "./pages/bulk-price";
import TrendyolOrders from "./pages/trendyol-orders";
import HepsiburadaOrders from "./pages/hepsiburada-orders";
import AmazonOrders from "./pages/amazon-orders";
import IkasOrders from "./pages/ikas-orders";
import UserManagement from "./pages/user-management";
import { Loader2 } from "lucide-react";

const queryClient = new QueryClient();

function AppRouter() {
  const { user, loading, setup } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary opacity-60" />
      </div>
    );
  }

  if (!user || setup) {
    return <LoginPage />;
  }

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />

        {/* Stok */}
        <Route path="/products" component={Products} />
        <Route path="/products/new" component={() => <ProductFormPage mode="new" />} />
        <Route path="/products/:id/edit">
          {(params: { id: string }) => <ProductFormPage mode="edit" productId={Number(params.id)} />}
        </Route>
        <Route path="/stock-movements" component={StockMovements} />

        {/* Stok Girişleri / Çıkışları */}
        <Route path="/stock-entries/in" component={() => <StockEntryList entryType="in" />} />
        <Route path="/stock-entries/out" component={() => <StockEntryList entryType="out" />} />
        <Route path="/stock-entries/in/new" component={() => <StockEntryForm mode="new" entryType="in" />} />
        <Route path="/stock-entries/out/new" component={() => <StockEntryForm mode="new" entryType="out" />} />
        <Route path="/stock-entries/in/:id/edit">
          {(params: { id: string }) => <StockEntryForm mode="edit" entryType="in" receiptId={Number(params.id)} />}
        </Route>
        <Route path="/stock-entries/out/:id/edit">
          {(params: { id: string }) => <StockEntryForm mode="edit" entryType="out" receiptId={Number(params.id)} />}
        </Route>

        <Route path="/inventory" component={Inventory} />
        <Route path="/critical-stock" component={CriticalStock} />
        <Route path="/stock-count" component={StockCount} />
        <Route path="/stock-count/:id">
          {(params: { id: string }) => <StockCountDetail countId={Number(params.id)} />}
        </Route>
        <Route path="/bulk-price" component={BulkPrice} />

        {/* Depo Yönetimi */}
        <Route path="/warehouses" component={Warehouses} />
        <Route path="/warehouse-receipts/in" component={() => <WarehouseReceiptsList receiptType="in" />} />
        <Route path="/warehouse-receipts/out" component={() => <WarehouseReceiptsList receiptType="out" />} />
        <Route path="/warehouse-receipts/in/new" component={() => <WarehouseReceiptForm mode="new" receiptType="in" />} />
        <Route path="/warehouse-receipts/out/new" component={() => <WarehouseReceiptForm mode="new" receiptType="out" />} />
        <Route path="/warehouse-receipts/in/:id/edit">
          {(params: { id: string }) => <WarehouseReceiptForm mode="edit" receiptType="in" receiptId={Number(params.id)} />}
        </Route>
        <Route path="/warehouse-receipts/out/:id/edit">
          {(params: { id: string }) => <WarehouseReceiptForm mode="edit" receiptType="out" receiptId={Number(params.id)} />}
        </Route>
        <Route path="/warehouse-transfers" component={WarehouseTransfers} />

        {/* Siparişler */}
        <Route path="/orders/new" component={() => <OrderForm />} />
        <Route path="/orders/online" component={OrdersOnline} />
        <Route path="/orders/confirmed" component={OrdersConfirmed} />
        <Route path="/orders/shipments/new" component={() => <IrsaliyeForm />} />
        <Route path="/orders/shipments/:id/edit">
          {(params: { id: string }) => <IrsaliyeForm irsaliyeId={Number(params.id)} />}
        </Route>
        <Route path="/orders/shipments" component={OrdersShipments} />
        <Route path="/orders/invoices" component={OrdersFatura} />
        <Route path="/faturalar/new" component={() => <FaturaForm />} />
        <Route path="/faturalar/:id/edit">
          {(params: { id: string }) => <FaturaForm faturaId={Number(params.id)} />}
        </Route>
        <Route path="/orders/:id/edit">
          {(params: { id: string }) => <OrderForm orderId={Number(params.id)} />}
        </Route>
        <Route path="/orders" component={Orders} />
        <Route path="/reports" component={Reports} />
        <Route path="/categories" component={Categories} />
        <Route path="/suppliers" component={Suppliers} />
        <Route path="/integrations/trendyol" component={TrendyolOrders} />
        <Route path="/integrations/hepsiburada" component={HepsiburadaOrders} />
        <Route path="/integrations/amazon" component={AmazonOrders} />
        <Route path="/integrations/ikas" component={IkasOrders} />
        <Route path="/users" component={UserManagement} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppRouter />
          </WouterRouter>
        </AuthProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
