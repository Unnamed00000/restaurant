const { getSettings, itemNeedsKitchen, mapOrder, readBody, send, supabase } = require("./_supabase");

function inList(ids) {
  return `(${ids.map((id) => `"${id}"`).join(",")})`;
}

async function getOrders(view) {
  const orders = await supabase("/orders?select=*&order=created_at.desc");
  if (orders.length === 0) return [];

  const ids = orders.map((order) => order.id);
  const items = await supabase(`/order_items?select=*&order_id=in.${encodeURIComponent(inList(ids))}`);
  const byOrder = new Map();
  for (const item of items) {
    if (!byOrder.has(item.order_id)) byOrder.set(item.order_id, []);
    byOrder.get(item.order_id).push(item);
  }

  const mapped = orders.map((order) => mapOrder(order, byOrder.get(order.id) || []));
  if (view === "kitchen") {
    return mapped.filter((order) => order.kitchenItems.length > 0 && ["confirmed", "cooking", "done"].includes(order.status));
  }
  return mapped;
}

module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const orders = await getOrders(req.query.view);
      const settings = await getSettings();
      send(res, 200, { orders, settings });
      return;
    }

    if (req.method === "POST") {
      const body = await readBody(req);
      const table = Number(body.table);
      const inputItems = Array.isArray(body.items) ? body.items : [];

      if (!Number.isInteger(table) || table < 1 || table > 20) {
        send(res, 400, { error: "Неверный номер стола" });
        return;
      }

      const ids = inputItems.map((item) => item.id).filter(Boolean);
      if (ids.length === 0) {
        send(res, 400, { error: "Корзина пустая" });
        return;
      }

      const menuRows = await supabase(`/menu_items?select=*&id=in.${encodeURIComponent(inList(ids))}`);
      const menuById = new Map(menuRows.map((row) => [row.id, row]));
      const normalized = inputItems
        .map((item) => {
          const dish = menuById.get(item.id);
          const quantity = Number(item.quantity);
          if (!dish || !Number.isInteger(quantity) || quantity < 1) return null;
          return {
            menu_item_id: dish.id,
            name: dish.name,
            category: dish.category,
            price: Number(dish.price),
            quantity,
            needs_kitchen: itemNeedsKitchen(dish),
          };
        })
        .filter(Boolean);

      if (normalized.length === 0) {
        send(res, 400, { error: "Корзина пустая" });
        return;
      }

      const total = normalized.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const createdOrder = await supabase("/orders", {
        method: "POST",
        body: JSON.stringify({ table_number: table, status: "pending", total }),
      });
      const order = createdOrder[0];
      const orderItems = normalized.map((item) => ({ ...item, order_id: order.id }));
      const createdItems = await supabase("/order_items", {
        method: "POST",
        body: JSON.stringify(orderItems),
      });

      send(res, 201, { order: mapOrder(order, createdItems) });
      return;
    }

    send(res, 405, { error: "Method not allowed" });
  } catch (error) {
    send(res, 500, { error: error.message });
  }
};
