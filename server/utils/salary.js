/**
 * Parses human readable salary strings (e.g. "8-12 LPA", "10 LPA",
 * "50000/month", "6,00,000 per annum") into a numeric LPA range so that
 * jobs can be filtered and sorted by salary.
 */
function parseSalary(salary) {
  if (typeof salary !== "string" || !salary.trim()) {
    return { salaryMin: null, salaryMax: null };
  }

  const raw = salary.toLowerCase();
  const cleaned = raw.replace(/[₹$]/g, "").replace(/rs\.?/g, "").replace(/,/g, "");
  const numbers = (cleaned.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(Number.isFinite);

  if (!numbers.length) {
    return { salaryMin: null, salaryMax: null };
  }

  const isMonthly = /(month|monthly|\/mo\b|\bpm\b|per month)/.test(raw);
  const isAnnualRupees =
    /(per annum|annum|p\.?a\.?|yearly|per year|\/year|\byr\b)/.test(raw) ||
    numbers.some((value) => value >= 100000);

  let converted;
  if (isMonthly) {
    converted = numbers.map((value) => (value * 12) / 100000);
  } else if (isAnnualRupees && !/(lpa|lakh|lakhs|lac)/.test(raw)) {
    converted = numbers.map((value) => value / 100000);
  } else if (isAnnualRupees) {
    // e.g. "8-12 lakhs per annum" -> already in LPA
    converted = numbers;
  } else {
    // Default assumption: values are already in LPA (e.g. "8-12 LPA")
    converted = numbers;
  }

  const round = (value) => Math.round(value * 100) / 100;
  const min = round(Math.min(...converted));
  const max = round(Math.max(...converted));

  return { salaryMin: min, salaryMax: max };
}

module.exports = { parseSalary };
