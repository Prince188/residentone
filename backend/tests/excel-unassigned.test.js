const test = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");

const {
  UNASSIGNED_LABEL,
  UNASSIGNED_MASK,
  isUnitUnassigned,
  applyUnassignedRowStyle,
  sanitizeExcelValue,
  sanitizeRowValues,
} = require("../src/shared/utils/excel-unassigned");

const collectionService = require("../src/modules/collections/collection.service");
const maintenanceService = require("../src/modules/maintenance/maintenance.service");
const unitService = require("../src/modules/unit/unit.service");
const { Society } = require("../src/modules/society/society.model");
const { Unit } = require("../src/modules/unit/unit.model");
const { FamilyMember } = require("../src/modules/family-member/family-member.model");

test("1. isUnitUnassigned detects vacant units vs owner/renter occupied units", () => {
  assert.equal(isUnitUnassigned(null), true);
  assert.equal(isUnitUnassigned({ label: "A-101" }), true);
  assert.equal(isUnitUnassigned({ label: "A-101", ownerId: "u1", ownerName: "Ramesh" }), false);
  assert.equal(isUnitUnassigned({ label: "A-102", tenantId: "u2", isRenterOccupied: true }), false);
});

test("2. applyUnassignedRowStyle applies soft red fill and distinct status/mask fonts", () => {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Test");
  const row = sheet.addRow([1, "A-101", UNASSIGNED_LABEL, UNASSIGNED_MASK, "₹500", "Pending"]);
  row.getCell(6).font = { size: 10, bold: true, color: { argb: "FF7A4A00" } };

  applyUnassignedRowStyle(row, {
    statusCol: 3,
    maskCols: [4],
    boldCols: [2],
    preserveFontCols: [6],
  });

  for (let c = 1; c <= 6; c++) {
    assert.equal(row.getCell(c).fill.fgColor.argb, "FFFEE2E2");
  }
  assert.equal(row.getCell(2).font.bold, true);
  assert.equal(row.getCell(3).font.color.argb, "FF991B1B");
  assert.equal(row.getCell(4).font.color.argb, "FFB91C1C");
  assert.equal(row.getCell(6).font.color.argb, "FF7A4A00");
});

test("3. Collection Excel marks unassigned houses with Unassigned, *****, and soft red fill", async () => {
  const origGetUnits = collectionService.getCollectionUnits;
  collectionService.getCollectionUnits = async () => [
    {
      label: "A-101",
      ownerId: "u1",
      ownerName: "Aarav Shah",
      isRenterOccupied: false,
      amount: 1000,
      status: "paid",
      paidOn: "2026-12-01T00:00:00.000Z",
      receiptNo: "REC-01",
      receivedBy: "House A-1",
    },
    {
      label: "A-102",
      ownerId: null,
      tenantId: null,
      ownerName: null,
      isRenterOccupied: false,
      amount: 1000,
      status: "pending",
      paidOn: null,
      receiptNo: null,
      receivedBy: "—",
    },
  ];

  try {
    const buffer = await collectionService.generateExcelBuffer("soc1", {
      title: "Diwali Fund",
      category: "festival",
      amount: 1000,
      status: "active",
      dueDate: "2026-12-15T00:00:00.000Z",
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const sheet = wb.getWorksheet("Collection");

    assert.match(String(sheet.getCell("A2").value), /Unassigned: 1/);

    const assignedRow = sheet.getRow(5);
    assert.equal(assignedRow.getCell(2).value, "A-101");
    assert.equal(assignedRow.getCell(3).value, "Owner");
    assert.equal(assignedRow.getCell(4).value, "Aarav Shah");
    assert.equal(assignedRow.getCell(1).fill.fgColor.argb, "FFFFFBFE");

    const vacantRow = sheet.getRow(6);
    assert.equal(vacantRow.getCell(2).value, "A-102");
    assert.equal(vacantRow.getCell(3).value, UNASSIGNED_LABEL);
    assert.equal(vacantRow.getCell(4).value, UNASSIGNED_MASK);
    assert.equal(vacantRow.getCell(5).value, 1000);
    assert.equal(vacantRow.getCell(5).numFmt, "₹#,##0");
    assert.equal(vacantRow.getCell(6).value, "Pending");
    assert.equal(vacantRow.getCell(2).fill.fgColor.argb, "FFFEE2E2");
    assert.equal(vacantRow.getCell(4).fill.fgColor.argb, "FFFEE2E2");

    const totalRow = sheet.getRow(7);
    assert.equal(totalRow.getCell(5).value, 1000);
    assert.equal(totalRow.getCell(5).numFmt, "₹#,##0");

    const summaryText = String(sheet.getCell("A9").value);
    assert.match(summaryText, /Pending \(Occupied\): 0/);
    assert.match(summaryText, /Pending \(Unassigned\): 1/);
  } finally {
    collectionService.getCollectionUnits = origGetUnits;
  }
});

test("4. Maintenance Excel marks unassigned houses with Unassigned, *****, and soft red fill", async () => {
  const origGetUnits = maintenanceService.getCycleUnits;
  maintenanceService.getCycleUnits = async () => [
    {
      label: "B-201",
      ownerId: null,
      tenantId: null,
      ownerName: null,
      isRenterOccupied: false,
      baseAmount: 1500,
      penaltyAmount: 0,
      totalAmount: 1500,
      status: "pending",
      paidOn: null,
      receiptNo: null,
      receivedBy: "—",
    },
  ];

  try {
    const buffer = await maintenanceService.generateExcelBuffer("soc1", {
      month: 1,
      year: 2027,
      durationMonths: 1,
      ownerAmount: 1500,
      renterAmount: 2000,
      dueDate: "2027-01-10T00:00:00.000Z",
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const sheet = wb.getWorksheet("Maintenance");

    assert.match(String(sheet.getCell("A2").value), /Unassigned: 1/);

    const vacantRow = sheet.getRow(5);
    assert.equal(vacantRow.getCell(2).value, "B-201");
    assert.equal(vacantRow.getCell(3).value, UNASSIGNED_LABEL);
    assert.equal(vacantRow.getCell(4).value, UNASSIGNED_MASK);
    assert.equal(vacantRow.getCell(5).value, 1500);
    assert.equal(vacantRow.getCell(5).numFmt, "₹#,##0");
    assert.equal(vacantRow.getCell(6).value, 0);
    assert.equal(vacantRow.getCell(7).value, 1500);
    assert.equal(vacantRow.getCell(7).numFmt, "₹#,##0");
    assert.equal(vacantRow.getCell(8).value, "Pending");
    assert.equal(vacantRow.getCell(3).fill.fgColor.argb, "FFFEE2E2");

    const summaryText = String(sheet.getCell("A8").value);
    assert.match(summaryText, /Pending \(Occupied\): 0/);
    assert.match(summaryText, /Pending \(Unassigned\): 1/);
  } finally {
    maintenanceService.getCycleUnits = origGetUnits;
  }
});

test("5. Houses Directory Excel marks unassigned houses with Unassigned, ***** in resident cols, and soft red fill", async () => {
  const origSocFindById = Society.findById;
  const origUnitFind = Unit.find;
  const origFamFind = FamilyMember.find;

  Society.findById = () => ({
    select: () => ({ lean: async () => ({ name: "Green Valley" }) }),
  });
  Unit.find = () => ({
    populate: () => ({
      populate: () => ({
        sort: () => ({
          lean: async () => [
            { _id: "u1", label: "C-101", block: "C", floor: 1, ownerId: null, tenantId: null },
            {
              _id: "u2",
              label: "C-102",
              block: "C",
              floor: 1,
              ownerId: { _id: "usr1", name: "Meera Patel", phone: "9999999999", email: "m@x.com", vehicles: ["GJ01AB1234"] },
              tenantId: null,
            },
            {
              _id: "u3",
              label: "C-103",
              block: "C",
              floor: 1,
              ownerId: { _id: "usr2", name: "Rohan Verma", phone: "8888888888", email: "r@x.com", vehicles: [] },
              tenantId: null,
            },
          ],
        }),
      }),
    }),
  });
  FamilyMember.find = () => ({
    populate: () => ({
      populate: () => ({ lean: async () => [] }),
    }),
  });

  try {
    const buffer = await unitService.generateHousesExcelBuffer("soc1", { filter: "all" });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const sheet = wb.getWorksheet("Houses & Residents");

    assert.match(String(sheet.getCell("A2").value), /Unassigned: 1/);

    const vacantRow = sheet.getRow(5);
    assert.equal(vacantRow.getCell(2).value, "C-101");
    assert.equal(vacantRow.getCell(3).value, "C");
    assert.equal(vacantRow.getCell(4).value, 1);
    assert.equal(vacantRow.getCell(5).value, UNASSIGNED_LABEL);
    for (const col of [6, 7, 8, 9, 10, 11, 12, 13, 16, 17]) {
      assert.equal(vacantRow.getCell(col).value, UNASSIGNED_MASK);
    }
    assert.equal(vacantRow.getCell(14).value, 0);
    assert.equal(vacantRow.getCell(15).value, 0);
    assert.equal(vacantRow.getCell(2).fill.fgColor.argb, "FFFEE2E2");
    assert.equal(vacantRow.getCell(6).fill.fgColor.argb, "FFFEE2E2");

    const ownerRow1 = sheet.getRow(6);
    assert.equal(ownerRow1.getCell(2).value, "C-102");
    assert.equal(ownerRow1.getCell(5).value, "Owner");
    assert.equal(ownerRow1.getCell(6).value, "Meera Patel");
    assert.equal(ownerRow1.getCell(2).fill.fgColor.argb, "FFFFFFFF");
    assert.equal(ownerRow1.getCell(16).font.bold, true);

    const ownerRow2 = sheet.getRow(7);
    assert.equal(ownerRow2.getCell(2).value, "C-103");
    assert.equal(ownerRow2.getCell(2).fill.fgColor.argb, "FFF0FDF4");

    const summaryText = String(sheet.getCell("A9").value);
    assert.match(summaryText, /Total Houses: 3/);
    assert.match(summaryText, /Owner: 2/);
    assert.match(summaryText, /Unassigned: 1/);

    const unassignedSheet = wb.getWorksheet("Unassigned Houses");
    assert.ok(unassignedSheet, "Expected Unassigned Houses worksheet");
    assert.equal(unassignedSheet.getRow(5).getCell(2).value, "C-101");
    assert.equal(unassignedSheet.getRow(5).getCell(5).value, UNASSIGNED_LABEL);
  } finally {
    Society.findById = origSocFindById;
    Unit.find = origUnitFind;
    FamilyMember.find = origFamFind;
  }
});

test("6. sanitizeExcelValue and sanitizeRowValues neutralize formula prefixes without altering numbers or placeholders", () => {
  assert.equal(sanitizeExcelValue("=SUM(A1:A5)"), "'=SUM(A1:A5)");
  assert.equal(sanitizeExcelValue("+cmd|'/C calc'!A0"), "'+cmd|'/C calc'!A0");
  assert.equal(sanitizeExcelValue("-1+1"), "'-1+1");
  assert.equal(sanitizeExcelValue("@SUM(1,2)"), "'@SUM(1,2)");
  assert.equal(sanitizeExcelValue("-"), "-");
  assert.equal(sanitizeExcelValue("—"), "—");
  assert.equal(sanitizeExcelValue(UNASSIGNED_MASK), UNASSIGNED_MASK);
  assert.equal(sanitizeExcelValue(1500), 1500);
  assert.deepEqual(sanitizeRowValues([1, "=EVIL()", "Normal", -2]), [1, "'=EVIL()", "Normal", -2]);
});
