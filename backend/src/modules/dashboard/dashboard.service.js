const { BadgeSeen } = require("./dashboard.model");
const { Notice } = require("../notice/notice.model");
const { Complaint } = require("../complaint/complaint.model");
const { Poll } = require("../poll/poll.model");
const { Survey } = require("../survey/survey.model");
const { MaintenanceCycle } = require("../maintenance/maintenance.model");
const { Collection } = require("../collections/collection.model");
const { Donation } = require("../donations/donation.model");
const { Document } = require("../document/document.model");
const { Amenity } = require("../amenity/amenity.model");
const { Unit } = require("../unit/unit.model");
const { Society } = require("../society/society.model");
const { hasPermission } = require("../../shared/permissions");
const { User } = require("../user/user.model");

const FEATURES = [
  "maintenance",
  "collections",
  "donations",
  "notices",
  "complaints",
  "amenities",
  "polls",
  "surveys",
  "documents",
];

async function getLastSeenAt(userId, societyId, feature, membership) {
  const doc = await BadgeSeen.findOne({ userId, societyId: societyId || null, feature }).lean();
  if (doc && doc.lastSeenAt) return doc.lastSeenAt;
  // Fallback: membership joinedAt or user createdAt
  if (membership && membership.joinedAt) return new Date(membership.joinedAt);
  if (membership && membership.createdAt) return new Date(membership.createdAt);
  // Try fetch user
  try {
    const user = await User.findById(userId).select("createdAt").lean();
    if (user && user.createdAt) return new Date(user.createdAt);
  } catch (_) {}
  // Safe fallback: epoch? Use 0 to show historic? But prefer 30 days ago? Use epoch for now to show all as new until first visit will clear.
  return new Date(0);
}

async function setSeen(userId, societyId, features) {
  const now = new Date();
  const ops = features.map((feature) => ({
    updateOne: {
      filter: { userId, societyId: societyId || null, feature },
      update: { $set: { lastSeenAt: now } },
      upsert: true,
    },
  }));
  if (ops.length) await BadgeSeen.bulkWrite(ops);
  return now;
}

function toObjectId(id) {
  try {
    const mongoose = require("mongoose");
    return new mongoose.Types.ObjectId(id);
  } catch {
    return id;
  }
}

async function getVisibleWingsForMembership(societyObjId, membership) {
  if (!membership) return null;
  const roles = [membership.role, ...(membership.additionalRoles || [])].filter(Boolean);
  if (roles.includes("society_admin") || roles.includes("super_admin")) return null;
  if (roles.includes("wing_admin")) {
    return (membership.assignedWings || []).map((w) => String(w).trim().toUpperCase()).filter(Boolean);
  }
  if (membership.units && membership.units.length) {
    const units = await Unit.find({ _id: { $in: membership.units }, societyId: societyObjId })
      .select("block")
      .lean();
    return [...new Set(units.map((u) => String(u.block || "").trim().toUpperCase()).filter(Boolean))];
  }
  return [];
}

function buildScopeWingFilter(visibleWings) {
  if (visibleWings === null) return {};
  if (visibleWings.length === 0) {
    return { $or: [{ scope: "society" }, { scope: { $exists: false } }, { scope: null }] };
  }
  return { $or: [{ scope: "society" }, { scope: "wing", wing: { $in: visibleWings } }, { scope: { $exists: false } }] };
}

async function computeCounts({ societyId, userId, membership }) {
  const userObjId = toObjectId(userId);
  const societyObjId = societyId ? toObjectId(societyId) : null;

  // Fetch lastSeen for all features in parallel
  const lastSeenMap = {};
  await Promise.all(
    FEATURES.map(async (f) => {
      const sid = ["pending_approvals", "societies"].includes(f) ? null : societyObjId;
      lastSeenMap[f] = await getLastSeenAt(userObjId, sid, f, membership);
    })
  );

  const counts = {};
  const tasks = [];

  if (societyId) {
    const visibleWings = await getVisibleWingsForMembership(societyObjId, membership);
    const scopeWingFilter = buildScopeWingFilter(visibleWings);
    const cycleWingFilter =
      visibleWings === null
        ? {}
        : visibleWings.length === 0
        ? { $or: [{ wing: null }, { wing: { $exists: false } }, { wing: "" }] }
        : { $or: [{ wing: null }, { wing: { $exists: false } }, { wing: "" }, { wing: { $in: visibleWings } }] };

    // Maintenance cycles - wing-aware
    tasks.push(
      (async () => {
        try {
          counts.maintenance = await MaintenanceCycle.countDocuments({
            societyId: societyObjId,
            isActive: true,
            createdAt: { $gt: lastSeenMap.maintenance },
            ...cycleWingFilter,
          });
        } catch {
          counts.maintenance = 0;
        }
      })()
    );

    // Collections (active funds)
    tasks.push(
      (async () => {
        try {
          counts.collections = await Collection.countDocuments({
            societyId: societyObjId,
            isActive: true,
            status: "active",
            createdAt: { $gt: lastSeenMap.collections },
          });
        } catch {
          counts.collections = 0;
        }
      })()
    );

    // Donations (scoped to user's units)
    tasks.push(
      (async () => {
        try {
          const myUnits = Array.isArray(membership?.units) ? membership.units : [];
          if (!myUnits.length) {
            counts.donations = 0;
            return;
          }
          counts.donations = await Donation.countDocuments({
            societyId: societyObjId,
            unitId: { $in: myUnits },
            isActive: true,
            isReversed: { $ne: true },
            createdAt: { $gt: lastSeenMap.donations },
          });
        } catch {
          counts.donations = 0;
        }
      })()
    );

    // Notices
    tasks.push(
      (async () => {
        try {
          counts.notices = await Notice.countDocuments({
            societyId: societyObjId,
            isActive: true,
            createdAt: { $gt: lastSeenMap.notices },
          });
        } catch {
          counts.notices = 0;
        }
      })()
    );

    // Complaints
    tasks.push(
      (async () => {
        try {
          const last = lastSeenMap.complaints;
          const role = membership?.role;
          let hasComplaintPerm = false;
          if (["super_admin", "society_admin"].includes(role)) hasComplaintPerm = true;
          else {
            try {
              const society = await Society.findById(societyObjId).select("rolePermissions").lean();
              hasComplaintPerm = hasPermission(role, "manage_complaints", society?.rolePermissions);
            } catch {}
          }
          const filter = { societyId: societyObjId, isActive: true, createdAt: { $gt: last } };
          if (!hasComplaintPerm) {
            filter.$or = [{ raisedBy: userObjId }, { isPublic: true }];
          }
          counts.complaints = await Complaint.countDocuments(filter);
        } catch {
          counts.complaints = 0;
        }
      })()
    );

    // Amenities
    tasks.push(
      (async () => {
        try {
          counts.amenities = await Amenity.countDocuments({
            societyId: societyObjId,
            isActive: true,
            createdAt: { $gt: lastSeenMap.amenities },
          });
        } catch {
          counts.amenities = 0;
        }
      })()
    );

    // Polls - wing-aware
    tasks.push(
      (async () => {
        try {
          counts.polls = await Poll.countDocuments({
            societyId: societyObjId,
            isActive: true,
            createdAt: { $gt: lastSeenMap.polls },
            ...scopeWingFilter,
          });
        } catch {
          counts.polls = 0;
        }
      })()
    );

    // Surveys - wing-aware
    tasks.push(
      (async () => {
        try {
          counts.surveys = await Survey.countDocuments({
            societyId: societyObjId,
            isActive: true,
            createdAt: { $gt: lastSeenMap.surveys },
            ...scopeWingFilter,
          });
        } catch {
          counts.surveys = 0;
        }
      })()
    );

    // Documents
    tasks.push(
      (async () => {
        try {
          counts.documents = await Document.countDocuments({
            societyId: societyObjId,
            isActive: true,
            createdAt: { $gt: lastSeenMap.documents },
          });
        } catch {
          counts.documents = 0;
        }
      })()
    );
  } else {
    FEATURES.forEach((f) => {
      counts[f] = 0;
    });
  }

  await Promise.all(tasks);

  // Ensure all FEATURES have entry
  FEATURES.forEach((f) => {
    if (counts[f] === undefined) counts[f] = 0;
  });

  return counts;
}

module.exports = { computeCounts, setSeen, getLastSeenAt, FEATURES };
