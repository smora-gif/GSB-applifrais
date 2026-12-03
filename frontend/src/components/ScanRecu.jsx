// Écran 5 : la photo part en POST /analyse (proposition), puis « Confirmer » → POST /lignes
import { useState } from "react";
import { FichesAPI } from "../services/api";

export default function ScanRecu({ ficheId, onConfirme }) {
  const [enCours, setEnCours] = useState(false);
  const [proposition, setProposition] = useState(null);
  const [confiance, setConfiance] = useState(0);
  const [libelle, setLibelle] = useState("");
  const [erreur, setErreur] = useState(null);

  async function analyser(e) {
    const fd = new FormData();
    fd.append("recu", e.target.files[0]);
    setErreur(null);
    setProposition(null);   // efface la proposition précédente
    setEnCours(true);       // → affiche « Analyse en cours… »
    try {
      const r = await FichesAPI.analyser(ficheId, fd);
      setProposition(r.proposition);
      setConfiance(r.confiance);
    } catch (err) { setErreur(err.message); }
    finally { setEnCours(false); }   // succès ou échec : on arrête le chargement
  }

  async function confirmer(e) {
    e.preventDefault();
    try {
      await FichesAPI.ajouterLigne(ficheId, { ...proposition, libelle });
      onConfirme();
    } catch (err) { setErreur(err.message); }
  }

  const couleur = (ok) => (ok ? "fiable" : "a-verifier");  // vert = sûr, orange = à vérifier

  return (
    <div className="scan">
      <input type="file" accept="image/*" onChange={analyser} disabled={enCours} />
      {enCours && <p className="chargement">⏳ Analyse du reçu en cours… (envoi S3 + lecture OCR)</p>}
      {erreur && <p className="erreur">{erreur}</p>}
      {proposition && (
        <form onSubmit={confirmer}>
          <h3>Proposition (à vérifier)</h3>
          <label>Montant
            <input className={couleur(proposition.montant && confiance >= 80)} value={proposition.montant ?? ""}
                   onChange={(e) => setProposition({ ...proposition, montant: e.target.value })} />
          </label>
          <label>Date
            <input type="date" className={couleur(proposition.date && confiance >= 80)} value={proposition.date ?? ""}
                   onChange={(e) => setProposition({ ...proposition, date: e.target.value })} />
          </label>
          <label>Libellé
            <input className="a-verifier" placeholder="à compléter" value={libelle} onChange={(e) => setLibelle(e.target.value)} />
          </label>
          <button>Confirmer le frais</button>
        </form>
      )}
    </div>
  );
}
