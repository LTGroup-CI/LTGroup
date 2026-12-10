# LT GROUP

Site officiel de LT GROUP — aménagement foncier, BTP & VRD, construction immobilière, hydraulique, électrification et topographie & études.

## Développement

Prérequis : Node.js 22+ et Bun.

```sh
git clone <this-repository-url>
cd light-terra-group
bun install
bun run dev
```

## Production

Le site officiel est publié sur https://ltgroup-ci.com.

Mainteneur : Inocent KOFFI.

## Refonte architecture (novembre 2026) — suivi pour toute IA ou développeur

> **Reprise obligatoire :** lire [LOVABLE_HANDOFF.md](./LOVABLE_HANDOFF.md) avant toute intervention avec Lovable ou une autre IA. Ce dossier décrit l'état vérifié, les décisions du client, les limites connues et le plan restant. Les tâches cochées ci-dessous ne valident pas à elles seules la refonte visuelle complète.

Objectif : chaque page traite un sujet unique, l'accueil n'est qu'une vitrine qui aiguille. Aucune information ne doit être recopiée d'une page à l'autre.

Règles validées par LT GROUP (Raïssa Amon valide les contenus) :
- 10 services, ordre officiel : 01 Études, 02 Aménagement foncier, 03 Promotion immobilière, 04 Adduction d'eau potable, 05 Électrification HTA/MT/BT/EP, 06 BTP, 07 VRD, 08 Réseau télécom, 09 Sécurité électronique, 10 Gestion immobilière (`src/content/services.ts`).
- Contacts : 07 49 22 47 22 / 07 07 74 14 84, fixe 27 22 42 26 27, contact@ltgroup-ci.com. Siège : Abidjan Cocody Akouédo extension sud-est, Lot 640, îlot 60.
- Aucun prix affiché pour les terrains (Dabou).

Répartition des contenus :
- Accueil : hero, chiffres clés, aperçu compact des 10 services (titre + icône), 1 projet phare, 4 engagements, newsletter, appel à l'action.
- Expertises (`/services`) : détail complet des 10 services + formulaire de devis.
- Projets & Terrains (`/projets`) : catalogue filtrable + fiches avec fil d'Ariane.
- Le Groupe (`/a-propos`) : identité, méthode de travail (4 étapes).
- Actualités, Témoignages, FAQ : pages dédiées, liées depuis le pied de page.
- Contact : coordonnées, carte, formulaire.

### Tâches (cocher quand c'est fait — ne pas refaire une tâche cochée)
- [x] Menu principal réduit à 5 entrées : Accueil, Expertises, Projets & Terrains, Le Groupe, Contact (+ bouton devis) ; Actualités/Témoignages/FAQ dans le pied de page.
- [x] Accueil : grille des services en version compacte (plus de longs textes).
- [x] Accueil : 1 seul projet phare au lieu de 3 ; galerie de terrains et 3 actualités retirées.
- [x] Accueil : les 4 étapes de travail déplacées vers « Le Groupe » ; l'accueil garde les 4 engagements.
- [x] Ancienne page `/activites` redirigée vers `/services` (retirée du plan du site).
- [ ] Témoignages réels (nom, fonction, entreprise, photo) — en attente des vrais témoignages du client.
- [ ] Photos HD et texte concret par chantier — en attente des éléments du client.
- [ ] Numéro RCCM dans les mentions légales — en attente du client.

### Publication vérifiée — 25 novembre 2026
- Le commit `6225675` est déployé en production Vercel (statut READY). Il inclut la première tranche de la refonte immersive : hero de l'accueil, PageHero photographique partagé, cartes et galeries retravaillées, transitions et migration des validateurs TanStack. Elle **ne signifie pas** que toute la refonte immersive du site est terminée.
- Mettre à jour `LOVABLE_HANDOFF.md`, `roadmap.md` et cette liste après chaque tâche réellement vérifiée.


### Densité UI & rendez-vous — 9 décembre 2026
- [x] Recomposer la réservation publique `/rendez-vous` en deux panneaux compacts : choix de date/créneaux et coordonnées, sans grand bandeau héroïque consommant la hauteur.
- [x] Compacter les indicateurs et la liste de l'agenda admin ; rendre les réglages de disponibilités repliables et limiter la liste à une zone de défilement interne.
- [x] Réduire la densité typographique globale et renforcer les règles responsive de l'espace admin.
- [ ] Poursuivre l'audit visuel page par page (desktop, tablette, mobile) et réduire les sections/cartes restantes qui ne respectent pas cette densité.
- [ ] Vérifier les écrans admin CRUD, messages, médias et paramètres sur petits écrans et hauteurs d'écran courtes.
\n\n### Refonte administration — 9 décembre 2026\n- [x] Réduire la hauteur des champs et des zones de texte dans les formulaires admin.\n- [x] Compacter la fenêtre d’édition, conserver ses actions accessibles et limiter les débordements sur mobile.\n- [x] Uniformiser les aperçus des photos et vidéos en vignettes compactes ; conserver les champs de téléversement plutôt que demander des URL de médias.\n- [ ] Vérifier visuellement chaque rubrique admin sur desktop, tablette et mobile après déploiement.\n

### LT Mail intégré — 10 décembre 2026
- [x] `/mail` est une application de messagerie intégrée au site LT GROUP, sans redirection vers un webmail externe.
- [x] Connexion aux boîtes professionnelles via les services IMAP/SMTP TPEcloud ; dossiers, liste des messages, lecture dédiée, rédaction et actions de messagerie.
- [x] Carte de connexion et navigation des dossiers harmonisées avec la charte LT GROUP.
- [x] Le mot de passe est transmis au serveur pour authentifier la boîte ; il n'est pas conservé en clair dans le navigateur. La session chiffrée repose sur `LTMAIL_SESSION_SECRET`, qui doit rester stable entre les déploiements.
- [ ] Tester en conditions réelles chaque boîte, les envois SMTP, les réponses/transferts, les pièces jointes et les limites du serveur IMAP/SMTP TPEcloud.


## Workflow Git et synchronisation Lovable

- Dépôt officiel : `LTGroup-CI/LTGroup`.
- Branche de travail et de référence unique : `main`.
- Toute modification doit être intégrée directement à `main` après vérification ; ne pas créer de nouvelle branche ni remplacer le contenu de `main` par une copie ancienne.
- Avant toute synchronisation depuis Lovable, récupérer la dernière version de `main` et préserver les modifications enregistrées qui ne sont pas encore intégrées.
- Dans les paramètres Git de Lovable, sélectionner `main` comme branche synchronisée. Les anciennes branches `lovable-sync*` et `refonte-immersive-2026` sont en retard sur `main` et ne doivent pas être fusionnées en bloc.
- `LTMAIL_SESSION_SECRET` doit rester strictement identique entre les déploiements ; sa rotation invalide les sessions LT Mail déjà enregistrées localement. Si cette clé a été changée, chaque utilisateur concerné doit se reconnecter une fois, puis la session persistera.


### Espace de travail et LT Drive — 10 décembre 2026
- [x] Ajouter les routes internes `/workspace` et `/drive` au portail communication.
- [x] Ajouter la navigation Mail, Agenda, Visio, Espace de travail et Drive dans les espaces concernés.
- [x] Créer la table additive `workspace_items` et le bucket privé Supabase Storage `lt-drive`.
- [x] Ajouter les fonctions serveur protégées par session LT Mail pour créer, lister, enregistrer, renommer, supprimer, téléverser et télécharger les éléments.
- [x] Ajouter les premiers éditeurs internes : texte enrichi, grille de calcul et diapositives élémentaires.
- [x] Raccorder l'import Word (.docx) via Mammoth et Excel (.xlsx/.xlsm) via ExcelJS depuis Workspace et LT Drive ; importer plusieurs feuilles Excel et exporter un classeur .xlsx.
- [x] Ajouter un moteur de formules local (opérations, plages, fonctions statistiques, conditionnelles et texte : SUMIF, COUNTIF, AVERAGEIF, MEDIAN, STDEV, IFERROR, TRIM, MID, SUBSTITUTE…) avec tests Vitest et commande CI dédiée.
- [x] Ajouter commentaires et historique des versions avec restauration ; migration additive appliquée à Supabase le 10 décembre 2026.
- [x] Ajouter un écran de progression, le menu « Créer » et une barre d'accès compacte dans Workspace.
- [x] Faire respecter l'appartenance du compte LT Mail sur les opérations Workspace/Drive côté serveur.
- [x] Partage nominatif sécurisé des documents aux adresses @ltgroup-ci.com, avec rôles lecteur/éditeur et révocation par le propriétaire.
- [x] Présence des collaborateurs et synchronisation périodique de l'état du document ; sauvegarde atomique avec détection de conflit pour éviter les écrasements silencieux.
- [ ] Ajouter la coédition caractère par caractère avec curseurs/sélections partagés via CRDT/OT ; la synchronisation périodique actuelle n'est pas une coédition Google Docs en temps réel.
- [ ] Étendre les limites de téléversement et mettre en place les téléversements signés pour les fichiers volumineux.
- [ ] Intégrer un moteur bureautique complet compatible DOCX/XLSX/PPTX (OnlyOffice ou Collabora) après validation de l'hébergement dédié et de la configuration de sécurité ; les éditeurs internes ne garantissent pas encore la fidélité totale des fichiers Word/Excel.
- [ ] Vérifier les imports, commentaires, restaurations et parcours Mail/Drive sur le site de production après déploiement Vercel.
