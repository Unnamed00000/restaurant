const ordersEl = document.querySelector("#orders");
let settings = { currency: "EUR", language: "ru" };

const statusLabels = {
  confirmed: "confirmedByWaiter",
  cooking: "cooking",
  done: "done",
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

async function updateStatus(id, status) {
  await fetch(`/api/orders/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

function renderOrders(orders) {
  ordersEl.innerHTML = "";

  if (orders.length === 0) {
    ordersEl.innerHTML = `<p class="message">${t("noKitchenOrders", settings)}</p>`;
    return;
  }

  for (const order of orders) {
    const items = kitchenItems(order);
    if (items.length === 0) continue;

    const card = document.createElement("article");
    card.className = "order-card";
    const time = new Date(order.createdAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    const nextStatus = order.status === "confirmed" ? "cooking" : "done";
    const buttonText = order.status === "confirmed" ? t("startCooking", settings) : t("markReady", settings);
    const canUpdate = order.status !== "done";

    card.innerHTML = `
      <div class="order-head">
        <h2>${t("table", settings)} ${order.table}</h2>
        <span>${time}</span>
      </div>
      <p class="status">${t(statusLabels[order.status], settings)}</p>
      <ul>
        ${items.map((item) => `<li>${item.quantity} x ${item.name}</li>`).join("")}
      </ul>
      <strong>${t("total", settings)}: ${money(order.total)}</strong>
      ${canUpdate ? `<button class="status-btn ${nextStatus === "done" ? "done" : ""}">${buttonText}</button>` : ""}
    `;

    const button = card.querySelector("button");
    if (button) button.addEventListener("click", () => updateStatus(order.id, nextStatus));
    ordersEl.append(card);
  }
}

async function fetchKitchenOrders() {
  try {
    const response = await fetch("/api/orders?view=kitchen");
    const data = await response.json();
    settings = data.settings || settings;
    applyI18n(settings);
    renderOrders(data.orders || []);
  } catch (error) {
    ordersEl.innerHTML = `<p class="message">${error.message}</p>`;
  }
}

fetchKitchenOrders();
setInterval(fetchKitchenOrders, 2000);
