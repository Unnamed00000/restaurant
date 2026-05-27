let menu = [];
let currentImage = "";
let currentBackgroundImage = "";
let settings = { currency: "EUR" };

const form = document.querySelector("#dishForm");
const formTitle = document.querySelector("#formTitle");
const dishId = document.querySelector("#dishId");
const dishName = document.querySelector("#dishName");
const dishCategory = document.querySelector("#dishCategory");
const dishPrice = document.querySelector("#dishPrice");
const dishDesc = document.querySelector("#dishDesc");
const buttonLabel = document.querySelector("#buttonLabel");
const dishImage = document.querySelector("#dishImage");
const imagePreview = document.querySelector("#imagePreview");
const resetForm = document.querySelector("#resetForm");
const adminMessage = document.querySelector("#adminMessage");
const adminMenuList = document.querySelector("#adminMenuList");
const dishCount = document.querySelector("#dishCount");
const currencySelect = document.querySelector("#currencySelect");
const languageSelect = document.querySelector("#languageSelect");
const restaurantName = document.querySelector("#restaurantName");
const welcomeText = document.querySelector("#welcomeText");
const backgroundColor = document.querySelector("#backgroundColor");
const backgroundImage = document.querySelector("#backgroundImage");
const backgroundPreview = document.querySelector("#backgroundPreview");
const clearBackgroundImage = document.querySelector("#clearBackgroundImage");
const saveSettingsButton = document.querySelector("#saveSettings");
const settingsMessage = document.querySelector("#settingsMessage");
const adminUser = document.querySelector("#adminUser");
const adminPassword = document.querySelector("#adminPassword");
const saveAccess = document.querySelector("#saveAccess");
const accessMessage = document.querySelector("#accessMessage");

const currencySymbols = {
  EUR: "€",
  USD: "$",
  RUB: "₽",
  GEL: "₾",
};

function money(value) {
  return `${value} ${currencySymbols[settings.currency] || "€"}`;
}

function setMessage(text) {
  adminMessage.textContent = text;
}

function setSettingsMessage(text) {
  settingsMessage.textContent = text;
}

function setAccessMessage(text) {
  accessMessage.textContent = text;
}

function applyAppearance() {
  document.body.style.backgroundColor = settings.backgroundColor || "#fbfaf7";
  document.body.style.backgroundImage = settings.backgroundImage ? `url("${settings.backgroundImage}")` : "";
}

function renderBackgroundPreview() {
  if (!currentBackgroundImage) {
    backgroundPreview.className = "image-preview small-preview";
    backgroundPreview.textContent = t("noBgPhoto", settings);
    return;
  }

  backgroundPreview.className = "image-preview small-preview has-image";
  backgroundPreview.innerHTML = `<img src="${currentBackgroundImage}" alt="Фоновая фотография">`;
}

function renderPreview() {
  if (!currentImage) {
    imagePreview.className = "image-preview";
    imagePreview.textContent = t("noPhoto", settings);
    return;
  }
  imagePreview.className = "image-preview has-image";
  imagePreview.innerHTML = `<img src="${currentImage}" alt="Предпросмотр блюда">`;
}

function resetEditor() {
  form.reset();
  dishId.value = "";
  currentImage = "";
  formTitle.textContent = t("newDish", settings);
  renderPreview();
  setMessage("");
}

function ensureCategoryOption(category) {
  if (!category) return;
  const exists = [...dishCategory.options].some((option) => option.value === category);
  if (exists) return;

  const option = document.createElement("option");
  option.value = category;
  option.textContent = category;
  dishCategory.append(option);
}

function editDish(id) {
  const dish = menu.find((item) => item.id === id);
  if (!dish) return;
  ensureCategoryOption(dish.category);
  dishId.value = dish.id;
  dishName.value = dish.name;
  dishCategory.value = dish.category;
  dishPrice.value = dish.price;
  dishDesc.value = dish.desc || "";
  buttonLabel.value = dish.buttonLabel || t("add", settings);
  currentImage = dish.image || "";
  formTitle.textContent = t("editDish", settings);
  renderPreview();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteDish(id) {
  const dish = menu.find((item) => item.id === id);
  if (!dish || !window.confirm(`Удалить "${dish.name}"?`)) return;

  const response = await fetch(`/api/menu/${encodeURIComponent(id)}`, { method: "DELETE" });
  const data = await response.json();
  if (response.ok) {
    menu = data.menu;
    renderMenuList();
    resetEditor();
    setMessage("Блюдо удалено.");
  } else {
    setMessage(data.error || "Не удалось удалить блюдо");
  }
}

function renderMenuList() {
  dishCount.textContent = menu.length;
  adminMenuList.innerHTML = "";

  if (menu.length === 0) {
    adminMenuList.innerHTML = '<p class="message">Пока нет блюд.</p>';
    return;
  }

  for (const dish of menu) {
    const card = document.createElement("article");
    card.className = "admin-dish-card";
    card.innerHTML = `
      ${dish.image ? `<img src="${dish.image}" alt="${dish.name}">` : '<div class="admin-photo-placeholder"></div>'}
      <div>
        <strong>${dish.name}</strong>
        <p>${categoryLabel(dish.category, settings)} · ${money(dish.price)}</p>
        <small>${dish.desc || ""}</small>
      </div>
      <div class="admin-card-actions">
        <button class="secondary-btn edit" type="button">${t("edit", settings)}</button>
        <button class="danger-btn delete" type="button">${t("delete", settings)}</button>
      </div>
    `;
    card.querySelector(".edit").addEventListener("click", () => editDish(dish.id));
    card.querySelector(".delete").addEventListener("click", () => deleteDish(dish.id));
    adminMenuList.append(card);
  }
}

function readFileAsDataUrl(file, callback) {
  const reader = new FileReader();
  reader.addEventListener("load", () => callback(reader.result));
  reader.readAsDataURL(file);
}

dishImage.addEventListener("change", () => {
  const file = dishImage.files[0];
  if (!file) return;
  readFileAsDataUrl(file, (result) => {
    currentImage = result;
    renderPreview();
  });
});

backgroundImage.addEventListener("change", () => {
  const file = backgroundImage.files[0];
  if (!file) return;
  readFileAsDataUrl(file, (result) => {
    currentBackgroundImage = result;
    renderBackgroundPreview();
    setSettingsMessage(`${t("backgroundPhoto", settings)}. ${t("saveSettings", settings)}.`);
  });
});

clearBackgroundImage.addEventListener("click", () => {
  backgroundImage.value = "";
  currentBackgroundImage = "";
  renderBackgroundPreview();
  setSettingsMessage(`${t("clearBgPhoto", settings)}. ${t("saveSettings", settings)}.`);
});

backgroundColor.addEventListener("input", () => {
  settings.backgroundColor = backgroundColor.value;
  applyAppearance();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    name: dishName.value,
    category: dishCategory.value,
    price: Number(dishPrice.value),
    desc: dishDesc.value,
    buttonLabel: buttonLabel.value || t("add", settings),
    image: currentImage,
  };

  const id = dishId.value;
  const response = await fetch(id ? `/api/menu/${encodeURIComponent(id)}` : "/api/menu", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();

  if (response.ok) {
    menu = data.menu;
    renderMenuList();
    resetEditor();
    setMessage("Меню сохранено. Клиентская страница уже берёт новые данные.");
  } else {
    setMessage(data.error || "Не удалось сохранить блюдо");
  }
});

resetForm.addEventListener("click", resetEditor);

async function saveSettings() {
  const response = await fetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      currency: currencySelect.value,
      language: languageSelect.value,
      restaurantName: restaurantName.value,
      welcomeText: welcomeText.value,
      backgroundColor: backgroundColor.value,
      backgroundImage: currentBackgroundImage,
      adminUser: settings.adminUser || "admin",
      adminPassword: settings.adminPassword || "1234",
    }),
  });
  const data = await response.json();
  if (response.ok) {
    settings = data.settings;
    currentBackgroundImage = settings.backgroundImage || "";
    renderMenuList();
    renderBackgroundPreview();
    applyAppearance();
    applyI18n(settings);
    setSettingsMessage(t("settingsSaved", settings));
  } else {
    setSettingsMessage(data.error || "Не удалось сохранить настройки");
  }
}

saveSettingsButton.addEventListener("click", saveSettings);

async function saveAdminAccess() {
  const nextUser = adminUser.value.trim() || "admin";
  const nextPassword = adminPassword.value.trim();

  if (!nextPassword) {
    setAccessMessage("Введите новый пароль.");
    return;
  }

  const response = await fetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...settings,
      adminUser: nextUser,
      adminPassword: nextPassword,
    }),
  });
  const data = await response.json();

  if (response.ok) {
    settings = data.settings;
    adminPassword.value = "";
    setAccessMessage("Логин и пароль сохранены.");
  } else {
    setAccessMessage(data.error || "Не удалось сохранить доступ");
  }
}

saveAccess.addEventListener("click", saveAdminAccess);

fetch("/api/menu")
  .then((response) => response.json())
  .then((data) => {
    menu = data.menu;
    settings = data.settings || settings;
    currencySelect.value = settings.currency;
    languageSelect.value = settings.language || "ru";
    restaurantName.value = settings.restaurantName || "Resto QR";
    welcomeText.value = settings.welcomeText || "";
    backgroundColor.value = settings.backgroundColor || "#fbfaf7";
    adminUser.value = settings.adminUser || "admin";
    currentBackgroundImage = settings.backgroundImage || "";
    renderMenuList();
    renderPreview();
    renderBackgroundPreview();
    applyAppearance();
    applyI18n(settings);
  });
