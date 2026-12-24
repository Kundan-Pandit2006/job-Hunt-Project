const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const { getPagination, buildPagination } = require("../utils/pagination");
const { serializeNotification } = require("../utils/serializers");

async function getNotifications(req, res) {
  const { page, limit, skip } = getPagination(req.query, 10);
  const filter = { recipient: req.user._id };

  const [docs, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, read: false })
  ]);

  res.json({
    success: true,
    notifications: docs.map(serializeNotification),
    unreadCount,
    pagination: buildPagination({ page, limit, total })
  });
}

async function markNotificationRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { read: true } },
    { returnDocument: "after" }
  ).lean();

  if (!notification) throw ApiError.notFound("Notification not found.");

  const unreadCount = await Notification.countDocuments({
    recipient: req.user._id,
    read: false
  });

  res.json({
    success: true,
    message: "Notification marked as read.",
    notification: serializeNotification(notification),
    unreadCount
  });
}

async function markAllNotificationsRead(req, res) {
  const result = await Notification.updateMany(
    { recipient: req.user._id, read: false },
    { $set: { read: true } }
  );

  res.json({
    success: true,
    message: "All notifications marked as read.",
    modifiedCount: result.modifiedCount,
    unreadCount: 0
  });
}

module.exports = { getNotifications, markNotificationRead, markAllNotificationsRead };
