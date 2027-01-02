const { Notice } = require("./notice.model");
const { AppError } = require("../../shared/utils/errors");
const { parsePagination, buildPaginationMeta } = require("../../shared/utils/pagination");

class NoticeService {
  async create(societyId, userId, data) {
    const notice = await Notice.create({
      societyId,
      createdBy: userId,
      title: data.title,
      body: data.body,
    });
    try {
      const s = require("../../socket");
      if (s.emitToSociety) s.emitToSociety(String(societyId), "notice:change", { action: "create", id: notice._id });
      const { notificationService } = require("../notification/notification.service");
      notificationService.broadcastNotification({
        societyId,
        title: "New Notice Published",
        body: notice.title,
        type: "notice",
        link: "/notices",
        metadata: { noticeId: String(notice._id) },
      }).catch(() => {});
    } catch (_) {}
    return notice;
  }

  async listForSociety(societyId, limit) {
    const query = Notice.find({ societyId, isActive: true })
      .populate("createdBy", "name")
      .sort({ createdAt: -1 });
    if (limit) query.limit(limit);
    return query.lean();
  }

  async listPaginated(societyId, query = {}, userId = null) {
    const filter = { societyId, isActive: true };
    const q = (query.q || query.search || "").toString().trim();
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { body: regex }];
    }

    const { page, limit, skip, isAll } = parsePagination(query, 20);
    let dbQuery = Notice.find(filter).populate("createdBy", "name").sort({ createdAt: -1 });
    if (!isAll && limit) {
      dbQuery = dbQuery.skip(skip).limit(limit);
    }

    const [docs, totalCount] = await Promise.all([
      dbQuery.lean(),
      Notice.countDocuments(filter),
    ]);

    return {
      items: docs.map((n) => this.mapNotice(n, userId)),
      pagination: buildPaginationMeta(totalCount, page, isAll ? totalCount : limit),
    };
  }

  mapNotice(notice, userId = null) {
    const ackList = Array.isArray(notice.acknowledgedBy) ? notice.acknowledgedBy : [];
    const uidStr = userId ? String(userId) : "";
    return {
      id: notice._id,
      title: notice.title,
      body: notice.body,
      createdAt: notice.createdAt,
      authorName: notice.createdBy?.name || "Society Admin",
      ackCount: ackList.length,
      isAcknowledged: Boolean(uidStr && ackList.some((u) => String(u) === uidStr)),
    };
  }

  async acknowledge(societyId, id, userId) {
    const existing = await Notice.findOne({ _id: id, societyId, isActive: true })
      .select("acknowledgedBy")
      .lean();
    if (!existing) throw new AppError("Notice not found", 404);

    const uidStr = String(userId);
    const already =
      Array.isArray(existing.acknowledgedBy) &&
      existing.acknowledgedBy.some((u) => String(u) === uidStr);

    const updateOp = already
      ? { $pull: { acknowledgedBy: userId } }
      : { $addToSet: { acknowledgedBy: userId } };

    const updated = await Notice.findOneAndUpdate(
      { _id: id, societyId, isActive: true },
      updateOp,
      { new: true }
    )
      .populate("createdBy", "name")
      .lean();

    if (!updated) throw new AppError("Notice not found", 404);

    try {
      const s = require("../../socket");
      if (s.emitToSociety) s.emitToSociety(String(societyId), "notice:change", { action: "acknowledge", id: updated._id });
    } catch (_) {}

    return this.mapNotice(updated, userId);
  }

  async getById(societyId, id) {
    const notice = await Notice.findOne({ _id: id, societyId, isActive: true })
      .populate("createdBy", "name")
      .lean();
    if (!notice) throw new AppError("Notice not found", 404);
    return notice;
  }

  async update(societyId, id, data) {
    const updateData = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.body !== undefined) updateData.body = data.body;

    const notice = await Notice.findOneAndUpdate(
      { _id: id, societyId, isActive: true },
      { $set: updateData },
      { new: true }
    ).populate("createdBy", "name");

    if (!notice) throw new AppError("Notice not found", 404);

    try {
      const s = require("../../socket");
      if (s.emitToSociety) s.emitToSociety(String(societyId), "notice:change", { action: "update", id: notice._id });
    } catch (_) {}

    return notice;
  }

  async remove(societyId, id) {
    const notice = await Notice.findOneAndUpdate(
      { _id: id, societyId, isActive: true },
      { $set: { isActive: false } },
      { new: true }
    );
    if (!notice) throw new AppError("Notice not found", 404);

    try {
      const s = require("../../socket");
      if (s.emitToSociety) s.emitToSociety(String(societyId), "notice:change", { action: "delete", id: notice._id });
    } catch (_) {}

    return { id, deleted: true };
  }
}

module.exports = new NoticeService();
