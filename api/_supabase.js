const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

const serviceCategories = new Set(["Напитки", "Кофе и чай", "Алкоголь", "Вино", "Коктейли"]);

function ensureConfig() {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY");
  }
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 8_000_000) reject(new Error("Body is too large"));
    });
    req.on("end", () => {
      if (!body) resolve({});
      else {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      }
    });
    req.on("error", reject);
  });
}

async function supabase(path, options = {}) {
  ensureConfig();
  const response = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message = data && data.message ? data.message : "Supabase request failed";
    throw new Error(message);
  }
  return data;
}

function mapSettings(row) {
  return {
    id: row.id,
    currency: row.currency || "RUB",
    language: row.language || "ru",
    restaurantName: row.restaurant_name || "Resto QR",
    welcomeText: row.welcome_text || "",
    backgroundColor: row.background_color || "#fbfaf7",
    backgroundImage: row.background_image_url || "",
    adminUser: row.admin_user || "admin",
    adminPassword: row.admin_password_hash || "1234",
  };
}

function toSettingsRow(settings) {
  return {
    currency: settings.currency,
    language: settings.language,
    restaurant_name: settings.restaurantName,
    welcome_text: settings.welcomeText,
    background_color: settings.backgroundColor,
    background_image_url: settings.backgroundImage || null,
    admin_user: settings.adminUser || "admin",
    admin_password_hash: settings.adminPassword || "1234",
  };
}

function mapMenuItem(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: Number(row.price),
    desc: row.description || "",
    buttonLabel: row.button_label || "Добавить",
    image: row.image_url || "",
  };
}

function toMenuRow(dish) {
  return {
    name: String(dish.name || "").trim(),
    category: String(dish.category || "").trim(),
    price: Number(dish.price),
    description: String(dish.desc || "").trim(),
    button_label: String(dish.buttonLabel || "Добавить").trim() || "Добавить",
    image_url: String(dish.image || "").trim() || null,
    is_active: true,
  };
}

function itemNeedsKitchen(item) {
  return !serviceCategories.has(item.category);
}

function mapOrder(order, items) {
  const mappedItems = items.map((item) => ({
    id: item.menu_item_id,
    name: item.name,
    category: item.category,
    price: Number(item.price),
    quantity: item.quantity,
  }));
  const kitchenItems = items.filter((item) => item.needs_kitchen).map((item) => ({
    id: item.menu_item_id,
    name: item.name,
    category: item.category,
    price: Number(item.price),
    quantity: item.quantity,
  }));
  const serviceItems = items.filter((item) => !item.needs_kitchen).map((item) => ({
    id: item.menu_item_id,
    name: item.name,
    category: item.category,
    price: Number(item.price),
    quantity: item.quantity,
  }));

  return {
    id: order.id,
    table: order.table_number,
    items: mappedItems,
    kitchenItems,
    serviceItems,
    total: Number(order.total),
    status: order.status,
    createdAt: order.created_at,
  };
}

async function getSettings() {
  const rows = await supabase("/settings?select=*&limit=1");
  if (rows.length > 0) return mapSettings(rows[0]);

  const created = await supabase("/settings", {
    method: "POST",
    body: JSON.stringify({
      currency: "RUB",
      language: "ru",
      restaurant_name: "Resto QR",
      welcome_text: "Добро пожаловать! Выберите любимые блюда, а официант подтвердит заказ.",
      background_color: "#fbfaf7",
      admin_user: "admin",
      admin_password_hash: "1234",
    }),
  });
  return mapSettings(created[0]);
}

module.exports = {
  itemNeedsKitchen,
  getSettings,
  mapMenuItem,
  mapOrder,
  mapSettings,
  readBody,
  send,
  supabase,
  toMenuRow,
  toSettingsRow,
};
