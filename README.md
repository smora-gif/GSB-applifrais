# GSB AppliFrais
Gestion des frais des visiteurs médicaux. React · Express · MongoDB Atlas · S3.

## Lancer

1. cp backend/.env.example backend/.env          (URI Atlas + clés S3)
2. npm --prefix backend install && npm --prefix frontend install
3. npm --prefix backend run seed                 (jeu de test)
4. npm run dev                                   → http://localhost:5173

Comptes : bunisset@gsb.fr / gsb123 (visiteur) · lacombe@gsb.fr / gsb123 (comptable)

## Architecture
React (5173) → API Express /api/v1 (3000) → MongoDB Atlas + bucket S3

Cycle de vie d'une fiche : CR (créée) → CL (clôturée, visiteur) → VA (validée, comptable) → MP (mise en paiement, comptable) → RB (remboursée, comptable)
