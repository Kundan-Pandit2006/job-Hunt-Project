const { config } = require("../config/env");

function buildFrontendUrl(page, token) {
  const url = new URL(page, `${config.appBaseUrl}/`);
  if (token !== undefined) url.searchParams.set("token", token);
  return url.toString();
}

module.exports = { buildFrontendUrl };
