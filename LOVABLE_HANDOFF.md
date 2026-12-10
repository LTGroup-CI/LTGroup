# LT GROUP — dossier de reprise pour Lovable et développeurs

Date : 25 novembre 2026
Dépôt officiel : https://github.com/LTGroup-CI/LTGroup
Branche de référence : main
Production : https://ltgroup-ci.com
Dernier déploiement vérifié : commit 890c2aaed19aefb8b7311fa97d7c43f211163c5b, Vercel READY.

> Lire ce document, AGENTS.md, README.md et roadmap.md avant toute modification. Les anciens plans dans .lovable/plan/ sont des historiques de demandes, pas des preuves de réalisation.

## 1. Objectif validé

Le client demande une refonte complète, immersive, premium et professionnelle de l'ensemble du site LIGHT TERRA GROUP SARL, avec animations élégantes, images de qualité adaptées au contexte ivoirien, expérience responsive desktop/tablette/mobile, et conservation des fonctionnalités existantes.

Palette : or du logo, noir profond, blanc cassé et tons clairs. Le noir sert aux contrastes et sections fortes ; ne pas rendre tout le site uniformément sombre. Respecter la charte du logo. Ne pas modifier globalement les polices ni remplacer massivement les visuels sans raison. Les images illustratives ne doivent jamais être présentées comme des chantiers réels. Pour les projets, privilégier les médias authentiques administrés par l'équipe.

## 2. Stack et règles d'architecture

- React 19, TypeScript, Vite 8, TanStack Start/Router, TanStack Query.
- Supabase (Auth, base, Storage), Resend via Supabase Edge Function, Vercel.
- Bun 1.3.10 ; Node 24.x (package.json).
- vite.config.ts utilise @lovable.dev/vite-tanstack-config. Il intègre déjà TanStack Start, React, Tailwind, tsconfig paths et Nitro. Ne pas ajouter ces plugins une seconde fois.
- Lovable doit conserver la sortie dist/. Le preset Vercel est activé conditionnellement à VERCEL.
- Routes file-based dans src/routes/. Ne pas créer de structure Next.js/Remix. Ne pas éditer routeTree.gen.ts à la main.
- Routes détail au format nom_.$slug.tsx pour éviter une imbrication sans Outlet.
- Contenus de secours : src/content/snapshot.json et médias sous public/media/. Ne pas supprimer ces fallbacks.

Commandes : bun install ; bun run dev ; bun run lint ; bun run build.

## 3. Pages et navigation

Menu principal : Accueil, Expertises, Projets & Terrains, Le Groupe, Contact, plus bouton devis. Actualités, Témoignages et FAQ sont accessibles depuis le pied de page.

Routes présentes : /, /services, /projets, /projets/:slug, /a-propos, /actualites, /actualites/:slug, /activites, /activites/:slug, /temoignages, /faq, /contact, /mentions-legales, /confidentialite, /desabonnement et /admin.

Chaque carte projet, actualité ou activité doit ouvrir sa fiche individuelle. Cela doit marcher aussi automatiquement pour les nouveaux enregistrements créés depuis l'admin. Tester clic, URL directe et rafraîchissement navigateur en production.

## 4. Expertises et contenu

Les dix expertises officielles sont définies dans src/content/services.ts, dans cet ordre : 1 Études ; 2 Aménagement foncier ; 3 Promotion immobilière ; 4 Adduction d'eau potable ; 5 Électrification HTA/MT/BT/EP ; 6 BTP ; 7 VRD ; 8 Réseau télécom ; 9 Sécurité électronique ; 10 Gestion immobilière.

Accueil : hero, chiffres clés, aperçu compact des expertises, activités, vidéos, engagements, un projet phare, actualités récentes si disponibles, newsletter et CTA. Il oriente vers les pages détaillées sans dupliquer leur contenu.

Coordonnées fournies : +225 07 49 22 47 22 ; +225 07 07 74 14 84 ; fixe 27 22 42 26 27 ; WhatsApp unique +225 07 49 22 47 22 ; contact@ltgroup-ci.com. Localisation : Abidjan, Cocody, Akouédo extension sud-est. GPS : 5°20'58.3"N, 3°55'26.5"W. Nom exact sur la carte : LIGHT TERRA GROUP SARL.

IMPORTANT : l'adresse complète est contradictoire dans les anciens documents : Lot 637, îlot 60, 01 BP 2259 Abidjan 01 et Lot 640, îlot 60. Ne pas choisir arbitrairement ; demander confirmation. Aucun prix ne doit être affiché pour les terrains de Dabou sans instruction explicite.

## 5. Médias et homepage

Les visuels de slides sont dans src/assets/hero-*.jpg. Médias locaux dans public/media/. Les contenus administrables sont récupérés via src/lib/site-data.ts. La copie src/content/snapshot.json sert de secours si Supabase échoue.

Le hero dispose de slides et d'une vidéo d'introduction. Les vidéos gérées depuis l'admin doivent alimenter la section de présentation des opportunités et réalisations. Employer un texte d'immersion / vues aériennes sans inventer de faits.

Le commit 890c2aa a remonté dans la page d'accueil les sections visuelles et vidéo déjà codées, corrigé les overlays trop sombres du hero et activé le zoom lent. Il ne représente PAS la refonte complète de toutes les pages. Vérifier les images, les vidéos, les médias Assinie/Dabou et l'orthographe « Assinie » partout.

## 6. Assistant, admin et e-mails

Raï : composant src/components/site/AiAssistant.tsx ; logique serveur à auditer dans src/lib/assistant.functions.ts. Parcours demandé : nom et prénoms, e-mail, téléphone avant de continuer si non déjà collectés. Ne pas répéter une question déjà répondue ; comprendre les formulations naturelles ; enregistrer le contact de façon sécurisée.

Admin : tester authentification Supabase en production, actualités, projets, paramètres, médias, FAQ modifiable, et responsive mobile. Le client veut des champs médias simplifiés (couverture + médias principaux, aperçu, sans champs redondants). L'affichage des réponses reçues par e-mail dans l'admin reste à développer ou à valider.

E-mails : fonction Supabase supabase/functions/ltgroup-mail/index.ts et Resend. Tester inscription newsletter, bienvenue, envoi d'actualité, désabonnement et délivrabilité. Secrets uniquement dans les secrets Edge Functions / variables sécurisées Vercel, jamais dans SQL, navigateur ou Git. Vérifier la présence (sans afficher les valeurs) de SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY et RESEND_API_KEY.

## 7. Logo et SEO

Contrôler logo dans en-tête, pied de page, admin, favicon, icône mobile, Open Graph/Twitter et e-mails. Fichiers présents : public/media/logo.jpg, public/media/logo.png, public/favicon.png, public/apple-touch-icon.png, public/media/og-light-terra.jpg. Leur présence ne prouve pas leur cohérence visuelle ; contrôler avant remplacement.

SEO : métadonnées uniques, canonical, sitemap, robots, Open Graph/Twitter, données structurées d'entreprise et contenu naturel autour de LT GROUP, Light Terra Group, Côte d'Ivoire et des expertises. Ne pas bourrer les mots-clés. Ne pas affirmer que l'indexation Google est acquise sans vérification.

## 8. État vérifié au 25/11/2026

- Dépôt : LTGroup-CI/LTGroup, branche main.
- Commit de production : 890c2aaed19aefb8b7311fa97d7c43f211163c5b.
- Déploiement Vercel : dpl_JANVXS79AxqT79EYQNpBWUQRxvZ5, statut READY.
- Node : 24.x.
- Les routes listées ci-dessus existent dans le dépôt.
- Les dix expertises existent dans src/content/services.ts.
- Le fallback Supabase/local existe ; la FAQ dispose d'une page et d'une query publique.
- Le composant Raï existe, mais son parcours complet doit être testé.
- La homepage monte hero, chiffres, galerie visuelle, activités, showcase vidéo, engagements, projet phare, actualités, newsletter et CTA.
- READY confirme le build et la publication, pas le bon fonctionnement de chaque fonctionnalité.
- Les problèmes précédemment rapportés (connexion admin, actualités vides, ancien logo en production, e-mails) ne sont pas déclarés résolus sans test réel.

## 9. Ordre de reprise recommandé

1. Auditer chaque page et parcours, sur desktop et mobile ; consigner les défauts reproductibles.
2. Terminer la direction artistique immersive sur toutes les pages publiques sans casser les fonctions.
3. Vérifier les images, vidéos, galerie, hero, chargement et accessibilité.
4. Tester les routes dynamiques sur contenus existants et un nouvel enregistrement non destructif.
5. Auditer admin, authentification, formulaires et responsive.
6. Auditer Raï et les flux e-mail de bout en bout.
7. Vérifier Vercel, Supabase, RLS et secrets sans exposer de valeur.
8. Finaliser SEO et partage social.
9. Exécuter bun run lint et bun run build ; corriger les erreurs bloquantes.
10. Déployer sur preview, tester, puis publier en production ; noter commit, URL et statut.
11. Mettre à jour README.md, roadmap.md et ce document après chaque tâche vérifiée.

## 10. Consignes non négociables

- Travailler uniquement sur LTGroup-CI/LTGroup.
- Lire ce document et AGENTS.md avant toute intervention.
- Ne pas refaire les tâches cochées sans preuve de régression.
- Ne pas remplacer TanStack par une autre architecture.
- Ne supprimer ni réinitialiser aucune donnée Supabase, table, ligne, bucket ou média sans autorisation explicite.
- Ne jamais committer secrets, tokens ou fichiers .env.
- Ne pas inventer réalisations, témoignages, prix, adresses, RCCM ou chiffres.
- Ne pas supprimer les fallbacks locaux ni casser l'édition admin.
- Ne jamais déclarer une fonctionnalité terminée sur la seule base d'un build réussi.
- Préserver les fonctionnalités existantes et tester les parcours après chaque changement important.
- Garder ce dossier à jour afin qu'une autre IA puisse poursuivre sans perdre les décisions du client.

## 11. Mise à jour — densité compacte et expérience rendez-vous (9 décembre 2026)
Le client demande une densité compacte et professionnelle sur tout le site, en priorité sur `/rendez-vous` et les écrans d'administration. Les éléments doivent rester sur une seule ligne quand l'espace le permet, puis revenir à la ligne proprement sur mobile. Éviter les grandes zones décoratives, cartes surdimensionnées, indicateurs isolés et espaces verticaux inutiles. Les écrans de travail admin doivent utiliser la hauteur disponible ; si des listes sont longues, privilégier un défilement interne plutôt que de faire défiler toute la page.

Changements publiés dans `main` :
- `src/routes/rendez-vous.tsx` : formulaire public compact en deux colonnes sur desktop (date/créneaux + coordonnées), empilé sur mobile, suppression du grand PageHero sur cette route.
- `src/routes/admin.tsx` : cartes de l'agenda compactes, statistiques alignées, réglages hebdomadaires repliables, liste de rendez-vous à défilement interne ; cartes du tableau de bord sur une ligne.
- `src/styles.css` : typographie de base légèrement resserrée et règles de densité responsive de l'administration.

À poursuivre impérativement : audit et ajustements page par page du reste de l'administration (demandes, CRUD, médias, paramètres) et des pages publiques. Contrôler les résolutions desktop/tablette/mobile et les petites hauteurs d'écran. Ne jamais réduire les cibles tactiles au-dessous d'une taille confortable, ni cacher des fonctionnalités pour gagner de la place. Vérifier `bun run lint`, `bun run build` et les parcours réels avant de déclarer le travail terminé.


Complément du 9 décembre 2026 : la densification admin couvre aussi les filtres et cartes de demandes reçues, les tableaux/listes CRUD et les formulaires de modification. Les tableaux desktop et listes mobiles ont des espacements plus courts ; les longues tables disposent d'un défilement interne. Les pages publiques utilisent désormais un espacement vertical maximal plus contenu sur les sections standard. Cette étape reste une première passe de densification : une vérification visuelle réelle sur plusieurs tailles d'écran est encore requise.


## 12. Mise à jour — LT Mail, Drive et Workspace (10 décembre 2026)

Dépôt officiel : LTGroup-CI/LTGroup, branche unique main.

### Réalisé dans le code

- /mail est la messagerie LT Mail intégrée au site, pas une redirection TPCloud. La carte de connexion a été reprise dans la charte vert profond/or, les dossiers sont plus identifiables et la lecture des messages s'effectue dans le panneau intégré (liste + détail, adapté au mobile).
- Workspace dispose d'une barre d'accès aux modules, d'un menu « Créer » (document, feuille de calcul, présentation), d'un bouton d'import et d'un écran de progression.
- Import Word .docx via Mammoth et import Excel .xlsx/.xlsm via ExcelJS. Depuis LT Drive, l'ouverture d'un fichier Office redirige vers son import dans Workspace. Pour Excel, la première feuille est importée ; les macros ne sont pas exécutées. Les anciens formats .doc et .xls ne sont pas pris en charge par ce parcours.
- Le moteur de formules src/lib/spreadsheet.ts prend en charge les opérations arithmétiques, références/plages, fonctions statistiques, conditionnelles et de texte (voir les tests src/lib/spreadsheet.test.ts). Ce n'est pas encore un moteur Excel complet.
- Commentaires et historique de versions/restauration sont disponibles pour les documents du compte propriétaire.
- Migration Supabase lt_workspace_collaboration appliquée au projet LTGroup DB le 10/12/2026 ; les tables workspace_comments et workspace_versions ont été vérifiées. La migration est conservée dans supabase/migrations/20261210153959_lt_workspace_collaboration.sql.
- Les accès serveur Workspace/Drive sont filtrés par le compte LT Mail propriétaire. La base existante et les fichiers Drive n'ont pas été supprimés.
- La CI exécute désormais bun run test en plus du typecheck, du lint et du build.

### Limites restantes — ne pas annoncer comme terminées

- La coédition simultanée (CRDT/OT), la présence en direct et le partage sécurisé à plusieurs collaborateurs ne sont pas encore implémentés. Les commentaires et l'historique ne remplacent pas cette fonction.
- Le moteur bureautique actuel n'atteint pas la parité Google Docs/Sheets/Slides. Pour la fidélité DOCX/XLSX/PPTX et la coédition avancée, prévoir un moteur dédié (OnlyOffice/Collabora ou solution équivalente), son hébergement et son modèle d'authentification/permissions.
- Les imports Word/Excel et les actions commentaires/restauration doivent encore être testés avec des fichiers réels et sur un environnement de préproduction.
- Le déploiement Vercel et la recette sur https://ltgroup-ci.com ne sont pas considérés comme validés tant qu'un déploiement READY sur le dernier commit et les parcours réels n'ont pas été contrôlés.

### Reprise Lovable

1. Synchroniser uniquement la branche main du dépôt officiel.
2. Ne pas restaurer un ancien snapshot de branche Lovable par-dessus main.
3. Ne pas supprimer les données Supabase ni les objets du bucket lt-drive.
4. Avant toute évolution de collaboration, définir l'identité des collaborateurs et le contrôle d'accès ; ne pas exposer le service role ni le mot de passe de messagerie au navigateur.
5. Vérifier bun run test, bunx tsc --noEmit, bun run lint, bun run build, puis déployer et tester sur preview avant production.
