import { useState } from "react";
import { useListOrders, useUpdateOrder, OrderStatus } from "@workspace/api-client-react";
import { Filter, Search, ShoppingBag } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function Orders() {
  const queryClient = useQueryClient();
  const [platformFilter, setPlatformFilter] = useState<any>(undefined);
  const [statusFilter, setStatusFilter] = useState<any>(undefined);

  const { data, isLoading } = useListOrders({ platform: platformFilter, status: statusFilter, limit: 50 });
  const updateMut = useUpdateOrder();

  const handleStatusChange = async (id: number, newStatus: string) => {
    try {
      await updateMut.mutateAsync({ id, data: { status: newStatus as OrderStatus } });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
    } catch (err) {
      alert("Durum güncellenirken hata oluştu.");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <span className="px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-semibold">Bekliyor</span>;
      case 'processing': return <span className="px-2.5 py-1 rounded-md bg-blue-500/15 text-blue-400 border border-blue-500/30 text-xs font-semibold">İşleniyor</span>;
      case 'shipped': return <span className="px-2.5 py-1 rounded-md bg-purple-500/15 text-purple-400 border border-purple-500/30 text-xs font-semibold">Kargoya Verildi</span>;
      case 'delivered': return <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">Teslim Edildi</span>;
      case 'cancelled': return <span className="px-2.5 py-1 rounded-md bg-red-500/15 text-red-400 border border-red-500/30 text-xs font-semibold">İptal</span>;
      default: return null;
    }
  };

  const getPlatformBadge = (platform: string) => {
    return <span className={`platform-${platform} px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider border`}>{platform}</span>;
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <ShoppingBag className="w-8 h-8 text-primary" />
          Sipariş Yönetimi
        </h1>
        <p className="text-muted-foreground mt-1">Farklı platformlardan gelen siparişleri tek ekrandan yönetin.</p>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-lg flex flex-col">
        <div className="p-4 border-b border-border flex flex-wrap gap-4 items-center bg-secondary/20">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="w-4 h-4" /> Filtreler:
          </div>
          <select 
            value={platformFilter || ""} 
            onChange={(e) => setPlatformFilter(e.target.value || undefined)}
            className="bg-background border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary outline-none"
          >
            <option value="">Tüm Platformlar</option>
            <option value="trendyol">Trendyol</option>
            <option value="hepsiburada">Hepsiburada</option>
            <option value="amazon">Amazon</option>
            <option value="tsoft">T-Soft</option>
            <option value="manual">Manuel</option>
          </select>
          <select 
            value={statusFilter || ""} 
            onChange={(e) => setStatusFilter(e.target.value || undefined)}
            className="bg-background border border-border rounded-lg px-3 py-1.5 text-sm focus:border-primary outline-none"
          >
            <option value="">Tüm Durumlar</option>
            <option value="pending">Bekleyenler</option>
            <option value="processing">İşlenenler</option>
            <option value="shipped">Kargodakiler</option>
            <option value="delivered">Teslim Edilenler</option>
          </select>
        </div>

        <div className="overflow-x-auto p-4">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/80 text-muted-foreground rounded-xl">
              <tr>
                <th className="px-4 py-3 font-medium first:rounded-l-lg">Sipariş No / Tarih</th>
                <th className="px-4 py-3 font-medium">Platform</th>
                <th className="px-4 py-3 font-medium">Müşteri</th>
                <th className="px-4 py-3 font-medium">İçerik</th>
                <th className="px-4 py-3 font-medium text-right">Tutar</th>
                <th className="px-4 py-3 font-medium text-center">Durum</th>
                <th className="px-4 py-3 font-medium last:rounded-r-lg">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Siparişler yükleniyor...</td></tr>
              ) : data?.data.map((order) => (
                <tr key={order.id} className="hover:bg-secondary/20 transition-colors">
                  <td className="px-4 py-4">
                    <div className="font-bold text-white mb-1">{order.orderNo}</div>
                    <div className="text-xs text-muted-foreground">{new Date(order.createdAt).toLocaleString('tr-TR')}</div>
                  </td>
                  <td className="px-4 py-4">{getPlatformBadge(order.platform)}</td>
                  <td className="px-4 py-4">
                    <div className="text-white font-medium">{order.customerName}</div>
                    <div className="text-xs text-muted-foreground truncate max-w-[150px]" title={order.customerAddress}>{order.customerAddress}</div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="text-xs text-muted-foreground">
                      {order.items.length} çeşit, toplam {order.items.reduce((acc, curr) => acc + curr.quantity, 0)} ürün
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right font-bold text-white">₺{Number(order.totalAmount).toFixed(2)}</td>
                  <td className="px-4 py-4 text-center">{getStatusBadge(order.status)}</td>
                  <td className="px-4 py-4">
                    <select 
                      value={order.status}
                      onChange={(e) => handleStatusChange(order.id, e.target.value)}
                      className="bg-background border border-border rounded-lg px-2 py-1 text-xs focus:border-primary outline-none cursor-pointer"
                    >
                      <option value="pending">Bekliyor</option>
                      <option value="processing">İşleniyor</option>
                      <option value="shipped">Kargolandı</option>
                      <option value="delivered">Teslim</option>
                      <option value="cancelled">İptal</option>
                    </select>
                  </td>
                </tr>
              ))}
              {!isLoading && data?.data.length === 0 && (
                 <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Bu kriterlere uygun sipariş bulunamadı.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
