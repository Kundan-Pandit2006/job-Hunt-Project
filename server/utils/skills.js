const MAX_SKILLS = 40;
const MAX_SKILL_LENGTH = 60;

/**
 * Splits a raw skills input (string or array) into a clean, de-duplicated list.
 */
function parseSkills(input) {
  if (input === undefined || input === null) return [];

  const pieces = Array.isArray(input)
    ? input.flatMap((item) => (typeof item === "string" ? item.split(/[,;\n|]+/) : []))
    : typeof input === "string"
      ? input.split(/[,;\n|]+/)
      : [];

  const seen = new Set();
  const skills = [];

  for (const piece of pieces) {
    const value = piece.replace(/\s+/g, " ").trim().slice(0, MAX_SKILL_LENGTH);
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push(value);
    if (skills.length >= MAX_SKILLS) break;
  }

  return skills;
}

/**
 * Normalises text so related technologies match regardless of casing,
 * punctuation or common ".js" suffixes ("Node.js" -> "node", "React.js" -> "react").
 * Very common plural forms are de-pluralised as a light stemmer.
 */
function normalizeText(value) {
  if (!value) return "";
  const text = String(value)
    .toLowerCase()
    .replace(/\.js\b/g, "")
    .replace(/[^a-z0-9+#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";

  return text
    .split(" ")
    .map((token) => {
      if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
        return token.slice(0, -1);
      }
      return token;
    })
    .join(" ");
}

function containsPhrase(haystack, phrase) {
  if (!phrase) return false;
  return ` ${haystack} `.includes(` ${phrase} `);
}

/**
 * Returns the user skills that match a job and a relevance score.
 * Matches in the job title/category are weighted higher than requirement text.
 */
function matchJobToSkills(userSkills, job) {
  if (!userSkills || !userSkills.length) {
    return { matchedSkills: [], score: 0 };
  }

  const titleText = normalizeText(`${job.title || ""} ${job.category || ""}`);
  const bodyText = normalizeText(
    [
      job.requirements || "",
      Array.isArray(job.skills) ? job.skills.join(" ") : "",
      job.description || ""
    ].join(" ")
  );

  const matchedSkills = [];
  let score = 0;

  for (const skill of userSkills) {
    const normalized = normalizeText(skill);
    if (!normalized) continue;

    const inTitle = containsPhrase(titleText, normalized);
    const inBody = containsPhrase(bodyText, normalized);

    if (inTitle || inBody) {
      matchedSkills.push(skill);
      score += inTitle ? 2 : 1;
    }
  }

  return { matchedSkills, score };
}

module.exports = { parseSkills, normalizeText, matchJobToSkills };
