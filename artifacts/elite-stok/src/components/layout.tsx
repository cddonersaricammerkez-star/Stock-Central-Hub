import { ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Package, 
  ArrowRightLeft, 
  Warehouse, 
  ShoppingCart, 
  BarChart3, 
  Settings,
  ChevronDown,
  Menu,
  X,
  Boxes,
  AlertOctagon,
  Tags,
  Users,
  PackagePlus,
  PackageMinus,
  Globe,
  CheckCircle2,
  Truck,
  FileText,
  List,
  ClipboardList,
  Tag,
  Plug,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth, type Section } from "@/contexts/auth-context";

interface LayoutProps {
  children: ReactNode;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  manager: "Yönetici",
  warehouse: "Depocu",
  viewer: "İzleyici",
};

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { user, logout, can } = useAuth();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({
    stock: location.startsWith('/products') || location.startsWith('/stock-movements') || location.startsWith('/stock-entries') || location.startsWith('/inventory') || location.startsWith('/critical-stock') || location.startsWith('/stock-count') || location.startsWith('/bulk-price'),
    depot: location.startsWith('/warehouse-receipts') || location.startsWith('/warehouse-transfers') || location.startsWith('/warehouses'),
    orders: location.startsWith('/orders') || location.startsWith('/faturalar'),
    definitions: location.startsWith('/categories') || location.startsWith('/suppliers'),
    integrations: location.startsWith('/integrations'),
  });

  const toggleMenu = (key: string) => {
    setExpandedMenus(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const userInitials = user?.name
    ? user.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()
    : "?";

  const NavItem = ({ href, icon: Icon, label, isActive }: { href: string, icon: any, label: string, isActive?: boolean }) => {
    const active = isActive ?? location === href;
    return (
      <Link 
        href={href} 
        onClick={() => setIsMobileOpen(false)}
        className={cn(
          "flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group",
          active 
            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 font-medium" 
            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        )}
      >
        <Icon className={cn("w-5 h-5", active ? "text-white" : "text-sidebar-foreground group-hover:text-sidebar-accent-foreground")} />
        <span>{label}</span>
      </Link>
    );
  };

  const NavGroup = ({ id, icon: Icon, label, children: gChildren }: any) => {
    const isOpen = expandedMenus[id];
    return (
      <div className="flex flex-col gap-1">
        <button 
          onClick={() => toggleMenu(id)}
          className="flex items-center justify-between px-4 py-2.5 rounded-xl text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors w-full"
        >
          <div className="flex items-center gap-3">
            <Icon className="w-5 h-5" />
            <span className="font-medium">{label}</span>
          </div>
          <ChevronDown className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")} />
        </button>
        {isOpen && (
          <div className="flex flex-col gap-1 pl-11 pr-2 mt-1 animate-in slide-in-from-top-2 duration-200">
            {gChildren}
          </div>
        )}
      </div>
    );
  };

  // Sections the user can see
  const s = (section: Section) => can(section);

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 border-b border-border bg-card sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
            <Boxes className="w-5 h-5 text-white" />
          </div>
          <span className="font-display font-bold text-xl text-white tracking-tight">EliteStok</span>
        </div>
        <button onClick={() => setIsMobileOpen(!isMobileOpen)} className="p-2 bg-secondary rounded-lg">
          {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "fixed md:sticky top-0 left-0 z-40 h-screen w-72 bg-card border-r border-border flex flex-col transition-transform duration-300 ease-in-out",
        isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <div className="p-6 hidden md:flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg shadow-primary/25">
            <Boxes className="w-6 h-6 text-white" />
          </div>
          <span className="font-display font-extrabold text-2xl text-white tracking-tight">EliteStok</span>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 md:py-2 flex flex-col gap-2">
          {/* Dashboard — all roles */}
          <NavItem href="/" icon={LayoutDashboard} label="Dashboard" />
          
          {/* Stok Yönetimi — admin, manager, warehouse, viewer */}
          {s("stock") && (
            <NavGroup id="stock" icon={Package} label="Stok Yönetimi">
              <NavItem href="/products" icon={Package} label="Stok Kartları" />
              <NavItem href="/stock-entries/in" icon={PackagePlus} label="Stok Girişleri" isActive={location.startsWith("/stock-entries/in")} />
              <NavItem href="/stock-entries/out" icon={PackageMinus} label="Stok Çıkışları" isActive={location.startsWith("/stock-entries/out")} />
              <NavItem href="/inventory" icon={Boxes} label="Stok Envanteri" />
              <NavItem href="/critical-stock" icon={AlertOctagon} label="Kritik Stoklar" />
              <NavItem href="/stock-count" icon={ClipboardList} label="Stok Sayımı" isActive={location.startsWith("/stock-count")} />
              <NavItem href="/bulk-price" icon={Tag} label="Toplu Fiyat Güncelle" />
            </NavGroup>
          )}

          {/* Depo Yönetimi — admin, manager, warehouse */}
          {s("depot") && (
            <NavGroup id="depot" icon={Warehouse} label="Depo Yönetimi">
              <NavItem href="/warehouses" icon={Warehouse} label="Depo Tanımları" />
              <NavItem href="/warehouse-receipts/in" icon={PackagePlus} label="Depo Girişleri" isActive={location.startsWith("/warehouse-receipts/in")} />
              <NavItem href="/warehouse-receipts/out" icon={PackageMinus} label="Depo Çıkışları" isActive={location.startsWith("/warehouse-receipts/out")} />
              <NavItem href="/warehouse-transfers" icon={ArrowRightLeft} label="Transfer Raporu" />
            </NavGroup>
          )}

          {/* Sipariş Yönetimi — admin, manager */}
          {s("orders") && (
            <NavGroup id="orders" icon={ShoppingCart} label="Sipariş Yönetimi">
              <NavItem href="/orders" icon={List} label="Siparişler" />
              <NavItem href="/orders/online" icon={Globe} label="Online Siparişler" isActive={location === "/orders/online"} />
              <NavItem href="/orders/confirmed" icon={CheckCircle2} label="Onaylanan Siparişler" isActive={location === "/orders/confirmed"} />
              <NavItem href="/orders/shipments" icon={Truck} label="İrsaliyeler" isActive={location === "/orders/shipments"} />
              <NavItem href="/orders/invoices" icon={FileText} label="Faturalar" isActive={location.startsWith("/orders/invoices") || location.startsWith("/faturalar")} />
            </NavGroup>
          )}

          {/* Raporlar — admin, manager, viewer */}
          {s("reports") && (
            <NavItem href="/reports" icon={BarChart3} label="Raporlar" />
          )}

          {/* Entegrasyonlar — admin, manager */}
          {s("integrations") && (
            <NavGroup id="integrations" icon={Plug} label="Entegrasyonlar">
              <NavItem
                href="/integrations/trendyol"
                icon={() => (
                  <span className="w-5 h-5 flex items-center justify-center">
                    <span className="text-[10px] font-black" style={{ color: "#F27A1A" }}>TY</span>
                  </span>
                )}
                label="Trendyol"
                isActive={location === "/integrations/trendyol"}
              />
              <NavItem
                href="/integrations/hepsiburada"
                icon={() => (
                  <span className="w-5 h-5 flex items-center justify-center">
                    <span className="text-[10px] font-black" style={{ color: "#FF6000" }}>HB</span>
                  </span>
                )}
                label="Hepsiburada"
                isActive={location === "/integrations/hepsiburada"}
              />
              <NavItem
                href="/integrations/amazon"
                icon={() => (
                  <span className="w-5 h-5 flex items-center justify-center">
                    <span className="text-[10px] font-black" style={{ color: "#FF9900" }}>AMZ</span>
                  </span>
                )}
                label="Amazon"
                isActive={location === "/integrations/amazon"}
              />
              <NavItem
                href="/integrations/ikas"
                icon={() => (
                  <span className="w-5 h-5 flex items-center justify-center">
                    <span className="text-[10px] font-black" style={{ color: "#6C47FF" }}>İKS</span>
                  </span>
                )}
                label="İkas"
                isActive={location === "/integrations/ikas"}
              />
            </NavGroup>
          )}

          {/* Tanımlar — admin, manager */}
          {s("definitions") && (
            <NavGroup id="definitions" icon={Settings} label="Tanımlar">
              <NavItem href="/categories" icon={Tags} label="Stok Grupları" />
              <NavItem href="/suppliers" icon={Users} label="Tedarikçiler" />
              <NavItem href="/warehouses" icon={Warehouse} label="Depolar" />
            </NavGroup>
          )}

          {/* Kullanıcı Yönetimi — sadece admin */}
          {s("users") && (
            <NavItem href="/users" icon={Users} label="Kullanıcı Yönetimi" isActive={location.startsWith("/users")} />
          )}
        </div>

        {/* Bottom: User Info + Logout */}
        <div className="p-4 border-t border-border/50">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-secondary/50">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
              <span className="font-bold text-primary text-sm">{userInitials}</span>
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-sm font-semibold text-white truncate">{user?.name}</span>
              <span className="text-xs text-muted-foreground">
                {user?.role ? ROLE_LABELS[user.role] ?? user.role : ""}
              </span>
            </div>
            <button
              onClick={() => logout()}
              title="Çıkış Yap"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-x-hidden p-4 md:p-8">
        <div className="max-w-7xl mx-auto w-full animate-in fade-in duration-500">
          {children}
        </div>
      </main>
      
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
    </div>
  );
}
