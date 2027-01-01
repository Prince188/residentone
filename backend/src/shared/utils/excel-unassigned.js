/**
 * Shared helpers for highlighting and masking unassigned (vacant) houses
 * in Excel exports so admins can spot them immediately without losing
 * house identifiers or breaking numeric/status columns.
 */

const UNASSIGNED_LABEL = "Unassigned";
const UNASSIGNED_MASK = "*****";

const UNASSIGNED_ROW_FILL = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFEE2E2" }, // Soft red (red-100)
};

const UNASSIGNED_BORDER_COLOR = { argb: "FFFCA5A5" }; // Soft red border (red-300)
const UNASSIGNED_STATUS_FONT_COLOR = { argb: "FF991B1B" }; // Dark red (red-800)
const UNASSIGNED_MASK_FONT_COLOR = { argb: "FFB91C1C" }; // Muted red (red-700)
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function sanitizeExcelValue(value) {
  if (value === null || value === undefined) return value;
  if (typeof value !== "string") return value;
  if (value === "-" || value === "—" || value === UNASSIGNED_MASK) return value;
  return FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;
}

function sanitizeRowValues(values) {
  if (!Array.isArray(values)) return values;
  return values.map(sanitizeExcelValue);
}

function isUnitUnassigned(unit) {
  if (!unit) return true;
  return !unit.isRenterOccupied && !unit.tenantId && !unit.ownerId && !unit.ownerName;
}

function applyUnassignedRowStyle(row, options = {}) {
  const { statusCol, maskCols = [], boldCols = [], preserveFontCols = [] } = options;

  row.eachCell((cell, colNumber) => {
    cell.fill = UNASSIGNED_ROW_FILL;
    cell.border = {
      top: { style: "thin", color: UNASSIGNED_BORDER_COLOR },
      left: { style: "thin", color: UNASSIGNED_BORDER_COLOR },
      bottom: { style: "thin", color: UNASSIGNED_BORDER_COLOR },
      right: { style: "thin", color: UNASSIGNED_BORDER_COLOR },
    };

    if (colNumber === statusCol) {
      cell.font = { size: 10, bold: true, color: UNASSIGNED_STATUS_FONT_COLOR };
    } else if (maskCols.includes(colNumber)) {
      cell.font = { size: 10, bold: false, color: UNASSIGNED_MASK_FONT_COLOR };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    } else if (boldCols.includes(colNumber) && !preserveFontCols.includes(colNumber)) {
      cell.font = { size: 10, bold: true, color: { argb: "FF1D1B20" } };
    }
  });
}

module.exports = {
  UNASSIGNED_LABEL,
  UNASSIGNED_MASK,
  isUnitUnassigned,
  applyUnassignedRowStyle,
  sanitizeExcelValue,
  sanitizeRowValues,
};
