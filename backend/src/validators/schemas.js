const { z } = require("zod");

const creerFicheSchema = z.object({ mois: z.string().regex(/^\d{4}-\d{2}$/) });

const ligneSchema = z.object({ date: z.coerce.date(), libelle: z.string().min(1).max(100),
  montant: z.coerce.number().positive(), justificatif: z.string().optional() });

const forfaitSchema = z.object({ lignesForfait: z.array(z.object({
  codeType: z.enum(["KM", "EF", "NUI", "REP"]), quantite: z.coerce.number().min(0) })) });

module.exports = { creerFicheSchema, ligneSchema, forfaitSchema };
