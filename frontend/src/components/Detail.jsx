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

  async function voirRecu(cle) {             // lien S3 signé (5 min), le bucket reste privé
    try { const { url } = await FichesAPI.justificatif(id, cle); window.open(url, "_blank", "noopener"); }
    catch (err) { alert(err.message); }
  }

  async function action(promesse) {          // factorise clôturer/valider
    try { await promesse(); charger(); }
    catch (err) { alert(err.message); }     // ex. 409 si mauvais état
  }

  if (!fiche) return <p>Chargement…</p>;     // tant que l'API n'a pas répondu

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
      <h1>Fiche {fiche.mois} — {fiche.visiteur?.prenom} {fiche.visiteur?.nom}</h1>
      <p>État : <b>{ETAT[fiche.etat]}</b> · Total : <b>{fiche.total?.toFixed(2)} €</b></p>

      <h2>Frais forfaitisés</h2>
      <form onSubmit={enregistrer}>
        {FORFAITS.map(([c, libelle]) => (
          <label key={c}>{libelle}
            <input type="number" min="0" value={quantites[c]} disabled={!modifiable}
                   onChange={(e) => setQuantites({ ...quantites, [c]: e.target.value })} />
          </label>
        ))}
        {modifiable && <button>Enregistrer</button>}
      </form>

      <h2>Frais hors forfait</h2>
      <ul>{fiche.lignesHorsForfait.map((l) =>
        <li key={l._id}>{new Date(l.date).toLocaleDateString()} — {l.libelle} — {l.montant} €
          {l.justificatif && <> <button type="button" onClick={() => voirRecu(l.justificatif)}>Voir le reçu</button></>}
        </li>)}
      </ul>

      {modifiable && (
        <>
          <form onSubmit={ajouter}>
            <input type="date" value={ligne.date} onChange={(e) => setLigne({ ...ligne, date: e.target.value })} />
            <input placeholder="libellé" value={ligne.libelle} onChange={(e) => setLigne({ ...ligne, libelle: e.target.value })} />
            <input placeholder="montant" value={ligne.montant} onChange={(e) => setLigne({ ...ligne, montant: e.target.value })} />
            <button>+ Ajouter</button>
          </form>
          <button onClick={() => setScan(true)}>Scanner un reçu</button>
          {scan && <ScanRecu ficheId={id} onConfirme={() => { setScan(false); charger(); }} />}
        </>
      )}

      {fiche.etat === "CR" && role === "visiteur" &&
        <button onClick={() => action(() => FichesAPI.cloturer(fiche._id))}>Clôturer la fiche</button>}

      {fiche.etat === "CL" && role === "comptable" &&
        <button onClick={() => action(() => FichesAPI.valider(fiche._id))}>Valider</button>}

      {fiche.etat === "VA" && role === "comptable" &&
        <button onClick={() => action(() => FichesAPI.payer(fiche._id))}>Mettre en paiement</button>}

      {fiche.etat === "MP" && role === "comptable" &&
        <button onClick={() => action(() => FichesAPI.rembourser(fiche._id))}>Marquer remboursée</button>}
    </div>
  );
}
