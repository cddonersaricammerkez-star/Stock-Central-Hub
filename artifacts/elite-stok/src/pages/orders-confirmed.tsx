import { CheckCircle2 } from "lucide-react";
import OrdersListPage from "./orders-list";

export default function OrdersConfirmed() {
  return (
    <OrdersListPage
      title="Onaylanan Siparişler"
      description="Onaylanmış ve işleme alınmış siparişler."
      icon={CheckCircle2}
      preStatus="processing"
      hideStatusFilter={true}
    />
  );
}
