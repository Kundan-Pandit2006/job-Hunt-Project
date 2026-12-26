const { escapeRegex } = require("./pagination");

function toRegex(value) {
  return { $regex: escapeRegex(value), $options: "i" };
}

function textQuery(value) {
  return typeof value === "string" ? value.trim() : "";
}

function buildClauses(clauses) {
  if (!clauses.length) return {};
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

module.exports = { toRegex, textQuery, buildClauses };
