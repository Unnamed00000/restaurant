const { mapMenuItem, readBody, send, supabase, toMenuRow } = require("../_supabase");

module.exports = async function handler(req, res) {
  const id = req.query.id;

  try {
    if (req.method === "PUT") {
      const dish = toMenuRow(await readBody(req));
      if (!dish.name || !dish.category || !Number.isFinite(dish.price) || dish.price < 0) {
        send(res, 400, { error: "Заполните название, категорию и цену" });
        return;
      }
      const updated = await supabase(`/menu_items?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(dish),
      });
      const rows = await supabase("/menu_items?select=*&is_active=eq.true&order=created_at.asc");
      send(res, 200, { dish: mapMenuItem(updated[0]), menu: rows.map(mapMenuItem) });
      return;
    }

    if (req.method === "DELETE") {
      await supabase(`/menu_items?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: false }),
      });
      const rows = await supabase("/menu_items?select=*&is_active=eq.true&order=created_at.asc");
      send(res, 200, { menu: rows.map(mapMenuItem) });
      return;
    }

    send(res, 405, { error: "Method not allowed" });
  } catch (error) {
    send(res, 500, { error: error.message });
  }
};
