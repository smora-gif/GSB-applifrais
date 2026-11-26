const mongoose = require("mongoose");
const Fiche = require("../models/fiche.model");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { creerFicheSchema, ligneSchema, forfaitSchema } = require("../validators/schemas");

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError("Identifiant invalide", 400);
}

// GET /fiches — visiteur : SES fiches ; comptable : toutes
exports.lister = asyncHandler(async (req, res) => {
  const filtre = req.user.role === "comptable" ? {} : { visiteur: req.user.id };
  const fiches = await Fiche.find(filtre).populate("visiteur", "nom prenom").sort({ mois: -1 });
  res.json(fiches);
});

// GET /fiches/:id — contrôle de propriété (anti-IDOR)
exports.lire = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const fiche = await Fiche.findById(req.params.id).populate("visiteur", "nom prenom");
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (req.user.role !== "comptable" && String(fiche.visiteur._id) !== req.user.id)
    throw new AppError("Accès refusé", 403);
  res.json(fiche);
});

// POST /fiches — le visiteur crée SA fiche du mois
exports.creer = asyncHandler(async (req, res) => {
  const { mois } = creerFicheSchema.parse(req.body);
  const fiche = await Fiche.create({ visiteur: req.user.id, mois, etat: "CR",
    historiqueEtats: [{ etat: "CR", par: req.user.id }] });
  res.status(201).json(fiche);
});

// PUT /fiches/:id/forfait — saisir les quantités forfait (le total se recalcule)
exports.majForfait = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const { lignesForfait } = forfaitSchema.parse(req.body);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (String(fiche.visiteur) !== req.user.id) throw new AppError("Accès refusé", 403);
  if (fiche.etat !== "CR") throw new AppError("Fiche non modifiable", 409);
  fiche.lignesForfait = lignesForfait;
  await fiche.save();
  res.json(fiche);
});

// POST /fiches/:id/lignes — ajouter un frais hors forfait
exports.ajouterLigne = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const ligne = ligneSchema.parse(req.body);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (String(fiche.visiteur) !== req.user.id) throw new AppError("Accès refusé", 403);
  if (fiche.etat !== "CR") throw new AppError("Fiche non modifiable", 409);
  fiche.lignesHorsForfait.push(ligne);
  await fiche.save();
  res.status(201).json(fiche);
});

// PUT /fiches/:id/cloturer — CR -> CL
exports.cloturer = asyncHandler(async (req, res) => {
  assertId(req.params.id);                                 // ① l'id a-t-il la bonne forme ?
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (String(fiche.visiteur) !== req.user.id)              // ② est-ce bien SA fiche ?
    throw new AppError("Accès refusé", 403);
  if (fiche.etat !== "CR")                                 // ③ l'état permet-il l'action ?
    throw new AppError("Seule une fiche créée peut être clôturée", 409);
  fiche.etat = "CL";
  fiche.historiqueEtats.push({ etat: "CL", par: req.user.id });
  await fiche.save();
  res.json(fiche);
});

// PUT /fiches/:id/valider — CL -> VA (comptable : pas de contrôle de propriété)
exports.valider = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (fiche.etat !== "CL")
    throw new AppError("Seule une fiche clôturée peut être validée", 409);
  fiche.etat = "VA";
  fiche.historiqueEtats.push({ etat: "VA", par: req.user.id });
  await fiche.save();
  res.json(fiche);
});

// PUT /fiches/:id/payer — VA -> MP (le comptable met en paiement)
exports.payer = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (fiche.etat !== "VA")
    throw new AppError("Seule une fiche validée peut être mise en paiement", 409);
  fiche.etat = "MP";
  fiche.historiqueEtats.push({ etat: "MP", par: req.user.id });
  await fiche.save();
  res.json(fiche);
});

// PUT /fiches/:id/rembourser — MP -> RB (le remboursement est effectué)
exports.rembourser = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) throw new AppError("Fiche introuvable", 404);
  if (fiche.etat !== "MP")
    throw new AppError("Seule une fiche mise en paiement peut être remboursée", 409);
  fiche.etat = "RB";
  fiche.historiqueEtats.push({ etat: "RB", par: req.user.id });
  await fiche.save();
  res.json(fiche);
});
