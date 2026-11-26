// Barème des frais forfaitisés (mêmes valeurs que la collection typesFrais)
const MONTANTS = { KM: 0.62, EF: 110, NUI: 80, REP: 25 };

function montant(code) {
  return MONTANTS[code] || 0;
}

module.exports = { montant };
