const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/residentone_test";
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "test-access-secret-minimum-length";
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "test-refresh-secret-minimum-length";

const app = require("../src/app");
const { Freelancer } = require("../src/modules/freelancer/freelancer.model");
const { FreelancerSetting } = require("../src/modules/freelancer/freelancer-setting.model");
const { Society } = require("../src/modules/society/society.model");
const freelancerService = require("../src/modules/freelancer/freelancer.service");

test("Freelancer model hashes password with Argon2id and auto-generates FL- code", async () => {
  const f = new Freelancer({
    name: "Rahul Freelancer",
    email: "rahul@gmail.com",
    phone: "9876543210",
    passwordHash: "Partner@123",
  });

  const hooks = Freelancer.schema.s.hooks._pres.get("save") || [];
  for (const h of hooks) {
    await h.fn.call(f);
  }

  assert.ok(f.freelancerCode && f.freelancerCode.startsWith("FL-"));
  assert.ok(f.passwordHash.startsWith("$argon2id$"));
  assert.equal(await f.comparePassword("Partner@123"), true);
  assert.equal(await f.comparePassword("WrongPass"), false);
});

test("Freelancer /me rejects missing token and regular user JWT tokens", async () => {
  await request(app).get("/api/v1/freelancers/me").expect(401);

  const regularUserToken = jwt.sign(
    { userId: "507f1f77bcf86cd799439011", role: ["resident"], societyId: null },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "10m" }
  );

  const res = await request(app)
    .get("/api/v1/freelancers/me")
    .set("Authorization", `Bearer ${regularUserToken}`)
    .expect(401);

  assert.equal(res.body.success, false);
});

test("Freelancer register validation rejects invalid payload", async () => {
  const res = await request(app)
    .post("/api/v1/freelancers/register")
    .send({ name: "A", email: "not-an-email", phone: "123", password: "123" })
    .expect(400);

  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, "VALIDATION_ERROR");
});

test("validateFreelancerCode blocks self-referral matching email or phone", async () => {
  const origSettingFindOne = FreelancerSetting.findOne;
  const origFreelancerFindOne = Freelancer.findOne;

  FreelancerSetting.findOne = async () => ({
    isProgramActive: true,
    commissionType: "FLAT",
    commissionValue: 1000,
    societyDiscountType: "FLAT",
    societyDiscountValue: 500,
    payoutHoldDays: 7,
  });

  Freelancer.findOne = async () => ({
    _id: "507f1f77bcf86cd799439011",
    name: "Rahul",
    email: "rahul@gmail.com",
    phone: "+91 9876543210",
    freelancerCode: "FL-ABC123",
    isActive: true,
  });

  try {
    await assert.rejects(
      () =>
        freelancerService.validateFreelancerCode("FL-ABC123", {
          contactEmail: "rahul@gmail.com",
          contactPhone: "9999999999",
        }),
      /Self-referral is not allowed/
    );

    await assert.rejects(
      () =>
        freelancerService.validateFreelancerCode("FL-ABC123", {
          contactEmail: "admin@society.com",
          contactPhone: "9876543210",
        }),
      /Self-referral is not allowed/
    );

    const ok = await freelancerService.validateFreelancerCode("FL-ABC123", {
      contactEmail: "secretary@society.com",
      contactPhone: "9123456789",
    });
    assert.equal(ok.valid, true);
    assert.equal(ok.discountValue, 500);
    assert.equal(ok.freelancer.name, "Rahul");
  } finally {
    FreelancerSetting.findOne = origSettingFindOne;
    Freelancer.findOne = origFreelancerFindOne;
  }
});

test("Society schema supports freelancer referral tracking fields", () => {
  const soc = new Society({
    name: "Green Valley",
    address: "Road 1",
    city: "Pune",
    state: "MH",
    pincode: "411001",
    referredByFreelancer: "507f1f77bcf86cd799439011",
    referredByFreelancerCode: "fl-test12",
    referredByFreelancerName: "Rahul",
    referralType: "freelancer",
  });

  assert.equal(String(soc.referredByFreelancer), "507f1f77bcf86cd799439011");
  assert.equal(soc.referredByFreelancerCode, "FL-TEST12");
  assert.equal(soc.referredByFreelancerName, "Rahul");
  assert.equal(soc.referralType, "freelancer");
});

test("resolveTierForPaidCount computes Starter, Silver, Gold, and Platinum tiers", () => {
  const setting = {
    silverMinPaid: 3,
    silverBonus: 250,
    goldMinPaid: 10,
    goldBonus: 500,
    platinumMinPaid: 25,
    platinumBonus: 1000,
  };

  const starter = freelancerService.resolveTierForPaidCount(2, setting);
  assert.equal(starter.tierName, "Starter");
  assert.equal(starter.tierBonusAmount, 0);
  assert.equal(starter.nextTierName, "Silver");
  assert.equal(starter.remainingForNext, 1);

  const silver = freelancerService.resolveTierForPaidCount(3, setting);
  assert.equal(silver.tierName, "Silver");
  assert.equal(silver.tierBonusAmount, 250);
  assert.equal(silver.nextTierName, "Gold");
  assert.equal(silver.remainingForNext, 7);

  const gold = freelancerService.resolveTierForPaidCount(10, setting);
  assert.equal(gold.tierName, "Gold");
  assert.equal(gold.tierBonusAmount, 500);
  assert.equal(gold.nextTierName, "Platinum");
  assert.equal(gold.remainingForNext, 15);

  const platinum = freelancerService.resolveTierForPaidCount(25, setting);
  assert.equal(platinum.tierName, "Platinum");
  assert.equal(platinum.tierBonusAmount, 1000);
  assert.equal(platinum.nextTierName, null);
  assert.equal(platinum.remainingForNext, 0);
});

test("track-event validates eventType and request-payout enforces freelancer auth", async () => {
  await request(app)
    .post("/api/v1/freelancers/track-event")
    .send({ code: "FL-1234", eventType: "INVALID_EVT" })
    .expect(400);

  await request(app).post("/api/v1/freelancers/request-payout").send({}).expect(401);
});
