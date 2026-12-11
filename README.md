# GSB AppliFrais — Gestion des notes de frais

> Projet AP2 · Épreuve E6 · BTS SIO option SLAM

AppliFrais remplace le tableur envoyé par mail : le **visiteur médical** saisit ses frais en ligne, le **comptable** les contrôle et les valide, et chaque étape est tracée.

Application web full-stack **React · Express · MongoDB Atlas · stockage S3**.

### 🎬 Vidéo de présentation

[![Vidéo de présentation de GSB AppliFrais](docs/apercu-video.jpg)](https://youtu.be/_XzzcidUaT8)

▶ **[Regarder la vidéo sur YouTube](https://youtu.be/_XzzcidUaT8)** : le fonctionnement de l'application, étape par étape (connexion, fiches, frais forfaitisés, scan OCR, clôture, validation, sécurité).

---

## Sommaire

1. [Contexte et besoin](#1-contexte-et-besoin)
2. [Fonctionnalités](#2-fonctionnalités)
3. [Architecture](#3-architecture)
4. [Technologies](#4-technologies)
5. [Modèle de données](#5-modèle-de-données)
6. [Cycle de vie d'une fiche](#6-cycle-de-vie-dune-fiche)
7. [API REST](#7-api-rest)
8. [Sécurité](#8-sécurité)
9. [Reçus : OCR, stockage S3 et RGPD](#9-reçus--ocr-stockage-s3-et-rgpd)
10. [Statistiques (agrégation)](#10-statistiques-agrégation)
11. [Écrans](#11-écrans)
12. [Organisation du code](#12-organisation-du-code)
13. [Installation et lancement](#13-installation-et-lancement)
14. [Comptes de test et démonstration](#14-comptes-de-test-et-démonstration)
15. [Limites et évolutions](#15-limites-et-évolutions)

---

## 1. Contexte et besoin

Le laboratoire **Galaxy Swiss Bourdin (GSB)** emploie des centaines de visiteurs médicaux qui engagent des frais (route, hôtel, repas, péages). Jusqu'ici, ces frais étaient gérés dans un tableur envoyé par mail : lent, source d'erreurs, impossible à suivre, et chaque comptable avait sa version du fichier.

AppliFrais est une application web unique, accessible de partout, où chaque étape est tracée.

| Acteur | Ce qu'il fait | Ce qu'il ne fait jamais |
| --- | --- | --- |
| **Visiteur médical** | crée sa fiche du mois, saisit ses frais, scanne ses reçus, clôture sa fiche | valider ou payer une fiche |
| **Comptable** | consulte toutes les fiches, valide les fiches clôturées | saisir des frais à la place d'un visiteur |

**Règle d'or : la séparation des rôles.** Un visiteur qui validerait ses propres frais rendrait la fraude possible ; un comptable qui saisirait à la place du visiteur ferait perdre la traçabilité. Cette règle est vérifiée **côté serveur**, jamais seulement côté client.

Règles métier qui en découlent :

- **Une fiche par visiteur et par mois** — garantie par un index unique dans la base.
- **Une fiche passe par des états** (créée, clôturée, validée…) — chaque transition a son acteur.
- **Le système calcule les montants**, jamais l'utilisateur — le total est recalculé à chaque lecture à partir du barème.

## 2. Fonctionnalités

**Visiteur médical**
- Se connecter avec son email et son mot de passe.
- Créer la fiche d'un mois (format `AAAA-MM`).
- Saisir les frais forfaitisés : kilomètres, forfaits étape, nuitées, repas.
- Ajouter des frais hors forfait (date, libellé, montant).
- Scanner la photo d'un reçu : l'OCR propose le montant et la date, le visiteur vérifie puis confirme.
- Clôturer sa fiche (elle n'est alors plus modifiable).

**Comptable**
- Voir toutes les fiches de tous les visiteurs (colonne *Visiteur* en plus).
- Ouvrir le détail d'une fiche.
- Valider une fiche clôturée.
- Consulter le total remboursé par type de frais (API `/stats/par-type`).

## 3. Architecture

L'application est découpée en **trois couches** qui ne se connaissent que par leur porte d'entrée. Les photos des reçus vont dans un stockage objet S3 à part.

```mermaid
flowchart LR
    A["<b>Front React</b><br/>Navigateur · port 5173<br/>Affiche les écrans<br/>Envoie le jeton JWT"]
    B["<b>API Express</b><br/>Serveur · port 3000<br/>/api/v1 · règles métier<br/>JWT, rôles, Zod, bcrypt<br/>OCR tesseract.js"]
    C[("<b>MongoDB Atlas</b><br/>visiteurs · fiches<br/>typesFrais")]
    D[("<b>Stockage S3 (R2)</b><br/>Reçus privés<br/>Liens signés 5 min")]
    A <-- "HTTP / JSON" --> B
    B <-- "Mongoose" --> C
    B <-- "multer + SDK S3" --> D
```

- **Le navigateur ne touche jamais la base ni le bucket** : il ne parle qu'à l'API, qui vérifie le jeton, le rôle et la propriété à chaque appel.
- **Chaque couche est remplaçable** : le front pourrait passer à Vue sans toucher au back.
- **Base et stockage dans le cloud** : toute l'équipe travaille sur les mêmes données, accessibles 24 h/24, hébergées en Europe (RGPD).

## 4. Technologies

| Couche | Technologie | Rôle dans AppliFrais |
| --- | --- | --- |
| Front | React 19 + Vite 8 | SPA : la page ne se recharge jamais |
| Front | react-router-dom 7 | navigation + garde d'accès (pas de jeton → `/login`) |
| Back | Node.js + Express 5 | API REST versionnée `/api/v1` |
| Back | Mongoose 9 | modèles, validation, champ calculé `total` |
| Back | Zod 4 | validation du type et de la forme des entrées (anti-injection) |
| Sécurité | bcryptjs (coût 12) | empreinte irréversible des mots de passe |
| Sécurité | jsonwebtoken | jeton JWT signé, durée de vie 8 h |
| Sécurité | helmet, cors, express-rate-limit | en-têtes durcis, origine unique autorisée, 5 essais ratés / 15 min |
| Fichiers | multer + AWS SDK v3 | réception de la photo, dépôt dans un bucket privé, liens signés |
| OCR | tesseract.js (modèle français) | lecture du montant et de la date sur le reçu |
| Base | MongoDB Atlas | base documentaire hébergée dans le cloud |
| Stockage | Cloudflare R2 (compatible S3) | stockage objet des reçus |
| Outillage | nodemon, concurrently, Git | relance auto de l'API, lancement en une commande, versionnement |

Le code S3 est générique (variable `S3_ENDPOINT`) : il fonctionne avec AWS S3, Cloudflare R2 ou MinIO, seul le `.env` change.

## 5. Modèle de données

La base compte **3 collections**, là où un modèle relationnel en aurait 5. La question de départ n'est pas « comment normaliser ? » mais **« qu'est-ce que je lis toujours ensemble ? »**.

| Donnée | Choix | Pourquoi |
| --- | --- | --- |
| Lignes de frais | **embarquées** dans la fiche | toujours lues avec la fiche, jamais seules ; quelques dizaines par mois (< 5 Ko, loin de la limite de 16 Mo) |
| Historique des états | **embarqué** dans la fiche | petit, lu avec la fiche ; donne la traçabilité (qui, quand) |
| Visiteur | **référencé** (ObjectId) | partagé par plusieurs fiches et mutable : le recopier créerait des incohérences ; rapproché par `populate()` |
| Barème | **référencé** (collection `typesFrais`) | donnée de référence partagée qui évolue ; jointe par `$lookup` |

**Collections**

- **`visiteurs`** : nom, prénom, email (unique), `motDePasseHash`, `role` (enum `visiteur` | `comptable`), ville. Une seule collection pour les deux rôles : ils partagent 90 % des champs et la même connexion.
- **`fiches`** : `visiteur` (référence), `mois` (`AAAA-MM`), `etat` (enum `CR` `CL` `VA` `MP` `RB`), `lignesForfait[]`, `lignesHorsForfait[]` (date, libellé, montant, clé du justificatif S3), `historiqueEtats[]` (état, par, date), `schemaVersion`.
- **`typesFrais`** : `code` unique, libellé, montant unitaire, `actif`, `dateDebut`.

| Code | Libellé | Montant unitaire |
| --- | --- | --- |
| KM | Frais kilométrique | 0,62 € / km |
| EF | Forfait étape | 110,00 € |
| NUI | Nuitée | 80,00 € |
| REP | Repas restaurant | 25,00 € |

**Le total est un champ virtuel** : jamais stocké, recalculé à chaque lecture (quantités × barème + montants hors forfait). Il est donc toujours juste.

**Intégrité et performance**

- Index unique `{ visiteur, mois }` : « une fiche par mois et par visiteur » est gravée dans la base (doublon → 409).
- Index `{ etat }` : le comptable filtre souvent sur l'état ; `explain()` montre un **IXSCAN** au lieu d'un COLLSCAN.
- `enum`, `required`, `min`, `match` : Mongoose refuse les valeurs hors liste ou mal formées.
- Validation **`$jsonSchema`** dans MongoDB : une deuxième barrière, même pour une écriture faite hors de l'API (défense en profondeur).

**MLD relationnel équivalent** — 5 tables, 4 clés étrangères et un JOIN à chaque affichage :

```mermaid
erDiagram
    VISITEUR ||--o{ FICHE : "possède"
    FICHE ||--o{ LIGNE_FORFAIT : "contient"
    FICHE ||--o{ LIGNE_HORS_FORFAIT : "contient"
    TYPE_FRAIS ||--o{ LIGNE_FORFAIT : "tarife"
    VISITEUR { id id  string nom  string email  string role }
    FICHE { id id  string mois  string etat  id visiteur }
    LIGNE_FORFAIT { id fiche  string type  int quantite }
    LIGNE_HORS_FORFAIT { id fiche  date date  float montant }
    TYPE_FRAIS { string code  string libelle  float montant }
```

En documentaire, les deux tables `LIGNE_*` disparaissent (embarquées dans la fiche) : **une lecture = un document, sans jointure**.

## 6. Cycle de vie d'une fiche

Chaque transition a son acteur ; le serveur vérifie le **rôle** (403) et l'**état de départ** (409) avant d'agir.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> CR : visiteur crée la fiche
    CR --> CL : visiteur · /cloturer
    CL --> VA : comptable · /valider
    VA --> MP : comptable (prévu)
    MP --> RB : comptable (prévu)
    CR : CR · Créée
    CL : CL · Clôturée
    VA : VA · Validée
    MP : MP · Mise en paiement
    RB : RB · Remboursée
```

- La saisie n'est possible qu'en état **CR**, par le visiteur propriétaire.
- Chaque transition ajoute un événement *(état, auteur, date)* à `historiqueEtats`.
- Codes courts plutôt que libellés : sûrs à comparer, sans accents, stables si le texte affiché change.
- Les états **MP** et **RB** existent dans le modèle mais n'ont pas encore de route (voir [Limites](#15-limites-et-évolutions)).

## 7. API REST

Toutes les routes sont préfixées par **`/api/v1`** : une future `/api/v2` pourra changer les réponses sans casser les clients existants. Les rôles sont déclarés directement dans les routes.

| Verbe | Route | Rôle requis | Action | Succès |
| --- | --- | --- | --- | --- |
| POST | `/auth/login` | public (5 échecs / 15 min) | connexion, renvoie le JWT | 200 |
| GET | `/auth/me` | connecté | identité lue dans le jeton | 200 |
| GET | `/fiches` | connecté | visiteur : ses fiches · comptable : toutes | 200 |
| POST | `/fiches` | visiteur | créer sa fiche du mois (état CR) | 201 |
| GET | `/fiches/:id` | propriétaire ou comptable | lire une fiche | 200 |
| PUT | `/fiches/:id/forfait` | visiteur propriétaire | saisir les quantités forfaitisées | 200 |
| POST | `/fiches/:id/lignes` | visiteur propriétaire | ajouter un frais hors forfait | 201 |
| POST | `/fiches/:id/analyse` | visiteur propriétaire | photo → S3 + OCR, propose un frais | 200 |
| GET | `/fiches/:id/justificatif?cle=` | propriétaire ou comptable | lien signé vers un reçu | 200 |
| PUT | `/fiches/:id/cloturer` | visiteur propriétaire | CR → CL | 200 |
| PUT | `/fiches/:id/valider` | comptable | CL → VA | 200 |
| GET | `/stats/par-type` | comptable | total remboursé par type de frais | 200 |
| GET | `/api/health` | public | vérifier que l'API répond | 200 |

**Codes d'erreur** — traduits en JSON par un gestionnaire d'erreurs central unique :

| Code | Sens | Exemple |
| --- | --- | --- |
| 400 | données invalides | mois mal formé, montant négatif, identifiant invalide |
| 401 | non authentifié | pas de jeton, jeton expiré ou falsifié, identifiants faux |
| 403 | authentifié mais pas autorisé | un visiteur tente de valider, ou de lire la fiche d'un collègue |
| 404 | introuvable | la fiche n'existe pas |
| 409 | conflit | valider une fiche non clôturée, 2e fiche pour le même mois |
| 429 | trop de tentatives | 6e connexion ratée en 15 minutes |

Chaque contrôleur qui modifie une fiche applique la même séquence : **identifiant valide (400) → fiche existante (404) → c'est bien la sienne (403) → l'état permet l'action (409)**, puis il agit et historise.

## 8. Sécurité

La sécurité est dans l'architecture, pas ajoutée à la fin.

**La connexion, pas à pas**

```mermaid
sequenceDiagram
    participant R as React
    participant A as API Express
    participant M as MongoDB
    R->>A: POST /auth/login {email, password}
    Note over A: Zod : email et password<br/>doivent être des chaînes
    A->>M: findOne({ email })
    M-->>A: visiteur + motDePasseHash
    Note over A: bcrypt.compare(saisi, hash)
    Note over A: jwt.sign({ sub, role }) · 8 h
    A-->>R: 200 { token, visiteur }
    Note over R: jeton rangé, puis envoyé<br/>dans Authorization: Bearer
```

- Échec → toujours le même message **401 « Identifiants invalides »**, que l'email soit inconnu ou le mot de passe faux : on ne renseigne pas un attaquant.
- **JWT plutôt que session** : front et back sont séparés, le jeton se vérifie seul grâce à sa signature. Il est **signé, pas chiffré** : lisible par tous, infalsifiable sans la clé. Remplacer « visiteur » par « comptable » casse la signature → 401.
- **bcrypt coût 12** : irréversible et volontairement lent, il ralentit énormément une attaque sur une base volée.
- **Chaîne de middlewares** : `helmet → cors → express.json → requireAuth (401) → requireRole (403) → contrôleur`.

| Risque OWASP | Attaque testée | Résultat | Défense |
| --- | --- | --- | --- |
| A01 — Contrôle d'accès cassé | un visiteur appelle `PUT /fiches/:id/valider` | 403 | `requireRole("comptable")` dans la route |
| A01 — IDOR | un visiteur lit la fiche d'un collègue | 403 | contrôle de propriété dans chaque contrôleur |
| A02 — Cryptographie | vol de la base | mots de passe inexploitables | bcrypt coût 12 |
| A03 — Injection NoSQL | login avec `{"email": {"$gt": ""}}` | 400 | validation du type par Zod |
| A05 — Mauvaise configuration | appel depuis une autre origine | bloqué | CORS limité à `CLIENT_URL`, helmet, `X-Powered-By` coupé |
| A07 — Authentification faible | 6 connexions ratées d'affilée | 429 | rate limiting 5 échecs / 15 min |

- **Le front n'est pas une barrière** : masquer le bouton « Valider » est du confort ; la décision est toujours prise côté serveur.
- **Secrets** : uniquement dans `backend/.env`, ignoré par Git. Un `.env.example` sans valeurs est versionné. Les variables `VITE_` du front sont publiques : elles ne contiennent que l'URL de l'API.

## 9. Reçus : OCR, stockage S3 et RGPD

**La machine propose, l'humain décide** : rien n'est enregistré tant que le visiteur n'a pas vérifié et confirmé.

1. Le visiteur choisit une photo → `POST /fiches/:id/analyse` (reçue par multer, en mémoire). Un message « Analyse du reçu en cours… » s'affiche.
2. L'API vérifie que la fiche lui appartient, puis dépose la photo dans le bucket sous une clé aléatoire (`justificatifs/<uuid>.jpg`).
3. tesseract.js lit le texte (modèle français) ; des expressions régulières extraient le **montant** et la **date**.
4. L'API renvoie une proposition `{ montant, date, justificatif }` + un indice de confiance, **sans rien écrire en base**.
5. Champs en **vert** si la lecture est fiable (confiance ≥ 80), en **orange** sinon ; le libellé est à compléter.
6. « Confirmer le frais » → `POST /fiches/:id/lignes`, la même route que la saisie manuelle.

- **Pourquoi S3 et pas MongoDB ?** Une image gonflerait la base et approcherait la limite de 16 Mo par document. La fiche ne garde que la **clé** du fichier.
- **Pourquoi un bucket privé et des liens signés ?** Un reçu révèle des lieux et des horaires : c'est une **donnée personnelle (RGPD)**. Le bucket bloque tout accès public ; l'API génère à la demande un lien signé **valable 5 minutes**, après avoir vérifié que la fiche est à l'appelant (ou qu'il est comptable) et que la clé figure bien sur cette fiche (anti-IDOR appliqué aux fichiers).

## 10. Statistiques (agrégation)

`GET /stats/par-type` (comptable) répond à « combien a-t-on remboursé par type de frais ? » — l'équivalent documentaire d'un `JOIN` + `GROUP BY`.

```js
Fiche.aggregate([
  { $match:  { etat: { $in: ["VA", "MP", "RB"] } } },
  { $unwind: "$lignesForfait" },
  { $lookup: { from: "typesFrais", localField: "lignesForfait.codeType",
               foreignField: "code", as: "type" } },
  { $unwind: "$type" },
  { $group:  { _id: "$type.libelle",
               total: { $sum: { $multiply: ["$lignesForfait.quantite", "$type.montant"] } } } },
  { $sort:   { total: -1 } },
])
```

| Étape | Équivalent SQL | Rôle |
| --- | --- | --- |
| `$match` | WHERE | ne garde que les fiches validées ou plus |
| `$unwind` | — | une fiche à 4 lignes devient 4 documents |
| `$lookup` | JOIN | récupère le libellé et le montant dans `typesFrais` |
| `$group` | GROUP BY + SUM | somme quantité × montant par libellé |
| `$sort` | ORDER BY | du type le plus coûteux au moins coûteux |

## 11. Écrans

SPA React : une seule page HTML, un composant par écran. Tous les appels réseau passent par `services/api.js`, qui ajoute le jeton et transforme chaque erreur en message lisible.

| Écran | Composant | Ce que fait l'utilisateur | Route(s) |
| --- | --- | --- | --- |
| 1 · Connexion | `Login` | saisit email et mot de passe | `POST /auth/login` |
| 2 · Mes fiches (visiteur) | `Liste` | voit ses fiches, crée celle d'un mois | `GET /fiches`, `POST /fiches` |
| 3 · Détail et saisie | `Detail` | forfaits, frais hors forfait, clôture | `GET /fiches/:id`, `PUT /forfait`, `POST /lignes`, `PUT /cloturer` |
| 4 · Toutes les fiches (comptable) | `Liste` | voit toutes les fiches, valide les clôturées | `GET /fiches`, `PUT /valider` |
| 5 · Scanner un reçu | `ScanRecu` | envoie une photo, vérifie, confirme | `POST /analyse` puis `POST /lignes` |
| Page introuvable | `NotFound` | URL inconnue → 404 + lien accueil | — |

- **Un seul composant, deux métiers** : `Liste` sert au visiteur et au comptable ; le rôle change le titre, ajoute la colonne *Visiteur* et le bouton *Valider*.
- **Garde d'accès** : sans jeton, le routeur renvoie vers `/login` (confort ; la vraie protection reste l'API qui répond 401).
- **Le serveur reste la source de vérité** : après chaque action, l'écran recharge la fiche ; le total affiché est toujours celui calculé par le serveur.

## 12. Organisation du code

```
gsb-applifrais/
├── package.json              # scripts racine (concurrently)
├── .gitignore                # node_modules, .env, dist
├── README.md
│
├── backend/                  # API Express (port 3000)
│   ├── .env                  # secrets — ignoré par Git
│   ├── .env.example          # modèle versionné, sans valeurs
│   ├── fra.traineddata       # modèle OCR français
│   └── src/
│       ├── server.js         # démarrage : connexion base puis écoute
│       ├── app.js            # middlewares + routes
│       ├── seed.js           # jeu de test, barème, index, validation
│       ├── config/           # db · bareme · s3 · validation
│       ├── models/           # visiteur · fiche · typeFrais
│       ├── controllers/      # auth · fiches · ocr · stats
│       ├── routes/           # index · auth · fiches · stats
│       ├── middlewares/      # auth (requireAuth / requireRole) · errorHandler
│       ├── validators/       # schemas.js (Zod)
│       ├── services/         # stockage.js (S3)
│       └── utils/            # AppError · asyncHandler
│
└── frontend/                 # front React / Vite (port 5173)
    ├── .env                  # VITE_API_URL — ignoré par Git
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── main.jsx          # point d'entrée, routeur, garde d'accès
        ├── style.css
        ├── services/api.js   # tous les appels réseau
        └── components/       # Login · Layout · Liste · Detail · ScanRecu · NotFound
```

`AppError` porte le code HTTP avec le message ; `asyncHandler` envoie toute erreur vers le gestionnaire central. `app.js` et `server.js` sont séparés pour pouvoir tester l'application sans ouvrir de port.

## 13. Installation et lancement

**Prérequis** : Node.js 20+, un cluster MongoDB Atlas, un bucket S3 (ou Cloudflare R2).

```bash
# 1. Configuration
cp backend/.env.example backend/.env      # puis remplir les valeurs

# 2. Dépendances
npm install
npm --prefix backend install
npm --prefix frontend install

# 3. Jeu de test (comptes, barème, index, validation $jsonSchema)
npm --prefix backend run seed

# 4. Lancement : API (3000) + front (5173) en une commande
npm run dev
```

Puis ouvrir **http://localhost:5173**.

| Variable (`backend/.env`) | Rôle | Secret |
| --- | --- | --- |
| `MONGODB_URI` | connexion au cluster Atlas | oui |
| `JWT_SECRET` | signe et vérifie les jetons | oui |
| `PORT` | port de l'API (3000) | non |
| `CLIENT_URL` | seule origine autorisée par CORS | non |
| `S3_REGION`, `S3_BUCKET`, `S3_ENDPOINT` | emplacement du bucket | non |
| `S3_KEY`, `S3_SECRET` | accès au bucket | oui |

Côté front, `frontend/.env` contient uniquement `VITE_API_URL=http://localhost:3000/api/v1`.

## 14. Comptes de test et démonstration

Mot de passe **`gsb123`** pour tous les comptes.

| Nom | Email | Rôle |
| --- | --- | --- |
| Denis Bunisset | bunisset@gsb.fr | visiteur |
| Sylvain Cottet | cottet@gsb.fr | visiteur |
| Louis Tusseau | tusseau@gsb.fr | visiteur |
| Sylvie Lacombe | lacombe@gsb.fr | comptable |

**Parcours de démonstration**

1. Connexion **Bunisset** → créer une fiche pour un mois.
2. Saisir les frais forfaitisés et un frais hors forfait → le total change.
3. Scanner un reçu → vérifier la proposition → confirmer.
4. Clôturer la fiche.
5. Déconnexion → connexion **Lacombe** → la fiche apparaît dans « Toutes les fiches » → **Valider**.

**Tests de sécurité à rejouer dans Postman** : injection `{"$gt": ""}` au login (400), visiteur sur `/valider` (403), lecture de la fiche d'un autre visiteur (403), 6 logins ratés (429), jeton modifié sur jwt.io (401).

## 15. Limites et évolutions

« Sécurisé » ne veut pas dire « inviolable » : voici ce qu'il resterait à faire pour une mise en production.

| Limite actuelle | Évolution proposée |
| --- | --- |
| Les états MP et RB existent dans le modèle, sans route pour y passer | ajouter `PUT /fiches/:id/payer` et `/rembourser`, réservés au comptable |
| Jeton rangé dans le `localStorage` (exposé en cas de XSS) | le placer dans un cookie `httpOnly` |
| HTTP en local | HTTPS obligatoire une fois déployé |
| Un JWT ne peut pas être révoqué avant expiration | durée courte (8 h) déjà en place ; ajouter un jeton de rafraîchissement |
| Barème aussi écrit dans `config/bareme.js` | lire le barème actif depuis `typesFrais` (source unique) |
| Statistiques sans écran dans le front | tableau de bord comptable sur `/stats/par-type` |
| Pas de bouton pour voir un reçu dans l'écran Détail | bouton « Voir le reçu » sur la route `/justificatif` existante |
| Pas de journal des accès | journaliser connexions et actions sensibles |
| Interface pensée pour ordinateur | adaptation mobile si besoin terrain |
| Pas d'hébergement public | déployer l'API (Render) et le front (Netlify) |

---

*Projet réalisé dans le cadre du BTS SIO option SLAM — épreuve E6.*
