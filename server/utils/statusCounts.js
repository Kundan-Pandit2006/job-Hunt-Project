const { APPLICATION_STATUSES } = require("../constants");

function emptyStatusCounts() {
  return Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0]));
}

function statusCountsFromAggregation(aggregated = []) {
  const byStatus = emptyStatusCounts();
  for (const item of aggregated) {
    if (byStatus[item._id] !== undefined) byStatus[item._id] = item.count;
  }
  return byStatus;
}

function totalStatusCount(byStatus) {
  return Object.values(byStatus).reduce((sum, count) => sum + count, 0);
}

module.exports = { emptyStatusCounts, statusCountsFromAggregation, totalStatusCount };
