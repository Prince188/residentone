const freelancerService = require("./freelancer.service");

async function register(req, res, next) {
  try {
    const data = await freelancerService.register(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const data = await freelancerService.login(req.body.identifier, req.body.password);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const tokens = await freelancerService.refreshTokens(req.body.refreshToken);
    res.json({ success: true, data: tokens });
  } catch (err) {
    next(err);
  }
}

async function validateCode(req, res, next) {
  try {
    const { code, orderAmount, contactEmail, contactPhone } = req.body;
    const data = await freelancerService.validateFreelancerCode(code, {
      orderAmount,
      contactEmail,
      contactPhone,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function trackEvent(req, res, next) {
  try {
    const data = await freelancerService.trackFunnelEvent(req.body.code, req.body.eventType);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function requestPayout(req, res, next) {
  try {
    const data = await freelancerService.requestPayout(
      req.freelancerId,
      req.body?.commissionIds
    );
    res.json({ success: true, data, message: "Payout request submitted successfully" });
  } catch (err) {
    next(err);
  }
}

async function getMyDashboard(req, res, next) {
  try {
    const data = await freelancerService.getMyDashboard(req.freelancerId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateMyProfile(req, res, next) {
  try {
    const data = await freelancerService.updateMyProfile(req.freelancerId, req.body);
    res.json({ success: true, data, message: "Profile updated successfully" });
  } catch (err) {
    next(err);
  }
}

async function getAdminFreelancers(req, res, next) {
  try {
    const data = await freelancerService.getAdminFreelancers(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getAdminCommissions(req, res, next) {
  try {
    const data = await freelancerService.getAdminCommissions(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function markPayoutPaidAdmin(req, res, next) {
  try {
    const data = await freelancerService.markPayoutPaidAdmin(req.params.id, req.body);
    res.json({ success: true, data, message: "Payout marked as paid" });
  } catch (err) {
    next(err);
  }
}

async function updateFreelancerAdmin(req, res, next) {
  try {
    const data = await freelancerService.updateFreelancerAdmin(req.params.id, req.body);
    res.json({ success: true, data, message: "Freelancer updated" });
  } catch (err) {
    next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const data = await freelancerService.getOrCreateFreelancerSetting();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const data = await freelancerService.updateSettings(req.body);
    res.json({ success: true, data, message: "Freelancer program settings updated" });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  refresh,
  validateCode,
  trackEvent,
  requestPayout,
  getMyDashboard,
  updateMyProfile,
  getAdminFreelancers,
  getAdminCommissions,
  markPayoutPaidAdmin,
  updateFreelancerAdmin,
  getSettings,
  updateSettings,
};
