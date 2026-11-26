const router = require("express").Router();
const ctrl = require("../controllers/stats.controller");
const { requireAuth, requireRole } = require("../middlewares/auth");

router.get("/par-type", requireAuth, requireRole("comptable"), ctrl.parType);

module.exports = router;
