import { FileText } from "lucide-react";
import OrdersListPage from "./orders-list";

export default function OrdersFatura() {
  return (
    <OrdersListPage
      title="Fatura ve Sevkiyatlar"
      description="Teslim edilmiş siparişler ve tamamlanan sevkiyatlar."
      icon={FileText}
      preStatus="delivered"
      hideStatusFilter={true}
    />
  );
}
