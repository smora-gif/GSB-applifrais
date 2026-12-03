import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { FichesAPI, getVisiteur } from "../services/api";
import ScanRecu from "./ScanRecu";

const ETAT = { CR:"Créée", CL:"Clôturée", VA:"Validée", MP:"Mise en paiement", RB:"Remboursée" };
const FORFAITS =[["KM", "Frais kilométrique (km)"], ["EF", "Forfait étape"], ["NUI", "Nuitée"], ["REP", "Repas"]];

export default function Detail() {
  const { id } = useParams();                // l'id vient de l'URL /fiches/:id
  const [fiche, setFiche] = useState(null);
  const [quantites, setQuantites] = useState({});
  const [ligne, setLigne] = useState({ date: "", libelle: "", montant: "" });
  const [scan, setScan] = useState(false);
  const role = getVisiteur()?.role;

  function afficher(f) {
    setFiche(f);
    setQuantites(Object.fromEntries(FORFAITS.map(([c]) =>
      [c, f.lignesForfait.find((l) => l.codeType === c)?.quantite ?? 0])));
  }

  function charger() { FichesAPI.lire(id).then(afficher).catch(() => {}); }

  useEffect(() => { charger(); }, [id]);     // recharge si l'id change

  async function action(promesse) {          // factorise clôturer/valider
    try { await promesse(); charger(); }
    catch (err) { alert(err.message); }     // ex. 409 si mauvais état
  }

  if (!fiche) return <p className="carte vide">Chargement…</p>;    // tant que l'API n'a pas répondu

  const modifiable = fiche.etat === "CR" && role === "visiteur";

  async function enregistrer(e) {             // PUT /fiches/:id/forfait
    e.preventDefault();
    await action(() => FichesAPI.majForfait(id,
      FORFAITS.map(([c]) => ({ codeType: c, quantite: Number(quantites[c]) }))));
  }

  async function ajouter(e) {                 // POST /fiches/:id/lignes
    e.preventDefault();
    await action(() => FichesAPI.ajouterLigne(id, ligne));
    setLigne({ date: "", libelle: "", montant: "" });
  }

  return (
    <div>
      <section className="carte resume">
        <div>
          <h1>Fiche {fiche.mois} — {fiche.visiteur?.prenom} {fiche.visiteur?.nom}</h1>
          <p className="meta">État : <span className={`badge etat-${fiche.etat}`}>{ETAT[fiche.etat]}</span></p>
        </div>
        <div className="total"><small>Total</small><strong>{fiche.total?.toFixed(2)} €</strong></div>
      </section>

      <section className="carte">
        <h2>Frais forfaitisés</h2>
        <form className="grille-forfait" onSubmit={enregistrer}>
          {FORFAITS.map(([c, libelle]) => (
            <label key={c}>{libelle}
              <input type="number" min="0" value={quantites[c]} disabled={!modifiable}
                     onChange={(e) => setQuantites({ ...quantites, [c]: e.target.value })} />
            </label>
          ))}
          {modifiable && <button>Enregistrer</button>}
        </form>
      </section>

      <section className="carte">
        <h2>Frais hors forfait</h2>
        {fiche.lignesHorsForfait.length === 0 && <p className="sous-titre">Aucun frais hors forfait.</p>}
        <ul className="liste-hf">{fiche.lignesHorsForfait.map((l) =>
          <li key={l._id}>
            <span className="date">{new Date(l.date).toLocaleDateString()}</span>
            <span className="libelle">{l.libelle}</span>
            <span className="montant">{l.montant} €</span>
          </li>)}
        </ul>

        {modifiable && (
          <div className="form-hf">
            <form className="form-ligne" onSubmit={ajouter}>
              <input type="date" value={ligne.date} onChange={(e) => setLigne({ ...ligne, date: e.target.value })} />
              <input placeholder="libellé" value={ligne.libelle} onChange={(e) => setLigne({ ...ligne, libelle: e.target.value })} />
              <input placeholder="montant" value={ligne.montant} onChange={(e) => setLigne({ ...ligne, montant: e.target.value })} />
              <button>+ Ajouter</button>
              <button type="button" className="btn-secondaire" onClick={() => setScan(true)}>📷 Scanner un reçu</button>
            </form>
            {scan && <ScanRecu ficheId={id} onConfirme={() => { setScan(false); charger(); }} />}
          </div>
        )}
      </section>

      <div className="barre-actions">
        {fiche.etat === "CR" && role === "visiteur" &&
          <button onClick={() => action(() => FichesAPI.cloturer(fiche._id))}>Clôturer la fiche</button>}

        {fiche.etat === "CL" && role === "comptable" &&
          <button className="btn-succes" onClick={() => action(() => FichesAPI.valider(fiche._id))}>Valider</button>}
      </div>
    </div>
  );
}
