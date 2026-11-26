const router = require("express").Router();
const multer = require("multer");
const ctrl = require("../controllers/fiches.controller");
const ocr = require("../controllers/ocr.controller");
const { requireAuth, requireRole } = require("../middlewares/auth");

const upload = multer({ storage: multer.memoryStorage() }); // l'image arrive dans req.file.buffer

router.use(requireAuth);                 // tout exige un compte

router.get("/",                ctrl.lister);
router.post("/",               requireRole("visiteur"), ctrl.creer);
router.get("/:id",             ctrl.lire);
router.put("/:id/forfait",     requireRole("visiteur"), ctrl.majForfait);
router.post("/:id/lignes",     requireRole("visiteur"), ctrl.ajouterLigne);
router.post("/:id/analyse",    requireRole("visiteur"), upload.single("recu"), ocr.analyser);
router.get("/:id/justificatif", ocr.justificatif);
router.put("/:id/cloturer",    requireRole("visiteur"), ctrl.cloturer);
router.put("/:id/valider",     requireRole("comptable"), ctrl.valider);
router.put("/:id/payer",       requireRole("comptable"), ctrl.payer);
router.put("/:id/rembourser",  requireRole("comptable"), ctrl.rembourser);

module.exports = router;
