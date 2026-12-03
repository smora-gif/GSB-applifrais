import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FichesAPI, getVisiteur } from "../services/api";

const ETAT = { CR:"Créée", CL:"Clôturée", VA:"Validée", MP:"Mise en paiement", RB:"Remboursée" };

export default function Liste() {
  const [fiches, setFiches] = useState([]);
  const [erreur, setErreur] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [mois, setMois] = useState("");
  const role = getVisiteur()?.role;

  function charger() {
    FichesAPI.lister().then(setFiches).catch((e) => setErreur(e.message))
      .finally(() => setChargement(false));
  }
  useEffect(() => { charger(); }, []); // [] = « une seule fois, au montage »

  async function creer(e) {
    e.preventDefault();
    try { await FichesAPI.creer(mois); setMois(""); charger(); }   // recharge la liste
    catch (err) { setErreur(err.message); }                         // ex. 409 doublon du mois
  }

  // écran 4 : le comptable valide les fiches clôturées depuis la liste
  async function valider(id) {
    try { await FichesAPI.valider(id); charger(); }
    catch (err) { setErreur(err.message); }
  }

  return (
    <div>
      <div className="entete">
        <div>
          <h1>{role === "comptable" ? "Toutes les fiches" : "Mes fiches"}</h1>
          <p className="sous-titre">{role === "comptable" ? "Contrôle et validation des fiches de frais" : "Vos fiches de frais mensuelles"}</p>
        </div>
        {role === "visiteur" && (
          <form className="form-ligne" onSubmit={creer}>
            <input placeholder="AAAA-MM" value={mois} onChange={(e) => setMois(e.target.value)} />
            <button>+ Nouvelle fiche</button>
          </form>
        )}
      </div>
      {erreur && <div className="banniere-erreur">{erreur}</div>}
      {chargement ? <p className="carte vide">Chargement…</p> : fiches.length === 0 ? <p className="carte vide">Aucune fiche pour l'instant.</p> : (
      <div className="carte carte-tableau">
      <table>
        <thead><tr><th>Mois</th>{role === "comptable" && <th>Visiteur</th>}<th>État</th><th className="montant">Total</th><th className="montant">Action</th></tr></thead>
        <tbody>
          {fiches.map((f) => (
            <tr key={f._id}>
              <td><b>{f.mois}</b></td>
              {role === "comptable" && <td>{f.visiteur?.prenom} {f.visiteur?.nom}</td>}
              <td><span className={`badge etat-${f.etat}`}>{ETAT[f.etat]}</span></td>
              <td className="montant">{f.total?.toFixed(2)} €</td>
              <td>
                <div className="actions-ligne">
                  <Link className="lien" to={`/fiches/${f._id}`}>Ouvrir</Link>
                  {role === "comptable" && f.etat === "CL" && <button className="btn-succes btn-petit" onClick={() => valider(f._id)}>Valider</button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      )}
    </div>
  );
}
