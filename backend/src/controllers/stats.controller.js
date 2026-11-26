const Fiche = require("../models/fiche.model");
const asyncHandler = require("../utils/asyncHandler");

// GET /stats/par-type — chapitre 5.2
exports.parType = asyncHandler(async (req, res) => {
  const data = await Fiche.aggregate([
    { $match: { etat: { $in: ["VA", "MP", "RB"] } } },  // ne garder que les fiches validées+
    { $unwind: "$lignesForfait" },                      // "déplier" : 1 ligne -> 1 document
    { $lookup: {                                        // JOINDRE la collection barème
      from: "typesFrais", localField: "lignesForfait.codeType",
      foreignField: "code", as: "type" } },
    { $unwind: "$type" },                               // REGROUPER et calculer
    { $group: {
      _id: "$type.libelle",
      total: { $sum: { $multiply: ["$lignesForfait.quantite", "$type.montant"] } } } },
    { $sort: { total: -1 } },                           // trier du plus gros au plus petit
  ]);
  res.json(data);
});
