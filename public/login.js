const form = document.querySelector("#loginForm");
const username = document.querySelector("#username");
const password = document.querySelector("#password");
const loginMessage = document.querySelector("#loginMessage");
const params = new URLSearchParams(window.location.search);
const next = params.get("next") || "/admin.html";

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (await loginAdmin(username.value.trim(), password.value)) {
    window.location.href = next;
    return;
  }
  loginMessage.textContent = "Неверный логин или пароль.";
});
