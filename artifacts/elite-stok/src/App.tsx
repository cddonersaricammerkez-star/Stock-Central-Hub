import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "./components/layout";

// Pages
import Dashboard from "./pages/dashboard";
import Products from "./pages/products";
import ProductFormPage from "./pages/product-form";
import StockMovements from "./pages/stock-movements";
import { Inventory, CriticalStock } from "./pages/inventory";
import Warehouses from "./pages/warehouses";
import Orders from "./pages/orders";
import Reports from "./pages/reports";
import { Categories, Suppliers } from "./pages/definitions";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/products" component={Products} />
        <Route path="/products/new" component={() => <ProductFormPage mode="new" />} />
        <Route path="/products/:id/edit">
          {(params: { id: string }) => <ProductFormPage mode="edit" productId={Number(params.id)} />}
        </Route>
        <Route path="/stock-movements" component={StockMovements} />
        <Route path="/inventory" component={Inventory} />
        <Route path="/critical-stock" component={CriticalStock} />
        <Route path="/warehouses" component={Warehouses} />
        <Route path="/orders" component={Orders} />
        <Route path="/reports" component={Reports} />
        <Route path="/categories" component={Categories} />
        <Route path="/suppliers" component={Suppliers} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
