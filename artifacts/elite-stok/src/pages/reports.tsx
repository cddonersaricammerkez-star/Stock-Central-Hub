import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area,
} from "recharts";
import {
  TrendingUp, TrendingDown, Package, ShoppingCart, Warehouse, AlertTriangle,
  DollarSign, BarChart3, PieChart as PieIcon, Activity, Truck,
  ArrowUpRight, ArrowDownRight, Boxes, Users, RefreshCw, Download,
  Store, Award, Globe
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const PLATFORM_COLORS: Record<string, string> = {
  Trendyol: "#F27A1A",
  Hepsiburada: "#FF6000",
  Amazon: "#FF9900",
  TSoft: "#00509E",
  trendyol: "#F27A1A",
  hepsiburada: "#FF6000",
  amazon: "#FF9900",
  tsoft: "#00509E",
  Manuel: "#6366f1",
  manual: "#6366f1",
};

const TABS = [
  { id: "executive", label: "Yönetici Özeti", icon: TrendingUp },
  { id: "stock", label: "Stok Analizi", icon: Package },
  { id: "orders", label: "Sipariş Analizi", icon: ShoppingCart },
  { id: "movements", label: "Hareket Analizi", icon: Activity },
  { id: "suppliers", label: "Tedarikçi Analizi", icon: Store },
];

function KpiCard({ title, value, sub, icon: Icon, color, trend }: any) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}22` }}>
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
      </div>
      {trend !== undefined && (
        <div className={`flex items-center gap-1 text-xs font-medium ${trend >= 0 ? "text-emerald-400" : "text-red-400"}`}>
          {trend >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
          {Math.abs(trend)}% geçen aya göre
        </div>
      )}
    </div>
  );
}

function SectionTitle({ icon: Icon, title, sub }: any) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center">
        <Icon className="w-5 h-5 text-primary" />
      </div>
      <div>
        <h2 className="text-lg font-bold text-white">{title}</h2>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

const tooltipStyle = {
  contentStyle: { backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "12px", fontSize: "12px" },
  labelStyle: { color: "hsl(var(--muted-foreground))" },
};

// ─── EXECUTIVE SUMMARY ───────────────────────────────────────────────────────
function ExecutiveTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/reports/executive"],
    queryFn: () => fetch(`${BASE}/api/reports/executive`).then(r => r.json()),
  });

  if (isLoading) return <LoadingSpinner />;
  const { kpis = {}, monthlyTrend = [] } = data || {};

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard title="Toplam Ürün" value={kpis.totalProducts ?? "—"} icon={Package} color="#6366f1" />
        <KpiCard title="Kritik Stok" value={kpis.criticalStockCount ?? "—"} sub="Stok seviyesi kritik" icon={AlertTriangle} color="#ef4444" />
        <KpiCard title="Aktif Depo" value={kpis.totalWarehouses ?? "—"} icon={Warehouse} color="#10b981" />
        <KpiCard title="Toplam Sipariş" value={kpis.totalOrders ?? "—"} sub="Tüm kanallar" icon={ShoppingCart} color="#f59e0b" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          title="Stok Maliyet Değeri"
          value={`₺${(kpis.totalStockValue || 0).toLocaleString("tr-TR")}`}
          sub="Alış fiyatı bazında"
          icon={DollarSign}
          color="#6366f1"
        />
        <KpiCard
          title="Stok Satış Değeri"
          value={`₺${(kpis.totalSaleValue || 0).toLocaleString("tr-TR")}`}
          sub="Satış fiyatı bazında"
          icon={TrendingUp}
          color="#10b981"
        />
        <KpiCard
          title="Potansiyel Kâr Marjı"
          value={`₺${(kpis.potentialMargin || 0).toLocaleString("tr-TR")}`}
          sub="Satış - Maliyet"
          icon={Award}
          color="#f59e0b"
        />
      </div>

      {/* Platform Order Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "Trendyol Siparişi", value: kpis.trendyolOrders, color: "#F27A1A" },
          { label: "Hepsiburada Siparişi", value: kpis.hepsiburadaOrders, color: "#FF6000" },
          { label: "Manuel Sipariş", value: kpis.manualOrders, color: "#6366f1" },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4">
            <div className="w-3 h-12 rounded-full" style={{ background: color }} />
            <div>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-2xl font-bold text-white">{value ?? 0}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Monthly Trend Chart */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <SectionTitle icon={Activity} title="Aylık Stok Hareketi Trendi" sub="Son 6 ay - Giriş ve Çıkış" />
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={monthlyTrend}>
            <defs>
              <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip {...tooltipStyle} />
            <Legend />
            <Area type="monotone" dataKey="stockIn" stroke="#6366f1" fill="url(#gIn)" strokeWidth={2.5} name="Stok Giriş" dot={{ r: 4 }} />
            <Area type="monotone" dataKey="stockOut" stroke="#ef4444" fill="url(#gOut)" strokeWidth={2.5} name="Stok Çıkış" dot={{ r: 4 }} />
            <Line type="monotone" dataKey="orders" stroke="#f59e0b" strokeWidth={2} name="Sipariş" dot={{ r: 3 }} strokeDasharray="5 5" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ─── STOCK ANALYSIS ──────────────────────────────────────────────────────────
function StockTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/reports/stock"],
    queryFn: () => fetch(`${BASE}/api/reports/stock`).then(r => r.json()),
  });

  if (isLoading) return <LoadingSpinner />;
  const { stockByWarehouse = [], topByValue = [], deadStock = [], criticalStock = [], stockByCategory = [], summary = {} } = data || {};

  return (
    <div className="flex flex-col gap-6">
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard title="Toplam Ürün" value={summary.totalProducts ?? "—"} icon={Package} color="#6366f1" />
        <KpiCard title="Toplam Stok Değeri" value={`₺${(summary.totalValue || 0).toLocaleString("tr-TR")}`} icon={DollarSign} color="#10b981" />
        <KpiCard title="Sıfır Stok Ürün" value={summary.deadStockCount ?? "—"} sub="Hiç stok yok" icon={AlertTriangle} color="#ef4444" />
        <KpiCard title="Kritik Stok" value={summary.criticalCount ?? "—"} sub="Eşik altında" icon={TrendingDown} color="#f59e0b" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Stock by Warehouse */}
        <div className="bg-card border border-border rounded-2xl p-6">
          <SectionTitle icon={Warehouse} title="Depoya Göre Stok Dağılımı" />
          <div className="mt-4 h-[220px]">
            {stockByWarehouse.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stockByWarehouse} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} width={90} />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="quantity" fill="#6366f1" radius={[0, 6, 6, 0]} name="Adet" />
                </BarChart>
              </ResponsiveContainer>
            ) : <EmptyState text="Depo verisi yok" />}
          </div>
        </div>

        {/* Stock by Category */}
        <div className="bg-card border border-border rounded-2xl p-6">
          <SectionTitle icon={Boxes} title="Kategoriye Göre Stok Değeri" />
          <div className="mt-4 h-[220px]">
            {stockByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stockByCategory} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} %${(percent * 100).toFixed(0)}`} labelLine={false}>
                    {stockByCategory.map((_: any, i: number) => (
                      <Cell key={i} fill={["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#ec4899"][i % 6]} />
                    ))}
                  </Pie>
                  <Tooltip {...tooltipStyle} formatter={(v: any) => `₺${v.toLocaleString("tr-TR")}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : <EmptyState text="Kategori verisi yok" />}
          </div>
        </div>
      </div>

      {/* Top 10 by Value */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <SectionTitle icon={Award} title="Stok Değeri En Yüksek 10 Ürün" sub="Alış fiyatı × stok miktarı" />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-muted-foreground text-xs border-b border-border">
              <th className="pb-2 text-left font-medium">#</th>
              <th className="pb-2 text-left font-medium">Ürün</th>
              <th className="pb-2 text-right font-medium">Stok</th>
              <th className="pb-2 text-right font-medium">Maliyet Değeri</th>
              <th className="pb-2 text-right font-medium">Satış Değeri</th>
              <th className="pb-2 text-center font-medium">Durum</th>
            </tr></thead>
            <tbody className="divide-y divide-border">
              {topByValue.map((p: any, i: number) => (
                <tr key={p.id} className="hover:bg-secondary/20">
                  <td className="py-2 pr-2 text-muted-foreground">{i + 1}</td>
                  <td className="py-2">
                    <div className="font-medium text-white">{p.name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{p.sku}</div>
                  </td>
                  <td className="py-2 text-right text-white">{p.quantity} ad.</td>
                  <td className="py-2 text-right font-semibold text-white">₺{p.cost.toLocaleString("tr-TR")}</td>
                  <td className="py-2 text-right text-emerald-400">₺{p.saleValue.toLocaleString("tr-TR")}</td>
                  <td className="py-2 text-center">
                    {p.isCritical
                      ? <span className="text-xs px-2 py-0.5 bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg">Kritik</span>
                      : <span className="text-xs px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg">Normal</span>
                    }
                  </td>
                </tr>
              ))}
              {topByValue.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">Veri yok</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Critical + Dead Stock */}
      {(criticalStock.length > 0 || deadStock.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-card border border-amber-500/30 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3 text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              <span className="font-semibold text-sm">Kritik Stok Ürünleri ({criticalStock.length})</span>
            </div>
            <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
              {criticalStock.slice(0, 15).map((p: any) => (
                <div key={p.id} className="flex items-center justify-between">
                  <span className="text-xs text-white truncate max-w-[180px]">{p.name}</span>
                  <span className="text-xs text-amber-400 font-mono">{p.quantity} adet</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-card border border-red-500/30 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3 text-red-400">
              <Package className="w-4 h-4" />
              <span className="font-semibold text-sm">Sıfır Stok Ürünleri ({deadStock.length})</span>
            </div>
            <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
              {deadStock.slice(0, 15).map((p: any) => (
                <div key={p.id} className="flex items-center justify-between">
                  <span className="text-xs text-white truncate max-w-[180px]">{p.name}</span>
                  <span className="text-xs text-red-400 font-mono">0 adet</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ORDERS TAB ──────────────────────────────────────────────────────────────
function OrdersTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/reports/orders"],
    queryFn: () => fetch(`${BASE}/api/reports/orders`).then(r => r.json()),
  });

  if (isLoading) return <LoadingSpinner />;
  const { platformPerformance = [], monthlyVolume = [], tyStatusBreakdown = [], hbStatusBreakdown = [] } = data || {};

  return (
    <div className="flex flex-col gap-6">
      {/* Platform Performance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {platformPerformance.map((p: any) => {
          const rate = p.orders > 0 ? Math.round((p.delivered / p.orders) * 100) : 0;
          return (
            <div key={p.platform} className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: p.color }} />
                  <span className="font-bold text-white">{p.platform}</span>
                </div>
                <span className="text-2xl font-bold text-white">{p.orders}</span>
              </div>
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Teslim Edilen</span>
                  <span className="text-emerald-400 font-medium">{p.delivered}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">İptal Edilen</span>
                  <span className="text-red-400 font-medium">{p.cancelled}</span>
                </div>
                <div className="mt-2">
                  <div className="flex justify-between mb-1">
                    <span className="text-muted-foreground">Teslim Oranı</span>
                    <span style={{ color: p.color }} className="font-semibold">%{rate}</span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-1.5">
                    <div className="h-1.5 rounded-full" style={{ width: `${rate}%`, background: p.color }} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Monthly Volume */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <SectionTitle icon={BarChart3} title="Aylık Sipariş Hacmi" sub="Tüm kanallar — Son 6 ay" />
        <div className="mt-4 h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyVolume}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} />
              <Legend />
              <Bar dataKey="trendyol" fill="#F27A1A" radius={[4, 4, 0, 0]} name="Trendyol" />
              <Bar dataKey="hepsiburada" fill="#FF6000" radius={[4, 4, 0, 0]} name="Hepsiburada" />
              <Bar dataKey="manual" fill="#6366f1" radius={[4, 4, 0, 0]} name="Manuel" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Status Breakdowns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          { title: "Trendyol Sipariş Durumları", data: tyStatusBreakdown, color: "#F27A1A" },
          { title: "Hepsiburada Sipariş Durumları", data: hbStatusBreakdown, color: "#FF6000" },
        ].map(({ title, data: sdata, color }) => (
          <div key={title} className="bg-card border border-border rounded-2xl p-6">
            <SectionTitle icon={PieIcon} title={title} />
            <div className="mt-4 h-[200px]">
              {sdata.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={sdata.map((d: any) => ({ ...d, name: d.status }))} dataKey="total" nameKey="name" cx="50%" cy="50%" outerRadius={75}>
                      {sdata.map((_: any, i: number) => (
                        <Cell key={i} fill={[color, "#ef4444", "#10b981", "#f59e0b", "#3b82f6", "#8b5cf6"][i % 6]} />
                      ))}
                    </Pie>
                    <Tooltip {...tooltipStyle} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <EmptyState text="Henüz sipariş yok" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── MOVEMENTS TAB ───────────────────────────────────────────────────────────
function MovementsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/reports/movements"],
    queryFn: () => fetch(`${BASE}/api/reports/movements`).then(r => r.json()),
  });

  if (isLoading) return <LoadingSpinner />;
  const { daily = [], byPlatform = [], topMoving = [] } = data || {};

  // Group topMoving by product
  const productMap: Record<number, any> = {};
  for (const row of topMoving) {
    if (!productMap[row.productId]) {
      productMap[row.productId] = { productId: row.productId, name: row.productName, sku: row.productSku, in: 0, out: 0 };
    }
    if (row.type === "in") productMap[row.productId].in = row.total;
    else productMap[row.productId].out = row.total;
  }
  const topProducts = Object.values(productMap).sort((a: any, b: any) => (b.in + b.out) - (a.in + a.out)).slice(0, 8);

  return (
    <div className="flex flex-col gap-6">
      {/* Daily 30-day chart */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <SectionTitle icon={Activity} title="Son 30 Gün Stok Hareketi" sub="Günlük giriş ve çıkış" />
        <div className="mt-4 h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={daily}>
              <defs>
                <linearGradient id="gIn2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gOut2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} interval={4} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip {...tooltipStyle} />
              <Legend />
              <Area type="monotone" dataKey="in" stroke="#6366f1" fill="url(#gIn2)" strokeWidth={2} name="Giriş" />
              <Area type="monotone" dataKey="out" stroke="#ef4444" fill="url(#gOut2)" strokeWidth={2} name="Çıkış" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Moving Products */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <SectionTitle icon={TrendingUp} title="En Çok Hareket Gören Ürünler" sub="Son 30 gün" />
        <div className="mt-4 flex flex-col gap-2">
          {topProducts.length === 0 && <EmptyState text="Son 30 günde hareket kaydı yok" />}
          {topProducts.map((p: any) => (
            <div key={p.productId} className="flex items-center gap-3 p-3 bg-secondary/20 rounded-xl border border-border/40">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white font-medium truncate">{p.name || "—"}</p>
                <p className="text-xs text-muted-foreground font-mono">{p.sku}</p>
              </div>
              <div className="flex gap-3 shrink-0">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Giriş</p>
                  <p className="text-sm font-bold text-indigo-400">{p.in}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Çıkış</p>
                  <p className="text-sm font-bold text-red-400">{p.out}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">Toplam</p>
                  <p className="text-sm font-bold text-white">{p.in + p.out}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── SUPPLIERS TAB ───────────────────────────────────────────────────────────
function SuppliersTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/reports/suppliers"],
    queryFn: () => fetch(`${BASE}/api/reports/suppliers`).then(r => r.json()),
  });

  if (isLoading) return <LoadingSpinner />;
  const { suppliers = [] } = data || {};

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-card border border-border rounded-2xl p-6">
        <SectionTitle icon={BarChart3} title="Tedarikçi Stok Değeri Karşılaştırması" sub="Stok değeri en yüksekten düşüğe" />
        <div className="mt-4 h-[300px]">
          {suppliers.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={suppliers.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₺${(v / 1000).toFixed(0)}K`} />
                <YAxis type="category" dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} width={110} />
                <Tooltip {...tooltipStyle} formatter={(v: any) => `₺${v.toLocaleString("tr-TR")}`} />
                <Bar dataKey="stockValue" fill="#6366f1" radius={[0, 6, 6, 0]} name="Stok Değeri" />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyState text="Tedarikçi bulunamadı" />}
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <SectionTitle icon={Store} title="Tedarikçi Detay Tablosu" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60">
              <tr className="text-muted-foreground text-xs">
                <th className="px-4 py-3 text-left font-medium">Tedarikçi</th>
                <th className="px-4 py-3 text-right font-medium">Toplam Ürün</th>
                <th className="px-4 py-3 text-right font-medium">Aktif Ürün</th>
                <th className="px-4 py-3 text-right font-medium">Stok Değeri</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {suppliers.map((s: any, i: number) => (
                <tr key={s.id} className="hover:bg-secondary/20">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-primary/15 flex items-center justify-center text-xs font-bold text-primary">
                        {i + 1}
                      </div>
                      <div>
                        <p className="font-medium text-white">{s.name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{s.code || "—"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-white">{s.productCount}</td>
                  <td className="px-4 py-3 text-right text-emerald-400">{s.activeProductCount}</td>
                  <td className="px-4 py-3 text-right font-semibold text-white">₺{s.stockValue.toLocaleString("tr-TR")}</td>
                </tr>
              ))}
              {suppliers.length === 0 && (
                <tr><td colSpan={4} className="py-10 text-center text-muted-foreground">Tedarikçi bulunamadı</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-20">
      <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground opacity-40" />
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">{text}</div>
  );
}

// ─── MAIN PAGE ───────────────────────────────────────────────────────────────
export default function Reports() {
  const [activeTab, setActiveTab] = useState("executive");

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-primary" />
            Raporlar ve Analizler
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">CEO görünümü — Tüm operasyonlara genel bakış</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-secondary/40 rounded-2xl p-1 flex-wrap">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all flex-1 min-w-fit justify-center ${
              activeTab === id
                ? "bg-card text-white shadow-sm border border-border"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "executive" && <ExecutiveTab />}
      {activeTab === "stock" && <StockTab />}
      {activeTab === "orders" && <OrdersTab />}
      {activeTab === "movements" && <MovementsTab />}
      {activeTab === "suppliers" && <SuppliersTab />}
    </div>
  );
}
