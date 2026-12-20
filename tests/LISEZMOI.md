# Tests automatiques — Médecins de Pakbeng

Ces tests vérifient en quelques minutes que l'application fonctionne toujours après une modification.
Ils utilisent uniquement des **patients fictifs**, dans un navigateur à part : ils ne touchent jamais
aux données de la tablette et ne modifient pas le fichier de l'application.

## Ce qu'il faut

- Un ordinateur (Windows, Mac ou Linux) avec **Node.js** version 18 ou plus récente (https://nodejs.org).
- Une connexion Internet la première fois, pour installer les outils.
- Le dépôt GitHub `medecins-pakbeng/medecins-pakbeng.github.io`, dont les fichiers sont rangés ainsi :

```
index.html           ← l'application (celle publiée sur GitHub Pages)
manifest.webmanifest, sw.js, icons/, lib/   ← le reste du site (scénario 14)
demo/demo_data.json  ← les données fictives
tests/               ← ce dossier
```

## Installer (une seule fois)

Ouvrir un terminal dans le dossier `tests`, puis :

```
npm install
npx playwright install chromium
```

## Lancer les tests

```
npm test
```

Chaque scénario affiche ✓ (réussi) ou ✗ (échec) avec la raison. Compter environ 3 minutes.

- Lancer seulement certains scénarios : `node lancer-tout.js 07 09`
- Voir tout le détail d'un échec : `DETAIL=1 node lancer-tout.js 09` (sous Windows : `set DETAIL=1` puis la commande)
- Tester une autre copie de l'application : `APP=/chemin/vers/MedecinsPakbeng.html npm test` (par défaut : `index.html` du dépôt)

## Ce que vérifie chaque scénario

| N° | Scénario | Ce qui est vérifié |
|---|---|---|
| 01 | Saisie d'une consultation | lieu d'habitation, ajout d'un village, protection des textes saisis, recherche, modification, journal, renommage |
| 02 | Identifiant patient | même patient reconnu d'une visite à l'autre, homonymes distingués |
| 03 | Stock, fiches, inventaire | fiche médicament, plaquettes, médicaments non suivis, commande, inventaire lot par lot |
| 04 | Consommables | inventaire, ajout, modification d'un article |
| 05 | Rapport de fin de mission | chiffres de la synthèse, consommation, commande, cohérence avec le stock |
| 06 | Navigation | boutons « Autres fonctions » et « Accueil » sur chaque écran |
| 07 | Fiche patient et constantes | IMC, contrôles de valeurs, allergies, reprise de la fiche, évolution des constantes |
| 08 | Suivi, grossesse, fiche patient | patients à revoir, orientation, alertes grossesse, médicaments habituels, rapport, recherche par patient, fiche complète |
| 09 | Posologie et consigne | calcul des quantités, fractions, reprise de prescription, consigne et « Montrer au patient » |
| 10 | Fenêtres de dialogue | fenêtres intégrées, Échap, motif d'annulation, brouillon (aucune boîte du navigateur) |
| 11 | Dates, sauvegarde, restauration | heure du Laos et d'ailleurs, sauvegarde automatique, sauvegarde ancienne, détection de perte |
| 12 | Données de démonstration | import complet du fichier de démo |
| 14 | Application installable | (dossier `site/`) installation, fonctionnement hors ligne, Excel hors ligne, partage de la sauvegarde, arrivée d'une nouvelle version |
| 15 | Passage de relais | rôle de l'appareil demandé au premier lancement, noms de fichiers `Pakbeng_tablette_…` / `Pakbeng_pharmacie_…`, reprise tablette → pharmacienne → tablette : annulation et correction de la pharmacienne reportées, consultation saisie entre-temps conservée, copie de sécurité |
| 16 | Suggestions de patients | liste des patients déjà vus dès 2 lettres, variantes de transcription (« Kampou » → KHAMPHOUI), prénom tapé dans le champ nom, choix et annulation, recherche tolérante |
| 13 | Réinitialisation | sauvegarde préalable, mot de confirmation, effacement, restauration enchaînée, stock initial non doublé |
| 18 | Reprise d'un fichier invalide | fichier tronqué, mal formé ou d'une ancienne version refusé avant toute écriture ; panne en cours d'écriture : rien n'est modifié (tout ou rien) |
| 19 | Reprise : contrôle de la date | fichier plus ancien que celui déjà repris refusé, fichier déjà repris signalé, fichier sans date refusé, fichier plus récent accepté, retour en arrière avec la copie « avant_reprise » |
| 20 | Annuler la dernière reprise | copie interne des données d'avant la reprise, jamais exportée ; annulation : données d'avant retrouvées, saisies faites depuis conservées, nouvelle reprise possible |
| 21 | Reprise : annulations locales | une consultation et une réception annulées sur la tablette après l'envoi du fichier ne reviennent pas avec le fichier de la pharmacienne ; stock inchangé |
| 22 | Reprise : noms corrigés | médicament renommé par la pharmacienne reporté sur la consultation saisie entre-temps (stock sous un seul nom) ; médecin renommé sur la tablette reporté sur les données reprises ; journal au format actuel et ancien |
| 23 | Reprise : listes | village, médecin, hôpital et fournisseur utilisés par une saisie faite entre-temps gardés dans les listes ; mission créée sur la tablette gardée ; nom retiré par la pharmacienne non réintroduit |
| 24 | Restaurer .json réservé à un appareil vide | appareil neuf : restauration directe ; appareil en service : renvoi vers la reprise, stock initial réimporté par la pharmacienne non compté deux fois |
| 25 | Plus d'import Excel des données | bouton, fenêtre et code d'import retirés ; export Excel et import du stock initial conservés |
| 26 | Stock initial chargé une seule fois | premier lancement interrompu : rien d'enregistré, puis chargement complet ; repère gardé dans la base : pas de second chargement si les préférences du navigateur sont perdues |
| 27 | Écriture confirmée après validation | ajout, modification, réglage et suppression confirmés seulement une fois la transaction validée, en durabilité stricte ; transaction annulée signalée en erreur |
| 28 | Base incomplète jamais effacée | une partie de la base manque : rien n'est supprimé, message clair au démarrage, sauvegarde de secours de ce qui est lisible |
| 29 | Inventaire : solde des « à régulariser » | quantités délivrées au-delà du stock connu soldées quand tous les lots du médicament sont comptés, pas avant ; entrée « Inventaire » traçable ; stock juste après une réception |
| 30 | Sortie sur un lot existant | le lot se choisit dans la liste des lots du médicament ; quantité supérieure au lot refusée ; médicament sans stock refusé ; aucun lot fantôme, la délivrance suivante voit le vrai stock |
| 31 | Prescription sans quantité | le médicament prescrit sans quantité est enregistré au dossier, annoncé à la confirmation, sans effet sur le stock ; conservé après modification |
| 32 | Modification : lots conservés | corriger le nom d'un patient ne redistribue pas la délivrance (lot périmé depuis conservé) ; une quantité modifiée est resservie en FEFO |
| 33 | Import du stock initial et renommage : tout ou rien | import interrompu : l'ancien stock initial reste entier ; renommage interrompu : aucun enregistrement renommé ; puis opérations complètes |
| 34 | Anomalies de stock | l'écran Stock liste les quantités à régulariser, lots jamais reçus ou négatifs, dates illisibles et noms hors liste ; rien d'affiché sur un stock sain ; l'inventaire fait disparaître l'anomalie |
| 35 | Points mineurs | périmés annoncés dans le stock et couleur selon le stock utilisable ; plaquettes dans les libellés ; historique des inventaires par sorte ; consultation de plus de 5 médicaments jamais tronquée |
| 36 | **Mission fictive complète** | paramétrage par la pharmacienne, deux semaines de saisies à cheval sur deux mois, FEFO, réception, casse, corrections, annulations, relais vendredi/lundi, inventaire, export Excel, rapport de fin de mission, restauration sur un appareil neuf ; le stock de l'application est comparé à chaque étape à un registre tenu par le test |
| 37 | Double appui | un double appui sur « Enregistrer » (réception, sortie, consultation) n'écrit qu'une fois, sans message d'erreur ; la saisie suivante reste possible |
| 38 | Date hors mission | date future ou hors de la mission : confirmation demandée (corriger ou garder) ; le rapport compte dans la mission toute consultation qui lui est rattachée, stock de fin égal au stock réel |
| 39 | Valeurs inhabituelles | âge ou quantité impossibles refusés ; âge, quantité, constantes, réception périmée, future ou énorme : confirmation demandée (corriger ou enregistrer) |
| 40 | Reprise sans les préférences du navigateur | préférences perdues au rechargement : mission et repère de reprise relus dans la base, contrôle de date intact, stock initial non rechargé ; de même pour l'annulation de la reprise |
| 41 | Consultation en double | même patient, même date, même prescription déjà enregistrés : avertissement à l'enregistrement et à la reprise d'un brouillon ; une seconde visite différente passe sans question |
| 42 | Stock initial importé en cours de mission | dans le rapport, il reste le « Stock début de mission » ; seules les vraies réceptions comptent en entrées |
| 43 | Mémoire des données | aucune relecture complète de la base pendant la prescription, en changeant d'écran, ni après une écriture simple ; après chaque sorte d'écriture (ajout, modification, suppression, groupée, directe, annulée) le stock servi est identique à un recalcul complet |
| 44 | Sauvegarde par morceaux | fichier .json au contenu identique, plus léger, écrit par morceaux en rendant la main à l'écran ; copie interne d'avant reprise ni lue ni exportée ; restauration inchangée |
| 45 | Export Excel allégé | mêmes feuilles, mêmes colonnes, mêmes valeurs case par case ; cases vides non écrites et fichier compressé ; export possible sur une base vide |
| 46 | Version d'entraînement | (dossier `demo/`, à régénérer avant) données fictives chargées toutes seules, mission en cours, aucune donnée ni préférence partagée avec la vraie application sur le même appareil, sauvegardes « DEMO » refusées par la vraie app (et inversement), fichier de la pharmacienne, remise à zéro, hors ligne ; démo servie seule à la racine d'une autre adresse (comme sur pakbeng-entrainement.github.io) : rien d'introuvable, hors ligne et Excel ; `demo/` exclu du site de l'application |
| 47 | Tutos vidéo de la démo | les vidéos de `demo/tutos/` existent et se lisent dans une fenêtre, menu « Entraînement » → tutos, les trois boutons « ▶ Tuto vidéo » ouvrent la bonne vidéo, vidéos jamais mises en cache, message clair sans connexion, rien de tout cela dans la vraie application |
| 48 | Villages 2026 | nouvelle liste de 20 villages ; appareil déjà installé : liste remplacée une seule fois, anciens noms renommés dans les consultations (Chomphou → Chomephou…), villages ajoutés à la main et anciens villages encore cités gardés ; ancienne sauvegarde convertie à la reprise et à la restauration |
| 49 | Sauvegarde simplifiée | un seul bouton « Sauvegarder » (libellé fixe quelle que soit l'ancienneté, urgence dans le texte dessous), le .json seul par le menu de partage ; Export & Import en trois blocs (Sauvegarde, Relais avec la pharmacienne, Rapports) et « Outils avancés » repliés (Restaurer, enregistrement dans l'appareil, stock initial) ; l'Excel ne compte pas comme sauvegarde ; Paramètres : même bouton, plus de « Partager » ; pas de dossier de sauvegarde automatique sur la tablette, seulement sur PC (le .json seul y est écrit) |
| 50 | Délai « à revoir » libre et quantité d'une ordonnance reprise | délai = un nombre + jours / semaines / mois (échéance calculée, mois calendaires) ou « Prochaine tournée » / « Prochaine mission » (nombre masqué) ; délai manquant refusé à l'enregistrement ; anciennes valeurs (« 1 an », « 2 semaines ») relues ; une ordonnance reprise (ou un brouillon) dont la quantité correspond à la posologie suit la nouvelle posologie (Amlor 1 → 1+1 : 90 → 180) ; une quantité tapée à la main est gardée, l'écart est signalé avec un bouton « Mettre N » |
| 51 | Unités, « Prélevé sur » en gras, ordre de la commande | unité de délivrance tirée de la forme (comprimés, gélules, sachets, flacons, tubes…, contraceptifs en plaquettes) à côté de la case Quantité, dans la ligne de calcul, l'option de lot, le récapitulatif et la consigne ; « Prélevé sur : Exp. MM/AAAA » en gras sous la prescription et dans le récapitulatif ; proposition de commande en groupes d'urgence avec intertitre, ordre alphabétique dans chaque groupe (écran, filtre et export) |
| 52 | Fichier stock (pharmacie) et prix à l'import | le bouton « Exporter (.xlsx) » de la page Stock produit un fichier à 3 onglets : Stock (un lot par ligne, quantités du moteur, nom commercial, statut, prix et valeurs France / Laos, médicaments sans stock à 0, total hors périmés), Commande (même ordre que l'écran), Fiche médicaments ; l'export des statistiques garde les consultations ; import du stock initial avec colonnes « PRIX FRANCE » / « PRIX LAOS » (nombres ou texte « 0,25 € », « 1 500 kips », « 12.000 ») : nombre de prix annoncé dans la confirmation, rien n'est changé si on annule, case vide sans effet, reste de la fiche gardé |
| 53 | Accueil : médicaments disponibles | le cadre « Alertes stock médicaments » est remplacé par « 💊 Médicaments disponibles (N) », replié par défaut : exactement les médicaments de la liste qui ont un lot délivrable (ni périmé ni vide), en ordre alphabétique, DCI + dosage + forme, nom commercial et quantité restante avec son unité ; recherche par DCI ou nom commercial, sans tenir compte des accents ; quantité qui baisse après une délivrance ; lien « lots périmés » vers la page Stock filtrée (même nombre ; le filtre retrouve désormais un lot périmé ou proche de la péremption parmi plusieurs lots) ; lien vers la proposition de commande (même nombre que l'écran) |
| 54 | Sauvegarde en .txt sur Android | Chrome sur Android refuse de partager un .json (simulé comme sur une vraie tablette ; le 49 le simule aussi) : la tablette partage `Pakbeng_tablette_….txt` (text/plain, même contenu) ; « Reprendre » et « Restaurer » acceptent .json et .txt (relais tablette → pharmacienne avec le .txt, restauration sur appareil vide) ; tablette sans partage : ligne d'information et fenêtre « Sauvegarde téléchargée, pas envoyée dans le Drive » avec la marche à suivre ; PC sans dossier ni partage : téléchargement .json comme avant, sans fenêtre |
| 55 | Alerte de perte de données | tablette neuve sans consultation, sauvegardée puis rouverte : pas d'alerte (fausse alerte constatée sur la tablette du dispensaire) ; compteur de consultations tenu à jour ; base effacée après 2 consultations : alerte « Les données semblent avoir disparu » avec « 2 consultation(s) » |

Les scénarios 01 à 09 tournent dans un navigateur simulé ; 10 à 50 dans un vrai navigateur (Chromium).
Les scénarios 18 à 35 et 37 à 45 vérifient les corrections de l'audit de novembre 2026 ; ceux du passage de relais partagent les outils de `scenarios/_relais.js`.

Le scénario 36 joue une mission entière. Pour le lancer seul : `node lancer-tout.js 36` (une minute environ). Il tient sa propre comptabilité du stock et s'arrête en échec au moindre écart.

## Contrôle visuel (facultatif, pour les retouches d'apparence)

Il compare l'apparence de 24 écrans, en hauteur et en largeur, avant et après une modification.
Il demande en plus Python et la bibliothèque Pillow (`pip install pillow`).

```
node visuel/captures.js avant        ← AVANT la modification
node visuel/captures.js apres        ← APRÈS la modification
python visuel/compare.py avant apres
```

Le résultat est « IDENTIQUE », ou la liste des écrans qui ont changé et la zone concernée.

## Si un test échoue

1. Lire la raison affichée : elle indique la phrase attendue qui n'a pas été trouvée.
2. Si la modification de l'application **ne devait pas** changer ce comportement : c'est une régression à corriger.
3. Si le changement **est voulu** (un libellé renommé, un calcul modifié volontairement) : mettre à jour la phrase
   attendue dans `lancer-tout.js` (tableau `ATTENDUS` en tête de fichier), puis relancer.

## Version d'entraînement (dossier demo/)

`demo/index.html`, `demo/sw.js`, `demo/manifest.webmanifest` et `demo/lib/` sont **générés** à partir de l'application : ne pas les modifier à la main.
La démo est publiée **à part**, sur https://pakbeng-entrainement.github.io/ (dépôt `pakbeng-entrainement/pakbeng-entrainement.github.io`) : le site de l'application ne publie pas `demo/` (`_config.yml`).
Après chaque modification de `index.html` ou `sw.js`, depuis la racine du dépôt : `node outils/generer-demo.js`, puis `node lancer-tout.js 46 47` dans `tests/`, puis `node outils/publier-demo.js` (recopie `demo/` dans une copie locale du dépôt de la démo, à côté de celui-ci) et commit + push dans ce dépôt-là.
Si le script s'arrête sur « Repère trouvé 0 fois », une retouche de la démo ne trouve plus sa place dans `index.html` : adapter `outils/generer-demo.js`.
