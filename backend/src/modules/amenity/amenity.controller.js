const amenityService = require("./amenity.service");

class AmenityController {
  async list(req, res, next) {
    try {
      const result = await amenityService.list(req.societyId, req.query);
      if (result && !Array.isArray(result) && Array.isArray(result.items)) {
        return res.json({
          success: true,
          data: result.items.map((a) => amenityService.mapAmenity(a)),
          pagination: result.pagination,
        });
      }
      res.json({ success: true, data: result.map((a) => amenityService.mapAmenity(a)) });
    } catch (e) { next(e); }
  }

  async getById(req, res, next) {
    try {
      const a = await amenityService.getById(req.societyId, req.params.id);
      res.json({ success: true, data: amenityService.mapAmenity(a) });
    } catch (e) { next(e); }
  }

  async create(req, res, next) {
    try {
      const a = await amenityService.create(req.societyId, req.userId, req.body);
      res.status(201).json({ success: true, data: amenityService.mapAmenity(a) });
    } catch (e) { next(e); }
  }

  async update(req, res, next) {
    try {
      const a = await amenityService.update(req.societyId, req.params.id, req.body);
      res.json({ success: true, data: amenityService.mapAmenity(a) });
    } catch (e) { next(e); }
  }

  async remove(req, res, next) {
    try {
      const a = await amenityService.remove(req.societyId, req.params.id);
      res.json({ success: true, data: amenityService.mapAmenity(a) });
    } catch (e) { next(e); }
  }

  async slots(req, res, next) {
    try {
      const date = req.query.date || new Date().toISOString().slice(0, 10);
      const data = await amenityService.getSlotsWithAvailability(req.societyId, req.params.id, date);
      res.json({ success: true, data });
    } catch (e) { next(e); }
  }

  async book(req, res, next) {
    try {
      const booking = await amenityService.book(req.societyId, req.params.id, req.userId, req.membership, req.body);
      res.status(201).json({ success: true, data: booking });
    } catch (e) { next(e); }
  }

  async createOrder(req, res, next) {
    try {
      const order = await amenityService.createPaymentOrder(req.societyId, req.params.id, req.userId, req.membership, req.body);
      res.status(201).json({ success: true, data: order });
    } catch (e) { next(e); }
  }

  async verifyPayment(req, res, next) {
    try {
      const booking = await amenityService.verifyPayment(req.societyId, req.params.id, req.userId, req.body);
      res.json({ success: true, data: booking });
    } catch (e) { next(e); }
  }

  async cancel(req, res, next) {
    try {
      const booking = await amenityService.cancel(req.societyId, req.params.bookingId, req.userId, req.membership);
      res.json({ success: true, data: booking });
    } catch (e) { next(e); }
  }

  async getReceipt(req, res, next) {
    try {
      const receipt = await amenityService.getReceipt(req.societyId, req.params.bookingId, req.membership);
      res.json({ success: true, data: receipt });
    } catch (e) { next(e); }
  }

  async myBookings(req, res, next) {
    try {
      const bookings = await amenityService.myBookings(req.societyId, req.userId);
      res.json({ success: true, data: bookings });
    } catch (e) { next(e); }
  }

  async allBookings(req, res, next) {
    try {
      const bookings = await amenityService.allBookings(req.societyId, {
        amenityId: req.query.amenityId,
        date: req.query.date,
        from: req.query.from,
        to: req.query.to,
        status: req.query.status,
      });
      res.json({ success: true, data: bookings });
    } catch (e) { next(e); }
  }

  async exportBookingsExcel(req, res, next) {
    try {
      const buffer = await amenityService.generateBookingsExcelBuffer(req.societyId, req.query);
      const { from, to } = req.query;
      const dateTag =
        from && to
          ? `${from}_to_${to}`
          : from
          ? `from_${from}`
          : to
          ? `to_${to}`
          : new Date().toISOString().slice(0, 10);
      const filename = `amenity_bookings_${dateTag}.xlsx`;

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Content-Length", buffer.length);
      res.send(buffer);
    } catch (e) { next(e); }
  }
}

module.exports = new AmenityController();
