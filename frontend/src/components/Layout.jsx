import { Outlet, Link } from "react-router-dom";
import { getVisiteur, logout } from "../services/api";

export default function Layout() {
  const v = getVisiteur();
  return (
    <>
      <header className="barre">
        <Link to="/" className="marque"><span className="logo">GSB</span>AppliFrais</Link>
        <span className="utilisateur"><b>{v?.prenom} {v?.nom}</b><small>{v?.role}</small></span>
        <button className="btn-secondaire" onClick={logout}>Déconnexion</button>
      </header>
      <main><Outlet /></main>
    </>
  );
}
