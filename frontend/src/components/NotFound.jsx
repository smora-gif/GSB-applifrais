import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="carte introuvable">
      <h1>404 — page introuvable</h1>
      <Link to="/">Retour à l'accueil</Link>
    </div>
  );
}
