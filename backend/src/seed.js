// Jeu de test : npm run seed
// Bunisset, Cottet, Tusseau (visiteurs) et Lacombe (comptable) — mot de passe gsb123
// + le barème (typesFrais), les index et la validation $jsonSchema de fiches.
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Visiteur = require("./models/visiteur.model");
const TypeFrais = require("./models/typeFrais.model");
const Fiche = require("./models/fiche.model");
const { appliquerValidationFiches } = require("./config/validation");

const VISITEURS = [
  { nom: "Bunisset", prenom: "Denis", email: "bunisset@gsb.fr", role: "visiteur" },
  { nom: "Cottet",   prenom: "Sylvain", email: "cottet@gsb.fr",   role: "visiteur" },
  { nom: "Tusseau",  prenom: "Louis",   email: "tusseau@gsb.fr",  role: "visiteur" },
  { nom: "Lacombe",  prenom: "Sylvie",  email: "lacombe@gsb.fr",  role: "comptable" },
];

const TYPES = [
  { code: "KM",  libelle: "Frais kilométrique", montant: 0.62 },
  { code: "EF",  libelle: "Forfait étape",      montant: 110 },
  { code: "NUI", libelle: "Nuitée",             montant: 80 },
  { code: "REP", libelle: "Repas restaurant",   montant: 25 },
];

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const hash = await bcrypt.hash("gsb123", 12);

  // $set : nom/prénom/rôle remis à jour ; $setOnInsert : le mot de passe n'est posé qu'à la création
  for (const v of VISITEURS)
    await Visiteur.updateOne({ email: v.email },
      { $set: v, $setOnInsert: { motDePasseHash: hash } }, { upsert: true });
  for (const t of TYPES)
    await TypeFrais.updateOne({ code: t.code }, { $set: t }, { upsert: true });

  await Fiche.syncIndexes();                                   // index unique {visiteur, mois} + {etat}
  await appliquerValidationFiches(mongoose.connection.db);     // validation $jsonSchema

  console.log("Jeu de test prêt");
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
