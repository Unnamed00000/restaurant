const params = new URLSearchParams(window.location.search);
let table = Number(params.get("table")) || 1;
if (table < 1 || table > 20) table = 1;

let menu = [];
let currentCategory = "";
let settings = { currency: "EUR" };
const cart = new Map();

const tableTitle = document.querySelector("#tableTitle");
const tableSelect = document.querySelector("#tableSelect");
const categoryTabs = document.querySelector("#categoryTabs");
const menuList = document.querySelector("#menuList");
const cartItems = document.querySelector("#cartItems");
const cartCount = document.querySelector("#cartCount");
const cartTotal = document.querySelector("#cartTotal");
const submitOrder = document.querySelector("#submitOrder");
const orderMessage = document.querySelector("#orderMessage");
const restaurantBrand = document.querySelector("#restaurantBrand");
const welcomeTextEl = document.querySelector("#welcomeText");

for (let i = 1; i <= 20; i += 1) {
  const option = document.createElement("option");
  option.value = i;
  option.textContent = `${t("table", settings)} ${i}`;
  tableSelect.append(option);
}

tableSelect.value = table;
tableTitle.textContent = `${t("table", settings)} ${table}`;

tableSelect.addEventListener("change", () => {
  table = Number(tableSelect.value);
  window.history.replaceState(null, "", `/menu?table=${table}`);
  tableTitle.textContent = `${t("table", settings)} ${table}`;
});

const currencySymbols = {
  EUR: "€",
  USD: "$",
  RUB: "₽",
  GEL: "₾",
};

function money(value) {
  return `${value} ${currencySymbols[settings.currency] || "€"}`;
}

function renderRestaurantSettings() {
  restaurantBrand.textContent = settings.restaurantName || "Resto QR";
  welcomeTextEl.textContent = settings.welcomeText || "";
  document.body.style.backgroundColor = settings.backgroundColor || "#fbfaf7";
  document.body.style.backgroundImage = settings.backgroundImage ? `url("${settings.backgroundImage}")` : "";
  applyI18n(settings);
  tableTitle.textContent = `${t("table", settings)} ${table}`;
  [...tableSelect.options].forEach((option) => {
    option.textContent = `${t("table", settings)} ${option.value}`;
  });
}

function renderCategories() {
  const categories = [t("all", settings), ...new Set(menu.map((item) => item.category))];
  if (!currentCategory) currentCategory = t("all", settings);
  categoryTabs.innerHTML = "";

  for (const category of categories) {
    const button = document.createElement("button");
    button.className = `tab${category === currentCategory ? " active" : ""}`;
    button.textContent = category === t("all", settings) ? category : categoryLabel(category, settings);
    button.addEventListener("click", () => {
      currentCategory = category;
      renderCategories();
      renderMenu();
    });
    categoryTabs.append(button);
  }
}

function renderMenu() {
  const visible = currentCategory === t("all", settings) ? menu : menu.filter((item) => item.category === currentCategory);
  menuList.innerHTML = "";

  for (const item of visible) {
    const card = document.createElement("article");
    card.className = "dish-card";
    card.innerHTML = `
      ${item.image ? `<img class="dish-photo" src="${item.image}" alt="${item.name}">` : '<div class="dish-photo placeholder"></div>'}
      <div>
        <h3>${item.name}</h3>
        <p>${item.desc}</p>
      </div>
      <div class="dish-actions">
        <span class="price">${money(item.price)}</span>
        <button class="add-text-btn" aria-label="${t("add", settings)} ${item.name}">${item.buttonLabel || t("add", settings)}</button>
      </div>
    `;
    card.querySelector("button").addEventListener("click", () => addToCart(item.id));
    menuList.append(card);
  }
}

function addToCart(id) {
  const nextQty = (cart.get(id) || 0) + 1;
  cart.set(id, nextQty);
  orderMessage.textContent = "";
  renderCart();
}

function setQuantity(id, quantity) {
  if (quantity <= 0) cart.delete(id);
  else cart.set(id, quantity);
  renderCart();
}

function renderCart() {
  const entries = [...cart.entries()];
  const count = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
  const total = entries.reduce((sum, [id, quantity]) => {
    const item = menu.find((dish) => dish.id === id);
    return item ? sum + item.price * quantity : sum;
  }, 0);

  cartCount.textContent = count;
  cartTotal.textContent = money(total);
  submitOrder.disabled = entries.length === 0;
  cartItems.classList.toggle("empty", entries.length === 0);
  cartItems.innerHTML = "";

  if (entries.length === 0) {
    cartItems.textContent = t("addDishes", settings);
    return;
  }

  for (const [id, quantity] of entries) {
    const item = menu.find((dish) => dish.id === id);
    if (!item) continue;
    const line = document.createElement("div");
    line.className = "cart-line";
    line.innerHTML = `
      <div>
        <strong>${item.name}</strong>
        <div>${money(item.price * quantity)}</div>
      </div>
      <div class="qty-controls">
        <button aria-label="Уменьшить">−</button>
        <strong>${quantity}</strong>
        <button aria-label="Увеличить">+</button>
      </div>
    `;
    const buttons = line.querySelectorAll("button");
    buttons[0].addEventListener("click", () => setQuantity(id, quantity - 1));
    buttons[1].addEventListener("click", () => setQuantity(id, quantity + 1));
    cartItems.append(line);
  }
}

submitOrder.addEventListener("click", async () => {
  submitOrder.disabled = true;
  orderMessage.textContent = t("sendingOrder", settings);

  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      table,
      items: [...cart.entries()].map(([id, quantity]) => ({ id, quantity })),
    }),
  });

  if (response.ok) {
    cart.clear();
    renderCart();
    orderMessage.textContent = t("orderSent", settings);
  } else {
    const data = await response.json();
    orderMessage.textContent = data.error || "Ошибка отправки заказа";
    renderCart();
  }
});

fetch("/api/menu")
  .then((response) => response.json())
  .then((data) => {
    menu = data.menu;
    settings = data.settings || settings;
    currentCategory = t("all", settings);
    renderRestaurantSettings();
    renderCategories();
    renderMenu();
    renderCart();
  });
