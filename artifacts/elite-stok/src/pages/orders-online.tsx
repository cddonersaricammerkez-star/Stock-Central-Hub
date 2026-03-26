import { Globe } from "lucide-react";
import OrdersListPage from "./orders-list";

export default function OrdersOnline() {
  return (
    <OrdersListPage
      title="Online Siparişler"
      description="Trendyol, Hepsiburada, Amazon ve T-Soft pazar yerlerinden gelen siparişler."
      icon={Globe}
      onlineOnly={true}
    />
  );
}
