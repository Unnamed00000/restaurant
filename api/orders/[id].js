const { mapOrder, readBody, send, supabase } = require("../_supabase");

module.exports = async function handler(req, res) {
  const id = req.query.id;

  try {
    if (req.method === "PATCH") {
      const body = await readBody(req);
      if (!["pending", "confirmed", "cooking", "done", "served", "cancelled"].includes(body.status)) {
        send(res, 400, { error: "Неверный статус" });
        return;
      }

      const updated = await supabase(`/orders?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: body.status }),
      });
      const items = await supabase(`/order_items?select=*&order_id=eq.${encodeURIComponent(id)}`);
      send(res, 200, { order: mapOrder(updated[0], items) });
      return;
    }

    send(res, 405, { error: "Method not allowed" });
  } catch (error) {
    send(res, 500, { error: error.message });
  }
};
