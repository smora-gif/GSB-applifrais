const mongoose = require("mongoose");
const Tesseract = require("tesseract.js");
const Fiche = require("../models/fiche.model");
const { televerser, lienTemporaire } = require("../services/stockage");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Identifiant invalide", 400);
}

function extraireMontant(t) {
  const m = t.match(/\d+[.,]\d{2}/g);
  return m ? Math.max(...m.map((s) => parseFloat(s.replace(",", ".")))) : null;
}

// date JJ/MM/AAAA du ticket -> "AAAA-MM-JJ" (la maquette écran 5 propose montant ET date)
function extraireDate(t) {
  const m = t.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

// POST /fiches/:id/analyse — stocke la photo sur S3, PROPOSE un frais (n'enregistre rien)
exports.analyser = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  if (!req.file) throw new AppError("Aucune image reçue", 400);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche || String(fiche.visiteur) !== req.user.id) throw new AppError("Accès refusé", 403);
  const cle = await televerser(req.file.buffer, req.file.mimetype); // 1. sur S3
  const { data } = await Tesseract.recognize(req.file.buffer, "fra"); // 2. OCR
  res.json({ proposition: { montant: extraireMontant(data.text),        // 3. proposer
    date: extraireDate(data.text), justificatif: cle }, confiance: Math.round(data.confidence) });
});

// GET /fiches/:id/justificatif?cle=... -> { url } (lien S3 temporaire)
exports.justificatif = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  const aLeDroit = String(fiche.visiteur) === req.user.id || req.user.role === "comptable";
  if (!aLeDroit) throw new AppError("Accès refusé", 403);
  if (!fiche.lignesHorsForfait.some((l) => l.justificatif === req.query.cle))
    throw new AppError("Justificatif introuvable", 404); // la clé doit être SUR cette fiche
  res.json({ url: await lienTemporaire(req.query.cle) });
});
