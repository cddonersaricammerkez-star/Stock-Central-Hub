import { ShoppingCart } from "lucide-react";
import OrdersListPage from "./orders-list";

export default function Orders() {
  return (
    <OrdersListPage
      title="Siparişler"
      description="Tüm platformlardan gelen siparişleri tek ekrandan görüntüleyin ve yönetin."
      icon={ShoppingCart}
    />
  );
}
