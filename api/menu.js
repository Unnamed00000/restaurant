const { getSettings, mapMenuItem, readBody, send, supabase, toMenuRow } = require("./_supabase");

module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const [menuRows, settings] = await Promise.all([
        supabase("/menu_items?select=*&is_active=eq.true&order=created_at.asc"),
        getSettings(),
      ]);
      send(res, 200, { menu: menuRows.map(mapMenuItem), settings });
      return;
    }

    if (req.method === "POST") {
      const dish = toMenuRow(await readBody(req));
      if (!dish.name || !dish.category || !Number.isFinite(dish.price) || dish.price < 0) {
        send(res, 400, { error: "Заполните название, категорию и цену" });
        return;
      }
      const created = await supabase("/menu_items", {
        method: "POST",
        body: JSON.stringify(dish),
      });
      const rows = await supabase("/menu_items?select=*&is_active=eq.true&order=created_at.asc");
      send(res, 201, { dish: mapMenuItem(created[0]), menu: rows.map(mapMenuItem) });
      return;
    }

    send(res, 405, { error: "Method not allowed" });
  } catch (error) {
    send(res, 500, { error: error.message });
  }
};
