const grid = document.querySelector("#qrGrid");
const origin = window.location.origin;

fetch("/api/settings")
  .then((response) => response.json())
  .then((data) => applyI18n(data.settings));

for (let table = 1; table <= 20; table += 1) {
  const url = `${origin}/menu?table=${table}`;
  const card = document.createElement("article");
  card.className = "qr-card";
  card.innerHTML = `
    <strong>Стол ${table}</strong>
    <img alt="QR код для стола ${table}" src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(url)}" />
    <small>${url}</small>
  `;
  grid.append(card);
}
