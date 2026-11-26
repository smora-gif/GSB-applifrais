const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const ctrl = require("../controllers/auth.controller");
const { requireAuth } = require("../middlewares/auth");

// 5 essais ratés / 15 min (on ne compte que les échecs, chapitre 3.4)
const limiteLogin = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, skipSuccessfulRequests: true });

router.post("/login", limiteLogin, ctrl.login);
router.get("/me", requireAuth, ctrl.moi);

module.exports = router;
