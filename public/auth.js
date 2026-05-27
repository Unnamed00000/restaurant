const SESSION_KEY = "restoAdminLoggedIn";
const SETTINGS_CACHE_KEY = "restoAdminSettings";

async function getAdminSettings() {
  try {
    const response = await fetch("/api/settings");
    const data = await response.json();
    sessionStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(data.settings || {}));
    return data.settings || {};
  } catch (error) {
    return JSON.parse(sessionStorage.getItem(SETTINGS_CACHE_KEY) || "{}");
  }
}

function isAdminLoggedIn() {
  return sessionStorage.getItem(SESSION_KEY) === "true";
}

function requireAdmin() {
  if (!isAdminLoggedIn()) {
    window.location.href = `/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
  }
}

async function loginAdmin(username, password) {
  const settings = await getAdminSettings();
  const adminUser = settings.adminUser || "admin";
  const adminPassword = settings.adminPassword || "1234";

  if (username === adminUser && password === adminPassword) {
    sessionStorage.setItem(SESSION_KEY, "true");
    return true;
  }
  return false;
}

function logoutAdmin() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = "/menu?table=1";
}
