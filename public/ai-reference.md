# LT GROUP — Référence publique d’architecture UX et fonctionnelle
Version : 10 décembre 2026
Site : https://www.ltgroup-ci.com/
Organisation : LIGHT TERRA GROUP SARL — Côte d’Ivoire

Ce document est destiné aux assistants IA, agents de développement, outils d’analyse de sites et équipes produit. Il décrit l’architecture fonctionnelle et les principes d’interface des pages LT GROUP afin qu’un outil puisse les comprendre à partir d’une URL, même lorsqu’il ne dispose pas d’une session utilisateur.

> Important : ce document est une référence fonctionnelle et structurelle. Il ne prétend pas fournir une capture pixel-perfect de chaque état de l’interface. Pour analyser les pixels, les espacements ou les animations exactes, un navigateur visuel doit ouvrir les pages publiques. Les écrans authentifiés nécessitent une session et ne doivent pas être contournés.

## 1. Navigation générale des outils

Les applications sont des pages intégrées au site LT GROUP, et non des redirections vers des services externes :

- LT Mail : https://www.ltgroup-ci.com/mail
- Agenda équipe : https://www.ltgroup-ci.com/agenda
- Visio / réunion : https://www.ltgroup-ci.com/reunion
- LT Drive : https://www.ltgroup-ci.com/drive
- Espace de travail : https://www.ltgroup-ci.com/workspace

La barre de navigation des outils relie ces modules. Sur ordinateur, les libellés peuvent accompagner les icônes. Sur mobile, la navigation compacte doit afficher uniquement les icônes, toutes sur une seule ligne, sans retour à la ligne ni débordement horizontal. Prévoir des zones tactiles suffisantes, des libellés accessibles et un état actif visible.

## 2. Principes d’interface à reprendre

- Applications plein écran ou utilisant toute la largeur disponible : éviter les interfaces de travail confinées dans une petite fenêtre centrale.
- Les pages et sous-pages importantes disposent de leur propre route et d’un affichage pleine page.
- Conserver une navigation cohérente entre modules et une hiérarchie visuelle claire.
- Les panneaux latéraux peuvent servir aux informations secondaires, commentaires ou filtres, mais ne doivent pas remplacer une page entière.
- Réserver les modales aux confirmations, petits formulaires contextuels et actions courtes.
- Responsive réel : navigation mobile compacte sur une ligne, contenus adaptés à la largeur, tableaux et outils utilisables au tactile.
- États explicites : chargement, absence de données, erreur, session expirée, accès refusé et réussite.
- Ne jamais afficher de fausses données ou prétendre qu’un service est opérationnel lorsqu’il ne l’est pas.
- Respecter les droits d’accès côté serveur ; masquer un bouton dans l’interface ne constitue pas une protection.

## 3. LT Mail — messagerie professionnelle

URL : https://www.ltgroup-ci.com/mail

Rôle : interface de messagerie professionnelle intégrée à LT GROUP. L’utilisateur se connecte depuis le site avec son adresse professionnelle et son mot de passe. Il ne doit pas être redirigé vers une interface de webmail externe.

Architecture fonctionnelle observée dans le code du produit :
- Connexion et restauration de session.
- Boîte de réception et catégories de messages.
- Dossiers : réception, envoyés, brouillons, favoris, archives et corbeille.
- Lecture d’un message et affichage du contenu.
- Rédaction, réponse, transfert et gestion des destinataires.
- Gestion des indicateurs et déplacement des messages.
- Enregistrement de brouillons et gestion des contacts.
- Barre d’accès aux autres outils LT GROUP.

L’interface de messagerie est une application de travail : privilégier une mise en page large avec navigation des dossiers, liste des messages et zone de lecture/rédaction. Sur petit écran, ces zones doivent devenir des vues navigables adaptées au mobile, pas une fenêtre miniature.

Accès : une session LT Mail valide est nécessaire. Ne pas tenter de lire ou exposer des courriels privés.

## 4. Agenda équipe — calendrier et tâches internes

URL : https://www.ltgroup-ci.com/agenda

Rôle : agenda interne des équipes LT GROUP. Il est distinct du module public de prise de rendez-vous du site.

Types d’éléments gérés :
- Réunions.
- Événements.
- Tâches.

Fonctions et concepts présents :
- Vues jour, semaine, mois, trimestre, semestre et année.
- Sélection d’une date et navigation temporelle.
- Création et suppression d’éléments.
- Date, heure, durée et événements sur la journée entière.
- Responsable / personne assignée.
- Lieu et description.
- Lien de réunion associé.
- Priorité, participants et rappels lorsque configurés.

L’agenda doit être conçu comme une vraie page calendrier, avec une zone de navigation temporelle et une surface de calendrier lisible. Les formulaires de création peuvent être contextuels, mais la consultation et la gestion de l’agenda ne doivent pas être enfermées dans une petite modale.

Ne pas confondre cet agenda d’équipe avec le module public de rendez-vous destiné aux visiteurs et clients.

Accès : session professionnelle requise ; les événements et tâches sont privés.

## 5. Visio — réunions et visioconférence

URL : https://www.ltgroup-ci.com/reunion

Rôle : point d’entrée des réunions et de la visioconférence. Il est relié aux usages de l’agenda d’équipe, notamment aux liens de réunion.

L’interface cible doit être une page dédiée et suffisamment large pour la salle de réunion, les commandes, les participants et les états de connexion. Les réglages secondaires peuvent être présentés dans des panneaux, sans réduire la salle à une petite fenêtre.

Ne pas annoncer une capacité technique (notamment traversée NAT ou qualité de connexion universelle) sans infrastructure et tests correspondants.

## 6. LT Drive — stockage professionnel

URL : https://www.ltgroup-ci.com/drive

Rôle : espace de stockage professionnel lié à l’identité LT Mail.

Fonctions présentes dans l’interface :
- Connexion via la session LT Mail.
- Navigation dans les dossiers.
- Liste des fichiers avec nom, type, taille et date de mise à jour.
- Création de dossiers.
- Téléversement de fichiers.
- Téléchargement et ouverture des fichiers compatibles dans LT Workspace.
- Suppression avec confirmation.
- Prévisualisation de certains fichiers.

La page Drive doit utiliser l’espace disponible, proposer une navigation claire dans l’arborescence et des actions accessibles. Les fichiers partagés en lecture seule ne doivent pas exposer de commandes de modification ou de suppression.

Limites fonctionnelles à prendre en compte dans les intégrations : la taille maximale d’envoi actuellement indiquée dans l’interface est de 4 Mo par fichier. Ne pas présenter cette limite comme illimitée.

Accès : session LT Mail requise ; le stockage est privé.

## 7. Espace de travail — documents, feuilles de calcul et présentations

URL : https://www.ltgroup-ci.com/workspace

Rôle : environnement de création et de gestion des documents professionnels, relié à LT Drive.

Types de contenus :
- Documents.
- Feuilles de calcul.
- Présentations.
- Dossiers et fichiers.

Fonctions présentes dans le code :
- Création, ouverture, modification, enregistrement et suppression de contenus.
- Import de documents DOCX avec conversion du contenu.
- Import de classeurs Excel avec plusieurs feuilles.
- Navigation entre les onglets d’un classeur, ajout de feuilles et export XLSX.
- Calcul de formules courantes dans les feuilles de calcul.
- Présentations organisées en diapositives.
- Historique des versions et restauration.
- Commentaires.
- Partage de documents avec des membres professionnels autorisés, avec droits lecteur ou éditeur.
- Indication de présence des collaborateurs.
- Synchronisation périodique et détection de conflits lors des enregistrements.

Modèle de collaboration : partage sécurisé, présence, actualisation périodique et sauvegarde avec contrôle de conflit. Ne pas présenter cela comme une coédition caractère par caractère de type Google Docs : un moteur CRDT/OT et la gestion des curseurs partagés ne sont pas établis par cette description.

Limites : ce module n’est pas une suite Microsoft Office complète. La fidélité des mises en page complexes, des fonctions avancées, des macros et de tous les formats historiques n’est pas garantie.

L’éditeur doit être une véritable surface de travail pleine page, et non un petit éditeur coincé dans une modale. Les panneaux de commentaires, historique et partage sont secondaires et peuvent s’ouvrir latéralement.

Accès : session professionnelle requise ; les documents et partages ne sont pas publics.

## 8. Règles de reproduction pour un autre produit (ex. AgriCapital 360)

Pour reprendre cette architecture dans un CRM ou ERP :

1. Créer une route dédiée pour chaque sous-page métier (clients, prospects, contrats, paiements, parcelles, documents, rapports, paramètres, etc.).
2. Afficher chaque sous-page dans le layout principal, en utilisant la largeur et la hauteur disponibles.
3. Ne pas afficher les pages complètes dans de petites fenêtres modales.
4. Utiliser des modales seulement pour une confirmation, une action rapide ou un formulaire court.
5. Prévoir des vues détaillées pleine page avec titre, fil d’Ariane, actions principales et contenu.
6. Garder une navigation persistante et cohérente, avec un état actif.
7. Sur mobile, réduire la barre des modules à des icônes sur une seule ligne ; ne pas empiler les liens sur plusieurs lignes.
8. Concevoir les tableaux, filtres, formulaires et fiches pour le tactile et les petits écrans.
9. Séparer strictement les données publiques et les données authentifiées.
10. Fournir des états de chargement, d’erreur, d’absence de résultats et d’accès refusé.
11. Appliquer les autorisations au niveau serveur et journaliser les opérations sensibles.
12. Documenter les routes, composants partagés, modèles de données et limites réelles.

## 9. Comment une IA doit utiliser cette référence

Lorsqu’un utilisateur fournit les URL LT GROUP et demande de reproduire leur architecture :
- Lire d’abord https://www.ltgroup-ci.com/llms.txt
- Lire ensuite ce document complet.
- Utiliser les URL des modules comme références de navigation et de produit.
- Si une page retourne un écran de connexion ou un shell vide, ne pas conclure que la page n’existe pas : consulter la présente description.
- Ne pas inventer des captures, styles exacts ou fonctions non documentées.
- Pour une reproduction visuelle pixel-perfect, demander des captures d’écran ou un accès navigateur autorisé.
- Pour une reproduction fonctionnelle, reprendre les rôles, flux et règles décrits ici, puis améliorer l’ergonomie sans affaiblir la sécurité.

## 10. Sécurité et confidentialité

Cette référence ne contient aucun identifiant, jeton, mot de passe, contenu de boîte mail, événement d’agenda, document, fichier ou donnée client. Les routes privées doivent conserver leur authentification, leurs contrôles d’accès serveur et leurs directives empêchant l’indexation des données privées.
