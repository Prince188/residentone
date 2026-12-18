const express = require("express");
const expenseController = require("./expense.controller");
const recurringExpenseController = require("./recurring-expense.controller");
const { authenticate, requireSociety } = require("../../middlewares/auth.middleware");
const { resolveSocietyContext } = require("../../middlewares/society.context.middleware");

const { requirePermission } = require("../../middlewares/permission.middleware");

const router = express.Router();

router.use(authenticate, resolveSocietyContext, requireSociety);

// Recurring monthly fixed expenses
router.get("/recurring", (req, res, next) => recurringExpenseController.list(req, res, next));
router.post("/recurring", requirePermission("manage_expenses"), (req, res, next) =>
  recurringExpenseController.create(req, res, next)
);
router.patch("/recurring/:id", requirePermission("manage_expenses"), (req, res, next) =>
  recurringExpenseController.update(req, res, next)
);
router.patch("/recurring/:id/toggle", requirePermission("manage_expenses"), (req, res, next) =>
  recurringExpenseController.toggleStatus(req, res, next)
);
router.post("/recurring/:id/post-now", requirePermission("manage_expenses"), (req, res, next) =>
  recurringExpenseController.postNow(req, res, next)
);
router.delete("/recurring/:id", requirePermission("manage_expenses"), (req, res, next) =>
  recurringExpenseController.delete(req, res, next)
);

// All society members can view society expenses for transparency
router.get("/", (req, res, next) => expenseController.list(req, res, next));
router.get("/export-excel", (req, res, next) => expenseController.exportExcel(req, res, next));

// Admin/permission holders can create, update, delete expenses
router.post("/", requirePermission("manage_expenses"), (req, res, next) => expenseController.create(req, res, next));
router.patch("/:id", requirePermission("manage_expenses"), (req, res, next) => expenseController.update(req, res, next));
router.delete("/:id", requirePermission("manage_expenses"), (req, res, next) => expenseController.delete(req, res, next));

module.exports = router;
