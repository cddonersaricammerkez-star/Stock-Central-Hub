import { useGetDashboardStats } from "@workspace/api-client-react";
import { Package, AlertTriangle, Warehouse, ShoppingCart, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function Dashboard() {
  const { data: stats, isLoading, isError } = useGetDashboardStats();

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-10 w-48 bg-card rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1,2,3,4].map(i => <div key={i} className="h-32 bg-card rounded-2xl animate-pulse" />)}
        </div>
        <div className="h-96 bg-card rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (isError || !stats) {
    return <div className="text-destructive p-8 bg-card rounded-2xl border border-destructive/20">Dashboard yüklenirken hata oluştu. Lütfen tekrar deneyin.</div>;
  }

  const COLORS = ['#F27A1A', '#FF6000', '#FF9900', '#00509E', '#10B981'];

  const StatCard = ({ title, value, icon: Icon, colorClass }: any) => (
    <div className="bg-card p-6 rounded-2xl border border-border shadow-lg shadow-black/20 hover:-translate-y-1 transition-transform duration-300">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-muted-foreground text-sm font-medium mb-1">{title}</p>
          <h3 className="text-3xl font-display font-bold text-white">{value}</h3>
        </div>
        <div className={`p-4 rounded-xl ${colorClass}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Sisteminizin güncel özet durumu.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Toplam Ürün" 
          value={stats.totalProducts} 
          icon={Package} 
          colorClass="bg-primary/20 text-primary" 
        />
        <StatCard 
          title="Kritik Stok" 
          value={stats.criticalStockCount} 
          icon={AlertTriangle} 
          colorClass="bg-destructive/20 text-destructive" 
        />
        <StatCard 
          title="Aktif Depo" 
          value={stats.totalWarehouses} 
          icon={Warehouse} 
          colorClass="bg-emerald-500/20 text-emerald-400" 
        />
        <StatCard 
          title="Bekleyen Sipariş" 
          value={stats.pendingOrders} 
          icon={ShoppingCart} 
          colorClass="bg-amber-500/20 text-amber-400" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-card p-6 rounded-2xl border border-border shadow-lg">
          <h3 className="text-lg font-bold mb-6">Aylık Stok Hareketleri</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthlyMovements} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Bar dataKey="inCount" name="Giriş" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outCount" name="Çıkış" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart */}
        <div className="bg-card p-6 rounded-2xl border border-border shadow-lg">
          <h3 className="text-lg font-bold mb-6">Platform Dağılımı</h3>
          <div className="h-[250px] w-full flex items-center justify-center">
            {stats.stockByPlatform && stats.stockByPlatform.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.stockByPlatform}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="productCount"
                  >
                    {stats.stockByPlatform.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: '#fff' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-muted-foreground text-sm">Veri bulunamadı.</p>
            )}
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {stats.stockByPlatform?.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  <span className="capitalize text-muted-foreground">{item.platform}</span>
                </div>
                <span className="font-semibold text-white">{item.productCount} Ürün</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Movements */}
      <div className="bg-card rounded-2xl border border-border shadow-lg overflow-hidden">
        <div className="p-6 border-b border-border">
          <h3 className="text-lg font-bold">Son Stok Hareketleri</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-secondary/50">
              <tr>
                <th className="px-6 py-4 font-medium">Tarih</th>
                <th className="px-6 py-4 font-medium">İşlem</th>
                <th className="px-6 py-4 font-medium">Ürün</th>
                <th className="px-6 py-4 font-medium">SKU</th>
                <th className="px-6 py-4 font-medium">Depo</th>
                <th className="px-6 py-4 font-medium text-right">Miktar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {stats.recentMovements?.map((movement) => (
                <tr key={movement.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">
                    {new Date(movement.createdAt).toLocaleDateString('tr-TR')}
                  </td>
                  <td className="px-6 py-4">
                    {movement.movementType === 'in' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
                        <ArrowDownRight className="w-3 h-3" /> Giriş
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-500/15 text-red-400 border border-red-500/30 text-xs font-semibold">
                        <ArrowUpRight className="w-3 h-3" /> Çıkış
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 font-medium text-white">{movement.productName}</td>
                  <td className="px-6 py-4 text-muted-foreground">{movement.productSku}</td>
                  <td className="px-6 py-4 text-muted-foreground">{movement.warehouseName}</td>
                  <td className={`px-6 py-4 text-right font-bold ${movement.movementType === 'in' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {movement.movementType === 'in' ? '+' : '-'}{movement.quantity}
                  </td>
                </tr>
              ))}
              {(!stats.recentMovements || stats.recentMovements.length === 0) && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">
                    Henüz stok hareketi bulunmuyor.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
