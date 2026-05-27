const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");
const menuPath = path.join(__dirname, "data", "menu.json");
const settingsPath = path.join(__dirname, "data", "settings.json");

let orders = [];
let menu = loadMenu();
let settings = loadSettings();
const liveClients = new Set();

function loadMenu() {
  try {
    return JSON.parse(fs.readFileSync(menuPath, "utf8"));
  } catch (error) {
    return [];
  }
}

function saveMenu() {
  fs.mkdirSync(path.dirname(menuPath), { recursive: true });
  fs.writeFileSync(menuPath, JSON.stringify(menu, null, 2), "utf8");
}

function loadSettings() {
  try {
    return {
      currency: "EUR",
      language: "ru",
      restaurantName: "Resto QR",
      welcomeText: "Добро пожаловать! Выберите блюда, и официант подтвердит заказ.",
      backgroundColor: "#fbfaf7",
      backgroundImage: "",
      adminUser: "admin",
      adminPassword: "1234",
      ...JSON.parse(fs.readFileSync(settingsPath, "utf8")),
    };
  } catch (error) {
    return {
      currency: "EUR",
      language: "ru",
      restaurantName: "Resto QR",
      welcomeText: "Добро пожаловать! Выберите блюда, и официант подтвердит заказ.",
      backgroundColor: "#fbfaf7",
      backgroundImage: "",
      adminUser: "admin",
      adminPassword: "1234",
    };
  }
}

function saveSettings() {
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), "utf8");
}

function normalizeDish(body, existingId) {
  const name = String(body.name || "").trim();
  const category = String(body.category || "").trim();
  const desc = String(body.desc || "").trim();
  const buttonLabel = String(body.buttonLabel || "Добавить").trim();
  const image = String(body.image || "").trim();
  const price = Number(body.price);

  if (!name || !category || !Number.isFinite(price) || price < 0) {
    return null;
  }

  return {
    id: existingId || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    category,
    price,
    desc,
    buttonLabel: buttonLabel || "Добавить",
    image,
  };
}

function sendJson(res, data, status = 200) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 8_000_000) {
        reject(new Error("Body is too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function itemNeedsKitchen(item) {
  const serviceCategories = new Set(["Напитки", "Кофе и чай", "Алкоголь", "Вино", "Коктейли"]);
  return !serviceCategories.has(item.category);
}

function kitchenOrders() {
  return orders.filter((order) => {
    const kitchenItems = order.kitchenItems || order.items || [];
    return kitchenItems.length > 0 && ["confirmed", "cooking", "done"].includes(order.status);
  });
}

function broadcastOrders() {
  const payload = `data: ${JSON.stringify({ orders, kitchenOrders: kitchenOrders(), settings })}\n\n`;
  for (const client of liveClients) {
    client.write(payload);
  }
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".js") return "application/javascript; charset=utf-8";
  if (ext === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

function serveStatic(req, res, pathname) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(publicDir, cleanPath));

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": getContentType(filePath) });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/api/menu") {
    sendJson(res, { menu, settings });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/settings") {
    sendJson(res, { settings });
    return;
  }

  if (req.method === "PUT" && url.pathname === "/api/settings") {
    try {
      const body = JSON.parse(await readBody(req));
      const nextCurrency = body.currency || settings.currency;
      if (!["EUR", "USD", "RUB", "GEL"].includes(nextCurrency)) {
        sendJson(res, { error: "Неверная валюта" }, 400);
        return;
      }
      const nextLanguage = body.language || settings.language || "ru";
      if (!["ru", "en", "da", "ka"].includes(nextLanguage)) {
        sendJson(res, { error: "Неверный язык" }, 400);
        return;
      }
      settings = {
        currency: nextCurrency,
        language: nextLanguage,
        restaurantName: String(body.restaurantName ?? settings.restaurantName ?? "Resto QR").trim() || "Resto QR",
        welcomeText:
          String(body.welcomeText ?? settings.welcomeText ?? "Добро пожаловать! Выберите блюда, и официант подтвердит заказ.").trim() ||
          "Добро пожаловать! Выберите блюда, и официант подтвердит заказ.",
        backgroundColor: String(body.backgroundColor ?? settings.backgroundColor ?? "#fbfaf7").trim() || "#fbfaf7",
        backgroundImage: String(body.backgroundImage ?? settings.backgroundImage ?? "").trim(),
        adminUser: String(body.adminUser ?? settings.adminUser ?? "admin").trim() || "admin",
        adminPassword: String(body.adminPassword ?? settings.adminPassword ?? "1234").trim() || "1234",
      };
      saveSettings();
      sendJson(res, { settings });
    } catch (error) {
      sendJson(res, { error: "Не удалось сохранить настройки" }, 400);
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/menu") {
    try {
      const dish = normalizeDish(JSON.parse(await readBody(req)));
      if (!dish) {
        sendJson(res, { error: "Заполните название, категорию и цену" }, 400);
        return;
      }
      menu.push(dish);
      saveMenu();
      sendJson(res, { dish, menu }, 201);
    } catch (error) {
      sendJson(res, { error: "Не удалось добавить блюдо" }, 400);
    }
    return;
  }

  if (req.method === "PUT" && url.pathname.startsWith("/api/menu/")) {
    const id = decodeURIComponent(url.pathname.split("/").pop());
    const index = menu.findIndex((dish) => dish.id === id);
    if (index === -1) {
      sendJson(res, { error: "Блюдо не найдено" }, 404);
      return;
    }

    try {
      const dish = normalizeDish(JSON.parse(await readBody(req)), id);
      if (!dish) {
        sendJson(res, { error: "Заполните название, категорию и цену" }, 400);
        return;
      }
      menu[index] = dish;
      saveMenu();
      sendJson(res, { dish, menu });
    } catch (error) {
      sendJson(res, { error: "Не удалось сохранить блюдо" }, 400);
    }
    return;
  }

  if (req.method === "DELETE" && url.pathname.startsWith("/api/menu/")) {
    const id = decodeURIComponent(url.pathname.split("/").pop());
    const before = menu.length;
    menu = menu.filter((dish) => dish.id !== id);
    if (menu.length === before) {
      sendJson(res, { error: "Блюдо не найдено" }, 404);
      return;
    }
    saveMenu();
    sendJson(res, { menu });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/orders") {
    const view = url.searchParams.get("view");
    sendJson(res, { orders: view === "kitchen" ? kitchenOrders() : orders });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/orders-stream") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`data: ${JSON.stringify({ orders, kitchenOrders: kitchenOrders(), settings })}\n\n`);
    liveClients.add(res);
    req.on("close", () => liveClients.delete(res));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/orders") {
    try {
      const body = JSON.parse(await readBody(req));
      const table = Number(body.table);
      const items = Array.isArray(body.items) ? body.items : [];

      if (!Number.isInteger(table) || table < 1 || table > 20) {
        sendJson(res, { error: "Неверный номер стола" }, 400);
        return;
      }

      const normalizedItems = items
        .map((item) => {
          const menuItem = menu.find((dish) => dish.id === item.id);
          const quantity = Number(item.quantity);
          if (!menuItem || !Number.isInteger(quantity) || quantity < 1) return null;
          return {
            id: menuItem.id,
            name: menuItem.name,
            category: menuItem.category,
            price: menuItem.price,
            quantity,
          };
        })
        .filter(Boolean);

      if (normalizedItems.length === 0) {
        sendJson(res, { error: "Корзина пустая" }, 400);
        return;
      }

      const kitchenItems = normalizedItems.filter(itemNeedsKitchen);
      const serviceItems = normalizedItems.filter((item) => !itemNeedsKitchen(item));

      const order = {
        id: Date.now().toString(36),
        table,
        items: normalizedItems,
        kitchenItems,
        serviceItems,
        total: normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      orders.unshift(order);
      broadcastOrders();
      sendJson(res, { order }, 201);
    } catch (error) {
      sendJson(res, { error: "Не удалось создать заказ" }, 400);
    }
    return;
  }

  if (req.method === "PATCH" && url.pathname.startsWith("/api/orders/")) {
    const id = url.pathname.split("/").pop();
    const order = orders.find((item) => item.id === id);
    if (!order) {
      sendJson(res, { error: "Заказ не найден" }, 404);
      return;
    }

    try {
      const body = JSON.parse(await readBody(req));
      if (!["pending", "confirmed", "cooking", "done", "served", "cancelled"].includes(body.status)) {
        sendJson(res, { error: "Неверный статус" }, 400);
        return;
      }
      order.status = body.status;
      broadcastOrders();
      sendJson(res, { order });
    } catch (error) {
      sendJson(res, { error: "Не удалось обновить заказ" }, 400);
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/menu") {
    serveStatic(req, res, "/index.html");
    return;
  }

  serveStatic(req, res, url.pathname);
});

server.listen(PORT, () => {
  console.log(`Restaurant QR menu is running at http://localhost:${PORT}`);
});
