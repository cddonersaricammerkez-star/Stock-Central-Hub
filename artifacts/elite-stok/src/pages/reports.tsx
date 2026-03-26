import { BarChart3, LineChart as LineChartIcon, PieChart as PieChartIcon } from "lucide-react";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function Reports() {
  const { data: stats } = useGetDashboardStats();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-primary" />
          Raporlar
        </h1>
        <p className="text-muted-foreground mt-1">Detaylı analizler ve performans grafikleri.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-card p-6 rounded-2xl border border-border shadow-lg">
          <div className="flex items-center gap-2 mb-6">
            <LineChartIcon className="text-primary w-5 h-5" />
            <h3 className="text-lg font-bold">Stok Hareketi Trendi (Aylık)</h3>
          </div>
          <div className="h-[300px] w-full">
            {stats?.monthlyMovements && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.monthlyMovements}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                  <Line type="monotone" dataKey="inCount" stroke="hsl(var(--primary))" strokeWidth={3} dot={{r: 4}} name="Giriş" />
                  <Line type="monotone" dataKey="outCount" stroke="hsl(var(--destructive))" strokeWidth={3} dot={{r: 4}} name="Çıkış" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-card p-6 rounded-2xl border border-border shadow-lg flex flex-col justify-center items-center text-center">
          <PieChartIcon className="w-16 h-16 text-muted-foreground/30 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Gelişmiş Raporlar Çok Yakında</h3>
          <p className="text-muted-foreground max-w-sm">Maliyet analizleri, depo karlılık raporları ve personel performans metrikleri bir sonraki güncellemede eklenecektir.</p>
          <button className="mt-6 px-6 py-2.5 bg-secondary text-white rounded-xl font-medium hover:bg-secondary/80 transition-colors">
            PDF Olarak Dışa Aktar (Hazırlanıyor)
          </button>
        </div>
      </div>
    </div>
  );
}
