import { Truck } from "lucide-react";
import OrdersListPage from "./orders-list";

export default function OrdersShipments() {
  return (
    <OrdersListPage
      title="İrsaliyeler"
      description="Kargoya verilmiş siparişler ve sevk irsaliyeleri."
      icon={Truck}
      preStatus="shipped"
      hideStatusFilter={true}
    />
  );
}
