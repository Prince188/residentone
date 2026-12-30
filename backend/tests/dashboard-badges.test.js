const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const dashboardService = require("../src/modules/dashboard/dashboard.service");
const { BadgeSeen } = require("../src/modules/dashboard/dashboard.model");
const { MaintenanceCycle } = require("../src/modules/maintenance/maintenance.model");
const { Collection } = require("../src/modules/collections/collection.model");
const { Donation } = require("../src/modules/donations/donation.model");
const { Notice } = require("../src/modules/notice/notice.model");
const { Complaint } = require("../src/modules/complaint/complaint.model");
const { Amenity } = require("../src/modules/amenity/amenity.model");
const { Poll } = require("../src/modules/poll/poll.model");
const { Survey } = require("../src/modules/survey/survey.model");
const { Document } = require("../src/modules/document/document.model");
const { Unit } = require("../src/modules/unit/unit.model");
const { Society } = require("../src/modules/society/society.model");

function mockFindOneLean(value) {
  return () => ({ lean: async () => value });
}

function mockFindSelectLean(value) {
  return () => ({ select: () => ({ lean: async () => value }) });
}

test("1. FEATURES includes all publishable service badge keys", () => {
  const expected = [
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
  assert.deepEqual(dashboardService.FEATURES, expected);
});

test("2. computeCounts returns zeros when no societyId is provided", async () => {
  const origFindOne = BadgeSeen.findOne;
  BadgeSeen.findOne = mockFindOneLean(null);

  try {
    const counts = await dashboardService.computeCounts({
      societyId: null,
      userId: new mongoose.Types.ObjectId().toString(),
      membership: { createdAt: new Date() },
    });
    for (const key of dashboardService.FEATURES) {
      assert.equal(counts[key], 0);
    }
  } finally {
    BadgeSeen.findOne = origFindOne;
  }
});

test("3. computeCounts aggregates per-feature counts and respects wing/unit filters", async () => {
  const userId = new mongoose.Types.ObjectId();
  const societyId = new mongoose.Types.ObjectId();
  const unitId = new mongoose.Types.ObjectId();

  const orig = {
    BadgeSeen: BadgeSeen.findOne,
    Unit: Unit.find,
    Society: Society.findById,
    MaintenanceCycle: MaintenanceCycle.countDocuments,
    Collection: Collection.countDocuments,
    Donation: Donation.countDocuments,
    Notice: Notice.countDocuments,
    Complaint: Complaint.countDocuments,
    Amenity: Amenity.countDocuments,
    Poll: Poll.countDocuments,
    Survey: Survey.countDocuments,
    Document: Document.countDocuments,
  };

  let capturedMaintFilter = null;
  let capturedDonationFilter = null;

  BadgeSeen.findOne = mockFindOneLean({ lastSeenAt: new Date("2026-01-01T00:00:00Z") });
  Unit.find = mockFindSelectLean([{ block: "a" }]);
  Society.findById = () => ({ select: () => ({ lean: async () => ({ rolePermissions: {} }) }) });

  MaintenanceCycle.countDocuments = async (filter) => {
    capturedMaintFilter = filter;
    return 2;
  };
  Collection.countDocuments = async () => 1;
  Donation.countDocuments = async (filter) => {
    capturedDonationFilter = filter;
    return 0;
  };
  Notice.countDocuments = async () => 3;
  Complaint.countDocuments = async () => 0;
  Amenity.countDocuments = async () => 0;
  Poll.countDocuments = async () => 1;
  Survey.countDocuments = async () => 4;
  Document.countDocuments = async () => 0;

  try {
    const counts = await dashboardService.computeCounts({
      societyId: societyId.toString(),
      userId: userId.toString(),
      membership: {
        role: "owner",
        additionalRoles: [],
        units: [unitId],
        joinedAt: new Date("2025-12-01T00:00:00Z"),
      },
    });

    assert.equal(counts.maintenance, 2);
    assert.equal(counts.polls, 1);
    assert.equal(counts.collections, 1);
    assert.equal(counts.notices, 3);
    assert.equal(counts.surveys, 4);
    assert.equal(counts.donations, 0);

    // Wing filter should normalize unit block "a" -> "A"
    assert.ok(Array.isArray(capturedMaintFilter.$or));
    assert.ok(capturedMaintFilter.$or.some((clause) => clause.wing?.$in?.includes("A")));

    // Donations should be scoped to the member's units
    assert.deepEqual(capturedDonationFilter.unitId.$in, [unitId]);
  } finally {
    BadgeSeen.findOne = orig.BadgeSeen;
    Unit.find = orig.Unit;
    Society.findById = orig.Society;
    MaintenanceCycle.countDocuments = orig.MaintenanceCycle;
    Collection.countDocuments = orig.Collection;
    Donation.countDocuments = orig.Donation;
    Notice.countDocuments = orig.Notice;
    Complaint.countDocuments = orig.Complaint;
    Amenity.countDocuments = orig.Amenity;
    Poll.countDocuments = orig.Poll;
    Survey.countDocuments = orig.Survey;
    Document.countDocuments = orig.Document;
  }
});
