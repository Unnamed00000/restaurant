const ordersEl = document.querySelector("#orders");
const historyOrdersEl = document.querySelector("#historyOrders");
const activeCountEl = document.querySelector("#activeCount");
const historyCountEl = document.querySelector("#historyCount");
let settings = { currency: "EUR", language: "ru" };
const checkedItems = new Map();

const statusLabels = {
  pending: "checkTable",
  confirmed: "sentKitchen",
  cooking: "cooking",
  done: "readyKitchen",
  served: "served",
  cancelled: "cancelled",
};

const currencySymbols = {
  EUR: "€",
  USD: "$",
  RUB: "₽",
  GEL: "₾",
};

function money(value) {
  return `${value} ${currencySymbols[settings.currency] || "€"}`;
}

function kitchenItems(order) {
  return order.kitchenItems || order.items || [];
}

function serviceItems(order) {
  return order.serviceItems || [];
}

function hasKitchen(order) {
  return kitchenItems(order).length > 0;
}

function checklistItems(order) {
  if (order.status === "pending" && !hasKitchen(order)) return serviceItems(order);
  if (order.status === "done") return [...serviceItems(order), ...kitchenItems(order)];
  return [];
}

function checklistKey(order, item, index) {
  return `${order.id}:${item.id}:${index}`;
}

function isChecklistComplete(order) {
  const items = checklistItems(order);
  return items.length > 0 && items.every((item, index) => checkedItems.get(checklistKey(order, item, index)));
}

async function updateStatus(id, status) {
  await fetch(`/api/orders/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

function listBlock(title, items) {
  if (!items.length) return "";
  return `
    <div class="order-sublist">
      <strong>${title}</strong>
      <ul>
        ${items.map((item) => `<li>${item.quantity} x ${item.name}</li>`).join("")}
      </ul>
    </div>
  `;
}

function orderActions(order) {
  if (order.status === "pending") {
    const kitchenDisabled = hasKitchen(order) ? "" : " disabled";
    const servedDisabled = isChecklistComplete(order) ? "" : " disabled";
    return `<div class="action-row three">
      <button class="status-btn confirm" data-status="confirmed"${kitchenDisabled}>${t("toKitchen", settings)}</button>
      <button class="status-btn done" data-status="served"${servedDisabled}>${t("served", settings)}</button>
      <button class="status-btn cancel" data-status="cancelled">${t("cancel", settings)}</button>
    </div>`;
  }

  if (order.status === "done") {
    const servedDisabled = isChecklistComplete(order) ? "" : " disabled";
    return `<button class="status-btn confirm" data-status="served"${servedDisabled}>${t("served", settings)}</button>`;
  }

  return "";
}

function checklistBlock(order) {
  const items = checklistItems(order);
  if (!items.length) return "";
  return `
    <div class="order-checklist">
      <strong>${t("checkBeforeDone", settings)}</strong>
      ${items
        .map((item, index) => {
          const key = checklistKey(order, item, index);
          const checked = checkedItems.get(key) ? " checked" : "";
          return `<label class="check-line">
            <input type="checkbox" data-check-key="${key}"${checked}>
            <span>${item.quantity} x ${item.name}</span>
          </label>`;
        })
        .join("")}
    </div>
  `;
}

function orderCard(order, compact = false) {
  const card = document.createElement("article");
  card.className = `order-card ${order.status}`;
  const time = new Date(order.createdAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const waiterItems = serviceItems(order);
  const kitchenOnlyItems = kitchenItems(order);

  card.innerHTML = `
    <div class="order-head">
      <h2>${t("table", settings)} ${order.table}</h2>
      <span>${time}</span>
    </div>
    <p class="status">${t(statusLabels[order.status], settings)}</p>
    ${listBlock(t("serveByWaiter", settings), waiterItems)}
    ${listBlock(t("cookByKitchen", settings), kitchenOnlyItems)}
    ${!waiterItems.length && !kitchenOnlyItems.length ? listBlock(t("cart", settings), order.items || []) : ""}
    ${compact ? "" : checklistBlock(order)}
    <strong>${t("total", settings)}: ${money(order.total)}</strong>
    ${compact ? "" : orderActions(order)}
  `;

  card.querySelectorAll("input[data-check-key]").forEach((input) => {
    input.addEventListener("change", () => {
      checkedItems.set(input.dataset.checkKey, input.checked);
      renderOrders(window.latestWaiterOrders || []);
    });
  });

  card.querySelectorAll("button[data-status]:not(:disabled)").forEach((button) => {
    button.addEventListener("click", () => updateStatus(order.id, button.dataset.status));
  });

  return card;
}

function renderOrderGroup(container, orders, emptyText, compact = false) {
  container.innerHTML = "";
  if (orders.length === 0) {
    container.innerHTML = `<p class="message">${emptyText}</p>`;
    return;
  }
  for (const order of orders) container.append(orderCard(order, compact));
}

function renderOrders(orders) {
  window.latestWaiterOrders = orders;
  const activeOrders = orders.filter((order) => !["served", "cancelled"].includes(order.status));
  const historyOrders = orders.filter((order) => ["served", "cancelled"].includes(order.status));
  activeCountEl.textContent = activeOrders.length;
  historyCountEl.textContent = historyOrders.length;
  applyI18n(settings);
  renderOrderGroup(ordersEl, activeOrders, t("noActiveOrders", settings));
  renderOrderGroup(historyOrdersEl, historyOrders, t("emptyHistory", settings), true);
}

async function fetchWaiterOrders() {
  try {
    const response = await fetch("/api/orders");
    const data = await response.json();
    settings = data.settings || settings;
    renderOrders(data.orders || []);
  } catch (error) {
    ordersEl.innerHTML = `<p class="message">${error.message}</p>`;
  }
}

fetchWaiterOrders();
setInterval(fetchWaiterOrders, 2000);
