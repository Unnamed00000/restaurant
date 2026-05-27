const { getSettings, readBody, send, supabase, toSettingsRow } = require("./_supabase");

module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      send(res, 200, { settings: await getSettings() });
      return;
    }

    if (req.method === "PUT") {
      const current = await getSettings();
      const body = await readBody(req);
      const settings = {
        ...current,
        ...body,
      };

      if (!["EUR", "USD", "RUB", "GEL"].includes(settings.currency)) {
        send(res, 400, { error: "Неверная валюта" });
        return;
      }
      if (!["ru", "en", "da", "ka"].includes(settings.language)) {
        send(res, 400, { error: "Неверный язык" });
        return;
      }

      const updated = await supabase(`/settings?id=eq.${encodeURIComponent(current.id)}`, {
        method: "PATCH",
        body: JSON.stringify(toSettingsRow(settings)),
      });
      send(res, 200, { settings: { ...settings, id: updated[0].id } });
      return;
    }

    send(res, 405, { error: "Method not allowed" });
  } catch (error) {
    send(res, 500, { error: error.message });
  }
};
