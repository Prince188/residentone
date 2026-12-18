const { recurringExpenseService } = require("./recurring-expense.service");

class RecurringExpenseController {
  async list(req, res, next) {
    try {
      const result = await recurringExpenseService.list(req.societyId, req.query);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const result = await recurringExpenseService.create(req.societyId, req.userId, req.body);
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const result = await recurringExpenseService.update(
        req.societyId,
        req.params.id,
        req.userId,
        req.body
      );
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async toggleStatus(req, res, next) {
    try {
      const result = await recurringExpenseService.toggleStatus(
        req.societyId,
        req.params.id,
        req.userId,
        req.body?.isActive
      );
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async postNow(req, res, next) {
    try {
      const result = await recurringExpenseService.postNow(
        req.societyId,
        req.params.id,
        req.userId
      );
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      const result = await recurringExpenseService.delete(
        req.societyId,
        req.params.id,
        req.userId
      );
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new RecurringExpenseController();
