# DarkPit — codex-2-v2

Jeu web statique en JavaScript, HTML et CSS. Le jeu est servi directement depuis
`docs/`, sans compilation. Les dépendances npm servent uniquement aux contrôles
et aux tests ; elles ne sont pas publiées avec le jeu.

## Version actuelle : 0.111.2.1-dev — 2 janvier 2027

Le numéro de version est défini par `GAME_VERSION` dans `docs/js/debug/admin.js`.
Le même module admin injecte le libellé dans le DOM en mode normal et admin,
en remplaçant l'ancien texte du HTML ou en créant le libellé s'il manque.
Il suffit de publier le JavaScript actualisé pour changer la version affichée :
aucune modification d'`index.html` n'est nécessaire. Le vérificateur du projet
contrôle la cohérence avec les métadonnées npm et cette note de version.

### Compteur de renforts — 0.111.2.1-dev — 2 janvier 2027

Le cor de combat affiche le nombre de renforts prêts à partir sur le nombre
de places débloquées par les Corps de guerre. Le compteur diminue dès qu’un
appel est accepté et reste visible quand le panneau est fermé.

### Réglages des lucioles Alpha — 0.111.2-dev — 2 janvier 2027

Dans `index-21.html`, chaque espèce reçoit cinq lucioles de la couleur de son
aura, avec une taille de 25 %, une vitesse de 90 % et une distance de 57 %.
Au premier chargement, ce réglage remplace aussi les effets enregistrés
en préservant les couleurs, l’intensité et l’apparence de chaque Alpha.
Les modifications suivantes restent propres à chaque espèce, en jeu et
dans les exports. Une vitesse nulle conserve le scintillement. Le zoom
automatique concerne uniquement l’aperçu.

### Cases disponibles pour les renforts — 0.111.1.1-dev — 2 janvier 2027

Dès que vous glissez un renfort, les cases de son camp où il peut être déposé
s’allument en vert. Un contour doré indique toutes les cases qu’il occuperait
à l’endroit visé. Ces repères disparaissent au dépôt ou à l’annulation du geste.

### Placement des renforts — 0.111.1-dev — 2 janvier 2027

Un renfort du camp A peut arriver uniquement dans le camp A, et un renfort
du camp B uniquement dans le camp B. Toutes les cases occupées par une grande
entité doivent appartenir à son camp. Les cases neutres sont exclues.

### Renforts et reliques — 0.111.0-dev — 2 janvier 2027

Chaque Corps de guerre ouvre une place de renfort dans Formation. En combat,
ouvrez le cor en haut à gauche et glissez un renfort sur une case libre.
Le cor réserve son emplacement pendant deux durées de tour. Le renfort entre
alors par le côté de son camp et dépense un mouvement. L’onglet Reliques
de l’inventaire conserve chaque Corps de guerre et chaque Emplacement de
sacoche obtenu. Le cor utilise le pictogramme `picto-war-horn.svg`.

### Vol des lucioles Alpha — 0.110.1.1-dev — 2 janvier 2027

Dans l’atelier Alpha et en jeu, chaque luciole suit sa propre trajectoire
avec un léger retard. Le halo s’ajoute à la lumière du cœur et la traînée
reprend les positions des 180 dernières millisecondes. L’intensité de
départ de 42 % restitue le rendu de LuciolesShiny.

### Lucioles et import des apparences Alpha — 0.110.1-dev — 2 janvier 2027

Dans `index-21.html`, chaque espèce retrouve son brouillon, ses réglages
enregistrés ou les valeurs par défaut. Importer lit les fichiers
`apparences-alpha.json` et indique les espèces concernées avant confirmation.
Les lucioles tournent autour des Alpha avec un halo et une courte traînée.
Leur nombre et leur palette se règlent dans l’atelier et s’appliquent en jeu.

### Visibilité de la fumée — 0.110.0.2-dev — 2 janvier 2027

Avec les quatre volutes de départ, la fumée reste visible de chaque côté de
l’Alpha pendant toute l’animation. Les réglages de couleur, de quantité et
d’intensité sont conservés dans l’atelier comme en combat.

### Fumée des Alpha — 0.110.0.1-dev — 2 janvier 2027

L’atelier `index-21.html` permet de teinter une fumée et de régler son intensité
et ses volutes. En jeu comme dans l’aperçu, chaque Alpha utilise au maximum huit
volutes animées en CSS à partir du même masque `alpha-smoke.svg`. La sélection
d’une autre espèce conserve les réglages en cours. Les boutons Charger et
Enregistrer s’appliquent à l’espèce affichée.

### Paliers Broken et Mutations — 0.110.0-dev — 1er janvier 2027

Neuf paliers Broken occupent deux étapes consécutives, à longueur de cycle inchangée.
Sanguinaire, Croisé et Mange-Mage les rencontrent aux étapes 14 et 15 (rang II),
Titan, Spectre et Oracle aux étapes 22 et 23 (rang II), Golgoth, Shinobi et
Archimaître aux étapes 24 et 25 (rang III). Le premier point répare la monture.
La Force donne Attaque, l’Agilité Défense et l’Intelligence Utilitaire. Le point
suivant choisit l’Umbra et reste réservé à ce palier, même en changeant de voie.

Les 38 Mutations demandent un seul point. L’attribut dominant avant la dépense
fixe la famille. À égalité, l’attribut investi est prioritaire parmi les dominants,
puis viennent Force, Agilité et Intelligence. Dans les deux cas, le point qui
donne l’Umbra détermine aussi la couleur de l’essence liée au rang III.
Le Codex et l’atelier `index-20.html` partagent les animations de sertissage
et de transformation. Les commandes de niveau se verrouillent pendant l’effet.

### Rejouer un combat en admin — 0.109.1-dev — 1er janvier 2027

En mode admin, ouvrir un niveau conquis remet ses adversaires sur pied.
« Relancer le combat » permet de les affronter avec la formation actuelle.
Victoire ou défaite, « Quitter le niveau » ramène à la carte. La session
temporaire conserve la victoire initiale et laisse la campagne intacte.

### Entités sauvages et Alpha — 0.109.0-dev — 1er janvier 2027

Le catalogue définit les sources `spawn` (battle et shop), les poids stricts
de `biome` en combat et le niveau de rencontre préféré `p-lvl`. Le rang des
lieux reste indépendant du niveau individuel. Les combats aléatoires conservent
le budget en points des stages. Le tirage des espèces favorise les niveaux
proches. Les combats scénarisés et les événements gardent leurs propres choix.

Les individus sauvages ont des statistiques de naissance variables de ±20 %.
Les listes facultatives `p-archetype` et `p-attacks` guident la progression.
Le tirage compare les proportions natives de Force, Agilité et Intelligence
aux cycles (15 points de tolérance) et tient compte des Umbra d’attaque,
de défense et utilitaires. Les exceptions restent dans les listes autorisées.

Un individu sauvage sur mille en moyenne est Alpha. Il reçoit 50 % de bonus
sur ses caractéristiques intrinsèques et une chance sur deux de débloquer
une Umbra supplémentaire compatible. Les ressources indivisibles, le poids
et la Volonté qui détermine le niveau restent séparés de ces multiplicateurs.

Dans l’admin, « Sauvage » place un individu du niveau demandé et « Alpha »
force la variante. Le simulateur d’espèce mesure le Hidden Power et les
fréquences sur 1 à 1 000 individus hors combat. L’[atelier Alpha](docs/index-21.html)
compare les apparences, mémorise les réglages par espèce dans le navigateur
pour les prochaines apparitions et permet de les exporter en JSON.

### Paliers des archétypes — 0.108.7-dev — 1er janvier 2027

L’Oracle retrouve Utilitaire II au palier 5, le Titan et le Shinobi
retrouvent Utilitaire I aux paliers 21 et 24 respectivement. L’Archimaître
termine sur Défense III au palier 60. Le cycle du Paladin se termine
dès sa Défense III au palier 25, sans étape vide supplémentaire.

### Accès aux niveaux en mode admin — 0.108.6-dev — 31 décembre 2026

En mode admin, un clic ouvre directement tout niveau de la campagne,
même hors de portée ou déjà conquis. « Révéler la carte » et « Générer
la carte entière » donnent accès aux niveaux encore cachés. Sur mobile,
le premier appui affiche la fiche et le second ouvre le niveau.
La carte d’essai reste réservée à la prévisualisation.

### Mémoire de la carte — 0.108.5-dev — 31 décembre 2026

La carte conserve les tuiles déjà dessinées pendant la session, y compris
après un combat. Les secteurs hors champ passent en PNG. La surface et
les grottes ont chacune leurs propres images. La progression continue de
déterminer les chemins visibles et le brouillard. Une fois la page rechargée,
le cache de 24 secteurs du navigateur prend le relais.

### Regard vide chez le Scribe — 0.108.4-dev — 31 décembre 2026

Le Scribe vend les 18 attaques du jeu. Le parchemin de **Regard vide**
coûte 100 XP. L’attaque vaut les 100 points de Hidden Power du socle
et compte dans le bonus de diversité. Elle conserve son rôle en combat,
sans dégâts, soins ni gain de maîtrise.

### Première carte — 0.108.3-dev — 31 décembre 2026

Sur une partie neuve, le jeu prépare le relief en arrière-plan pendant
le choix du personnage. Le premier cadrage réserve déjà la place du menu.
Le jeu charge les textures et trace les rivages en parallèle, puis affiche
les secteurs du camp ensemble. Valider le personnage conserve la carte
en cours de préparation. Une sauvegarde reprend sa propre campagne.

### Carte de campagne — 0.108.2-dev — 31 décembre 2026

Le jeu assemble les sols et les décors des secteurs visibles en deux plans
autour des chemins. Il réutilise ces images au retour d’un combat et peut
en conserver jusqu’à 24 paires dans le navigateur pour les rechargements.
Les cases, les passages et les deux brouillards suivent la progression du
joueur indépendamment de ce cache. La vue complète de l’administrateur et
les navigateurs sans prise en charge du traitement en arrière-plan gardent
le dessin classique.

Sur écran tactile, le premier appui après un glissement ouvre la fiche du
lieu même lorsque le navigateur omet le clic. Un second appui lance le combat.

### La boutique du Scribe — 0.108.1-dev — 30 décembre 2026

Le bouton **Attaques** ouvre la boutique du Scribe. Ses parchemins portent
un sceau turquoise, sur un fond bleu nuit aux bordures argentées. Le Scribe
vend les 17 attaques dans sa propre fenêtre. Glissez un exemplaire acheté
sur un allié depuis cette fenêtre ou l’inventaire. L’Encenseur conserve
ses deux onglets consacrés aux essences.

### Parchemins d’attaque — 0.108.0-dev — 30 décembre 2026

L’onglet Parchemins d’attaque de l’Encenseur propose 17 attaques à acheter
en XP. Glissez un parchemin acheté depuis la boutique ou l’inventaire sur
un allié vivant hors combat. Il apprend l’attaque et consomme un exemplaire.
Une cible invalide ou une attaque déjà connue laisse le parchemin intact.

Le Hidden Power du parchemin correspond à celui de l’attaque sans porteur.
Une fois apprise, l’attaque entre dans le calcul de l’entité avec ses autres
attaques. L’équipement de test i30 a été retiré du catalogue et du butin.

### Indication de combat au toucher — 0.107.19.1-dev — 30 décembre 2026

Sur mobile, la fiche du niveau indique « Appuyer à nouveau pour combattre »
quand le second appui lance un combat. Les retours vers un lieu conquis
gardent leur fiche sans cette indication.

### Coût des combats après une fuite — 0.107.19-dev — 30 décembre 2026

Chaque combat dans un niveau non conquis coûte un jour au retour sur
la carte. Après une fuite, chaque nouvelle tentative coûte aussi un jour,
y compris celle de la victoire. Les trajets, les sorties sans combat et
les visites de niveaux déjà conquis restent gratuits.

### Sélection tactile des niveaux — 0.107.17-dev — 30 décembre 2026

Sur la carte, un premier appui affiche les informations du niveau et le
chemin direct. Un second appui sur le même niveau confirme l’entrée.
Choisir un autre niveau remplace l’aperçu. Toucher le fond ou faire glisser
la carte l’annule. À la souris, le survol et le clic direct sont conservés.

### Champignon et plante médicinale — 0.107.16-dev — 30 décembre 2026

En combat, le Petit champignon chelou inflige 1 dégât de Poison par seconde
pendant 10 secondes avant résistances. Une nouvelle dose renouvelle la durée.
La Petite plante médicinale dissipe tous les poisons de la cible, y compris
celui du Jarret foireux. Elle reste dans la sacoche si la cible est saine.
Le Hidden Power valorise le champignon à 60 et la plante à 50.

### Repos et brouillard — 0.107.14-dev — 30 décembre 2026

Le premier combat dans un niveau coûte un jour, même en cas de fuite.
Les trajets, les visites sans combat et les nouvelles tentatives sont
gratuits. Aucun de ces retours ne déclenche de récupération quotidienne.

Au changement de jour, les alliés déployés, y compris ceux qui ont fui,
récupèrent leurs PV au rythme normal. Les autres alliés vivants récupèrent
cinq fois leur régénération journalière, sans dépasser leurs PV maximum.

Dans le brouillard, les alliés conservent leurs ressources sans récupérer
de PV, d’armure solaire, de vies supplémentaires ou éternelles ni de charges
de déplacement au changement de jour. Les ennemis récupèrent normalement.
Une victoire dès la première exploration permet de récupérer le jour même.

### Chemins dorés dans le brouillard — 0.107.13.1-dev — 30 décembre 2026

Le chemin doré reste visible sur toute la longueur des routes directement
praticables, même dans le brouillard et à la frontière d’un biome inconnu.
Devant une grotte, le tracé s’arrête au seuil puis reprend de l’autre côté
une fois le passage franchi.

### Bonus en pourcentage dans le Hidden Power — 0.107.13-dev — 30 décembre 2026

En inventaire, le barème applique le pourcentage à une référence fixe par
statistique. La prime de potentiel de 10 % porte sur le prix des points gagnés.
Le déblocage, le socle de l’équipement et les malus restent hors prime.
Les effets temporaires gardent le prorata sur 60 secondes.

Sur le porteur, le détail de chaque équipement indique les points réellement
obtenus après cumul, arrondi et plafonnement. Les attaques et la survie tiennent
compte de ces gains. L’export de partie conserve aussi la valeur en inventaire.
Les bonus relatifs d’armure et de vies tiennent compte de la capacité du porteur.

### Frontières des biomes — 0.107.12-dev — 30 décembre 2026

Chaque route directe vers un biome inconnu laisse voir le repère du premier
niveau, même sans lumière. Le joueur peut cliquer sur le repère ou sur la
gravure pour y entrer. Le reste du biome demeure dans le brouillard.

### Paliers des altérations et entraves — 0.107.10-dev — 30 décembre 2026

Effroi devient une altération d’état. La résistance aux altérations réduit sa
durée et la résistance aux entraves ne peut plus annuler la fuite.

Dans le Hidden Power, Effroi, Confusion et Folie passent au palier 1 (50 points).
Leur tarif par seconde est divisé par deux pour préserver la valeur des effets
courts. Stun, Gigantisme et Lourdeur passent au palier 2 (100 points).
Corruption prismatique passe au palier 3 (200 points).

### Diversité dans le Hidden Power — 0.107.9-dev — 30 décembre 2026

Chaque attaque distincte après la première ajoute 3 % à la somme des attaques
du porteur. Les doublons et les attaques sans impact ne donnent aucune prime.
Pour les objets, chaque statistique positive distincte après la première ajoute
3 % au prix des bonus, déblocages compris. Le socle de 150 des équipements
et les malus restent inchangés. Un bonus temporaire vaut la moitié du prix
à 30 secondes et le prix complet à 60 secondes.

Le barème tient compte de la fréquence des actions imposées par Insolence et
Confusion, du type de changement imposé par Insolence et des chances de réveil
du Sommeil. Une statistique de ratio inconnue signale désormais un calcul
incomplet pour l’attaque, son porteur et son armée.

### Infobulles des niveaux — 0.107.8.1-dev — 30 décembre 2026

Sur la carte, le survol d’un niveau en mode joueur affiche le nom du biome,
l’état d’exploration et la difficulté du combat. Le mode admin conserve les
détails techniques et les récompenses.

### Effets des consommables — 0.107.8-dev — 30 décembre 2026

Avant le combat, survolez une case occupée de la sacoche ou touchez-la
sur mobile pour lire les effets du consommable. La fiche apparaît au-dessus
de la sacoche et laisse les autres objets visibles. Le glisser-déposer reste
verrouillé jusqu’au lancement du combat.

### Préparation du combat — 0.107.7-dev — 30 décembre 2026

Pendant le placement, un clic sur un allié ouvre ses attaques. Vous pouvez
les activer, les désactiver et régler leurs priorités avant de lancer le combat.
La couronne du commandant apparaît à gauche de sa barre sur le plateau et
près de son portrait dans la fenêtre des attaques.

La sacoche affiche les objets équipés à 50 % d’opacité. Si vous essayez
d’en faire glisser un, un message rappelle que les consommables sont
utilisables dès le lancement du combat.

### Repères de carte — 0.107.6.1-dev — 30 décembre 2026

Un halo doré entoure les routes directement praticables. Survoler une
destination ou la cibler au clavier précise le trajet en pointillés fléchés.
Le jour et l’XP se lisent en haut de la carte, avec les paramètres du joueur
en haut à gauche. La commande admin reste dans le bandeau inférieur.

### Fuite en combat — 0.107.6-dev — 30 décembre 2026

Les réglages ne proposent plus « Retour à la carte ». Face aux ennemis,
il faut donner l’ordre de fuite et courir le risque d’échouer. Le bouton
de secours apparaît uniquement si le chargement du niveau échoue.

### Chemins sur la carte — 0.107.5-dev — 30 décembre 2026

Survoler une destination directement accessible ou la sélectionner au clavier
fait apparaître des pointillés et des flèches dans le sens de la marche.
Une lueur jaune et une flèche indiquent la position de l’armée.
Dans le brouillard, seule la gravure des lieux inconnus reste visible.
On peut la toucher ou cliquer dessus si le chemin est praticable.

### Pictogrammes des sorts sur soi — 0.107.4.1-dev — 30 décembre 2026

Dans les modificateurs des sorts sur soi au corps à corps, le double chevron
signale Portée immédiate. Le visage soufflant indique le malus de récupération,
désormais nommé Contrecoup thaumaturgique dans la fiche et les infobulles.
La récupération reste augmentée de 20 % après les réductions.

### Sorts sur soi — 0.107.4-dev — 30 décembre 2026

Au corps à corps, un sort sur soi prend effet dès la fin de la préparation.
La fiche affiche le bonus Portée immédiate et le malus Essoufflement dans
Modificateurs. Ce malus augmente de 20 % la récupération après les réductions.
À distance, le projectile monte puis redescend pendant le temps d’exécution.
La magie et le physique suivent la même parabole, avec un sommet à mi-parcours.
Si le lanceur se déplace, la magie le rejoint et le projectile physique
retombe sur la case de départ sans toucher son nouvel occupant.

### Traînées de secours et cadavres — 0.107.3-dev — 30 décembre 2026

Si l’image d’un projectile manque au lancement, le tir garde son ancienne
traînée jusqu’à l’impact. Les huit natures retrouvent leur couleur, avec un
sillage lumineux pour les sorts et un ruban à trois filaments pour les tirs
physiques. Venin conserve sa pointe verte dans ce mode. Les tirs suivants
réutilisent les images animées dès qu’elles sont prêtes.

Les cadavres utilisent immédiatement l’image préchargée du niveau. Un coup
fatal avec un objet de la sacoche, comme la Sphère noire, et le nettoyage
des auras ne peuvent plus effacer le cadavre lorsque son image tarde à charger.

### Textures de la carte — 0.107.2.1-dev — 30 décembre 2026

Le jeu et `index-17.html` chargent sept textures en JPG et 28 planches PNG
optimisées. Les 35 fichiers passent de 130,4 à 29,5 Mo à dimensions identiques.
Les décors et les lieux conservent leurs fonds transparents.

### Fichiers de la carte — 0.107.2-dev — 30 décembre 2026

Le jeu et le laboratoire partagent les images dans `docs/media/worldmap/`
et la feuille de style `docs/css/map.css`. Les sols communs avec les combats
restent dans `docs/media/decors/`.

### Retour de niveau — 0.107.1-dev — 30 décembre 2026

La carte garde la dernière vue locale en mémoire pendant le combat, dans
la limite de 24 millions de pixels de canevas. Au retour, le cadrage suit
la case d'arrivée et les nouveaux secteurs restent sous le brouillard
jusqu'à ce que le sol, la mer et les décors soient prêts ensemble.
Une brume de transition couvre le chargement si la vue ne peut être réutilisée.

### Exploration de la carte — 0.107.0-dev — 30 décembre 2026

- Le tracé de la campagne reste fixé dès le départ. La carte charge les décors et
  textures par secteurs selon l'exploration et le cadrage, avec une marge de déplacement.
- Le mode admin permet de générer la carte entière, de retirer le brouillard au zoom
  courant, d'afficher les secteurs chargés et d'essayer d'autres générations.
  Le retour à la partie rétablit la carte et son cadrage sans avancer le jour.

### Carte de campagne — 0.106.0-dev — 30 décembre 2026

La carte générée relie les lieux aux combats de la partie. Les losanges
indiquent les combats, les balises et les rencontres inconnues. Le biome
courant apparaît en haut à gauche. Les grottes comprennent au moins trois
salles et leurs seuils sont gratuits. Des biomes peuvent atteindre dix
cases. Le retour par des lieux conquis coûte un jour par liaison.
La victoire au Trône termine la campagne, même s’il reste des branches à explorer.

Le moteur de la carte se trouve dans `docs/js/worldmap/`.
Les réglages se trouvent dans `mapSettings.js` et les lieux dans
`locationNest.js`. Le laboratoire `index-17.html` utilise le même rendu
avec ses commandes de simulation, sans écrire dans la partie.

### Zones de saisie des créatures — 0.105.65-dev — 28 décembre 2026

Sur le plateau, la saisie suit les contours précalculés des créatures. Les
espaces entre leurs membres peuvent laisser passer le pointeur vers une autre
créature. Le dessin et ses effets restent entiers.

Déposer le PNG transparent dans `docs/media/entites/<classe>/sprite.png` puis
lancer `npm run hitboxes`. Le serveur de développement (`npm start`) effectue
également cette mise à jour lors du chargement de la feuille des hitbox.
Seuls les PNG nouveaux ou modifiés et les changements de réglage nécessitent
un nouveau calcul. Le décodage utilise Chrome ou Chromium via Playwright.
`npm run verify` signale un CSS périmé sans le réécrire.

Dans [l’atelier de hitbox](docs/index-18.html), le mode automatique choisit
une simplification moyenne de 3 px à la résolution du PNG. Ajuster les
curseurs puis enregistrer en mode personnalisé
pour réutiliser ces paramètres sur les prochains PNG de la créature. Le mode
manuel fige le tracé affiché. Le bouton « Manuelle » permet aussi de retrouver
les anciens contours. Sur le serveur local, « Enregistrer » actualise les
réglages et le CSS. Sur un hébergement statique, exporter le JSON dans
`docs/js/debug/hitboxSettings.json`, puis lancer `npm run hitboxes`.

### Chargement des créatures à 85 % — 0.105.64-dev — 28 décembre 2026

Quand le sprite d’une créature manque à 85 %, le jeu retente son chargement
avant de placer les armées. Si l’image reste indisponible, le portrait de
la créature peut la remplacer pour ce niveau sans modifier sa sauvegarde.
Si le dessin reste impossible, le jeu indique le nom de la créature et
laisse « Retour à la carte » et les paramètres accessibles.

### Paramètres et retour à la carte — 0.105.63-dev — 28 décembre 2026

La roue des paramètres reste accessible pendant le chargement, à 100 % et
après l’entrée dans le niveau. Si le chargement échoue, « Retour à la carte »
apparaît directement à l’écran. En cas de blocage sans message d’erreur,
le même bouton est disponible dans les paramètres du niveau avec confirmation.
Le retour de secours recharge la carte sans valider le niveau ni avancer le jour.
Les actions non sauvegardées peuvent être perdues.

### Le Domingo lacté devient un Lord — 0.105.62-dev — 28 décembre 2026

Le Domingo lacté rejoint les Lords. Il quitte la sélection des sbires et la
boutique normale. Il conserve ses 45 PV au niveau 1, son auto-attaque et Venin.

### Portrait animé de Fireling — 0.105.61.1-dev — 28 décembre 2026

Dans le Codex, Fireling retrouve les détails de ses 342 dessins d’origine.
Une pose intermédiaire entre deux dessins porte la cadence à 60 images par
seconde sans allonger le repos, la course ou le salut. La fiche charge la
planche du repos et les données de mouvement à l’ouverture. Elle ne charge
ensuite que les planches du geste choisi et les libère au retour au repos.

### Hidden Power des équipements — 0.105.61-dev — 28 décembre 2026

En inventaire, le Power de chaque équipement du catalogue correspond au gain
moyen mesuré sur 24 porteurs de niveau 1. Le détail distingue le tarif de base
et l’effet moyen sur les attaques, la rotation, la survie et les adversaires.
Une fois l’objet équipé, le calcul utilise les caractéristiques du porteur et
les réserves nominales de l’objet. La moyenne ne s’ajoute pas au score du porteur.
Les consommables et les règles de combat restent inchangés.

Les moyennes sont précalculées avec `node scripts/build-equipment-power.mjs`
et contrôlées par `npm run verify`. Une combinaison absente de la table garde
son tarif de base en inventaire jusqu’à son intégration au catalogue.

### Versa-Soufflé dans le Codex — 0.105.60.4-dev — 28 décembre 2026

Le portrait du Versa-Soufflé utilise les 18 poses PNG en 1 344 × 640 et les
autres dessins de la démo en 672 × 320. La cage thoracique et la tête
s’animent à 60 images par seconde pendant la respiration, les pattes au sol.
Le regard et la course gardent leur cadence de 30 images par seconde.
Les traits de vitesse accompagnent uniquement le sprint. Les deux planches
du geste sont chargées à son approche et libérées au retour au repos.

### Proportions des sprites en combat — 0.105.60.3-dev — 28 décembre 2026

En combat, les sprites des entités vivantes conservent les proportions de leur
PNG quand seule la hauteur est définie. La zone cliquable suit la largeur de
l’image. Les largeurs explicites et les dimensions des cadavres sont conservées.

### Illustrations du Codex — 0.105.60.2-dev — 28 décembre 2026

Les onglets Histoire et Combat affichent en priorité `lore-<classe>.jpg`.
Si l’image manque, le Codex essaie le champ `ambiance` de la fiche de lore,
puis `lore-unknown.jpg` en dernier recours. La Pleureuse dispose désormais
de son illustration.

### Dégâts périodiques et adversaires du Hidden Power — 0.105.60-dev — 28 décembre 2026

Le poison et la brûlure conservent les fractions de dégâts après les défenses.
Chaque source garde son propre reste lors des ticks suivants et à la reprise
du combat. Les PV restent entiers.

Le Hidden Power ajuste à 30 % la part des dégâts et de la survie face à un
panel fixe de 24 profils et 18 rotations offensives de niveau 1. Les statistiques
issues des Umbras compatibles interviennent à travers leurs effets sur les coups,
l’esquive, les résistances et la pénétration. Le vol de vie suit les dégâts infligés.
Les soins indépendants, les primes d’invocation et le prix des attaques sont conservés.
Le détail du Power et les exports distinguent les corrections offensive et défensive.
Le calcul reste suspendu pendant les combats.

### Dégâts et soins dans le Hidden Power — 0.105.59-dev — 27 décembre 2026

Le Power de l’entité conserve 70 % du tarif des dégâts et des soins. Les 30 %
restants dépendent des PV gagnés ou retirés par seconde en rotation automatique.
Les attaques partagent le temps du lanceur. Le calcul tient compte des statistiques
générées par les Umbras compatibles, des critiques, des effets périodiques, du vol
de vie et des surcharges. La prime de résurrection reste indépendante des PV rendus.

L’estimation suppose des cibles disponibles sans défense, des soins entièrement
utiles et des Jarrets ramassés par des alliés. Le poison des Jarrets foireux
réduit le rendement. Le détail du Power et les exports indiquent la correction.
Les prix individuels des attaques et les règles de combat restent inchangés.

### Interactions défensives du Hidden Power — 0.105.58-dev — 27 décembre 2026

La part défensive du Power conserve 70 % du tarif des statistiques et attribue
30 % à la survie moyenne contre les dégâts physiques, magiques et perçants.
Les PV, l’armure, les résistances, l’esquive et les Vies fanées sont évalués
ensemble. Le coefficient de conversion est fixé sur les 24 profils de niveau 1.
Le détail du Power et les exports indiquent la correction. Les blessures et les
bonus temporaires ne modifient pas cette estimation. Les dégâts en combat et
les tarifs des attaques et des objets restent inchangés.

### Diarrheux immortel et Profanateur Engoul’Mort — 0.105.57-dev — 27 décembre 2026

Le Diarrheux immortel rejoint le catalogue avec 28 PV et une Vie fanée.
Au niveau 1, il se relève une fois avec 14 PV et son auto-attaque inflige
12 dégâts bruts. Son Hidden Power sans équipement est de 1 712.

Le Profanateur commence avec 45 PV et 25 % de résistance magique. Avec
12 en Intelligence, il invoque une Aberration profanée de niveau 5 sur
un cadavre ennemi. Son Hidden Power au niveau 1 passe de 8 110 à 4 475.

### Escargot coulissant — 0.105.56-dev — 27 décembre 2026

Au niveau 1, l’Escargot coulissant commence avec 15 PV et 24 points
d’armure. Il garde Venin et Carapace, 12 en Intelligence et 18 de puissance
magique. Son tour se charge en 3 s et il peut se déplacer une fois par jour.
Son Hidden Power sans équipement passe de 7 840 à 3 208.

### Défilement de « Vos Entités » — 0.105.55-dev — 27 décembre 2026

La liste garde sa position quand on ouvre, compare ou ferme des fiches du
Codex. Si on a défilé jusqu’en bas, les dernières entités restent visibles.
Fermer la liste elle-même la fait repartir en haut à sa prochaine ouverture.

### Frappe fracassante — 0.105.54-dev — 27 décembre 2026

Frappe fracassante étourdit et immobilise la cible en même temps pendant
2 s + 0,05 s par point de Force. Avec 12 de Force, le Goinfre-Vase bloque
la cible pendant 2,6 s au lieu de 8 s et conserve ses 13 dégâts physiques bruts.

### Équilibrage du Foudre-fange — 0.105.53-dev — 27 décembre 2026

Au niveau 1, le Foudre-fange passe à 22 de puissance perçante, 12 en
agilité et 27 PV. Après 16 s de visée, Dead-shot inflige 53 dégâts bruts,
soit 39 après le malus de distance et avant les résistances.

### Foudre-fange — 0.105.52-dev — 27 décembre 2026

Au niveau 1, le Foudre-fange vise pendant 16 s avec Dead-shot, son unique
attaque. Sa flèche atteint la case visée 0,5 s plus tard et inflige
68 dégâts transperçants bruts, soit 50 après le malus de distance et
avant les résistances. Cet archer a 40 PV, 8 en agilité, 3 en esquive
et 3 en résistance physique comme en résistance magique. Il commence
avec 1 mouvement sur 3 et retrouve 2 charges au début de chaque journée.

### Carapace et Frappe fracassante — 0.105.51-dev — 27 décembre 2026

L’Escargot coulissant gagne de l’armure avec Carapace. Le double chevron
« Soi-même » signale les attaques réservées au lanceur. Leur contribution
au Hidden Power baisse de 5 % avant arrondi.

Le Goinfre-Vase passe à 23 de résistance physique et apprend Frappe
fracassante, qui étourdit et immobilise. Le Jeune Salamandron commence
avec 20 de puissance physique et prépare sa Morsure goulue en 2,5 s
avec un ratio de 0,40. La Torche Noire, le Souverain des Blattes et
l’Escargot coulissant perdent chacun 10 points de puissance magique.

### Épaule du Profanateur Engoul’Mort — 0.105.50.1-dev — 27 décembre 2026

Quand le Profanateur se retourne dans le Codex, l’épaule du bras libre
passe derrière la cage thoracique. Elle revient au premier plan quand il
reprend sa pose de repos.

### Goinfre-Vase — 0.105.50-dev — 27 décembre 2026

Au niveau 1, le Goinfre-Vase passe de 34 à 20 de puissance physique.
Son auto-attaque inflige 15 dégâts bruts au lieu de 22. Il conserve ses
134 PV et ses résistances. Son Hidden Power passe de 3 002 à 2 882.

### Retour après une fuite — 0.105.49-dev — 27 décembre 2026

Si votre armée a réussi à fuir un niveau encore inachevé, le combat démarre
automatiquement trois secondes après la disparition de l’écran de chargement
quand vous y revenez. Vous pouvez à nouveau fuir dès le début du combat,
sauf si l’ennemi vous surprend.

### Dix profils du bestiaire — 0.105.48-dev — 27 décembre 2026

Le Baliseur de soin, le Porc des Bas-Fonds, le Goinfre-Vase, Fireling et le
Domingo lacté rejoignent le catalogue au niveau 1. La Pleureuse transcandée
soigne les vivants et le Mystique éteint ressuscite les alliés tombés.
Le Lance-Jarret, le Souverain des Blattes et la Torche Noire ont de nouvelles
statistiques de départ. Fireling prépare Incinération en 5 s. La Torche Noire
conserve les 3 s habituelles et prépare sa Boulasse de feu en 6 s.

### Retournement du Profanateur Engoul’Mort — 0.105.47.3-dev — 27 décembre 2026

Dans le Codex, le Profanateur pivote à la taille pour regarder derrière lui.
Ses épaules, ses côtes et les appendices de son dos suivent le mouvement.
Ses pieds restent en appui et sa main garde le sceptre.

### Cadrage fixe du marchand — 0.105.47.2-dev — 27 décembre 2026

Dans la boutique, le marchand garde la même taille et la même position
à l’écran pendant toute la vente, même si les achats s’enchaînent.
Le lancer de pièce, le clin d’œil et le mouvement du sac restent visibles.

### Portraits animés du Codex — 0.105.47.1-dev — 27 décembre 2026

Au repos, le Versa-Soufflé respire entre deux regards en arrière et le
Profanateur Engoul’Mort tourne la tête par-dessus son épaule. Le tibia du
Lézard louzeux reste devant sa cuisse quand il rampe. Le trait vertical
entre la tête et le corps du Poisson macabe a disparu.

### Lézard louzeux et Sangogne vipérine — 0.105.47-dev — 27 décembre 2026

Au niveau 1, sans équipement, les deux sbires commencent avec 1 charge de
déplacement sur 3 et retrouvent cette charge au changement de jour.

Le Lézard louzeux possède 34 PV, 20 points de résistance physique et 15 de
résistance magique. Son auto-attaque inflige 15 dégâts physiques bruts.
Son Hidden Power atteint 2 326.

La Sangogne vipérine possède 48 PV, 10 de puissance physique et 20 de
puissance magique. Son auto-attaque inflige 10 dégâts physiques bruts.
Venin se recharge en 5 s et, si le projectile touche, le poison inflige
17 dégâts bruts sur 8,5 s. Son Hidden Power atteint 2 955.

### Versa-Soufflé — 0.105.46-dev — 27 décembre 2026

Le Versa-Soufflé rejoint le bestiaire jouable. Au niveau 1, ce fantassin léger
possède 15 PV, 4 en Force, 5 en Agilité, 2 points d’esquive, 3 de résistance
physique et 1 de résistance magique. Il commence avec 3 charges de déplacement
sur 4 et repasse à 2 sur 4 au changement de jour. Son tour se charge en 1,4 s.
Frappe vive inflige 4 dégâts perçants bruts. Sans équipement, son Hidden Power
atteint 1 931, dont 370 pour Frappe vive.

### Venin de la Mouche et Alpha Poulet — 0.105.45-dev — 27 décembre 2026

La Mouche asticoteuse conserve Piqûre et gagne Venin à distance. La recharge
de base de Venin est de 15 secondes pour elle et reste de 5 secondes pour
les autres porteurs. Au niveau 1, avec 1 en Intelligence et sans équipement,
la Mouche atteint 1 495 de Hidden Power, dont 480 pour Venin.

L’Alpha Poulet rejoint le bestiaire jouable avec 17 PV, 4 en Force, 4 en
Agilité et 2 charges de déplacement sur 3. Il possède 5 points de résistance
physique, 2 de résistance magique et 4 d’esquive. Au niveau 1, sans équipement,
Frappe vive inflige 4 dégâts perçants bruts et contribue pour 360 à son
Hidden Power de 1 764.

### Poisson macabe et Regard vide — 0.105.44-dev — 27 décembre 2026

Au niveau 1, le Poisson macabe possède 18 PV, 5 % de résistance physique
et 1 déplacement sur 1. Ce tank léger attend 5 secondes avant d’agir.
Avec Regard vide, il cible un ennemi, le regarde puis récupère. Ce regard
ne déclenche aucun impact, ne gagne aucune maîtrise et n’ajoute rien aux
293 points de Hidden Power du Poisson sans équipement.

### Cloporte commun — 0.105.43-dev — 26 décembre 2026

Le Cloporte commun rejoint le bestiaire jouable. Au niveau 1, ce tank léger
possède 8 PV, 3 points d’armure et 15 de résistance physique. Son auto-attaque
inflige 6 dégâts physiques bruts au corps à corps. Sans équipement, son
Hidden Power atteint 863, dont 365 pour son attaque.

### Jeune Salamandron — 0.105.42-dev — 26 décembre 2026

Au niveau 1, le Jeune Salamandron possède 23 PV, 24 de puissance physique,
12 de résistance physique et 6 de résistance magique. Il commence avec
2 charges de déplacement sur 3 et un poids léger de 30. Morsure goulue
remplace Piqûre. Elle inflige 7 dégâts hybrides bruts et lui rend 1 PV
par tranche de 5 PV retirés à la cible. Sans équipement, son Hidden Power
atteint 2 145, dont 660 pour Morsure goulue.

### Raccords des portraits du Codex — 0.105.41.1-dev — 26 décembre 2026

Des ombres suivent les articulations pour masquer huit fentes qui laissaient
apparaître le décor pendant les animations. Elles relient la tête du Cloporte
à sa carapace, la collerette de la Sangogne à son cou et sa queue à sa hanche.
Elles couvrent aussi la hanche du Domingo lacté, la cuisse du Diarrheux immortel,
la crête de l’Alpha Poulet, l’épaule du Lance-Jarret et la base de la coquille
de l’Escargot coulissant. Les images d’origine restent intactes.

### Roulade du Cloporte commun — 0.105.41-dev — 26 décembre 2026

Dans le Codex, le Cloporte commun peut désormais rire ou faire une roulade.
Il replie d’abord les pattes avant, bascule et fait trois tours sur place.
Un peu sonné, il secoue la tête avant de reprendre sa marche. La roulade
dure 9,2 secondes à 60 images/s. La marche et le rire gardent leur cadence
de 25 images/s. Les trois animations utilisent la même planche.

### Mouche asticoteuse — 0.105.40-dev — 26 décembre 2026

La Mouche asticoteuse devient un fantassin léger de poids 30. Au niveau 1,
sans équipement, elle possède 10 PV, 4 en Agilité et 1 en Intelligence.
Son tour se charge en 2 secondes. Avec Piqûre, elle inflige 6 dégâts
perçants bruts au corps à corps. Son Hidden Power atteint 1 015, dont
375 pour Piqûre. Le profil admin reste inchangé.

### Poids de naissance et portage — 0.105.39-dev — 26 décembre 2026

Onze créatures ont un poids de naissance défini. À défaut, le jeu le déduit
des PV max et du portage initial. Chaque point d’Agilité apporte un point de
portage, chaque point de Force un demi-point et chaque point d’Intelligence
un tiers de point, en plus des deux points de base.

Après la naissance, l’évolution des PV max et du portage peut faire varier le
poids de 20 points dans chaque sens. Les blessures et le niveau seul ne le
modifient pas. Les effets directs s’appliquent ensuite, entre 0 et 100.
Les cinq catégories coûtent toujours 1, 1, 2, 3 et 4 charges par déplacement.
Le Hidden Power valorise les modificateurs directs et reste neutre pour le
poids de naissance.

Le Grouille-Doigt jouable passe à 7 PV, à un poids léger de 30 et à une
auto-attaque physique simple. Son profil admin conserve son attaque prismatique.

### Épaule du Baliseur de soin — 0.105.38.1-dev — 26 décembre 2026

Dans le Codex et le lecteur du Baliseur, une doublure noire masque les jours
entre le col, la manche gauche et la robe quand il tourne la tête ou lève le poing.

### Domingo lacté dans le Codex — 0.105.38-dev — 26 décembre 2026

Le Domingo lacté se couche et se vide de son lait. Les coulées suivent ses
flancs, puis la crème le recouvre et ondule pendant six secondes. Des filets
de lait s’étirent quand sa tête et ses pattes émergent.

Le repos et la charge utilisent le sprite articulé. Le Codex ne demande la vidéo
transparente `creme.webm` qu’à l’approche du bain. Si elle est indisponible,
la charge prend le relais. Le portrait ne charge plus l’ancienne planche
`animation.webp`, conservée dans le dépôt.

### Le Baliseur de soin dans le Codex — 0.105.37-dev — 26 décembre 2026

Le Baliseur surveille les alentours, serre les dents et se crispe en fermant
les yeux. Son nez continue de ballotter quand il tourne la tête. Une étincelle
verte s'échappe parfois de son bâton et lui donne deux petites décharges
avant de repartir. La caméra barrée rétablit le sprite et sa veille CSS.
Le [lecteur du Baliseur](docs/baliseur.html) permet aussi de voir les deux
séquences sans avoir l'entité dans son armée. Seule cette page charge le
décor `scene.webp`. Le Codex et le lecteur utilisent la même planche `animation.webp`.

### L’araignée du mannequin — 0.105.36-dev — 26 décembre 2026

Dans le Codex, une petite araignée se glisse parfois entre les dents du
Mannequin de frappe. Elle lui ouvre la bouche, regarde à gauche puis à droite
et se cache en refermant la mâchoire. Ce quatrième geste rejoint le rire,
le choc et la visite de l’oiseau.

### Ver basique — 0.105.35-dev — 26 décembre 2026

Le Ver basique utilise Éternuement au corps à corps. Au niveau 1, sans
équipement, il possède 5 PV et inflige 5 dégâts bruts par éternuement.
Son Hidden Power est de 640, dont 200 pour son attaque.

### Mannequin de frappe dans le Codex — 0.105.34-dev — 26 décembre 2026

Le mannequin oscille sur son socle fixe. Par moments, il rit, encaisse un
choc ou laisse un oiseau sortir de son casque. Sous le casque soulevé, on
aperçoit le fond noir et trois œufs dans un nid. L’oiseau revient, soulève
le casque du bec et se glisse à l’intérieur. La caméra barrée rétablit le
sprite d’origine.

### Potentiel des ratios d’attaque — 0.105.33-dev — 26 décembre 2026

Le barème Power v6 répartit 1 000 Power fictifs à parts égales entre les
statistiques utilisées par les ratios de l’attaque et de ses effets. Il mesure
le gain sur le profil du porteur ou sur la référence du catalogue, le ramène
à 100 Power et en ajoute 30 % au prix actuel avant l’arrondi au multiple de 5.

Le détail du Power et les exports indiquent ce bonus. Les statistiques du
porteur et les résultats des attaques en combat restent inchangés.

### Réveil du Mimic dans le Codex — 0.105.32-dev — 26 décembre 2026

Le coffre entrouvre ses mâchoires, se referme et se secoue. Cinq petits
yeux apparaissent dans le bois qui s’assombrit. La créature se déplie,
marche sur place puis attaque avant de rentrer dans le coffre.

La fiche affiche le coffre fermé entre deux réveils. Elle charge la vidéo
transparente de 26,4 secondes à l’approche du premier réveil et conserve
le coffre si la vidéo est indisponible. Le visuel de combat reste inchangé.

### Grouille-Doigt dans le Codex — 0.105.31-dev — 25 décembre 2026

Au sol, les anneaux de sa queue se contractent l’un après l’autre. Le
Grouille-Doigt plie ses phalanges, tapote deux fois et rampe de côté.
Par moments, il se redresse et reste en équilibre pendant 6,4 secondes
avant de se recoucher. Son ombre suit ses appuis.

La fiche anime une seule pose au sol à 25 images par seconde. Elle charge
la planche d’origine juste avant le redressement et la libère au retour au sol.

### Souverain des Blattes dans le Codex — 0.105.30-dev — 25 décembre 2026

Au repos, le Souverain frémit des antennes et des mandibules. Il piétine
sur place, écarte ses mandibules et les fait claquer avant de se cabrer
et de déployer ses ailes sous les élytres. Les deux mandibules du sprite
d’origine pivotent sans changer de forme ni de taille. Le bouton caméra
rétablit le portrait classique et son animation CSS.

### Lézard louzeux dans le Codex — 0.105.29-dev — 25 décembre 2026

Le Lézard peut maintenant se dresser sur ses pattes, prendre appui sur la
base épaisse de sa queue et guetter derrière lui avant de redescendre.
Le Codex tire au sort ce guet ou le geste d’origine. Le portrait réutilise
sa planche WebP et charge les 420 poses précalculées de la queue dans
`media/entites/lezard-louzeux/queue.bin` à l’ouverture de la fiche animée.

### Escargot coulissant dans le Codex — 0.105.28-dev — 24 décembre 2026

Le portrait prépare ses poses à la demande. Pendant l’ouverture de la fiche,
il réutilise les zones visibles des 50 déformations de la peau au repos.
Les yeux, la bulle et son éclatement conservent leur rythme sur les 200 poses
de l’animation. La texture d’origine et la cadence de 25 images par seconde
restent inchangées.

### Ver basique dans le Codex — 0.105.27-dev — 24 décembre 2026

L’ombre du Ver basique suit ses appuis sur le socle, disparaît sous terre
et revient à sa sortie. Le portrait conserve les 225 poses à 25 images par
seconde. La fiche charge 734 ko au repos au lieu de 1,38 Mo. Elle prépare
la seconde planche à l’approche du plongeon et libère son image décodée
après la remontée.

### Sprint du Versa-Soufflé — 0.105.26.1-dev — 24 décembre 2026

Dans le Codex, les traits de vitesse du Versa-Soufflé restent parallèles
entre eux et au sol pendant tout le sprint.

### Jeune Salamandron dans le Codex — 0.105.26-dev — 24 décembre 2026

Le portrait conserve ses 150 poses à 25 images par seconde, ses articulations,
la bulle et le jet d’eau d’origine. La fiche charge d’abord une planche de
413 ko au lieu de 1,27 Mo. Elle prépare les deux planches du geste à l’approche
de l’animation et libère leurs images décodées au retour au repos.

### Versa-Soufflé dans le Codex — 0.105.25-dev — 24 décembre 2026

Des traits de vitesse apparaissent derrière le Versa-Soufflé pendant les trois
secondes du sprint et s’effacent au freinage. Le portrait conserve les 270 images
de la planche d’origine à 30 images par seconde sur un canevas de 316 × 140 pixels.

### Fireling dans le Codex — 0.105.24-dev — 24 décembre 2026

Le portrait de Fireling conserve ses 342 poses à 30 images par seconde sur
un canevas de 252 × 168 pixels. Le repos et la rotation partagent la première
planche. Le Codex prépare la seconde à l’approche du salut et la libère à la
fin du geste. Si son chargement échoue, Fireling reprend son animation de repos.

### Goinfre-Vase dans le Codex — 0.105.23-dev — 24 décembre 2026

Le Goinfre-Vase garde une silhouette pleine entre les cuisses pendant le
grattage et le repas. Le Codex charge d’abord les 75 poses du grattage,
puis les 150 poses du repas à l’approche du geste. L’animation conserve
sa cadence de 25 images par seconde. Si le navigateur ne peut pas lire
la vidéo transparente, le grattage continue.

### Foudre-fange dans le Codex — 0.105.22-dev — 24 décembre 2026

Le portrait de Foudre-fange utilise sa planche d’origine dans un canevas
de 336 × 240 pixels. Les poses tenues restent affichées sans être redessinées.
Le repos, l’envol de l’oiseau et le tir gardent leur cadence d’origine.

### Mystique éteint dans le Codex — 0.105.21-dev — 24 décembre 2026

Le Mystique éteint lève la main, entre en lévitation et s’illumine avant
de revenir au repos. Le Codex charge d’abord les 51 poses du repos, puis
la vidéo transparente à l’approche du geste. Si la vidéo est indisponible
ou opaque, le repos continue. La caméra barrée rétablit le portrait classique.

### La vente du marchand — 0.105.20.1-dev — 24 décembre 2026

Après chaque achat ou recrutement confirmé, le marchand lance la pièce,
la rattrape, fait un clin d’œil et remonte son sac d’un coup d’épaule.
Le cadrage s’élargit pour montrer le sac, puis revient à sa position
initiale. Le geste dure 4,8 secondes. Un nouvel achat le relance immédiatement.
Le jonglage rejoint les gestes d’attente. La réduction des mouvements
conserve le marchand immobile.

### Hidden Power des attaques — 0.105.20-dev — 24 décembre 2026

Hors combat, le barème v5 évalue chaque attaque avec les statistiques permanentes
du porteur, équipement compris. Sans porteur, le catalogue utilise un profil fixe
avec 30 dans chaque puissance et résistance, 10 dans chaque attribut et 2 de charge.
Le déblocage vaut 100 points et chaque point de dégâts ou de soins par seconde en
vaut 50. À intégrité égale, la couleur de la nature ne change plus le tarif.

Résurrection ajoute 2,5 points par PV restitué. Profanation valorise le niveau
invoqué, la confiscation du cadavre et l’occupation de la case. Les fiches,
les totaux des armées et l’export de partie utilisent les mêmes scores.

### Prière et apparition de la Pleureuse dans le Codex — 0.105.19-dev — 24 décembre 2026

La Pleureuse prie et verse des larmes dès l’ouverture de sa fiche. Le vêtement
s’anime sur un maillage. Seule l’apparition avec l’étreinte utilise une vidéo
transparente, chargée à l’approche du geste. Si la vidéo est indisponible
ou si le navigateur ignore sa transparence, la prière continue. La caméra
barrée rétablit le portrait classique et libère la vidéo.

### Effets des attaques dans le Codex — 0.105.18-dev — 24 décembre 2026

Quand une entité possède plusieurs attaques, le panneau des effets reste visible
sur l’attaque sélectionnée après des changements rapides d’essences, y compris
lorsque la perte d’Hypercognition rend l’attaque inerte. La formule et le total
des dégâts affichés tiennent compte de la perte du bonus d’Hypercognition.

### Cadrage du marchand — 0.105.17.1-dev — 24 décembre 2026

Dans la boutique, le marchand apparaît plus grand, les pieds derrière le
bouton « Acheter ». Son image fixe reprend le même cadrage que l’animation.

### La toilette de la Mouche asticoteuse — 0.105.17-dev — 24 décembre 2026

Dans le Codex, la Mouche se frotte les pattes avant, décolle, bat des ailes,
cligne des yeux, renifle, remue une patte ou s’enrhume. Sa respiration se
poursuit entre les gestes. Un atlas de pièces articulées remplace les quatre
planches de poses.

### Le marchand de la boutique — 0.105.16-dev — 24 décembre 2026

Le marchand fait ses tours pendant la visite de la boutique. Chaque achat
validé, objet ou recrutement, déclenche son lancer de pièce et son jonglage.
La réduction des mouvements conserve une image fixe.

### Aides de la fiche d’attaque — 0.105.15.2-dev — 23 décembre 2026

Les aides Rôle, Cible, Portée et Nature reprennent les pictogrammes et les couleurs
du jeu. Elles présentent les avantages en vert avant les limites en rouge.
La trajectoire, les effets de nature et les valeurs indiquées tiennent compte
de l’attaque, des essences actives et des statistiques du lanceur.

### Répartition des dégâts dans le profil — 0.105.15.1-dev — 23 décembre 2026

Dans le profil du Codex, l’infobulle « Nature » indique la répartition des dégâts
des attaques mixtes. La fiche ne répète plus ces pourcentages sous les attributs.

### La Sangogne vipérine dans le Codex — 0.105.15-dev — 23 décembre 2026

La Sangogne respire et remue ses griffes au repos. Elle se met à l’affût,
crache son venin, mord ou déploie sa collerette selon le geste tiré au sort.
Le Codex articule son sprite existant à 30 images par seconde. La caméra
barrée rétablit le portrait classique.

### Attaques du profil — 0.105.14.1-dev — 23 décembre 2026

Dans le profil du Codex, les emplacements d’essence restent séparés du nom
et des détails de l’attaque jusqu’à la maîtrise 10. Quand le panneau est
étroit, le texte passe sous l’illustration et ses emplacements.

### Surcharge des sorts sur cadavre — 0.105.14-dev — 23 décembre 2026

En magie pure, Profanation et Résurrection risquent désormais une surcharge.
Profanation inflige alors les dégâts de retour au lanceur et Résurrection
le soigne. Le cadavre reste disponible. Aucun projectile, critique, retour
à la vie ou invocation ne se déclenche. Les aides précisent ces conséquences.

Quand Profanation réussit, le projectile termine son animation à l’emplacement
du cadavre consommé sans signaler à tort une perte de cible.

### Surcharge du Jarret et consommation critique — 0.105.13-dev — 23 décembre 2026

En cas de surcharge magique du Lancé de jarret, le lanceur reçoit uniquement
le soin réduit. Aucun Jarret ne part ni ne se pose au sol.

Seuls les consommables invoqués en critique appliquent un bonus ou un malus
de nature au ramassage. Le rôle du sort détermine le sens de cet effet unique.
Un Jarret spectral de soutien accorde donc une seule charge de résistance
magique en critique, même quand il est foireux. Sans critique, il conserve
son soin ou son poison habituel.

### Venin et Résurrection critique — 0.105.12-dev — 23 décembre 2026

Venin peut empoisonner sa cible même à 0 dégât direct, y compris en nature
spectrale ou hybride.
Si le lanceur meurt en vol et qu’aucune composante du projectile mixte ne
subsiste, le projectile échoue. Les attaques qui appliquent uniquement un
effet ne font aucun jet critique. Sur une attaque qui inflige aussi des dégâts,
le critique ne multiplie ni la puissance ni la durée de l’altération associée.

Résurrection peut faire un critique. Le supplément augmente les PV rendus
en une fois, arrondis à l’entier le plus proche et plafonnés aux PV maximum
de l’allié. Les aides de nature et de critique précisent ces règles.

### Tirs de test réservés au mode admin — 0.105.11-dev — 23 décembre 2026

Le jeu propose 15 attaques en mode normal. Le mode admin y ajoute les sept
tirs de contrôle définis dans `docs/js/data/adminAttacks.js`. Leur nom précise
la nature et la portée. Les onze variantes de porc, les deux Grouille-Doigt
de test qui les utilisent et Mimic sont réservés au mode admin. Une unité
équipée d’un de ces tirs dans l’éditeur suit la même règle tant qu’elle le porte.
Quitter le mode admin retire ces profils du plateau et des choix du joueur
tout en conservant leurs données pour la prochaine session admin.

Le Marécage scripté oppose désormais une Mouche asticoteuse de niveau 5 au
joueur. Le mannequin du camp conserve son rôle de cible passive avec une
Auto-attaque pour le calcul du ciblage.

### Boulasse de feu — 0.105.10-dev — 23 décembre 2026

Boulasse de feu inflige 10 dégâts magiques plus 75 % de la puissance magique.
Chaque impact applique à la cible une brûlure de 3 secondes. Les dégâts de
cette brûlure valent au total 5 % des dégâts bruts du coup avant critique,
arrondis une fois à l’entier le plus proche. La brûlure reste indépendante
du feu d’Incinération et de la brûlure critique. Seul un critique magique
déclenche une explosion sur les ennemis adjacents.

La préparation dure 4 s, le vol 2 s, la récupération 2 s et la recharge 7 s.
Le Hidden Power de référence passe de 500 à 735.

### Compteur de jours — 0.105.9.2-dev — 23 décembre 2026

Dans la barre du bas, le numéro du jour occupe 34 px et sa police s’adapte
jusqu’à 21 px. L’icône et le montant d’XP restent en place quand le jour change.

### Compteur d’XP — 0.105.9.1-dev — 23 décembre 2026

Dans la barre du bas, le montant d’XP garde un emplacement fixe de 120 px.
La police atteint 21 px et diminue selon la largeur du texte pour afficher
le montant entier sans décaler le jour ni les boutons voisins.

### Morsure goulue — 0.105.9-dev — 23 décembre 2026

Morsure goulue inflige des dégâts hybrides calculés à partir de 30 % de la
puissance physique du lanceur. La Résonance et les délais restent inchangés.
Le lanceur récupère 20 % des PV réellement retirés à la cible et 10 % de sa
puissance magique. Chaque part du soin est arrondie à l’entier inférieur.
Le Hidden Power de référence de l’attaque passe de 850 à 745.

### Taille des portraits du Codex — 0.105.8.1-dev — 22 décembre 2026

Les images et les animations gardent leur taille automatique par défaut.
Dans `docs/css/interface.css`, l’exemple « Tailles du Codex par entité » montre
comment régler séparément `--codex-image-scale` et `--codex-animation-scale`.
Chaque valeur multiplie la taille calculée pour l’écran en gardant les pieds
sur le socle. Supprimer la ligne d’un mode rétablit sa taille automatique.

### Dead-shot — 0.105.8-dev — 22 décembre 2026

Dead-shot inflige 20 dégâts fixes plus 150 % de la puissance perçante.
La préparation dure 16 s, le vol 0,5 s et la récupération 1 s. La recharge
de 4 s commence dès la préparation.

Le champ `projectileSprite` du catalogue indique la source, la largeur et la
hauteur du projectile. La flèche de Dead-shot suit sa trajectoire avec une
traînée CSS à trois filaments et un halo de la couleur de sa nature active.

### Barre du bas — 0.105.7.1-dev — 22 décembre 2026

De gauche à droite, la barre regroupe Réglages, Admin, le jour et l’XP,
puis Boutique, Inventaire et Essences. Le dernier bloc affiche Journal,
Formation, Codex et Vos Entités. Le bouton Admin reste accessible en Formation.

### L’Aberration Profanée dans le Codex — 0.105.7-dev — 22 décembre 2026

L’Aberration respire debout entre deux gestes tirés au sort. Elle est prise
de trois spasmes ou s’effondre. Une main récupère alors la mâchoire avant
que la créature se relève et la perde à nouveau.

La fiche utilise les sprites existants de l’Aberration et du cadavre commun
pour dessiner les 525 poses de la séquence Horreur de chair V3. La caméra
barrée rétablit le portrait classique.

### Invocations critiques et équilibre des natures — 0.105.6-dev — 22 décembre 2026

Une entité invoquée en critique gagne un tiers du supplément critique sur
chacune de trois statistiques propres. Les couleurs du sort déterminent les
choix affichés dans le Codex. Les natures mixtes tirent les statistiques
une seule fois à la naissance. Les gains de PV sont arrondis au plus proche.
Seules les durées de vie limitées augmentent du supplément critique entier.

Projectile puissant annule le malus de distance du physique pur. En prismatique,
chaque trio complet d’essences réduit ce malus selon le nombre de trios possibles.
Après pénétration, la plus faible des deux résistances applique la moitié de sa
réduction aux dégâts perçants. Les soins perçants gardent leur calcul.

### Bouton caméra du Codex — 0.105.5.2-dev — 22 décembre 2026

Le bouton caméra mesure 29 × 28 px et son icône 18 × 18 px. Le survol
éclaircit l’icône sans ajouter de bordure. Le contour reste visible au clavier.

### Frappe de Torche Noire — 0.105.5.1-dev — 22 décembre 2026

Dans le Codex, Torche Noire retrouve son mouvement de frappe d’origine.
Le cadrage reste fixe à la taille du portrait au repos, même à l’impact.

### Niveau de Profanation — 0.105.5-dev — 22 décembre 2026

Le niveau de l’Aberration Profanée vaut 1 plus 30 % de l’Intelligence effective
du lanceur au départ du projectile. Le résultat est arrondi au niveau le plus
proche et plafonné à 250. La fiche affiche ce calcul, qui ne dépend plus du
niveau du lanceur.

### Cadrage fixe de Torche Noire — 0.105.3.2-dev — 21 décembre 2026

Dans le Codex, Torche Noire garde la taille du portrait au repos pendant
toute la frappe. La lame et sa traînée suivent un arc qui garde l’impact
visible dans le cadre.

### Torche Noire dans le Codex — 0.105.3.1-dev — 21 décembre 2026

Au repos, Torche Noire apparaît environ 35 % plus grande sur son socle.
Le cadrage s’élargit pendant la frappe pour garder toute la lame visible,
puis revient progressivement au gros plan.

### La Pleureuse dans le Codex — 0.105.3-dev — 21 décembre 2026

La Martyre Transcandée prie en sanglotant. De temps en temps, un rayon
éclaire son voile et une silhouette apparaît pour l’étreindre avant de
s’effacer. La caméra barrée rétablit le portrait classique.

Les deux planches de la prière se chargent à l’ouverture de la fiche.
Les trois autres attendent l’approche du premier geste. Le Codex joue les
384 poses à 30 images par seconde, sans bande sonore.

### Pictogrammes des invocations critiques — 0.105.2.1-dev — 21 décembre 2026

Les aides des invocations affichent le pictogramme critique de la nature du sort,
avec la variante de soutien si nécessaire. Chaque statistique renforcée porte
son icône et sa couleur dans l’aide et le détail du sort. Les effets des
consommables sur les résistances et les PV reprennent le même code visuel.

### Sélection des Lords en formation — 0.105.2-dev — 21 décembre 2026

Cliquer sur un Lord en formation le sélectionne pour le Codex sans ouvrir
le choix des rôles. Ce menu reste disponible sur les sbires et les cases libres.

### Pictogramme des Lords en formation — 0.105.1.1-dev — 21 décembre 2026

En formation, chaque Lord garde son pictogramme doré en bas du portrait et
dans l’aide au survol, quel que soit le rôle de la case. La couronne indique
toujours qui commande l’armée.

### Images des entités — 0.105.1-dev — 21 décembre 2026

Les entités avec ou sans animation utilisent le même dossier
`docs/media/entites/<classe>/`. Le jeu y lit `sprite.png` et `portrait.jpg`.
Le marchand n’utilise que son sprite. Les cadres, le sprite de mort et les
portraits génériques se trouvent dans `docs/media/entites/_commun/`.
Les animations restent facultatives et se chargent à l’ouverture du Codex.

### Ordre des menus — 0.105.0.1-dev — 21 décembre 2026

La barre du bas regroupe Boutique, Inventaire et Essences à gauche du losange.
À droite se trouvent Vos Entités, Codex, Formation et Journal. La touche Tab
parcourt les boutons disponibles dans cet ordre.

### Portraits animés du Codex — 0.105.0-dev — 21 décembre 2026

Les 20 entités disposant de planches d’animation ont une boucle de repos et
des gestes occasionnels. Cliquez sur la caméra barrée pour retrouver l’image
fixe et son mouvement CSS. La caméra réactive les animations. Ce choix est
mémorisé et s’applique aux deux fiches en comparaison. Les entités sans
planche conservent le portrait classique.

Pour les entités animées, ce dossier regroupe le sprite, le portrait et
la planche `animation.webp`. Les fiches visibles chargent les animations à la
demande. Les planches supplémentaires (`animation-2.webp` et suivantes)
sont chargées à l’approche du premier geste.

### Accès au Codex depuis la Formation — 0.104.3-dev — 21 décembre 2026

Le livre « Codex », à gauche de la Boutique, reste grisé sans sélection.
Cliquez sur une entité du plateau, de la liste ou de la réserve pour accéder
à sa fiche. Le livre devient doré tant qu’une fiche est ouverte. Un clic sur
le livre la referme. Au retour dans Formation, vous retrouvez vos placements
et vos rôles en cours sans avoir à les enregistrer.

### Formation, Codex et inventaire — 0.104.2.1-dev — 21 décembre 2026

En formation, l’icône du rôle est centrée en bas du portrait, même pour les
entités qui occupent plusieurs cases. Dans le Codex, les Lords ont leur cadre
doré, qu’ils commandent ou non l’armée. Dans l’inventaire, le filtre « Objets »
devient « Consommable ».

### Ressources des trois portraits animés — 0.104.2-dev — 21 décembre 2026

Torche Noire, le Porc des bas-fonds et le Lance-Jarret utilisent chacun
`portrait.jpg`, `sprite.png` et `animation.webp` dans `docs/media/entites/<classe>/`.
Les variantes du Porc partagent les mêmes fichiers. Le Codex charge toujours
la planche à la demande. Le laboratoire d’effets retrouve le sprite de Torche
Noire et aligne les sprites sur leur cadre de comparaison.

### Pictogramme et aides des invocations critiques — 0.104.1.1-dev — 21 décembre 2026

Dès le lancement d’une invocation critique, « Invocation critique ! » apparaît
du côté des buffs du lanceur avec le pictogramme critique de la nature du sort.
Le message vaut pour les consommables et les créatures invoquées.
La description du sort précise le type d’invocation. Les aides de critique
indiquent les gains de la créature ou l’effet à la consommation selon la nature
et le rôle du sort.

### Lancé de jarret — 0.104.1-dev — 21 décembre 2026

Lancé de jarret prépare un soin ou un poison de même puissance, calculée au
lancement avec 10 points fixes et 75 % de la puissance physique effective.
Le jarret reste 15 s au sol. À la consommation, le jarret juteux soigne
immédiatement et le jarret foireux inflige son poison en 10 s. Aucun des deux
ne subit le malus de distance. La fiche indique la puissance avant critique.

### Invocations critiques — 0.104.0-dev — 21 décembre 2026

Le jet critique a lieu au lancement. Le halo orange du jarret critique reste visible
en vol et au sol. À la consommation, le supplément entier augmente le soin ou le
total du poison. Le rôle du sort détermine le sens de l’effet de nature, appliqué
une fois. Même foireux, un jarret spectral de soutien accorde de la résistance magique.

Une créature invoquée reçoit à sa naissance un bonus calculé sur ses propres
statistiques après génération. Les coefficients de sa nature s’appliquent aux
dégâts critiques du lanceur, base de 50 % comprise. Les attributs et le niveau
restent inchangés. Une statistique nulle reste nulle. L’invocation inerte ne
reçoit aucun bonus. La fiche de l’attaque détaille les bonus de chaque nature.

### Résurrection — 0.103.11-dev — 21 décembre 2026

Résurrection rend 10 PV plus 50 % de la puissance magique effective du lanceur,
dans la limite des PV maximum de l’allié. La fiche indique le montant calculé
et le projectile conserve la valeur du lancement. La préparation dure 5 s.
Le vol de 2 s et la récupération de 3 s commencent ensemble au lancement.
Le délai de réutilisation de 20 s commence au début de la préparation.

### Portraits animés du Codex — 0.103.10-dev — 21 décembre 2026

Dans le Codex, la Torche Noire flotte avant de frapper, le Porc des bas-fonds
flaire le sol et le Lance-Jarret jongle avant de bondir. Chaque fiche alterne
repos et gestes spéciaux à intervalles aléatoires, y compris en comparaison.
Le portrait reste fixe si la réduction des animations est activée.

Pour ces trois classes, le portrait, le sprite et la planche WebP sont regroupés
dans `docs/media/entites/<classe>/`. Seule une fiche visible charge son module
de dessin et sa planche. Le PNG reste disponible pendant le chargement ou en
cas d’erreur. Le jeu ne dépend pas des fichiers sources de `media/animations/`.

### Venin — 0.103.9-dev — 21 décembre 2026

Venin devient un projectile magique sans dégâts à l’impact. Le poison inflige
au total 7 dégâts plus 50 % de la puissance magique, arrondis à l’entier
supérieur. Chaque point d’Intelligence réduit sa durée de 0,3 s à partir de
10 s, jusqu’à un minimum de 1 s avant les défenses de la cible.
La préparation dure 4 s. Le vol de 2 s et la récupération de 3 s commencent
ensemble au lancement. Le délai de réutilisation de 5 s démarre à la préparation.

### Asticoterie — 0.103.8-dev — 18 décembre 2026

Asticoterie inflige 1 point de dégât physique de base et bloque uniquement
le déplacement volontaire de la cible. Celle-ci peut continuer à attaquer
et à utiliser ses capacités. L’immobilisation dure 3 s plus 0,05 s par point
de Force de l’attaquant à l’impact, avant les défenses de la cible.
L’attaque dure 6 s de base, avec 1 s de préparation, 3 s d’exécution et 2 s
de récupération. Le délai de réutilisation de 5 s commence dès la préparation.

### Frappe vive — 0.103.7-dev — 18 décembre 2026

Quick Attack devient Frappe vive. Cette attaque au contact inflige 3 dégâts
fixes plus 30 % de la Force actuelle du porteur. Son essence jaune donne
des dégâts perçants. La préparation, l’exécution et la récupération durent
chacune 0,5 s de base. Le délai de réutilisation reste de 3 s.

### Formation militaire — 0.103.6.1-dev — 18 décembre 2026

Sur le plateau, la couronne du commandant est centrée au-dessus de la gemme
du cadre Sbire, y compris pour les jetons qui occupent plusieurs cases.

### Rythme des trois attaques de base — 0.103.6-dev — 18 décembre 2026

La récupération d’Auto-attaque et la préparation d’Impulsion passent à 1,8 s.
Leurs deux autres phases durent 1,1 s chacune. Piqûre s’exécute en 0,8 s,
avec 1,6 s de préparation et 1,6 s de récupération. Les trois attaques gardent
4 s de durée de base et 3 s de délai de réutilisation.

### Cadence des attaques de base et Éternuement — 0.103.5-dev — 18 décembre 2026

Auto-attaque, Impulsion et Piqûre durent chacune 4 s avant les bonus.
Leur délai de réutilisation de 3 s commence dès la préparation.

| Attaque | Préparation | Exécution | Récupération |
| --- | ---: | ---: | ---: |
| Auto-attaque | 1,2 s | 1,2 s | 1,6 s |
| Impulsion | 1,6 s | 1,2 s | 1,2 s |
| Piqûre | 1,5 s | 1 s | 1,5 s |

Éternuement commence sans essence et inflige 5 dégâts fixes plus 100 % de
la Charge actuelle. Le malus de 30 % de l’état inerte réduit seulement la
contribution de la Charge. La fiche affiche les dégâts et le texte d’ambiance.

### Insignes de la formation active — 0.103.4.1-dev — 18 décembre 2026

Dans « Vos Entités », le commandant porte une couronne devant son nom doré.
Une épée verticale marque les autres unités déployées à côté de leur niveau.
Les réservistes restent sans insigne. Sur la fiche du commandant, une couronne
translucide flotte au-dessus du portrait et une petite couronne précède son nom.
En mode admin, la puissance s’affiche sous les PV pour laisser la place au nom.

### Piqûre du Jeune Salamandron — 0.103.4-dev — 18 décembre 2026

Le Jeune Salamandron commence avec Piqûre. Ses 32 points de puissance
perçante donnent 21 dégâts bruts au niveau 1. L’essence jaune de Piqûre
active sa Puissance critique et son Ambidextrie.

### Impacts de mêlée et alignement du Codex — 0.103.3.3-dev — 18 décembre 2026

En mêlée, l’attaquant s’arrête du côté d’où il arrive et garde une silhouette
lisible au contact. L’éclat reste centré sur la cible. Les secousses laissent
le miroir du camp B en place, même quand les impacts se superposent.

Avec la liste d’armée ouverte, la fiche garde la même largeur dans les six
onglets. La barre d’onglets et la croix de fermeture restent en place lors
du passage à Stats. En comparaison, les icônes et le portrait commun aux
fiches gardent aussi leurs dimensions.

### Illustrations des attaques de base — 0.103.3.2-dev — 18 décembre 2026

L’Auto-attaque, Impulsion et Piqûre ont chacune leur illustration dans le
Codex et leur vignette en combat. Le coup physique est rouge, la sphère
magique violette et le coup d’estoc doré. Les trois attaques restent au contact.

### Jetons de formation — 0.103.3.1-dev — 18 décembre 2026

Sur le plateau de Formation militaire, chaque portrait porte son cadre de
Sbire ou de Lord. La couronne indique séparément qui commande l’armée.
Un seul jeton est centré sur les cases d’une grande unité. Le contour jaune
délimite sa place, le compteur indique sa taille et l’aide liste ses cases.
On peut la déplacer en la saisissant sur chacune d’elles. Les mannequins
utilisent leur portrait dans un cadre rouge sur le plateau de placement.

Le rapport de bataille retrouve son ancien pictogramme à côté de l’XP.

### Verrouillage du plateau pendant les événements — 0.103.3-dev — 18 décembre 2026

Pendant les dialogues, les actions cinématiques et leurs transitions, seuls les
choix et les commandes du récit restent accessibles, sauf autorisation explicite
du scénario. Un clic pendant la fuite ne peut plus user un coffre ni déclencher
la fouille d’un cadavre. Les ouvertures en attente sont interrompues. Le joueur
retrouve le contrôle du plateau à la fin de la scène ou au début du combat.

### Centrage des fenêtres et formation militaire — 0.103.2.1-dev — 18 décembre 2026

L’Inventaire, la Boutique, les Essences, le Journal et les réglages se centrent
entre le haut du jeu et la barre fixe. Les fenêtres ouvertes avec Ctrl restent
alignées et la liste « Vos Entités » conserve sa place à droite.
Dans Formation militaire, la démo des huit projectiles a été retirée. Les trois
actions restantes sont « Vider l’armée », « Enregistrer » et « Tester la formation ».

### Trois attaques de base au contact — 0.103.2-dev — 18 décembre 2026

L’Auto-attaque utilise la puissance physique, Impulsion la puissance magique
et Piqûre la puissance perçante. Chacune ajoute 5 dégâts fixes à 50 % de sa
puissance et commence avec l’essence correspondante. Changer d’essence conserve
la source du calcul. Les trois attaques ont les mêmes temps d’action et le même
délai de réutilisation, sans effet supplémentaire.

### Charges de mêlée et affichage du combat — 0.103.1-dev — 18 décembre 2026

Chaque charge mesure sa destination au départ. Les attaquants qui suivent une
même cible partagent sa position à chaque déplacement. Les clones sont dessinés
avant leur insertion sur le plateau et les canevas de même taille peuvent être
réutilisés. Les charges partagent la surveillance des morts.
À partir de 40 combattants, les icônes de rôle conservent leur pose finale
sans maintenir une animation active. Les styles des menus ciblent leurs
emplacements dans l’interface.

### Ratios des attaques — 0.103.0-dev — 18 décembre 2026

Dans `docs/js/data/attackList.js`, chaque attaque indique un montant fixe
`baseDamage` et ses coefficients dans `ratio`. Par exemple, avec
`baseDamage: 5` et `ratio: { armor: 0.5 }`, 40 points d’armure restante
donnent 25 dégâts bruts. La réduction des ratios d’Inerte laisse les 5 dégâts
fixes intacts. Pour des dégâts entièrement fixes, utiliser `ratio: {}`. Le calcul utilise
les statistiques au lancement, équipement et effets actifs compris. Les
réserves comme les PV et l’armure fournissent leur valeur actuelle. La nature
répartit les dégâts et ne complète pas les coefficients explicites.
Les fiches détaillent les contributions et les réglages admin permettent
d’ajouter une statistique et de modifier son coefficient.

### Calques du plateau et salves — 0.102.2-dev — 18 décembre 2026

En combat, les sprites ne réservent plus un calque pendant toute la préparation
et la récupération. Les barres d’attaque sont masquées à la fin de leur fondu.
Les tirs simultanés partagent les lectures de position et réutilisent les
éléments des traînées terminées. Les compteurs de vie sont actualisés ensemble.
Les styles du jour et de l’XP ciblent directement leurs éléments pour limiter
les recalculs lors de l’apparition des tirs et des impacts.

### Barre de navigation basse — 0.102.1.1-dev — 18 décembre 2026

La barre fixe réunit le jour, les six raccourcis avec leurs libellés, l’XP
et les réglages. Les raccourcis des fenêtres ouvertes restent dorés, y compris
en affichage multiple. La carte et les fenêtres utilisent l’espace au-dessus
de la barre. Les restrictions d’accès aux menus en combat restent inchangées.

### Affichage du plateau en combat — 0.102.1-dev — 18 décembre 2026

Les icônes de rôle partagent la pulsation du plateau. Elles s’animent au
survol et jusqu’à la fin du fondu. Les socles vides entièrement transparents
sont masqués après leur disparition. Les cases restent utilisables pour les
déplacements et les objets, y compris en pause tactique.

### Sauvegarde des armées en combat — 0.102.0-dev — 18 décembre 2026

Chaque mise à jour des armées en combat est enregistrée immédiatement.
Après la création de la référence, seuls les changements et leur index
sont écrits. Si le stockage est plein, le jeu abrège d’abord les plus
anciens rapports terminés. Le livre conserve les événements décisifs
et indique quand une chronologie est abrégée. En cas de refus persistant,
le combat se met en pause pour permettre de réessayer la sauvegarde.

### Hidden Power — 0.101.0-dev — 18 décembre 2026

Le barème v4 applique les trois niveaux des Umbras et des statistiques
autonomes. Les PV maximum natifs valent 1 par point. La Force, l’Agilité,
l’Intelligence et la Volonté valent 100 par point sans déblocage.
Chaque équipement apporte son propre prix, socle de 150 inclus. Chaque
case occupée au-delà de la première retire 100 points à l’entité.

Les attaques sont chiffrées sur un profil fixe en fonction de leur maîtrise,
de leurs essences, de leur intégrité, de leurs dégâts, de leurs soins et de
leurs effets. Le cumul de plusieurs effets augmente le total avant l’arrondi
au multiple de 5. La référence de vitesse reste à 1 000 ms.
La portée et le vol de vie sont évalués sur les attaques. Fracassante
reste une propriété des attaques physiques.

Le [laboratoire de statistiques](docs/index-16.html) utilise le même barème.
Après modification des prix, régénérer son catalogue avec
`node scripts/build-hidden-power.mjs`.

### Visibilité des projectiles — 0.100.12.3-dev — 18 décembre 2026

Les huit natures ont un cœur lumineux plus marqué et des filaments
légèrement plus visibles. Les traînées gardent leur longueur et leur
courbure. Les éclats à l’impact sont inchangés.

### Repères de niveau — 0.100.12.2-dev — 18 décembre 2026

Sur la carte, les niveaux sont indiqués par des losanges au contour noir et doré.
Le centre conserve la couleur de chaque état. Le compteur d’XP laisse le repère
du Trône accessible.

### Traînées et messages de combat — 0.100.12.1-dev — 18 décembre 2026

Les traînées courbes des tirs vers la gauche suivent le même arc que celles
des tirs vers la droite. Chaque effet affiche une seule fois son message
près de la tête de l’entité. Quand le même effet se répète, son animation
redémarre sans superposer deux messages identiques.

### Navigation de la carte — 0.100.12-dev — 18 décembre 2026

Un clic ouvre un seul menu. Ctrl + clic permet de garder deux panneaux parmi
Boutique, Inventaire et Essences. La liste « Vos Entités » peut rester ouverte
à droite. Le Journal et les fiches du Codex remplacent les autres panneaux,
même avec Ctrl. Maj + clic garde la comparaison de deux fiches.

La formation utilise les raccourcis fixes en bas à droite. Le cadre reste
visible si son ornement ne se charge pas. Les fenêtres ont une croix de
fermeture discrète et séparée des commandes de tri.
Dans l’onglet Stats du Codex, les colonnes de la fiche simple défilent
indépendamment et les dernières lignes restent accessibles au-dessus de la barre.
En comparaison, chaque fiche empile les rubriques Attaque, Défense et Utilitaire.

### Salves simultanées — 0.100.11-dev — 18 décembre 2026

Lors d’une salve, le jeu relève ensemble les positions des tireurs et des
cases occupées. Il actualise les positions en mouvement et conserve les
trajectoires, les impacts et leurs échéances. Le début d’une recharge ne
déclenche plus la recherche de tous les badges de rôle à l’écran.

### Barre du joueur — 0.100.10.1-dev — 18 décembre 2026

Les six raccourcis restent au même endroit dans le coin inférieur droit,
y compris dans le Codex, la formation militaire et le niveau Admin.
Les panneaux rejoignent le cadre de la barre sans marge et laissent
le reste du bas de l’écran disponible.

### Affichage des combats de groupe — 0.100.10-dev — 17 décembre 2026

À partir de 64 combattants au départ, les icônes de rôle et de cible libèrent
leurs calques d’animation en conservant leur position finale.
Les emplacements vides des auras, des effets et des
incantations gardent leur géométrie et deviennent visibles dès le premier
effet. Les projectiles et leurs impacts restent inchangés.

Les mises à jour de combat comparent les données de chaque entité modifiée
avant de reconstituer le texte de l’armée. Chaque changement reste écrit
immédiatement dans la sauvegarde.

### Barre de menu de la carte — 0.100.9.4-dev — 17 décembre 2026

Les six raccourcis de la carte restent alignés en bas à droite dans un cadre
noir et or. Au survol ou à la sélection au clavier, le pictogramme se colore
en doré et son nom apparaît au-dessus de la barre. Les boutons gardent leur
position et leur taille. Sur écran tactile, les zones d’appui sont plus grandes.

### Projectiles des huit natures — 0.100.9.3-dev — 17 décembre 2026

Les huit projectiles ont une pointe plus fine et des traînées effilées
qui se dissipent progressivement. Les tirs physiques, transperçants,
cinétiques et inertes gardent une légère courbure. Chaque nature conserve
son animation d’impact. Le dessin de secours reprend les mêmes formes
quand une image de vol est indisponible.

### Caméra classique et décor du Trône — 0.100.9.2-dev — 17 décembre 2026

Au retour en caméra 1, la molette retrouve sa transition progressive de quatre
secondes et son pas d’un degré. Le premier plan suit le mouvement du plateau
après un changement de décor.

Le Trône remplace les Ruines. Le fond, le tapis, la corniche et le panorama
utilisent la classe `throne` et les images de `docs/media/decors/throne/`.
La caméra 2 affiche les deux piliers sous la corniche. La caméra classique
conserve la parallaxe des deux appuis.

### Camp d’entraînement Homecamp — 0.100.9-dev — 17 décembre 2026

Dans **Formation militaire**, **Tester la formation** et **Voir les 8 projectiles**
ouvrent le combat à Homecamp. Le placement conserve son fond bleu nuit.
Le jeu charge les trois images du camp avant le combat et adapte le cadrage
aux effectifs. Les niveaux de campagne gardent leur décor.

Dans **Admin → Biome**, sélectionner **Homecamp** conserve la taille du plateau.
La flèche à droite permet de choisir **Small**, **Medium** ou **Large**.

### Projectiles en combat sur la carte — 0.100.8-dev — 17 décembre 2026

Dans les niveaux de la carte, si une image de projectile reste absente ou
illisible après la seconde tentative, le jeu dessine une variante animée de
la nature concernée. Les tirs partagent cette image et conservent leurs
traînées et impacts. Le jeu recharge aussi les images nécessaires à la
reprise d’un combat en pause après actualisation de la page. Le plateau
reste aligné avec les effets quand le navigateur cadre le bouton de départ.
Une fois la traînée déployée, le jeu affiche la pointe et la traînée
ensemble dans un seul rectangle de l’image.

### Première salve dans la Prison — 0.100.7-dev — 17 décembre 2026

L’entraînement charge les images des projectiles en même temps que les
combattants et attend leur décodage avant le premier tir. Si une image
reste indisponible, le jeu le signale au début de l’essai et conserve
un tir simplifié pour la nature concernée.

### Commandement et type des entités — 0.100.6-dev — 17 décembre 2026

La couronne désigne le commandant de la formation. En simulation comme en
niveau, un sbire qui reçoit la couronne reste un sbire et un Lord qui la cède
reste un Lord. L’aide de la case affiche le type de l’entité et indique si
elle commande. Sur écran tactile, on peut toucher la couronne puis l’entité
pour lui confier le commandement.

Les formations enregistrées conservent leur commandant. Sans choix enregistré,
la première unité déployée reçoit la couronne, quel que soit son type.

### Rapprochement des armées en Small — 0.100.5.1-dev — 17 décembre 2026

Pendant l’essai sur petit terrain, les deux camps se rapprochent à l’écran
si des colonnes sont libres entre leurs premières lignes. La caméra peut
agrandir les unités de 25 % de plus. Les cases de rôle, même vides, gardent
leurs écarts. Les positions enregistrées et les distances de ciblage restent
inchangées.

### Projectiles dans la Prison — 0.100.5-dev — 17 décembre 2026

Dans **Formation militaire**, le bouton **Voir les 8 projectiles** lance un
entraînement avec huit tireurs temporaires contre un mannequin. Il fonctionne
aussi avec un personnage de départ au corps à corps. **Arrêter le combat**
rétablit la formation en cours, y compris les placements non enregistrés.

La Prison précharge les images des tirs équipés. En combat et à l’entraînement,
un tir dont la planche prévue tarde à charger ou échoue garde une tête et une
traînée de secours. Incinération affiche la nature du tir pendant son trajet
et conserve la brûlure sur la cible.

### Zoom de la simulation en Small — 0.100.4.1-dev — 17 décembre 2026

Sur le petit terrain d’entraînement, la caméra se rapproche de 20 % quand
la formation le permet. Elle recule si nécessaire pour garder les combattants,
leurs jauges et les compteurs de dégâts à l’écran.

### Déploiement des formations — 0.100.4-dev — 17 décembre 2026

En niveau, le commandant, les autres unités et les cases de rôle, même vides,
se déplacent d’un seul bloc. Les diagonales et les espaces libres sont conservés.
Si le schéma enregistré dépasse le territoire allié, le niveau passe au premier
format assez grand pour le déployer en entier.

Le titre « Formation militaire » surplombe les trois panneaux. Le fond de
« Vos Entités » est assombri. L’essai choisit automatiquement la taille du décor
sans afficher de libellé et s’ouvre directement sur le cadrage de combat.

### Dégâts par entité dans la Prison — 0.100.3.2-dev — 17 décembre 2026

Pendant un essai, le compteur doré au-dessus de chaque allié indique ses dégâts
infligés. Le compteur orange au-dessus de chaque mannequin indique les dégâts
reçus. Ces cumuls repartent de zéro au début de chaque essai.

### Zoom de la Prison — 0.100.3.1-dev — 17 décembre 2026

Au lancement d’un essai, la caméra reprend le zoom du niveau correspondant
à l’effectif et centre la vue sur les combattants. Elle recule si nécessaire
pour garder les entités, leurs cases et leurs barres de vie dans le cadre.
Les cases vides en bordure peuvent sortir du champ pendant l’essai.

### Décor de la Prison et mannequin en admin — 0.100.3-dev — 17 décembre 2026

Le combat d’essai reprend la taille de décor des niveaux selon le total des
alliés déployés et des mannequins. Le terrain est petit jusqu’à 10 entités,
moyen de 11 à 25 et grand à partir de 26. Le libellé suit la composition et
les cases choisies restent identiques pendant l’essai.

Le catalogue admin propose le même mannequin de frappe passif et invincible
que la Prison. Il est exclu des recrutements et des armées de la campagne.

### Projectiles des huit natures — 0.100.2.2-dev — 17 décembre 2026

Chaque nature a son projectile animé et son éclat à l’impact. Les traînées
physiques, transperçantes, cinétiques et inertes suivent une légère courbe.
Les attaques magiques, hybrides, spectrales et prismatiques gardent leur
guidage. Les soins, résurrections, poisons, brûlures et tirs illustrés
conservent leurs effets propres.

Les huit planches WebP de `media/assets/projectiles/` regroupent le vol et
l’impact. Les tirs de même nature partagent leur image et utilisent l’horloge
du combat pour retrouver leur pose à la reprise.

### Classe du décor sur le panorama — 0.100.2.1-dev — 17 décembre 2026

Le panorama `deepBackground` reçoit la classe du biome en plus de celle de la
taille du plateau. Le petit plateau du Trône utilise `.deepBackground.throne.small`.

### Mannequins d’entraînement — 0.100.2-dev — 17 décembre 2026

Sur le territoire ennemi, cliquez sur une case libre pour ajouter un mannequin
de frappe, jusqu’à six. Glissez-le sur une autre case ou sélectionnez-le avant
de choisir sa destination. La touche Suppr et le bouton « Suppr. » le retirent.
Les trois cases Tank sont au premier rang, devant trois cases Fantassin puis
trois cases Mage. Les cases restantes donnent le rôle Gueux. Dans la Prison,
les mannequins restent invincibles et passifs. Le bandeau affiche les dégâts
reçus par case quand plusieurs mannequins sont présents. Leur placement reste
disponible entre deux essais jusqu’à la fermeture de la composition.
La composition utilise `media/entites/training-dummy/portrait.jpg` pour les mannequins
et `media/assets/ui/picto-crown.svg` pour la couronne du commandant.

### Vue basse de la caméra 2 — 0.100.1.1-dev — 17 décembre 2026

La caméra 2 descend désormais à 8° au-dessus du sol. Seuls les dix derniers
crans de descente changent. La vue à 90° reste centrée sur le plateau.

### Composition des armées — 0.100.1-dev — 17 décembre 2026

La liste du Codex à gauche permet de voir toutes les entités, les unités déployées
ou la réserve. Les unités déployées apparaissent en transparence avec leur position.
Au centre, le plateau de placement sur fond noir et bleu garde dix colonnes alliées
et trois colonnes ennemies. Le bandeau sous le plateau indique le rôle de la case
et les PV de son occupant. À droite, « Vider l’armée » conserve le commandant
et remet les autres unités en réserve. « Tester la formation » lance l’entraînement
dans la Prison face au cochon invincible.

### Vue basse de la caméra 2 — 0.100.0.3-dev — 17 décembre 2026

La caméra 2 descend jusqu’à 10° au-dessus du sol. Les deux degrés supplémentaires
se répartissent sur les dix derniers crans. La vue verticale à 90° reste inchangée.

### Mouvement de la caméra 2 — 0.100.0.2-dev — 16 décembre 2026

La caméra 2 reprend la courbe de mouvement et les changements de cadrage
de la caméra classique. Chaque cran modifie la destination du mouvement en cours.
Depuis la vue normale, la molette permet de descendre de 25 crans ou de monter
de 40 crans jusqu’à la vue à 90° centrée sur les cases. La caméra 1 reste inchangée.

### Molette de la caméra 2 — 0.100.0.1-dev — 16 décembre 2026

Chaque cran rejoint un palier fixe avec un départ et un arrêt progressifs.
Les crans rapprochés s’enchaînent plus vite. Inverser le sens de défilement
annule les paliers en attente. La verticale reste centrée sur toutes les cases.

### Caméra de plateau par biome — 0.100.0-dev — 16 décembre 2026

La molette permet de monter jusqu’à la verticale et de cadrer toutes les cases
sur Magma et les Ruines. Les appuis suivent la corniche, la ville reste fixe
et la lave de Magma affleure la roche. Les entités et leurs jauges restent visibles.
Dans `levelBiome`, `camera: 1` force la vue classique et `camera: 2` la vue
en perspective. Sans ce réglage, une image `underground` ou `deepBackground`
active la caméra 2. Les autres biomes conservent la caméra 1.

### Composition des armées — 0.99.3-dev — 16 décembre 2026

**Votre armée** dispose de 60 cases sur dix colonnes, de A à J. Les trois
colonnes de l’**Armée ennemie** accueillent le mannequin en L3. Le combat
d’entraînement reprend cette disposition. En campagne, le jeu adapte la
formation à la taille du terrain sans modifier les emplacements enregistrés.

La composition reprend le cadre et le socle du Codex pour le commandant.
Glissez la couronne sur une unité pour lui confier le commandement.
**Vider les troupes** remet les autres unités en réserve et réinitialise
les rôles des cases. Un message rappelle que le commandant reste déployé.

### Parallaxe des Ruines à +10 % — 0.99.2.5-dev — 16 décembre 2026

Les deux rochers suivent le sol dans le même sens sur 10 % de sa course
verticale. La ville reste fixe.

### Rochers en retrait dans les Ruines — 0.99.2.4-dev — 16 décembre 2026

Les deux rochers suivent le sol dans le même sens sur 30 % de sa course
verticale. La corniche passe devant eux et la ville reste fixe.

### Parallaxe des Ruines à 30 % — 0.99.2.3-dev — 15 décembre 2026

Quand le sol monte de 100 pixels, les deux rochers descendent de 30 pixels,
et inversement. La ville reste fixe.

### Amplitude de la parallaxe des Ruines — 0.99.2.2-dev — 15 décembre 2026

Les deux rochers se déplacent en sens inverse du sol sur 10 % de sa course
verticale à l’écran, quelle que soit la taille du terrain. La ville reste fixe.

### Parallaxe des Ruines — 0.99.2.1-dev — 15 décembre 2026

Quand le bord du sol monte, les deux rochers descendent légèrement, et inversement.
Seuls les deux éléments `deep-vertical` des Ruines bougent. Ils gardent leurs
décalages horizontaux et la ville reste fixe.

### Panorama des Ruines — 0.99.2-dev — 15 décembre 2026

Deux rochers encadrent la ville sous le plateau. La ville et les rochers restent
fixes pendant les changements d’inclinaison. La corniche suit le sol et dévoile
le paysage. Dans `levelBiome`, les deux entrées facultatives `element-1` et
`element-2` de `decors` utilisent la même image `socle.png`. Elles correspondent
aux classes `deep-horizontal-1` et `deep-horizontal-2` dans `deepBackground`.

### Socle des Ruines — 0.99.1-dev — 15 décembre 2026

Sous la corniche des Ruines, la montagne suit le bord du plateau et laisse
apparaître la ville lointaine entre les piliers. Son cadrage s’adapte à la taille
du terrain et à l’inclinaison de la caméra. Dans `levelBiome`, le champ facultatif
`decors.element` indique l’image du socle (aujourd’hui `./media/decors/throne/socle.png`).
Si ce champ est vide ou absent, le jeu ne crée aucun socle.

### Formations et commandant — 0.99.0-dev — 15 décembre 2026

**Composition** propose une formation initiale complète. Glisser la couronne
(`picto-crown.svg`) sur une unité lui confie le commandement de la formation.
Le commandant doit rester déployé. Les autres unités peuvent rejoindre la
réserve et restent dans le codex.

Le champ du nom permet d’enregistrer une nouvelle formation ou de mettre à jour
celle du même nom. Choisir une entrée dans la liste déroulante charge ses unités,
leurs positions, les rôles des cases et le commandant pour le prochain combat.

Sur un terrain plus petit, les unités avancent ou reculent en priorité sur leur
rangée. Le jeu cherche aussi à réorganiser les grandes créatures pour dégager
de la place, sans modifier la formation enregistrée.

### Cases disponibles — 0.98.0.1-dev — 15 décembre 2026

Dans **Composition**, le nombre de cases encore disponibles figure en bas à
gauche de chaque picto et dans les compteurs en haut à droite. Le symbole ∞
indique que le rôle Gueux est illimité.

### Composition de l’armée — 0.98.0-dev — 15 décembre 2026

L’icône aux trois hexagones ouvre **Composition** à côté du codex. Sur le terrain
moyen, cliquez sur une case du camp A pour choisir son rôle. Vous disposez de
trois cases Tank, trois Mage et trois Fantassin. Repasser une case en Gueux
libère son rôle. Glissez les entités depuis la liste ou sélectionnez une entité
puis sa destination. Le bouton de coordonnées retire l’entité du terrain.

**Lancer le combat** teste les unités placées contre un porc invincible et passif.
L’essai affiche les dégâts et utilise une copie de l’armée. **Arrêter le combat**
rend la formation en cours. **Sauvegarder la composition** mémorise les rôles et
les positions pour la partie. Les niveaux adaptent la disposition à leur terrain
et placent automatiquement les unités sans emplacement réservé.

### Fond lointain des Ruines — 0.97.6.2-dev — 15 décembre 2026

La ville des Ruines reste verticale quand la caméra s’incline. Le tapis et la
corniche suivent la dernière rangée de cases. Dans `levelBiome`, le champ
facultatif `deepBackground` indique l’image du fond lointain. Si ce champ est
absent ou vide, le jeu ne crée aucune couche supplémentaire.

### Retour à la parallaxe d’origine des Ruines — 0.97.6.1-dev — 14 décembre 2026

Le sous-sol et la corniche des Ruines suivent de nouveau l’inclinaison du
plateau. Le tapis retrouve sa hauteur et le décor son cadrage d’origine.

### Photomod en admin — 0.97.6-dev — 14 décembre 2026

Dans le niveau admin, le bouton Photomod se trouve à gauche, entre l’œil et
la caméra. Il masque les commandes admin, les menus du jeu, les socles et
les indicateurs de combat. Le combat continue. Le bouton OFF reste visible
à 30 % d’opacité, passe à 100 % au survol et réaffiche l’interface au clic.

### Perspective des Ruines — 0.97.5.1-dev — 14 décembre 2026

Dans les Ruines, la ville souterraine reste droite quand la caméra s’incline.
La corniche suit le bord du tapis après la dernière rangée de cases. Les quatre
images du décor sont aujourd’hui regroupées dans `docs/media/decors/throne/`.

### Orientation en combat — 0.97.5-dev — 14 décembre 2026

Le charme retourne la créature sur ses cases, même si le premier coup d’une
attaque surprise la fait changer de camp. L’esquive et la mêlée suivent son
orientation visible. Lors d’une fuite volontaire ou sous Effroi, les effets
accompagnent la créature vers son camp d’origine. En admin, changer de camp
inverse la forme autour de la case maîtresse si les cases sont libres.

### Fuite — 0.97.4.2-dev — 14 décembre 2026

Au début de la fuite, les créatures des deux camps se retournent sur place.
Leur sprite garde sa taille et reste centré sur les mêmes cases.

### Attaques surprises — 0.97.4.1-dev — 14 décembre 2026

Dans les deux camps, une créature surprise se retourne sur place. Son sprite
reste aligné sur ses cases et sa barre de vie pendant l’embuscade et au réveil.

### Placement au chargement — 0.97.4-dev — 14 décembre 2026

Si une grande entité ne trouve pas assez de cases contiguës au chargement,
le jeu réessaie sur le même terrain en plaçant les grandes formes en premier.
Il passe au format supérieur uniquement si ce second placement échoue.
Le combat devient disponible une fois les deux armées entièrement placées.

### Formes en miroir — 0.97.3-dev — 14 décembre 2026

Définissez la forme et les décalages CSS une seule fois, côté A. Le côté B
les reflète horizontalement, y compris dans **Admin → Forme**. La ligne
copiée reste identique pour les deux camps. Le Souverain des Blattes occupe
trois cases avec la case maîtresse à l’avant. Son sprite garde ses dimensions
de 540 × 310 px. Le contour extérieur de la case maîtresse reste jaune pâle
et le trait intérieur reprend la couleur du rôle.

### Échange de positions — 0.97.2-dev — 14 décembre 2026

Pour échanger deux alliés, déposez l’un sur la case maîtresse `[0,0]` de l’autre.
Le jeu vérifie le trajet direct de chaque case des deux formes ainsi que les
deux positions finales. Si une troisième entité bloque le passage, personne
ne bouge et aucun point de déplacement n’est dépensé. Les effets d’échange
suivent la même règle. Gigantisme conserve sa capacité à repousser les voisins.

### Case maîtresse et copie des formes — 0.97.1-dev — 14 décembre 2026

Pour une entité de plusieurs cases, la case maîtresse `[0,0]` porte un double
contour. Elle détermine à elle seule le rôle de l’entité et la couleur de tous
ses socles. Le blanc correspond à gueux, le rouge à mage, le bleu à tank et
le vert à fantassin. Les cases libérées retrouvent leur couleur d’origine.

Dans **Admin → Forme**, **Copier** reprend la ligne affichée, prête à coller
dans `entityNest.js` avec sa virgule finale, par exemple `footprint:[[0,0], [-1,0], [-2,0]],`.
**Décoder** accepte la ligne complète ou le tableau de coordonnées seul.

### Taille des sprites — 0.97.0.1-dev — 14 décembre 2026

Le sprite conserve les dimensions définies pour le monstre, quel que soit le
nombre de cases occupées. Il reste centré sur la forme dessinée dans le menu
**Forme** ou définie dans `entityNest.js` avec `footprint` ou `sizeInCells`.

### Formes libres sur le plateau admin — 0.97.0-dev — 13 décembre 2026

Sélectionnez une entité sur le plateau admin puis ouvrez **Forme**. Cliquez sur
les hexagones pour modifier son occupation. La case dorée `[0,0]` reste fixe.
Le menu affiche les coordonnées relatives, permet de les copier ou de décoder
une autre liste, de tourner la forme par pas de 60° et de la refléter.
Les modifications sont immédiates. **Annuler** rétablit la forme initiale.

Dans `docs/js/data/entityNest.js`, la propriété `footprint` définit la forme
par des couples axiaux `[q,r]`. Par exemple, `footprint: [[0,0],[1,0],[0,1],[1,1]]`
occupe deux rangées décalées de deux cases. La taille est déduite des coordonnées.
Les cases doivent être reliées par les côtés, sans doublons, entièrement sur le
plateau et libres pour l’entité. **Exporter Entité** inclut la forme personnalisée.

### Catalogue des entités — 0.96.2-dev — 13 décembre 2026

Le jeu et les scripts de vérification chargent désormais le catalogue depuis
`docs/js/data/entityNest.js`. Le tableau exporté conserve le nom `entitesNest`.

### Taille des décors — 0.96.1.1-dev — 13 décembre 2026

Chaque couche du décor conserve sa classe de biome et reçoit une seule classe
de taille du plateau, `small`, `medium` ou `large`. Le fond, le sol, le premier
plan et les effets suivent les changements de biome et de taille. Les deux
plus grands scénarios automatiques utilisent `large`.

### Dépendances des modules — 0.96.1-dev — 12 décembre 2026

Les calculs de statistiques, les états du combat, la persistance et les composants
d'affichage ont des propriétaires distincts. Les consommateurs importent leurs
fonctions directement auprès de ces propriétaires. Les appels réciproques du
combat passent par des fonctions raccordées à l'initialisation, en conservant
un seul résolveur de dégâts et un seul ordonnanceur de tours.

Le vérificateur rejette les cycles d'imports, y compris les réexports et les
imports différés littéraux, ainsi que les écritures sur une variable importée.
Le dossier `entities/` reste l'unique domaine des modèles d'entités ; le plateau,
le rendu et les interfaces gardent leurs propres responsabilités.
Voir [les frontières des modules](docs/MODULES.md). Cette réorganisation n'ajoute
ni dépendance npm, ni boucle permanente, ni nouveau cache de combat ; elle ne
constitue pas à elle seule une promesse de gain de FPS.

### Catalogue et Codex — 0.96.0-dev — 12 décembre 2026

Les bases des entités jouables remplacent les valeurs extrêmes des anciens profils
de test, avec des budgets Power par famille et des Umbras offensives compatibles
avec leurs attaques. Les quatre profils administrateur restent identiques. Les
formules, attaques et poids historiques `power` du générateur restent inchangés :
ce poids de génération n'est pas le score Power additif affiché dans le Codex.
Le catalogue possède désormais un identifiant unique par modèle : la copie exacte
du Porc hybride est retirée, le second Porc magique reçoit le serial 14 et les
identifiants de sélection correspondent aux serials. Les instances continuent de
recevoir leur propre identifiant à la création.

Le Profil du Codex aligne son portrait sur le cadrage du combat. Le DPS garde son
cadre à droite des métadonnées et la vitesse reste sur sa ligne de réglages.
Le panneau des résurrections indique son propriétaire et rappelle son nom et son
niveau au survol. La progression retrouve sa vue de statistiques après un remontage
et ne crée plus de lignes orphelines directement dans la page. Les métadonnées des
sources de statistiques vivent dans un module de données indépendant ; les imports
du moteur et de l'interface ne dépendent plus de l'initialisation préalable de ce cache.
Le cache d'images conserve les durées et nombres de boucles natifs des GIF,
sans convertir les effets ponctuels en boucles infinies.
Les sauvegardes d'armure et de déplacement réutilisent les fragments d'armée
inchangés, comme les sauvegardes de PV. Les écritures restent immédiates ; les
réserves, couches d'armure et modifications externes restent prises en compte.

### Critiques des soutiens — 0.95.0-dev — 5 décembre 2026

Les soutiens ciblant une entité vivante utilisent les critiques de leur nature :
soins immédiats et périodiques, propagation magique, Anti-rupture et déplacement,
Anti-dissolution et Enphasage, ou Bénédiction prismatique temporaire. Les soins
perçants conservent le rapport des résistances ; les pénétrations et l’esquive
sont ignorées. La distance et l’invisibilité alliée conservent leurs atténuations.
La surcharge magique soigne le lanceur ; au contact, elle soigne aussi la cible
avec le montant réduit. Les effets temporaires suivent la pause et la reprise.

Soif de sang récupère une portion des PV effectivement retirés ou restaurés par
les attaques ; les dégâts d’une invocation soignent son maître. Ambidextrie et
Équilibre restent compatibles selon les règles des essences. Les attaques
équilibrées excluent leurs soins de l’aggro. Aucun équivalent d’Umbra n’est créé.
Les pictogrammes de soutien réutilisent les images existantes avec des filtres,
et les propriétés du Codex expliquent les conversions positives.

### Attaques : sélection au-dessus du titre — 0.94.3.1-dev — 5 décembre 2026

Dans le Codex, la sélection des attaques occupe toute la largeur en haut du
panneau, avant le titre et les détails. Chaque carte place le nom à droite de
la vignette ; la sélection est indiquée par un contour rouge discret.
Le nom et le fond de la carte permettent de sélectionner l’attaque. Les
pastilles d’activation, les essences et les réglages de priorité restent
indépendants. Sur un panneau étroit, les cartes passent à la ligne.

### Profils administrateur isolés — 0.94.3-dev — 5 décembre 2026

Les profils `mouche-admin`, `porc-admin`, `grouille-doigt-admin` et
`grouille-doigt-multi-admin` conservent leurs statistiques, niveaux et attaques.
Le dernier possède Quick Attack, Soin et Résurrection. Leurs identifiants sont
uniques ; le Grouille-Doigt jouable reste une copie indépendante à équilibrer.
Ils sont accessibles au catalogue et à la boutique admin, exclus des starters,
des armées normales et des récompenses aléatoires. En mode normal, recrutement,
spawn et consultation sont bloqués. Désactiver le mode admin arrête un combat
contenant ces profils et les retire du plateau et des fiches ouvertes ; leurs
instances sauvegardées restent disponibles lors de la réactivation du mode admin.
Le Marécage Scripté utilise désormais le porc physique jouable existant.
Aucun rééquilibrage des autres statistiques de base n’est appliqué.

### Fuite, Codex et interactions tactiles — 0.94.2-dev — 4 décembre 2026

Une fuite réussie efface le HUD en fondu pendant 0,4 seconde, puis lance le départ
de l’entité. Les animations et leurs délais suivent la pause du combat.
Le Codex élargit sa première colonne, ouvre Stats sur Umbras par défaut et place
cet onglet en premier. Le titre du Profil affiche le portrait avec son cadre sbire.
Les anciens contours doubles deviennent des bordures simples et les panneaux du
Codex reprennent les traits sobres du menu. La pause active atténue le voile et
la brume latérale pour laisser le plateau plus lisible.

Le glisser-déposer tactile s’applique aussi aux équipements, objets de boutique,
d’inventaire et de sacoche, avec les mêmes règles que sur ordinateur et le paysage
automatique. Les Umbras des fiches d’attaque ouvrent uniquement leurs conditions
d’activation par les essences ; leur nom dans cette aide ouvre la fiche Umbra.

### Portrait : contours lumineux conservés — 0.94.1.1-dev — 4 décembre 2026

Le portrait conserve son fond d’aura diffus et retrouve les ombres lumineuses
animées sur la silhouette de l’entité. Les deux effets partagent les couleurs,
les priorités et le nettoyage des auras actives ; le socle garde son rendu propre.

### Helpers : ouverture simple et une seule fiche principale — 0.94.1-dev — 4 décembre 2026

Dans le Codex et Battle Infos, un clic affiche immédiatement l’aide ; chaque
survol attend deux secondes, sur le nom, le pictogramme comme sur la valeur.
Le mode de consultation accélérée et son délai de réinitialisation sont supprimés.
Une nouvelle aide principale remplace la précédente et ses sous-détails, même
si elle était épinglée ou en cours de fondu : deux fiches d’Umbra principales
ne se superposent plus. Cliquer à nouveau sur la même source conserve sa fiche.
Les fondus progressifs et la protection des clics pendant l’apparition restent actifs.
Fureur sanguinaire et les autres longues fiches gardent leur largeur de carte ;
leur contenu défile dans la hauteur disponible, y compris les prérequis d’essences
et les calculs dépliés. Le titre et la fermeture restent accessibles.

### Power : barème indépendant et export de partie — 0.94.0-dev — 4 décembre 2026

Le fichier `docs/js/data/powerBareme.js` centralise les tarifs : déblocage puis
valeur par point pour les 27 Umbras et 91 statistiques, variantes renforcées
comprises, prix des objets, des effets et des 20 attaques du catalogue.
Modifier une valeur puis recharger le jeu suffit. Par exemple, Fureur sanguinaire
utilise `deblocage: 500, valeur_par_point: 5` ; mettre le déblocage à 100 donnera
150 Power pour 10 points. Une quantité nulle ne paie aucun déblocage.

L’entité additionne ses sources propres, ses attaques et ses équipements ; les
gains dérivés des Umbras et les bonus d’équipement ne sont pas recomptés dans les
statistiques. Chaque équipement conserve son prix nominal, usure et consommation
comprises. Les attaques ont un prix indépendant du porteur ; une variante est
comparée à sa définition sur un profil fixe, sans synergie avec l’entité.
L’exemple PP 10 + 5, PP+ 4, Vigueur 5 vaut **747 Power**, hors autres propriétés.

Les lignes administrateur affichent leur détail au survol. Aucun calcul Power ni
rafraîchissement périodique ne s’exécute pendant un combat, reprise comprise.
Le bouton **Télécharger Power de la partie** produit `PowerPartie.json` hors combat :
barème, entités, attaques, équipements et objets conservés dans la partie, sources,
totaux par armée et propriétés sans tarif. Objets et attaques sont déjà inclus
dans leur entité ; aucun grand total entre armées ne les additionne deux fois.
Les prix restent des conventions d’équilibrage. Les niveaux indicatifs et seuils
de qualité ne remplacent pas la génération actuelle de difficulté.

### Choix d’entité : cadre des attaques — 0.93.54.1-dev — 4 décembre 2026

Les miniatures d’attaque des cartes de départ reprennent le cadre décoratif
des fiches d’attaque. Seuls le contour et ses quatre coins sont ajoutés ;
les images, descriptions et interactions de sélection restent identiques.

### Helpers : survols harmonisés et clics protégés — 0.93.54-dev — 4 décembre 2026

Dans le Codex et Battle Infos, les pictogrammes suivent la même attente de
2 secondes que les noms et valeurs. Le mode de consultation instantané se
termine 0,5 seconde après la disparition complète du dernier helper. Les aides
restent cliquables dès leur apparition et pendant le recentrage d’une carte
Umbra épinglée, pour que le clic n’active pas un élément placé dessous.

### Informations : menus latéraux harmonisés — 0.93.53.2-dev — 4 décembre 2026

Les boutons Histoire et Caractéristiques de combat reprennent le style compact
du menu Stats : mêmes dimensions, pictogrammes et états actif et survolé.
Leur disposition verticale et les deux vues Informations sont conservées.

### Portrait : fond d’aura diffus — 0.93.53.1-dev — 4 décembre 2026

Dans le portrait du Codex, la lueur d’aura devient un cercle légèrement flouté
derrière l’entité et son socle. Elle conserve les couleurs et priorités des auras
actives, avec une faible opacité, sans dessiner de halo sur leurs contours.

### Helpers : remise à zéro après disparition — 0.93.53-dev — 4 décembre 2026

Le mode de survol instantané se réinitialise 1 seconde après la disparition
complète du dernier helper. Une aide encore ouverte ou en cours de fondu, y
compris une sous-aide, retient le démarrage du compte à rebours. La fermeture
par Échap suit également ce délai.

### Espacement entre essences — 0.93.52.4-dev — 4 décembre 2026

Les cadres des slots restent séparés horizontalement et verticalement, dans les
fiches d’attaque et leurs miniatures. Les attaques avec deux colonnes de slots
par côté disposent de davantage de place ; leurs miniatures passent à la ligne
si nécessaire pour conserver des cadres entiers et espacés.

### Helpers : fondus plus lents — 0.93.52.3-dev — 4 décembre 2026

Dans le Codex et Battle Infos, les fondus d’apparition et de disparition durent
désormais 500 ms. Cette durée s’applique aussi aux sous-aides et au recentrage
des cartes Umbra épinglées.

### Espacement des slots d’essences — 0.93.52.2-dev — 4 décembre 2026

Les slots s’écartent de l’illustration d’attaque. Leur cadre doré dépasse le cercle
du slot et n’est plus coupé par son masque, tout en laissant passer les clics.
Le décalage est adapté aux petites miniatures.

### Cadre des slots d’essences — 0.93.52.1-dev — 4 décembre 2026

L’image `docs/media/assets/misc/essence-cadre.png` se superpose aux slots d’essences
des attaques, dans leurs fiches et miniatures. Le cadre reste fixe au-dessus des
animations et laisse passer les interactions avec les châsses.

### DPS total et lecture des attaques — 0.93.52-dev — 4 décembre 2026

Le DPS précède la vitesse d’attaque sur une ligne juste au-dessus des timers.
Venin et Incinération affichent un DPS total : impact direct, poison et brûlure,
avec les paramètres actuels des effets. L’estimation utilise une cadence moyenne
d’impact et respecte rafraîchissement, cumul, décroissance et extinction ; le helper
détaille les contributions et les hypothèses. Les calculs du combat restent inchangés.
Les deux textes d’effet de nature des attaques inertes sont éclaircis.

### Helpers : fondus et remise à zéro — 0.93.51-dev — 4 décembre 2026

Dans le Codex et Battle Infos, les helpers et leurs sous-aides apparaissent et
disparaissent progressivement en 200 ms. La fermeture attend la fin du fondu
avant de retirer la carte, qui cesse immédiatement de capter les interactions.
Le mode de survol instantané se réinitialise après 2 secondes sans aide visible ;
l’attente initiale sur les noms et chiffres reste de 3 secondes. Les fondus
respectent la préférence de réduction des animations.

### Popups d’équipement sur les portraits — 0.93.50-dev — 4 décembre 2026

Les gains d’équipement retrouvent leur popup sur le grand portrait du Codex,
avec la nouvelle structure du socle et de la silhouette. Les soins et dégâts
d’objet utilisent également le bon ancrage ; les miniatures d’armée conservent
leurs retours de soin et de dégâts. Le centrage reste correct sur mobile.

### Portraits larges — 0.93.49.1-dev — 4 décembre 2026

Les silhouettes larges peuvent dépasser légèrement la colonne centrale, jusqu’à
40 px de chaque côté, pour occuper davantage le portrait. Le socle garde sa largeur
et son appui centré ; les emplacements d’équipement restent visibles et accessibles
devant l’illustration, sur ordinateur comme sur mobile.

### Miniatures des altérations d’attaque — 0.93.48.3-dev — 4 décembre 2026

Les effets d’état des attaques affichent leur illustration devant leur nom,
avec un fin contour dans la couleur de l’effet. Les fiches, descriptions compactes
et helpers réutilisent les images et couleurs du catalogue commun.

### Appui des portraits sur leur socle — 0.93.48.2-dev — 4 décembre 2026

Le point d’appui des portraits, dont le Souverain des Blattes, se place exactement
à mi-hauteur du socle pour corriger la perspective. Cet alignement suit la taille
du socle sur ordinateur, mobile et après redimensionnement.

### Helpers : consultation progressive — 0.93.48-dev — 4 décembre 2026

Dans le Codex et les fiches Battle Infos, les pictogrammes ouvrent leur aide
immédiatement au survol. Noms et chiffres affichent le curseur d’aide et attendent
3 secondes, ou s’ouvrent directement au clic. Une attente accomplie active les
survols instantanés ; ce mode persiste tant qu’une aide reste affichée, même
épinglée, et cesse après 3 secondes sans aide. Les sous-aides suivent ces règles.

Cliquer sur un déclencheur ou sur l’aide la maintient ouverte. Une croix discrète
ferme l’aide et ses détails ; le clic extérieur ferme les aides et Échap les ferme
toutes en annulant les ouvertures en attente. Le clavier et le tap restent directs.
Les menus inventaire, boutique, essenceur et les autres vues gardent leurs survols.
Les temporisations sont annulées au retrait de la vue et pendant un déplacement.

### Vitesse et DPS réunis — 0.93.47.1-dev — 4 décembre 2026

La vitesse d’attaque utilise `picto-attackspeed.svg` et rejoint le DPS juste sous
le bloc rôle, cible, portée et nature, avant la description. Le DPS perd son cadre
en haut à droite. Les soins conservent leur indicateur HPS au même emplacement,
avec les valeurs et les helpers existants.

### Fiches d’attaque compactes — 0.93.46.4-dev — 4 décembre 2026

La description et les timings suivent le contenu présent, sans lignes vides
réservées à des informations absentes. La colonne d’illustration
et les espacements sont resserrés. Dans l’onglet Caractéristiques de l’attaque,
les apports sont regroupés par thème, sans titres visibles ; les valeurs et leurs
helpers sont conservés.

### Portraits et unités du Codex — 0.93.46.3-dev — 4 décembre 2026

Le socle descend de 15 px et adapte sa largeur à la silhouette. Les portraits
utilisent davantage la hauteur disponible, sans étirement ; leurs auras suivent
le corps affiché, y compris celui du Souverain des Blattes. Les entités sans
emplacement d’équipement récupèrent les marges latérales inutilisées.
L’aperçu d’attaque du profil reçoit les coins dorés et une illustration plus grande,
accompagnée de châsses plus discrètes.

Les unités longues de régénération en combat, de seuil d’exécution et de bonus
mystique passent sous leur libellé. Les valeurs restent sur une ligne et les helpers
conservent les explications complètes.

### Cadre des illustrations d’attaque — 0.93.46.2-dev — 4 décembre 2026

L’illustration principale de la fiche d’attaque reprend les quatre coins dorés du
portrait, reliés par un trait discret. Le cadre laisse accessibles les châsses,
la priorité et les commandes de l’attaque sur ordinateur et mobile.

### Socle des entités dans le Codex — 0.93.46.1-dev — 4 décembre 2026

Les portraits du Codex reposent sur le socle de pierre et sont entourés des quatre
ornements dorés. Chaque silhouette ajuste sa taille et son ancrage pour poser ses
pieds sur le socle, dont la position reste stable lorsque le nom change ou se replie.
Le placement s’adapte à la largeur disponible, y compris sur mobile ; les équipements
et les auras restent accessibles autour de l’entité.

### Maîtrise et Indestructibilité — 0.93.46-dev — 4 décembre 2026

Un impact entièrement annulé par Indestructibilité accorde le point de maîtrise
d’impact, sans point critique supplémentaire. Les critiques ayant déjà endommagé
l’armure conservent leurs deux points ; le cooldown et les effets restent inchangés.

Dans les fiches d’attaque, les flèches des phases ont la même hauteur que le
séparateur du cooldown. Les titres, pictogrammes et bandeaux d’effets sont plus discrets.

### Présentation harmonisée des fiches d’attaque — 0.93.45.1-dev — 4 décembre 2026

Les fiches conservent des emplacements communs pour l’illustration, les données,
la description et les colonnes d’effets. L’illustration est centrée sur la maîtrise.
La vitesse d’attaque précède les phases reliées par des flèches ; le cooldown reste séparé.
Le DPS retrouve un cadre discret aux couleurs de la nature et la description un séparateur.
La typographie des effets est harmonisée. Les introductions sont grises, sans saut
de ligne imposé et davantage espacées des données.

### Fiches d’attaque et recherche admin — 0.93.45-dev — 4 décembre 2026

La durée globale devient une ligne « Vitesse d’attaque » sous les phases, avec
un helper : préparation et exécution, auxquelles s’ajoute la récupération au
corps à corps. Les en-têtes Effet de nature, Modificateurs et Critiques disposent
d’un bandeau discret teinté selon la nature de l’attaque.

En mode admin, les recherches des catalogues, de la boutique et de l’inventaire
acceptent les identifiants existants et les chiffres des références préfixées
(par exemple `12` pour `i12` ou `a12`). Les recherches numériques sont exactes ;
les variantes qui partagent un identifiant restent toutes accessibles.

### Menu des effets d’attaque — 0.93.44.3-dev — 4 décembre 2026

Les menus Effets des attaques utilisent désormais `picto-effect-menu.svg`,
avec la couleur de leur onglet.

### Lores des entités : corrections de langue — 0.93.44.2-dev — 4 décembre 2026

Correction de l’orthographe, des accords et de la ponctuation dans les lores
des entités et leurs textes courts. Le sens, le ton et la mise en paragraphes
sont conservés.

### Fiches d’attaque : présentation allégée — 0.93.44.1-dev — 4 décembre 2026

La fiche conserve ses informations avec des séparations fines, sans cadres
imbriqués, textures ni lueurs décoratives. Les réglages admin sont repliés par
défaut sous les durées et restent ouverts pendant leur édition. Les accents
suivent toujours la nature de l’attaque. Les accès aux caractéristiques utilisent
désormais `picto-statistiques.svg`, y compris dans les onglets du Codex et de Soul.

### Cristaux permanents : vitesse et allègement — 0.93.44-dev — 4 décembre 2026

Le cristal Vitesse améliore désormais la vitesse de base en pourcentage : +2 %
divise le délai entre actions par 1,02. Les gains successifs se cumulent.
Le cristal Poids allège du nombre de points annoncé, avec un signe négatif dans
sa fiche et le retour de gain. Ces modifications persistent après recalcul et
rechargement. Les cristaux de dégâts hybrides sont retirés : les natures combinées
restent produites par les trois puissances de base. La résonance est conservée.

L’écran Résurrections présente sous son titre le suivi des vies consommées et
de leur rechargement.

### Admin : ressources et commandes de statut — 0.93.43-dev — 4 décembre 2026

La recherche et les commandes de l’entité passent sous Général, Carac et Statut.
Statut regroupe les HP, l’armure et les déplacements actuels, puis les commandes
Dégâts, Soins, Altérations et Entraves. Dégâts et soins utilisent 10 % des HP maximum
par défaut, ou le dernier montant configuré pour cette action. Les options
permettent aussi de régler les paramètres des effets issus du catalogue du jeu.
Les impacts, protections, effets temporaires, pause, décès et résurrection utilisent
les mécanismes existants ; la validation conserve les changements survenus depuis
l’ouverture du formulaire, notamment les dégâts des effets périodiques.

La jauge de vie de la liste d’armée est légèrement plus fine (11 px) et la colonne
de l’entité du Codex passe de 29 % à 31 % de largeur.

### Fiches d’attaque : présentation et teintes de nature — 0.93.42.4-dev — 4 décembre 2026

Le titre et l’activation surplombent le portrait et la maîtrise, les quatre
caractéristiques, le DPS/HPS et les cinq durées en chevrons. Les onglets Effets,
Umbras et Caractéristiques précèdent les panneaux encadrés Effet de nature,
Modificateurs et Critiques. Le pictogramme de temps global utilise `picto-globalTime.svg`.
Les accents des cadres, fonds et onglets reprennent la palette de la nature
affichée et se mettent à jour lors du choix d’attaque ou d’un changement d’essence.
Les valeurs, helpers et commandes existants sont conservés.

### Jauge de vie : zones manquantes côté HP — 0.93.42.3-dev — 4 décembre 2026

La jauge affiche, de gauche à droite, les HP actuels, les HP manquants en gris,
la capacité retirée par la Corruption prismatique en noir, puis l’armure en bleu.
Le vide reste du côté des HP, sans déplacer l’armure lors d’une perte de vie ou
d’un soin. Les proportions, les valeurs et la couleur d’alerte des HP sont conservées.

### Codex : aperçu d’attaque et onglets explicites — 0.93.42.2-dev — 4 décembre 2026

L’aperçu d’attaque du profil est plus compact : titre aligné sur la description,
caractéristiques sur deux colonnes et durées accompagnées de leurs pictogrammes.
Les onglets Effets, Umbras et Caractéristiques affichent un pictogramme d’effet
neutre, celui des Umbras et un pourcentage en gras. Leur introduction suit
l’attaque sélectionnée et rappelle le rôle de sa nature pour les Umbras actives.
Les helpers de caractéristiques du résumé retrouvent leurs sources détaillées,
et l’Éveil utilise désormais son pictogramme dédié.

### Codex : espacement du résumé — 0.93.42.1-dev — 4 décembre 2026

La marge supérieure du sous-menu Profil passe à −5 px pour rapprocher le résumé
des ressources de la jauge de vie.

### Codex : menus intégrés et vue Résurrections — 0.93.42-dev — 4 décembre 2026

Les petits menus Profil/Résurrections et Caractéristiques/Umbras sont intégrés aux
panneaux, sans bande latérale réservée ni fond coloré distinct. Résurrections
remplace toute la vue de gauche, portrait, équipements et ressources compris ;
Profil les rétablit. Le menu apparaît seulement pour une entité possédant un
système de résurrection, y compris les vies rechargeables momentanément épuisées.
Il suit les changements de vies et revient au profil si le dernier système disparaît.

### Admin : ressources actuelles de l’entité — 0.93.41-dev — 4 décembre 2026

L’onglet Général de l’entité sélectionnée propose HP actuels, Armure actuelle et
Déplacements actuels, avec saisie numérique et boutons −/+. Valider applique les
réserves et actualise les compteurs ; changer d’entité abandonne le brouillon.
Les HP restent compris entre zéro et leur maximum, tandis que les déplacements
conservent leurs possibilités de dépassement et de dette. Les ressources des
équipements suivent les mêmes règles que dans le jeu et sont conservées après
recalcul ou rechargement, sans modifier la sauvegarde joueur hors session admin.

### Jauge de vie et d’armure : HP manquants visibles — 0.93.40.1-dev — 4 décembre 2026

La jauge partagée du Codex et du combat conserve les proportions basées sur les
HP maximum et l’armure actuelle. Les HP perdus laissent une zone vide, même si
l’armure dépasse les HP maximum : elle ne s’agrandit plus pour combler les dégâts.
Le soin remplit à nouveau cet espace. La capacité retirée par la Corruption
prismatique reste distincte.

### Remise à zéro admin : réserve de déplacements — 0.93.40-dev — 3 décembre 2026

Une entité remise à zéro en admin conserve sa réserve de déplacements à 0/0 :
les recalculs ne lui rendent plus la capacité implicite de 1. Cette règle reste
valable après duplication ou rechargement. Les gains explicites, leur aperçu et
la recharge quotidienne continuent de fonctionner, sans recharge gratuite lors
d’un recalcul. Les entités ordinaires conservent leur réserve de base habituelle.

### Création d’entités admin : dépôts et ressources — 0.93.39-dev — 3 décembre 2026

Les dépôts du catalogue admin sont réservés au créateur d’entités et ne sont plus
interprétés comme des identifiants d’objets par l’inventaire. La création réessaie
une fois les ressources indisponibles, comme le chargement d’un niveau : une image
d’interface absente ne bloque plus le spawn. Un sprite d’entité inutilisable
continue d’annuler la création et de libérer sa case ; les fichiers manquants
restent identifiés dans la console.

### Codex : apparition successive des améliorations — 0.93.38.2-dev — 3 décembre 2026

Les améliorations confirmées sur une entité du Codex apparaissent une par une,
espacées de 250 ms, avec le même système de popups que les dégâts. Les pictos,
couleurs et valeurs sont conservés ; plusieurs boosts successifs gardent leur
ordre, y compris les gains identiques. La séquence suit le temps de l’interface
pendant une pause et s’arrête quand le portrait disparaît ou est remplacé.

### Codex : menus fixes, jauges et pictogrammes — 0.93.38.1-dev — 3 décembre 2026

Caractéristiques et Umbras utilisent deux boutons fixes à droite du panneau Stats.
Un second menu fixe, près du portrait, bascule entre Profil et Résurrections :
seul le contenu sous la jauge de vie change, et les réserves de vies restent
actualisées. Les deux menus disposent d’une bande réservée, indépendante du
défilement, sur ordinateur et en paysage automatique sur mobile.

Les jauges de vie partagent un cadre doré discret à ornements latéraux. Le résumé
du portrait affiche des valeurs sans suffixes + ou X, conservés dans les sources
des helpers. Éveil, poids, XP et volonté alignent leurs pictos et leurs valeurs ;
l’éveil utilise un disque blanc, et l’XP reprend le pictogramme Soul.

Les boutons, textes et helpers du Codex, de l’inventaire et de la boutique partagent
les pictogrammes d’équipement, de consommable et d’entité. Le pictogramme Essence
rejoint les vues d’essences et l’Encensseur. Les clics d’achat de l’Encensseur ne
sont plus interceptés par le conteneur de ses onglets. Les tests de Fureur sanguinaire
et des sources de cristaux suivent les pictogrammes et la provenance actuels.

### Raccordement des effets des Umbras — 0.93.38-dev — 3 décembre 2026

Astralité transmet maintenant la limite de l’entité aux déclenchements du cooldown
et du Retour astral. Les soins dus sont calculés sans boucle par HP, avec les mêmes
échéances et la même quantité totale, y compris après une pause.
Résurrection améliorée suit la courbe d’Intelligence et la limite du propriétaire :
son supplément tend vers 79 points de pourcentage, ajouté aux 20 % natifs.
La carte affiche uniquement ce supplément ; le helper conserve le soin total.
Précision et le pourcentage de départ de Mouvement ne sont plus arrondis dans le moteur.
MAX utilise le plafond propre de Retraite agile et d’Orfèvre.

Les vies supplémentaires utilisent des groupes de réserves ayant la même histoire
pour éviter une allocation par vie. Consommation, ancienneté, recharge parallèle,
recalcul, stockage et reset conservent leurs règles, y compris après la 999e vie.
Le détail visuel présente jusqu’à 128 vies prêtes et 128 en recharge avec les totaux
complets. Les puissances et dégâts critiques sont protégés contre le débordement
numérique ; la limite de représentation de Number n’est pas un plafond de gameplay.
Les barèmes validés de Hâte, Retraite agile et du nombre de vies sont conservés.

### Constitution et Intégrité : résistances unifiées — 0.93.37-dev — 3 décembre 2026

Les résistances normales, + et X partagent un total en points, puis une conversion
commune en réduction des dégâts, qui approche 99 %. Constitution/Force et
Intégrité/Intelligence conservent leurs ratios, leur bonus direct et les règles
de limite et de dépassement de l’entité. Les points continuent de progresser
sans plafond de jeu. Les anciens calculs de repli et les mélanges de points et
de pourcentages sont retirés du jeu et du mode Maj du laboratoire.
Les affichages initiaux, leurs actualisations et les helpers utilisent la même
conversion, avec un paramètre distinct pour chaque nature et un arrondi visuel.
La pénétration reste proportionnelle à la résistance de la cible, bornée par
le palier débloqué de Brise-corps ou Brise-esprit. Les cartes conservent le total
fourni par l’Umbra ; le total de l’entité reste dans les helpers.

### Codex : Objets, caractéristiques et profil — 0.93.36-dev — 3 décembre 2026

Le nouvel onglet Objets partage les filtres et actions de l’inventaire et ne
présente que les consommables et équipements. Ses boutons reprennent le style
sobre du Codex, avec leurs pictogrammes. Le petit menu sous le portrait et le
sous-menu Détails disparaissent ; les ressources restent visibles, avec un
compteur de déplacements simple. Le nom permet d’éditer le surnom au clic et
son aide apparaît au survol ; le niveau est affiché à côté.

Les équipements occupent des colonnes plus grandes, proches des bords, avec
des objets centrés ; au-delà de dix emplacements, ils utilisent deux colonnes
par côté. Le survol d’un nouvel emplacement pendant un glisser-déposer conserve
sa position. Les gains d’équipement apparaissent sur le grand portrait ; les
soins et dégâts d’objets utilisent les effets du combat sur ce portrait et sur
la bonne miniature visible de l’armée.

Stats rassemble Caractéristiques et Umbras. Les titres des helpers suivent
cette terminologie ; rôle, cible, portée et nature portent le titre
« Caractéristique d’attaque ». Le résumé des Umbras rapproche pictos et valeurs,
sépare les trois types et renomme Soutien en Utilitaire. Les listes de
caractéristiques sont plus compactes et les Umbras centrées. Les helpers
séparent les caractéristiques juxtaposées par un trait vertical.

Le titre redondant de la page Attaques est retiré. Le sélecteur des attaques
se place au-dessus de la miniature, sur une ou deux lignes. Les ornements des
Umbras sont ancrés à leur pictogramme, y compris dans Soul.

Les attaques affichent le temps global de préparation, exécution et récupération,
bonus et malus compris, à côté du cooldown, et le picto dédié à Courte portée.
La navigation conserve son alignement entre les pages. Un trait discret prolonge
le début du menu ; le lore perd son cadre et présente des paragraphes justifiés,
centrés dans la colonne, avec des lettrines dorées.

### Codex : résurrections dans le profil — 0.93.35.1-dev — 3 décembre 2026

L’onglet Résurrections rejoint Profil, Équipement et Consommables sous le portrait.
Il reprend les vies fanées, supplémentaires et éternelles, leur disponibilité et
leur recharge, avec actualisation lors des consommations et changements de stats.
Seule la partie basse change ; le portrait, les équipements et la jauge restent en
place. Le doublon disparaît de Stats → Détails. Les quatre onglets restent sur une
ligne et les flèches des groupes de statistiques utilisent une taille de 8 px.

### Codex : profil partagé, attaques et statistiques — 0.93.35-dev — 3 décembre 2026

Profil, Attaques et Stats conservent le portrait, les équipements et les ressources
à gauche, avec les mêmes dimensions de panneau à droite. Sous le portrait, les
onglets Profil, Équipement et Consommables donnent accès aux inventaires. Le résumé
du profil répartit statistiques, Umbras et bilan de combat en colonnes, avec les
variantes + et X et des liens vers leurs pages. Les décès restent en tête du bilan,
suivis des cinq autres compteurs les plus élevés, classés par ordre croissant.

La fiche d’attaque regroupe rôle, cible, portée et nature sur deux colonnes et place
l’activation près du nom. Les propriétés occupent l’onglet Effets, ouvert par défaut,
à côté d’Umbras et Stats. Le bloc Critiques exige une source de chance critique
effective pour l’attaque et l’autorisation des règles du moteur ; il disparaît
entièrement sinon. La page Stats reprend la colonne de profil et rassemble ses
anciens sous-menus dans Détails, à côté de Statistiques et Umbras.

Les helpers des Umbras inutilisables distinguent une essence seule, sans autre
couleur, du nombre requis lorsque plusieurs couleurs sont présentes. Chaque essence
est indiquée en vert si enchâssée, en jaune si disponible dans l’inventaire et en
rouge si manquante. Les disponibilités sont relues à l’ouverture du helper.

### Profil : ressources et équipement mieux répartis — 0.93.34.1-dev — 3 décembre 2026

Les ressources occupent deux colonnes sous la jauge ; l’éveil, le poids et l’XP
partagent une rangée. La régénération journalière remplace celle en combat dans
ce résumé, avec le montant calculé par le jeu. Les emplacements d’équipement
remplissent les colonnes proches du portrait du bas vers le haut, jusqu’à cinq
par côté en format compact, avant d’ajouter les colonnes extérieures.

### Profil compact et sélection du starter — 0.93.34-dev — 3 décembre 2026

Le profil place les équipements autour du portrait, avec une place réservée aux
auras de résurrection. Les ressources, l’éveil, le poids et l’XP sont regroupés
sous la jauge. À droite, les informations de possession et de rôle accompagnent
l’identité ; les statistiques essentielles, les Umbras et le bilan cumulé
précèdent l’aperçu d’attaque. Les emplacements nombreux se répartissent sur deux
colonnes de chaque côté du portrait. Dans le starter, chaque picto, nom et valeur
reste sur une même ligne ; un clic dans le fond vide retire la sélection maintenue.

### Maîtrise d’arme : alignement du pictogramme — 0.93.33.2-dev — 3 décembre 2026

La fiche Maîtrise d’arme utilise l’alignement et les dimensions communs aux
pictogrammes Umbra. L’ancien décalage vertical est supprimé dans le titre
et sur la ligne « Confère », ainsi que dans les détails de la fiche.

### Attaques : séparateurs des contributions — 0.93.33.1-dev — 3 décembre 2026

Des traits verticaux discrets séparent les colonnes de Stats et les groupes
d’Umbras en bas de la fiche d’attaque. Ils suivent le nombre de colonnes et
disparaissent dans la présentation sur une seule colonne.

### Starters : fiche maintenue au clic — 0.93.33-dev — 3 décembre 2026

Un clic dans une fiche de starter la maintient ouverte après le départ du pointeur.
Le survol des autres fiches reste disponible sans changer la sélection ; cliquer
dans une autre fiche déplace le focus. La sélection au clavier conserve le même
comportement et le bouton « Sélectionner » permet toujours de valider le starter.

### Attaques : disposition précédente, tailles réduites — 0.93.32.2-dev — 3 décembre 2026

La présentation précédente des attaques est rétablie : nom et nature à gauche,
caractéristiques sur leurs lignes dans la fiche et deux encadrés de critiques.
Seules les tailles de texte réduites sont conservées : noms à 14 px et valeurs
des propriétés à 12 px.

### Attaques : identité regroupée et typographie compacte — 0.93.32.1-dev — 3 décembre 2026

Le nom de l’attaque apparaît dans la fiche principale, suivi d’un bandeau regroupant
le rôle, la cible, la portée et la nature avec leurs pictos et helpers. La colonne
gauche conserve les propriétés sans répéter le nom et la nature. Les titres
principaux passent à 14 px et les textes et valeurs des propriétés à 12 px. Les
critiques reprennent les lignes compactes, avec les valeurs alignées à droite.

### Stats : sélection personnelle et remise à zéro — 0.93.32-dev — 2 décembre 2026

Le bouton (i) alterne entre toutes les statistiques et les catégories choisies.
Sans sélection personnelle, il masque ou révèle tout, même après avoir rouvert
chaque catégorie manuellement. Un double-clic efface les choix de l’entité affichée
et replie ses catégories ; les réglages des autres entités restent conservés.
Le survol du bouton indique cette remise à zéro.

### Stats : catégories repliables par entité — 0.93.31-dev — 2 décembre 2026

Chaque catégorie possède une flèche pour afficher ou masquer ses lignes. Une
catégorie fermée indique leur nombre en petit et en gris près du titre. Le bouton
(i) du titre Statistiques affiche tout, puis restitue les catégories choisies.
Le mode et la sélection sont mémorisés séparément pour chaque entité, même après
rechargement. Les compteurs suivent les statistiques ajoutées ou retirées.

### Stats : typographie du sous-menu Attaque — 0.93.30.14-dev — 2 décembre 2026

La petite fiche Attaque adopte les mêmes textes et valeurs à 12 px que les
statistiques voisines. Le nom de l’attaque passe à 14 px et les titres de nature
et de critique à 13 px. Le lien vers la fiche complète reprend la taille courante.

### Codex d’armée : noms sur deux lignes — 0.93.30.13-dev — 2 décembre 2026

Les noms longs remontent sur une deuxième ligne au-dessus de la jauge. La barre,
le niveau, les déplacements, les compteurs et la puissance restent à leur place.
Les points de suspension apparaissent seulement lorsque le nom dépasse les deux
lignes disponibles.

### Durées d’attaque : pictogrammes colorés — 0.93.30.12-dev — 2 décembre 2026

Les durées de cooldown, préparation, exécution et récupération, ainsi que la
vitesse des projectiles, utilisent désormais les cinq pictogrammes SVG « -colo ».

### Codex d’armée : alignement de la barre de ressources — 0.93.30.11-dev — 2 décembre 2026

Le nom, la puissance et les déplacements restent sur la ligne au-dessus de la
jauge. Le niveau est centré sur la barre et les compteurs de vies et d’armure
sont alignés dessous. Les noms longs sont tronqués sur une ligne. La jauge
conserve ses proportions PV/armure et reçoit une bordure grise discrète.

### Tableaux de statistiques : chiffres alignés à droite — 0.93.30.10-dev — 2 décembre 2026

Les valeurs des colonnes Stats sont alignées sur leur bord droit, avec une place
adaptée aux libellés et aux unités longues. Les cellules numériques partagées
reprennent cet alignement dans les attaques, le profil, les Umbras, les aperçus
et les tableaux de sources des altérations. Les chiffres utilisent une chasse
fixe lorsque la police le permet, sans modifier les calculs ni les arrondis.

### Codex : onglets alignés sur les panneaux — 0.93.30.9-dev — 2 décembre 2026

Le fond du Codex reprend le dégradé discret sur noir. Les cinq onglets sont
jointifs, de même hauteur et accolés au bord supérieur des panneaux. Toutes
les pages partagent cet alignement, y compris Attaques et le rapport de combat.

### Codex : thème commun aux cinq pages — 0.93.30.8-dev — 2 décembre 2026

Profil, Attaques, Stats, Soul et Informations partagent le fond charbon, les cadres
gris chaud, les titres blanc cassé et les mêmes états de navigation. Les sous-onglets
et les panneaux reprennent ces finitions. Chaque page conserve sa disposition,
ses illustrations, ses graphiques et les couleurs utiles des statistiques et natures.
Le résumé Profil applique également la limite de deux décimales aux valeurs affichées.

### Brise-corps et Brise-esprit : noms et pictogrammes — 0.93.30.7-dev — 2 décembre 2026

Les passives de Brutalité et d’Inflexion prennent les noms Brise-corps et
Brise-esprit. Les fiches et les helpers utilisent leurs pictogrammes dédiés
picto-broken-body.svg et picto-broken-mind.svg, fournis sans retouche.
Le laboratoire reprend les mêmes noms.

### Brutalité : pictogrammes d’origine rétablis — 0.93.30.6-dev — 2 décembre 2026

Les pictogrammes de Brutalité et de Briser les corps retrouvent leur état
antérieur. Les variantes restent des propositions JPG, en attente d’un choix.

### Brutalité : pictogramme d’origine clarifié — 0.93.30.5-dev — 2 décembre 2026

La main et les tracés d’origine sont conservés. Trois petits éclats se fondent
avec la paume et les fragments gardés reçoivent un contour rouge pour améliorer
leur lecture sur fond sombre. Briser les corps utilise un pictogramme distinct
d’os fracturé dans la fiche et ses helpers.

### Attaques : disposition de référence — 0.93.30.4-dev — 2 décembre 2026

Les durées et la commande d’activation retrouvent leur place à droite, sous la
description. L’illustration reprend ses proportions et la maîtrise reste en
dessous avec une jauge plus épaisse. Les cadres gris chaud, les séparateurs fins
et les titres blanc cassé harmonisent la page autour de cette disposition.

### Stats : petit onglet Attaque — 0.93.30.3-dev — 2 décembre 2026

La fiche d’attaque de la colonne gauche commence en haut du panneau. Les propriétés
sont regroupées sur deux colonnes, les statistiques et les sélecteurs d’attaque
sont compacts, et le critique affiche son résumé. Le bouton « Gérer cette attaque »
ouvre toujours la fiche complète. Les fiches longues défilent dans leur colonne.

### Umbras : cartes centrées et Indestructibilité — 0.93.30.2-dev — 2 décembre 2026

Les petites fiches Umbra centrées disposent d’une largeur minimale commune de
540 px et de davantage d’espace intérieur. Indestructibilité s’élargit, puis
gagne encore de la largeur lorsque tous les calculs sont ouverts, pour afficher
son contenu sans défilement dans les formats testés. La fermeture devient une
croix discrète, sans cercle rouge, avec la même surface cliquable.

### Attaques : présentation harmonisée — 0.93.30.1-dev — 2 décembre 2026

La page Attaques adopte un fond charbon, des cadres bronze discrets et des titres
blanc cassé. Les propriétés, la maîtrise, les réglages admin et les onglets
Umbras/Stats partagent ces finitions. L’illustration est agrandie et les durées
occupent une ligne commune sous l’illustration et la description, avec la commande
d’activation. Les statistiques compactes et les couleurs des natures sont conservées.

### Briser les corps / Briser les esprits — 0.93.30-dev — 2 décembre 2026

Brutalité et Inflexion débloquent chacune des planchers de résistance adverse :
0, −10, −50, −100, puis −250, −500, −1 000, −2 500… sans dernier palier.
Le score de déblocage vaut les points effectifs de l’Umbra × 0,5 × son ratio
progressif ; l’attribut ne participe pas au déblocage. Les seuils de gains et
la limite propre à l’entité restent appliqués.
Au premier palier négatif, le plafond de pénétration est levé : le score de
Brutalité/Force ou d’Inflexion/Intelligence devient directement un pourcentage.
Au-delà de 100 %, la résistance de la cible peut devenir négative, bornée par
le palier. Le palier ne soustrait rien à lui seul. La courbe de résistance en
miroir transforme cette valeur négative en augmentation des dégâts.
Les passives exclusives affichent leur plancher, avec score et prochain palier
en helper. Leurs calculs centrés se mémorisent séparément ; les noms restent
sans dégradé. Les valeurs des cartes restent propres à l’Umbra et leurs helpers
donnent le total de l’entité. Le laboratoire suit le même calcul.

### Attaques : statistiques compactes — 0.93.29.2-dev — 2 décembre 2026

La vue Stats des attaques réduit la taille des textes et pictogrammes. Chaque
ligne aligne son picto, son nom et sa valeur, avec des espacements resserrés.
Les marges et séparations des groupes de propriétés de l’attaque sont réduites.

### Titres sobres des statistiques — 0.93.29.1-dev — 2 décembre 2026

Les titres du panneau Statistiques adoptent un blanc légèrement chaud. Chaque
sous-catégorie est soulignée par un trait fin et discret, avec un espacement
régulier entre les groupes.

### Starter : survol complet et largeur de fiche — 0.93.28.3-dev — 2 décembre 2026

Le survol de la zone sous le portrait affiche aussi les descriptions du starter.
La fiche garde une marge intérieure à gauche et à droite ; la jauge partagée
tient compte de ses bordures pour rester dans la largeur disponible, sans
défilement horizontal.

### Statistiques : deux décimales maximum — 0.93.28.2-dev — 2 décembre 2026

Les valeurs affichées dans les statistiques, leurs aperçus et les helpers
partagent un format limité à deux décimales, sans zéros superflus. Cette limite
inclut les pourcentages, durées, ratios, calculs détaillés et gains de statistiques.
Les valeurs du moteur, les sources et les entrées des formules gardent leur précision.

### Starter et Codex : jauge partagée — 0.93.28.1-dev — 2 décembre 2026

Le starter et la liste « Vos Entités » utilisent le même bloc de ressources,
avec la jauge combinée HP/armure et le texte des HP intégré. L’encart biseauté
au-dessus de la jauge affiche les déplacements ; l’armure et les vies figurent
en dessous. Les compteurs et les mises à jour réutilisent les fonctions existantes.

### Attaques : sélecteur Umbras / Stats — 0.93.28-dev — 2 décembre 2026

La zone des Umbras d’une attaque propose deux vues : Umbras et Stats. Les
statistiques affichées respectent les composantes et propriétés de l’attaque,
avec leurs aides propres ; les apports autonomes restent visibles sans Umbra.
Le choix est conservé pendant la navigation entre attaques. Les deux listes
s’excluent, sur ordinateur comme sur mobile avec paysage automatique.
Le fournisseur de bonus Vitalité transmet aussi le minimum et l’arrondi en HP
entiers, conformément au moteur. Les suites des helpers et du système de
statistiques suivent les courbes et présentations actuelles.

### Brutalité et Inflexion : pénétrations progressives — 0.93.27-dev — 2 décembre 2026

La Pénétration physique X utilise Brutalité et Force ; la Pénétration magique X
utilise Inflexion et Intelligence. Les ratios de base restent 1 et 0,5 et suivent
les courbes communes, avec la limite propre à chaque entité. La conversion
99 × score / (98 + score) remplace l’ancien barème qui atteignait 99 % à 150.
Les variantes normales restent des pourcentages fixes ; les variantes + activent
le ratio fixe de leur attribut, compté une seule fois avec les apports X.
Les apports fixes s’ajoutent dans le plafond total de 99 %. Le combat consomme
le pourcentage final, sans seconde conversion ni arrondi entier prématuré.
Les cartes montrent uniquement le bonus de l’Umbra ; les helpers donnent le
total de l’entité et les calculs centrés restent mémorisés séparément. Le
laboratoire propose les deux Umbras, leurs anciennes formules et les nouveaux
calculs, ainsi que les conversions réversibles avec leurs attributs respectifs.

### Statistiques classées et précision des helpers — 0.93.26-dev — 2 décembre 2026

Le panneau Statistiques distingue les attaques physiques, perçantes et magiques,
les défenses physiques et magiques, les protections, la survie et les utilitaires.
Les sous-titres suivent les statistiques présentes, y compris après un changement
d’équipement ou de prévisualisation, sans recréer les lignes conservées.
Les aides restent propres aux statistiques, sans carte ni lien de helper Umbra.
Les contributions aux durées gardent leur précision jusqu’à l’affichage ; leur
somme correspond au calcul du moteur. Dans les cartes Umbra, les nombres des
statistiques X reprennent le gradient de leur intitulé, y compris les totaux.

### GIF de VFX : respect des lectures d’origine — 0.93.25-dev — 2 décembre 2026

Le chargeur conserve les données des GIF, leurs délais de trames et leur nombre
de lectures. Il ne transforme plus les effets ponctuels en boucles infinies :
les effets continus gardent les boucles prévues dans leur fichier. Chaque nouveau
déclenchement conserve sa lecture indépendante, à partir des ressources en cache.

### Critiques : résumé en une phrase — 0.93.24.1-dev — 2 décembre 2026

Dans les propriétés de l’attaque, l’encart critique affiche une courte phrase
propre à sa nature, par exemple « Applique la corruption prismatique. ».
Le rappel du bonus chiffré disparaît de cet encart. Les explications complètes
restent accessibles dans « Voir les détails » ; les statistiques sont conservées.

### Mouvement : déplacements supplémentaires progressifs — 0.93.24-dev — 2 décembre 2026

Maîtrise du Déplacement accorde un socle de +3 déplacements maximum puis suit
les courbes communes et le seuil de l’entité jusqu’à +100 pour l’Umbra seule.
Les capacités natives et les apports directs s’ajoutent : le total peut dépasser
100. L’Agilité détermine la fraction de ce bonus disponible au départ. Avec 10
Mouvement / 10 Agilité, le bonus vaut +2 au départ et +5 au maximum ; avec 1 500
dans chaque stat et un seuil de 1 500, il vaut +94 / +96. Marathonien et Trailer
progressent vers 99 %, sans perdre leurs décimales de probabilité.

La réserve propre conserve son allocation journalière ; le bonus de Mouvement
s’ajoute une fois à l’initialisation et lors du renouvellement journalier.
Recalcul, aperçu, équipement, entrée en combat et restauration ne rechargent pas
les déplacements dépensés. Dettes, stocks supplémentaires et surplus sont
préservés. Les helpers distinguent les apports « + » du total, avec le détail du
départ sur une ligne et un seul sous-helper ouvert.

### Vitalité : HP et régénération progressifs — 0.93.23-dev — 2 décembre 2026

Vitalité fournit des HP maximum X et de la Régénération journalière X, renforcés
par la Force. Les variantes autonomes normales restent fixes ; les variantes +
utilisent le ratio fixe de Force, compté une seule fois avec les apports X.
Les HP réunissent +1 par point, un ratio Vitalité de base 1 et un ratio Force de
base 0,5 ; le minimum initial reste +10 HP, sans plafond à +400. La régénération
conserve 5 % à 150 Vitalité / 150 Force et continue vers 99 % des HP maximum par
jour, toutes sources comprises. Les HP sont arrondis en entiers ; le plafond du
soin est arrondi à l’inférieur pour ne jamais dépasser 99 %. La régénération
minimale du moteur reste séparée du bonus de l’Umbra. Limites, seuils, aperçus,
helpers et laboratoire New partagent les mêmes calculs ; Old reste historique.

### Propriétés d’attaque : fiche par nature — 0.93.21.3-dev — 2 décembre 2026

La colonne de gauche du Codex présente les propriétés dans l’ordre Effet de nature,
Modificateurs, puis Critiques. Les chances, le supplément et les conséquences du
coup critique sont réunis ; les explications détaillées se déplient sur place.
Cadres, reliefs et fonds sont réalisés en CSS, sans image décorative. La teinte
reprend la couleur de la nature, notamment le jaune pour les attaques perçantes.
Les valeurs calculées, les pictogrammes et les aides existantes sont conservés,
avec rafraîchissement lors des changements d’attaque, d’essence ou de statistiques.
La vue reste défilable et utilisable en paysage automatique sur mobile.

### Starter, compteurs du Codex et titres des helpers — 0.93.21.2-dev — 2 décembre 2026

Le bouton « Sélectionner » est centré à cheval entre le portrait et le panneau de
détails. Un espace réservé préserve la lisibilité du nom et des statistiques,
sur ordinateur comme sur mobile.
Les HP, l’armure et les déplacements du starter affichent une jauge avec leurs
valeurs courantes et maximales. Dans « Vos Entités », les déplacements passent
près du nom et l’armure sous la barre de vie. Les titres des sous-helpers des
Umbras conservent le suffixe + ou X de la statistique décrite.

### Aides dédiées aux statistiques — 0.93.21-dev — 2 décembre 2026

Dans les colonnes Attaque, Défense et Utilitaire, chaque aide décrit la statistique
sélectionnée. Les doubles coups, l’indestructibilité, l’ésotérisme, l’invisibilité
et la transe n’ouvrent plus la fiche complète de leur Umbra. Le niveau maximum
dispose aussi d’un titre statistique. Les détails numériques et les aperçus
conservent cet effet précis, en modes joueur et admin.
Les aides du temps de tour, du poids, des déplacements et des régénérations
précisent leurs valeurs et leurs conditions. La colonne Umbras conserve ses fiches.

### Icônes masquées pendant la consultation du Codex — 0.93.19.5-dev — 2 décembre 2026

Le groupe `menu-player-icons` disparaît lorsqu’une fiche du Codex est ouverte,
pour ne plus recouvrir son contenu. Il réapparaît automatiquement à la fermeture
de la dernière fiche, y compris après une comparaison de deux entités. La liste
d’armée seule conserve ses icônes de navigation.

### Noms des effets de Hâte — 0.93.19.4-dev — 1er décembre 2026

Les cinq effets sont renommés Préparation hâtive, Cooldown hâtif, Exécution hâtive,
Vitesse des projectiles hâtive et Récupération hâtive dans la carte de Hâte,
ses helpers et le laboratoire. Les ratios, attributs et calculs restent identiques.

### Déplacements de départ : détail sur une ligne — 0.93.19.3-dev — 1er décembre 2026

Le détail de la réserve de départ affiche uniquement le pourcentage du maximum
et le résultat entre parenthèses, par exemple « 38 % du max (2 déplacements) ».
Les deux lignes de calcul intermédiaire disparaissent de la carte.

### Focus dans la colonne Umbra et fermeture — 0.93.19.2-dev — 1er décembre 2026

La fiche Umbra ouverte au clic se centre maintenant sur sa colonne
`codex-colomn-3 umbra`, en conservant sa taille de lecture et les fondus.
Elle reste contenue dans le cadre de jeu. Une croix apparaît en haut à droite
pour fermer la fiche et ses sous-détails sans quitter le Codex ; le clic dans
le vide et Échap restent disponibles. Le centrage suit les redimensionnements
et le paysage automatique mobile.

### Focus Umbra centré et sortie des starters — 0.93.19.1-dev — 1er décembre 2026

Au clic, une fiche Umbra déjà visible s’efface près de sa source avant de réapparaître
progressivement au centre du cadre de jeu. Le même nœud conserve ses calculs et ses
sous-détails ; les rafraîchissements et redimensionnements préservent le centrage.
Le clic dans le vide referme la fiche. Une fermeture, un changement de carte ou le
retrait de sa source annule la transition, et les animations réduites sont respectées.

Les détails d’un starter disparaissent désormais en fondu dès que le pointeur sort
de la carte, même après un clic sur le portrait ou une attaque. Le choix reste
sélectionné et ses détails reviennent au survol suivant. Le relâchement d’un appui
tactile ne ferme pas la carte, pour conserver la validation sur mobile.

### Attributs propres à chaque effet de Hâte — 0.93.19-dev — 1er décembre 2026

Hâte retrouve la répartition des attributs de son fonctionnement d’origine :
Intelligence pour la préparation et le cooldown, Force pour l’exécution et la
vitesse des projectiles, Agilité pour la récupération. Le moteur lit maintenant
l’attribut correspondant à chaque effet ; les points, le ratio, le pictogramme
et la couleur de sa contribution suivent cet attribut dans les cinq détails.
Les statistiques autonomes + utilisent également l’attribut de leur effet.

La répartition est définie une seule fois dans le catalogue commun et réutilisée
par le moteur, le système de statistiques, les helpers et le laboratoire New.
Les coefficients, courbes, limites et plafonds sont ceux du calcul rétabli en
0.93.17. Les choix d’affichage des détails et les totaux d’entité dans les helpers
sont conservés.

### Maîtrise du Déplacement — 0.93.18.1-dev — 1er décembre 2026

La passive exclusive de Mouvement devient « Maîtrise du Déplacement » et utilise
le nouvel asset `picto-master-deplacement.svg`. Son titre affiche les déplacements
de départ / maximum avec le pictogramme Déplacements, puis une description de la
passive. Les détails et calculs existants restent en dessous ; le compteur reprend
leurs valeurs sans nouveau calcul de combat.

### Collectionneur à la première ouverture — 0.93.18-dev — 1er décembre 2026

La chance d’obtenir l’équipement d’un coffre ou d’un cadavre est désormais tirée
à sa première ouverture, avec le meilleur bonus Collectionneur des membres vivants
de l’armée à cet instant. Repérer un butin ne consomme plus ce bonus : le joueur
peut attendre de l’améliorer, au risque de perdre un coffre encore fermé s’il est
détruit. Le résultat, même négatif, reste fixé après fermeture et rechargement.
Les coffres verrouillés ou détruits ne déclenchent pas ce tirage.

Chaque récompense mémorise sa découverte. Les loots déjà vus se réaffichent
immédiatement ; seuls ceux encore masqués reprennent la séquence à 300 ms.
Le pop-in et l’explosion Collectionneur ne sont pas rejoués, même après rechargement.
« Tout ramasser » révèle les récompenses restantes et les collecte sans attendre.
Le halo rose permanent derrière le sprite est légèrement plus grand et lumineux.
Le coffre Collec chest conserve son contenu de démonstration prédéfini.

### Survol des cartes de départ — 0.93.17.4-dev — 1er décembre 2026

Le survol de la miniature agrandit légèrement la carte et révèle progressivement
ses détails : Stats, Attaque, puis Emplacements d’équipement. Le détail reste
consultable lorsque le pointeur descend dans la carte et disparaît en fondu à la
sortie. Le clic conserve la carte sélectionnée ; le clavier et le toucher permettent
toujours de l’ouvrir et de valider le choix. Les détails masqués ne reçoivent pas
le focus, et la réduction des animations reste respectée.

L’image de l’entité passe de 136 à 172 pixels de haut. Les emplacements réutilisent
le fond hexagonal du Codex, à la place des sacs. Les fiches longues défilent sous le
portrait tout en gardant le bouton de sélection accessible.

### Cartes de départ progressives — 0.93.17.3-dev — 1er décembre 2026

Les portraits des starters passent de 96 à 136 pixels de haut. Le contenu apparaît
progressivement : portrait, Stats, Attaque, puis Équipements lorsque l’entité dispose
d’emplacements. Des titres et séparateurs distinguent les rubriques ; les emplacements
disponibles ou les objets déjà équipés sont présentés après l’attaque.

Les cartes sont légèrement élargies pour garder les informations de départ et le
bouton Sélectionner visibles. Les fiches plus longues défilent à l’intérieur de la
carte. L’apparition tient compte du fondu de démarrage et respecte la réduction des
animations, sans modifier la sélection, la sauvegarde ni les règles de combat.

### Déplacements : passive exclusive de Mouvement — 0.93.17.2-dev — 1er décembre 2026

La carte regroupe les déplacements maximum et les déplacements courants de départ
dans une seule passive exclusive « Déplacements ». Marathonien X et Trailer X
restent à l’extérieur de cet encart. Les calculs et leurs détails sont conservés.

### Carte Mouvement et réserve de départ — 0.93.17.1-dev — 1er décembre 2026

La carte Mouvement regroupe le pourcentage et les charges de départ dans une seule
ligne « Déplacements au départ », affichée en disponible / maximum. Son détail
conserve les deux étapes du calcul, avec le coefficient à deux décimales pour ne
pas confondre 38 % avec 40 %. Le sous-helper rappelle l’arrondi au supérieur.
Marathonien X et Trailer X restent deux capacités distinctes, présentées avec
leurs chances et une courte explication. Le nom Trailer est conservé dans toute
la carte. Les montants, courbes et règles de combat restent inchangés.

### Restauration du calcul précédent de Hâte — 0.93.17-dev — 1er décembre 2026

La révision Hâte de 0.93.16 est annulée : le calcul partagé retrouve la somme
Hâte × ratio de Hâte + Intelligence × ratio d’Intelligence. Chaque contribution
retrouve ses propres points et son pictogramme dans les cinq détails de calcul.
L’Intelligence reste le seul attribut de cette version de Hâte.

Le retour est complet : anciens coefficients, minimum de préparation à 1,5 %,
réductions bornées à 95 %, vitesse des projectiles bornée à +1 900 %, délais
arrondis en millisecondes et cumul multiplicatif de l’exécution avec la vitesse.
À 150 Hâte et Intelligence : préparation 61,1 %, autres délais 25 %,
projectiles +33,33 %. Combat, estimations, helpers et laboratoire New utilisent
à nouveau ce calcul. Les choix d’affichage mémorisés et les totaux d’entité
dans les helpers sont conservés.

### Rapport de bataille et pictos de Robustesse — 0.93.16.4-dev — 1er décembre 2026

Le bouton du rapport de bataille utilise `picto-battle-rapport.svg`, à gauche de
l’XP dans le HUD supérieur. Le rapport reste fermé par défaut et s’ouvre au clic
ou au clavier ; le bouton indique son état et reste accessible pendant la pause.
Présence imposante utilise `picto-armor-aggro.svg`. Ces deux ressources sont ajoutées
au catalogue d’assets UI. Armure solaire devient « Armure de l’aube » dans les helpers
et les laboratoires, sans changement de mécanique.

### Attaques des starters en ligne — 0.93.16.3-dev — 1er décembre 2026

Le bloc d’attaque du starter aligne maintenant les images à gauche et le nom,
les propriétés et la description à droite. Les vignettes des différentes attaques
restent sélectionnables dans la colonne de gauche.

### Sélection des starters compacte — 0.93.16.2-dev — 1er décembre 2026

Les fiches de départ présentent les PV, l’armure, la vie bonus lorsqu’elle existe et
le mouvement courant/maximal, puis les trois puissances d’attaque et les trois
autres scores positifs les plus élevés (hors ressources, poids et durée du tour).
Le portrait réduit et les descriptions d’attaque simplifiées tiennent dans le cadre
du jeu, avec un sélecteur pour les entités possédant plusieurs attaques. Les détails
des propriétés et effets restent consultables dans leurs helpers.

Le titre « Nouvelle partie : sélectionnez un starter » est agrandi, le voile noir
sur la carte est renforcé et les niveaux, l’inventaire et les menus restent masqués
jusqu’à la validation du choix. La sélection conserve son fonctionnement au clic,
au clavier et au toucher, ainsi que sa sauvegarde après rechargement.

### Présentation des butins Collectionneur — 0.93.16.1-dev — 1er décembre 2026

Les butins apparaissent désormais à 300 ms d’intervalle. L’équipement Collectionneur
arrive après les récompenses ordinaires : son pop-in déclenche simultanément un
flash rose et une explosion de 24 étincelles de butin, plus grandes et plus visibles.
Une boule rose floutée derrière le sprite remplace le cadre lumineux ; le pictogramme
Collectionneur reste présent.

Le coffre de démonstration se trouve dans Admin → Spawn → Misc → Chest → Collec chest.
Son entité est un sbire recrutable pour que « Tout ramasser » fonctionne sur l’ensemble
de la démonstration. La fermeture nettoie les effets et délais, et la préférence de
réduction des animations reste respectée.

### Hâte centrée sur la préparation — 0.93.16-dev — annulée en 0.93.17

La préparation utilise le score Hâte × 0,30 × courbe de Hâte × courbe
d’Intelligence ; les autres effets utilisent 0,01. Sans Hâte, aucun bonus
n’est généré, même avec Intelligence ou une statistique +. Les bonus fixes
restent autonomes. Les limites de l’entité et les rendements de dépassement
restent ceux du système commun ; la préparation garde son minimum de 1,5 %
avec Hâte.

La réduction vaut 100 × score / (98 + score) : elle tend vers 100 % à l’infini.
Le facteur de durée 98 / (98 + score) est conservé sans arrondi en millisecondes,
y compris pour le combat, le DPS/HPS, les helpers et les doubles attaques.
L’affichage peut indiquer MAX sans rendre instantanée une durée positive.
La vitesse des projectiles vaut +100 × score / 98 %, sans plafond ; son facteur
se cumule par multiplication avec celui de l’exécution.

À 150 Hâte et Intelligence : préparation 61,11 %, autres délais 4,98 %,
projectiles +5,24 %. À 1 500 dans les deux avec une limite de 1 500 : 99,76 %,
93,25 % et +1 381,38 %. Le laboratoire New partage ces calculs. Les cartes
montrent l’apport de Hâte, les helpers le total de l’entité ; les choix de calcul
restent mémorisés individuellement.

### Apparition des butins et Collec chest — 0.93.15-dev — 1er décembre 2026

Les récompenses ordinaires des coffres et dépouilles apparaissent dans leur ordre,
une par une, à 110 ms d’intervalle. Les équipements obtenus grâce à Collectionneur
arrivent ensuite : quinze étincelles de butin à la couleur de la statistique
éclatent, puis l’équipement apparaît avec un pop-in. La présentation réutilise
les particules existantes sans changer les tirages ni les récompenses enregistrées.

La fermeture nettoie les animations et délais ; « Tout ramasser » passe la séquence.
Le menu fonctionne pendant une pause du combat et respecte la préférence de
réduction des animations. Dans Admin → Spawn → Misc, « Collec chest » crée par
double clic ou glisser-déposer un coffre avec trois récompenses ordinaires et un
équipement Collectionneur de démonstration, indépendamment du taux de butin réel.

### Repère visuel des butins Collectionneur — 0.93.14.1-dev — 1er décembre 2026

Un équipement obtenu grâce au bonus Collectionneur porte une ombre à la couleur
de la statistique et son pictogramme dans le butin et la fiche de l’objet.
Le marquage utilise le tirage d’origine : il apparaît uniquement si la chance
de base aurait échoué. Les équipements garantis par la base de développement
à 100 % ne sont donc pas marqués. L’origine est conservée après réouverture,
ramassage et rechargement, y compris pour les dépouilles.

### Collectionneur raccordé aux butins — 0.93.14-dev — 1er décembre 2026

Collectionneur de guerre augmente désormais la probabilité d’obtenir l’équipement
d’un coffre ou d’une dépouille. Le meilleur bonus des membres vivants de l’armée A
s’ajoute au taux de base, avec un maximum de 100 %. Les morts, les fuyards et les
aperçus de progression non validés ne contribuent pas. Les versions autonomes et
la version X utilisent les calculs du système de statistiques commun.

Le taux de base reste à 100 % pour le développement et devient configurable dans
`balanceData.loot.equipmentBaseChancePercent`. Aucun équipement supplémentaire
n’est créé : une future base de 20 % avec un bonus de 40 % donnera 60 % de chance.
Le résultat est enregistré une seule fois ; rouvrir ou recharger un butin ne
relance pas son tirage. Les autres catégories de récompenses restent inchangées.

### Maîtrise d’arme : Charge exclusive et statistiques X — 0.93.13-dev — 1er décembre 2026

Charge est la seule passive exclusive de cette Umbra. Ses emplacements progressent
avec les points de Maîtrise d’arme et la courbe commune, sans apport de Force.
La capacité totale est limitée à 18 emplacements, y compris les emplacements de
base et les autres bonus. Le plafond est appliqué aux emplacements réels ; les
malus de Charge restent pris en compte.

Orfèvre armurier et Collectionneur de guerre restent autonomes en normal et + ;
l’Umbra active leurs versions X. La Force apporte leur renforcement, avec sa
courbe progressive en X et un ratio fixe en +. À 150 points de Maîtrise d’arme et
150 de Force : 9 emplacements, +41 % d’efficacité et +40 % de collection. À 1 500
points avec un seuil de 1 500 : 18 emplacements, +97,24 % et +96,01 %.
Les bonus directs s’ajoutent une seule fois ; l’amplification des équipements
conserve son calcul avant amplification, sans boucle de renforcement.

Les cartes distinguent les deux statistiques X du bloc de Charge. Les helpers,
les commandes de calcul et Index 14 utilisent les mêmes résultats que le moteur.
La carte s’ajuste sans défilement intérieur sur ordinateur et mobile.
Le calcul de Collectionneur est migré ; son utilisation par la génération des
butins n’est pas ajoutée dans cette mise à jour.

### Hâte : Intelligence et délais progressifs — 0.93.12-dev — 30 novembre 2026

Les cinq effets de Hâte suivent les courbes communes de Hâte et d’Intelligence,
avec une pondération 2:1. Force et Agilité ne renforcent plus cette Umbra.
À 150/150 : −61,1 % de préparation, −25 % de cooldown, d’exécution et de
récupération, +33,33 % de vitesse des projectiles. À 1 500/1 500, limite 1 500 :
−93,98 %, −90,09 % et +908,86 % respectivement. La préparation conserve son
minimum de 1,5 % au premier point. Les rendements de dépassement de la limite
restent ceux du système commun ; les anciens arrêts à 150 points disparaissent.

Le bonus de vitesse divise désormais la durée après réduction d’exécution :
à 150/150, un trajet de référence de 1,6 s dure 0,9 s. Les délais cumulés restent
plafonnés à 95 % de réduction. La vitesse possède le plafond correspondant
(+1 900 %) ; elle n’est plus confondue avec une réduction limitée à 95 %.
La carte affiche les seules contributions de Hâte, les helpers exposent les
totaux de l’entité. Les calculs individuels restent centrés et mémorisés ; seuls
les noms des stats X portent un dégradé. Le laboratoire compare l’ancien barème
aux calculs partagés du jeu.

### Occultisme : invisibilité progressive — 0.93.11-dev — 30 novembre 2026

Occultisme et Agilité renforcent désormais l’invisibilité, l’évitement du ciblage,
l’esquive temporaire et le critique de sortie selon les courbes et limites communes.
À 150/150 : 65 % d’invisibilité, 98 % d’évitement, +75 points d’esquive et +25 points
de chance de critique. À 1 500/1 500, limite 1 500 : 96,93 %, 98,98 %, +1 334 points
et +93,60 points de chance de critique. Les probabilités tendent vers 99 % ; les
points d’esquive n’ont aucun plafond. La chance totale de critique reste limitée à 99 %.
La carte regroupe les six paramètres d’Invisibilité, conserve les choix de calcul
individuels et présente le total de l’entité dans les helpers. Le laboratoire
compare les anciens barèmes aux courbes partagées. Discrétion, Fragilité des ombres,
la détection adverse et le ciblage forcé de la dernière cible restent applicables.
Après rechargement d’un combat en pause, les bonus temporaires d’esquive et de
critique retrouvent leur retrait normal à la fin de leur effet.

### Mysticisme : Transe mystique progressive — 0.93.10-dev — 30 novembre 2026

Les quatre paramètres de Transe mystique utilisent désormais les courbes et
limites communes. Mysticisme contribue deux fois autant que l’Intelligence
à points égaux. À 150/150, la transe conserve ses repères : 20 % de chance,
12 secondes, +199 % de vitesse de préparation et +60 % de dégâts. À
1 500/1 500 avec une limite de 1 500 : 90,26 %, 19,72 secondes, +388,59 %
et +2 577,57 %. La chance tend vers 99 %, la durée vers 20 secondes et
l’accélération vers +400 % ; les dégâts n’ont aucun plafond.

La carte regroupe ces quatre paramètres dans une seule passive exclusive,
avec leurs helpers et détails individuels. Le laboratoire compare les anciennes
valeurs aux nouvelles et détaille les contributions des deux sources. Sa limite
d’essai est modifiable par entité, sans modifier les réglages du jeu.
La préparation bénéficie de la transe pendant son activité ; le supplément de
dégâts concerne les attaques lancées sous cet effet. Aucun bonus ne s’active
sans Mysticisme.

### Robustesse : aggro sans plafond — 0.93.9-dev — 30 novembre 2026

Présence imposante additionne désormais ses apports progressifs de Robustesse et
de Force sans plafond ni asymptote à 99 %. Le repère de +49,50 % à 150/150 est
conservé ; à 1 500/1 500 avec une limite de 1 500, le bonus atteint +2 541,89 %.
Les limites et rendements de dépassement communs restent appliqués. Les bonus
autonomes ne sont plus plafonnés et la valeur n’affiche plus MAX.
L’armure conserve sa progression sans plafond fixe : 567 à 150/150, 22 875 à
1 500/1 500. Sa capacité de réserve et sa recharge solaire restent inchangées.
Le laboratoire accepte les pourcentages au-delà de 100 %, les convertit dans
les deux sens et permet de régler la limite de points pour Présence imposante.

### Robustesse : Présence imposante — 0.93.8-dev — 29 novembre 2026

Le plafond décrit dans cette version a été retiré en 0.93.9-dev.

Robustesse fournit aussi Présence imposante, qui augmente l’aggro générée par les
dégâts admissibles, soins et éliminations. Ses ratios de Robustesse et de Force
suivent les courbes et limites communes ; le total est plafonné à 99 %.
À 150 Robustesse et 150 Force (limite 150), le bonus est de +49,50 %.
Il reste actif sans armure restante et influence le ciblage des lords, sans
modifier les priorités des sbires. Armure solaire et Attaque équilibrée gardent
leur fonctionnement. La carte affiche l’apport propre de l’Umbra, les helpers
le total de l’entité ; les calculs restent mémorisés individuellement.
Le [suivi de l’idée d’aggro](docs/AGGRO_EN_RESERVE.txt) conserve l’ancien essai
et documente cette intégration dans Robustesse.

### Combat : perte de mouvement visible — 0.93.7.1-dev — 28 novembre 2026

Lorsqu’Exaust retire un mouvement, notamment après une rupture critique cinétique,
un « −1 » accompagné du pictogramme de déplacement jaune apparaît sur le corps de
l’entité, dans la zone des VFX. Aucun indicateur de perte n’apparaît si l’entrave
est résistée ou si la réserve ne permet pas de retirer un mouvement. Les pertes
successives ont des popups distincts, limités à trois visibles par entité ; leur
animation et leur expiration suivent la pause, le rechargement et la reprise.

### Mobile : déplacement au premier contact — 0.93.7-dev — 28 novembre 2026

Sur le plateau de combat, un simple contact saisit immédiatement l’entité :
l’attente de 300 ms disparaît et un glissement rapide n’annule plus le geste.
Un appui relâché sans glissement conserve le clic habituel, avec une tolérance
aux petits tremblements du doigt et sans consommer de déplacement. Les règles
de placement, le coût du déplacement et les annulations restent inchangés,
y compris en paysage automatique et pendant la pause tactique.

### Combat : cartes d’effets compactes et orientées — 0.93.6.5-dev — 28 novembre 2026

Les cartes des bonus et malus utilisent les nouveaux sprites plus étroits.
Leur taille minimale passe de 128 × 32 à 100 × 30 pixels, en conservant la taille
des pictogrammes et du texte. Côté B, le fond est inversé pour orienter ses
flèches vers l’entité ; le pictogramme et la durée restent dans leur sens de
lecture habituel, avec les marges adaptées.

Les noms d’effets apparaissent plus bas et plus près de l’entité, à droite pour
le camp A et à gauche pour le camp B. Le visuel « Overkill » est agrandi de 50 %.

### Statuts : quatre illustrations dédiées — 0.93.6.4-dev — 28 novembre 2026

Exaust, Gigantisme, Déphasage et Corruption prismatique utilisent leurs images
propres du dossier `media/assets/statuts/`. Les cartes en combat, leurs helpers
et les messages de statut partagent ces illustrations, préchargées avec le
niveau. Les visuels empruntés à Immobilisation, Bafouillage et Dissolution sont
remplacés ; Gigantisme possède désormais son image et sa couleur bronze.

### Critiques : encarts par nature et pictogrammes — 0.93.6.3-dev — 28 novembre 2026

Les propriétés de chaque attaque affichent à gauche un encart « Coup critique »
adapté à sa nature, avec les effets et les valeurs du porteur avant les protections
de la cible. L’encart suit les changements d’essences et distingue les attaques de
soutien, dont les critiques restent à définir. Le helper général renvoie vers ces
encarts. L’Umbra utilise `picto-crit-umbra.svg` ; les coups critiques neutres utilisent
`picto-crit-power.svg`. Les sept autres natures utilisent leurs pictogrammes dédiés
dans les encarts et dans les popups de combat, y compris les exécutions critiques.
Ces pictogrammes sont préchargés avec le niveau.

### Combat : fonds des bonus et malus temporaires — 0.93.6.2-dev — 28 novembre 2026

Les cartes des effets temporaires utilisent les fonds `battle-card-malus.png`
et `battle-card-bonus.png` du dossier `misc` : rouge pour les malus, vert pour
les bonus. Leur cadrage réserve la place du pictogramme et du temps restant.
Les deux images sont préchargées avec le niveau.

### Helpers des statuts : catégories explicites — 0.93.6.1-dev — 28 novembre 2026

Le helper en combat affiche « Altération d’état : Corruption prismatique ».
Les titres reprennent la catégorie du statut : altération d’état, entrave,
ou les deux lorsque nécessaire. Brûlure magique, Rupture et Dissolution sont
également présentées comme des altérations d’état, y compris après restauration.

### Équilibre : retrait de Présence équilibrée — 0.93.6-dev — 27 novembre 2026

Équilibre conserve la réduction d’aggro, Perception équilibrée et sa passive
exclusive Attaque équilibrée, avec leurs ratios, limites et plafonds existants.
L’augmentation d’aggro est retirée du combat, des cartes, du Codex, des choix
administrateur et du laboratoire. Aucune nouvelle passive ne la remplace.
Le rôle tank garde son multiplicateur d’aggro habituel.
L’idée et sa formule sont conservées dans [Aggro en réserve](docs/AGGRO_EN_RESERVE.txt),
avec la référence de l’implémentation à reprendre si une future décision le prévoit.

### Jauges : indication du retard spectral — 0.93.5.3-dev — 27 novembre 2026

Les jauges affectées par un critique spectral prennent le vert de cette nature
pendant le temps effectivement ajouté : 200 ms de retard donnent 200 ms en vert.
Les nouveaux reculs, y compris ceux de la brûlure spectrale, prolongent cette
indication. La couleur habituelle revient ensuite ; le retard de l’action reste
acquis, sans rattrapage. Préparation, exécution de mêlée, chargement du tour et
récupération sont concernés. La pause et le rechargement conservent le temps
d’indication restant ; les projectiles déjà lancés restent inchangés.

### Umbras : helpers et accès aux détails — 0.93.5.2-dev — 27 novembre 2026

Les 27 cartes donnent uniquement une définition courte sur les pictogrammes et
les montants de « Confère ». Le pictogramme, le nom et le X d’une statistique
ouvrent ensemble sa description. En mode joueur comme en admin, le bouton i
commande tous les détails et chaque triangle commande sa propre ligne. Leurs
survols indiquent « Voir tous les détails des stats » et « Voir les ratios de la
stat ». Dans les calculs, le pictogramme d’une Umbra reprend son introduction ;
les helpers des ratios et multiplicateurs n’affichent plus le total de l’entité.

### Résilience : progression et protections — 0.93.5-dev — 27 novembre 2026

Les résistances aux critiques, aux altérations et aux entraves partagent une
conversion à constante 98 et un plafond de 50 %, renforcées respectivement par
Force, Intelligence et Agilité. Résilience totale utilise la même constante,
son coefficient de 0,25 et le ratio de Force, avec un plafond de 25 %.
Les points, leurs limites propres et les ratios progressifs communs restent
la source du calcul. Les bonus autonomes partagent les plafonds de chaque effet.

Les jets d’annulation restent successifs : Résilience totale, puis résistance aux
entraves si nécessaire. Leur probabilité combinée ne dépasse pas 62,5 %. Le porc
à 50 Résilience, 1 Force et 3 Agilité passe ainsi de 62,53 % à 24,35 % d’annulation.
Les critiques conservent leurs dégâts de base ; les règles d’atténuation propres
aux altérations restent appliquées. Les helpers précisent ces rôles et affichent
les limites dans les détails ; le laboratoire Umbra utilise les mêmes réglages.

### Reprise du combat après un événement — 0.93.4-dev — 27 novembre 2026

Un nouveau combat réactive les survivants arrêtés à la fin du précédent, même
lorsqu’il commence sur le même plateau après un événement comme le Souverain des
Blattes. Les anciennes unités reprennent leurs tours avec les nouveaux arrivants.
Les morts restent inactifs ; les HP sont conservés. Un second appel de démarrage
pendant le combat ne réinitialise pas les tours et ne double pas leurs gains.

### Brûlure magique et renouvellement des résistances — 0.93.3-dev — 27 novembre 2026

Les flammes magiques passent à 85 % d’opacité. Leur pictogramme est filtré en bleu
sur le statut, le helper et le popup. Le helper distingue la réserve de dégâts de
la brûlure magique du feu ordinaire : durée, dégâts restants et dernier tick sont
affichés sans champs de décroissance inapplicables ni valeurs indéfinies.

Après restauration d’un combat, un ancien délai ne peut plus supprimer le bonus
de résistance d’une Rupture ou Dissolution renouvelée. Si ce bonus manque alors
que l’effet est encore actif, il est recréé en conservant ses charges. Les effets
expirés repartent avec de nouvelles charges ; leur nettoyage reste centralisé.

### Brûlure magique et popups d’impact — 0.93.2.1-dev — 27 novembre 2026

La brûlure magique réutilise un seul GIF de flamme, plus petit, bleuté et translucide,
avec une ombre de la couleur des dégâts magiques. Son popup indique « Brûlure
magique » et sa durée. Les cumuls ne multiplient pas les flammes.

Le dernier dégât apparaît immédiatement plus gros au centre de l’entité. Les dégâts
précédents deviennent plus petits et leur cascade monte moins haut. OVERKILL utilise
la même cascade, avec son pictogramme. La limite de huit popups par entité, leur
réutilisation et la reprise après pause sont conservées.

### Un seul sous-helper par carte — 0.93.2-dev — 27 novembre 2026

Ouvrir un sous-helper ferme le précédent, même s’il était épinglé. Un lien vers
un détail plus précis remplace le contenu du panneau, en conservant la carte
principale ouverte. Les valeurs restent actualisées et les commandes au clavier
ainsi que la fermeture au clic extérieur restent disponibles.

### Natures combinées dans l’admin — 0.93.1-dev — 27 novembre 2026

Le sélecteur de nature des attaques propose directement Prismatique, Spectrale
et Cinétique. Ces choix remplacent la famille précédente par les couleurs
correspondantes, avec les mêmes emplacements d’essences et la même sauvegarde
que les autres modifications d’attaque. Le choix actif reste coché à la réouverture.

### Carte Résilience sur petit écran — 0.93.0.1-dev — 27 novembre 2026

Sur les écrans de 400 px ou moins, les valeurs de la carte Résilience passent
à la ligne quand leur libellé et le bouton de calcul ne tiennent plus ensemble.
Les valeurs et les commandes restent accessibles sans débordement horizontal.

### Perçant, critiques par nature et Silence — 0.93.0-dev — 27 novembre 2026

Le perçant exploite la différence entre les résistances physique et magique après
pénétration : multiplicateur `1 + a × Δ / (100 + |Δ|)`, avec `a = 1,2` si Δ est
positif et `a = 0,9` sinon. L’armure et la protection ésotérique gardent leurs rôles.

Le bonus critique est réduit par la résistance critique avant de déterminer les
dégâts et propriétés. Les dégâts immédiats passent par l’armure. Le physique pur
gagne précision et vol de vie ; la magie pure convertit son supplément en brûlure
et le partage aussi en explosion entre les alliés adjacents de la cible, sur tout
le contour des grandes entités. Chaque explosion peut critiquer sur son propre
montant. Les ticks ne critiquent jamais. Une nouvelle brûlure critique redistribue
le reliquat et le nouvel apport sur sa durée, en conservant les sources.

L’hybride partage son supplément à 50/50 ; cinétique et spectral suivent les parts
d’essences. Le vol de vie suit la part physique, la brûlure la part magique.
Rupture/Dissolution atteignent dix charges : la résilience réduit le malus par
charge. Exaust retire un mouvement actuel ; Déphasage recule les timings actifs,
à l’impact spectral et sur ses ticks, hors projectiles, mouvements et cooldowns.
Corruption prismatique transforme le supplément en perte de PV maximum cumulable
pendant vingt secondes renouvelables. Elle ne peut pas tuer ; l’expiration restaure
la capacité sans soin. La portion tronquée apparaît en noir dans les barres.
Les critiques de soutien conservent leur comportement antérieur.

Silence interrompt la préparation et redémarre le cooldown complet du seul sort
interrompu. Les autres délais continuent et les attaques déjà parties se résolvent.

### Ésotérisme : courbes, protection perçante et cooldown — 0.92.7-dev — 27 novembre 2026

Ésotérisme utilise les ratios progressifs et le seuil de son propriétaire.
L’Agilité renforce la réduction magique ; la Force donne une chance d’étendre
la protection aux dégâts perçants, y compris lors d’une attaque purement perçante.
La réduction perçante vaut exactement la moitié de la réduction magique.
L’Intelligence réduit le cooldown commun de 5 secondes vers 2 secondes.
Une tentative échouée ne consomme pas ce délai. Le cooldown se fige pendant
la pause et le sommeil, se restaure au rechargement et disparaît en fin de combat.
Les cartes séparent les deux protections exclusives et leurs paramètres ; les
helpers et calculs admin reprennent les mêmes valeurs que le moteur.

### Équilibre : Présence équilibrée — 0.92.6-dev — 27 novembre 2026

Cet ajout a été retiré en 0.93.6-dev et conservé en réserve ; la description
ci-dessous documente cette ancienne version.

Présence équilibrée augmente l’aggro générée par les dégâts, les soins et les
éliminations. Ses ratios d’Équilibre et de Force suivent la progression commune
et la limite de l’entité, avec un plafond de 99 %. Le bonus multiplie le score
après la réduction d’aggro des dégâts, en conservant le multiplicateur du rôle
et l’exclusion des dégâts des attaques équilibrées. La carte montre uniquement
la contribution de l’Umbra ; le helper de valeur donne le total de l’entité.
La statistique, ses variantes et sa courbe sont disponibles dans le Codex,
l’administration et le laboratoire Index 14.

### Umbras : contributions et totaux dans les helpers — 0.92.5.1-dev — 26 novembre 2026

Les 27 cartes affichent uniquement les contributions de leur Umbra. L’encart
« Total fourni par l’Umbra » additionne son bonus direct et son renforcement.
Chaque helper de valeur présente le total de l’entité, y compris les helpers
des bonus directs, des renforcements et des paramètres de passives, même lorsque
les deux valeurs sont identiques. Les bonus autonomes et les bases communes
restent dans ce total ; les règles de combat et les sauvegardes ne changent pas.

### Ambidextrie : deux passives et ratios progressifs — 0.92.5-dev — 26 novembre 2026

La chance et les dégâts du deuxième coup utilisent les courbes propres
d’Ambidextrie et d’Agilité, selon la limite de l’entité. La chance approche 99 % ;
les dégâts conservent 20 % de base et progressent sans plafond. Les coefficients
fixes donnent 20 % de chance à 1/35, 12,4 % à 10/0 et 115 % de dégâts à 150/150.
Le moteur, les projections et les helpers partagent les mêmes calculs, sans les
anciens arrondis entiers des contributions. Les deux passives exclusives ont
chacune leur pictogramme encadré, leur description et leurs calculs admin.
La carte s’élargit et se repositionne pour rester visible sans défilement.

### Indestructibilité : bonus de régénération de l’Umbra — 0.92.4.3-dev — 26 novembre 2026

La carte et son calcul affichent uniquement la régénération accordée par
Indestructibilité. Les bonus fixes de la créature et les autres sources restent
comptés dans le total de l’entité, présenté dans le helper du chiffre avec les HP
rendus. Les calculs et les soins du combat restent inchangés.

### Peau indestructible : passive exclusive — 0.92.4.2-dev — 26 novembre 2026

Peau indestructible rejoint l’encadré des passives exclusives d’Indestructibilité,
avec son pictogramme encadré et son sous-helper de passive. Son calcul conserve
les contributions d’Indestructibilité et de Force ainsi que le plafond de 99 %.

### Fureur sanguinaire : carte plus compacte — 0.92.4.1-dev — 26 novembre 2026

La largeur de référence de la carte de Fureur sanguinaire passe de 960 à 640 pixels.
Les séparateurs internes d’Exécution sont retirés. Le séparateur avec son carré
central distingue Exécution, Démence sanguinaire et Voracité sanguinaire.

### Indestructibilité : courbes et cooldown — 0.92.4-dev — 26 novembre 2026

Indestructibilité totale utilise uniquement son propre ratio progressif et tend vers
99 %. Une annulation réussie déclenche un cooldown de cinq secondes, réduit par
la Force vers deux secondes. Son pictogramme, sa durée et son calcul sont affichés
dans la carte ; la pause, le sommeil et la sauvegarde/reprise conservent le délai.
Peau indestructible et la régénération suivent les courbes d’Indestructibilité et de
Force, avec un repère de 15 % à 150/150 et un plafond de 99 %. La régénération
réunit les sources normal, + et X sans double comptage et précise les HP rendus.
L’armure reste prioritaire ; la régénération débute au deuxième tour. Les calculs
restent centrés sous leur ligne, leurs choix mémorisés individuellement et les
dégradés réservés aux noms des statistiques X.

### Exécution : lecture hiérarchisée — 0.92.3.3-dev — 26 novembre 2026

La description d’Exécution explique son déclenchement sous le titre. La chance
est centrée sur sa propre ligne, puis le seuil de HP et les dégâts supplémentaires
occupent deux colonnes. Démence et Voracité ont chacune une ligne complète.

### Exécution : trois paramètres côte à côte — 0.92.3.2-dev — 26 novembre 2026

Exécution occupe toute la largeur avec ses trois paramètres sur une même ligne,
séparés verticalement : chance, seuil de HP et dégâts supplémentaires.
Démence et Voracité sont disposées côte à côte en dessous.

### Fureur sanguinaire : séparateur et pictogrammes — 0.92.3.1-dev — 26 novembre 2026

Un séparateur vertical rouge distingue les deux colonnes des passives exclusives.
Les pictogrammes de Démence et de Voracité sont recentrés dans leurs losanges.

### Fureur sanguinaire : ratios et Exécution exclusive — 0.92.3-dev — 26 novembre 2026

Soif de sang suit les états normal, + et X : pourcentage fixe, renforcement fixe
par la Force, puis ratios progressifs de Fureur et de Force avec l’Umbra.
L’ancien double apport est retiré ; le total reste limité à 99 %.
Exécution est exclusive à Fureur : sa chance, son seuil de HP et ses dégâts
supplémentaires utilisent les courbes communes et la limite de l’entité.
Les paramètres d’Exécution ne sont plus des bonus autonomes ni des choix de cristaux.
Démence et Voracité nécessitent l’Umbra active ; leurs conditions sont conservées.
La carte élargie regroupe Exécution et ses trois paramètres à côté de Démence
et Voracité. Les pictogrammes, descriptions joueur et calculs admin sont séparés ;
les triangles et le bouton i conservent leurs commandes individuelles et globales.
La carte et ses sous-helpers restent visibles sans défilement vertical.

### Hypercognition : courbes et limite de l’entité — 0.92.2-dev — 26 novembre 2026

Explosion cognitive additionne son bonus direct et les renforcements progressifs
d’Hypercognition et d’Intelligence, sans plafond de dégâts ni ancien ratio bloqué
à ×3. Le bonus conserve la nature de l’attaque et la restriction des attaques inertes.
Le Générateur utilise la courbe commune et un ratio fixe, puis arrondit à l’inférieur :
une essence dès un point, deux à 50, six à 100 et dix à 150 lorsque la limite le permet.
Le plafond total reste dix essences, apports autonomes et objets équipés compris.
Les calculs, helpers et stocks partagent la limite du propriétaire ; les prévisualisations
ne créent ni ne retirent d’essences possédées. La carte distingue le bonus direct,
Explosion cognitive X, le total fourni et le Générateur.

### Helper de résurrection compact : 0.92.1.1-dev — 26 novembre 2026

Le helper de Résurrection améliorée affiche chaque type de vie avec son pourcentage
de soin, puis le total par résurrection en pourcentage et en HP. Le paragraphe
de présentation est retiré. En mode admin, la formule conserve ses valeurs sans
répéter les explications textuelles de base et de plafond.
Si la hauteur disponible manque, le sous-helper s’élargit et les types de vie
se répartissent côte à côte pour rester visibles sans défilement vertical.

### Résurrection améliorée exclusive : 0.92.1-dev — 26 novembre 2026

Résurrection améliorée est une passive exclusive de Transcendance, affichée dans
son encadré avec Transcendance totale. L’Intelligence augmente le soin des vies
supplémentaires uniquement lorsque l’Umbra est active. Sans elle, le soin reste
à sa base de 20 % des HP maximum ; avec elle, il peut atteindre 99 %. Le moteur
et les helpers appliquent la même règle, y compris après ajout ou retrait de l’Umbra.

### Ligne de Retour astral : 0.92.0.7-dev — 26 novembre 2026

Retour astral reprend l’alignement des lignes de statistiques et son pictogramme
simple, sans le cadre des passives. La phrase de soin et ses helpers restent accessibles.

### Retour astral hors encadré : 0.92.0.6-dev — 26 novembre 2026

Retour astral apparaît désormais directement dans la carte d’Astralité, après
le cooldown astral et avant l’encadré de Corps astral. Son pictogramme, sa phrase
de soin, ses helpers et ses calculs admin sont conservés.

### Résurrection améliorée et calculs centrés : 0.92.0.5-dev — 26 novembre 2026

La carte de Transcendance affiche Résurrection améliorée comme capacité ordinaire.
Son helper donne les HP rendus pour chaque type de vie possédé par l’entité,
y compris les réserves rechargeables momentanément vides. Les règles de soin
existantes restent utilisées. Les calculs dépliés sont centrés sous leur ligne
de valeur, sans titre supplémentaire, et leurs choix d’ouverture restent mémorisés.
La Résistance aux critiques décrit le bonus de dégâts des coups critiques avec
le pictogramme correspondant. Les sous-helpers des attributs utilisent le titre
« Attribut ».

### Cooldown dans la passive : 0.92.0.4-dev — 26 novembre 2026

Le cooldown transcendantal figure désormais dans l’encadré de Transcendance totale,
sous son effet. Son pictogramme, ses helpers et ses calculs admin restent accessibles.

### Picto du cooldown transcendantal : 0.92.0.3-dev — 26 novembre 2026

Le cooldown transcendantal utilise son pictogramme dédié `picto-transcand-cd.svg`
dans la carte de Transcendance et ses helpers.

### Encarts de total des Umbras : 0.92.0.2-dev — 26 novembre 2026

Lorsqu’une Umbra apporte un bonus fixe et un renforcement à une même statistique,
la carte retrouve son petit encart ornementé « Total fourni par l’Umbra », avec
le pictogramme et leur somme. La ligne X indique le renforcement ; le montant
encadré ouvre le récapitulatif qui distingue ce total de celui de l’entité.
Les statistiques alimentées par un seul apport gardent leur affichage compact.

### Totaux des sous-helpers d’Umbra : 0.92.0.1-dev — 26 novembre 2026

Le total accordé par l’Umbra est mis en avant avec son pictogramme. Le bonus direct
et le renforcement sont regroupés juste dessous, en plus petit. Le total de l’entité
dispose de sa propre ligne séparée ; la réduction des dégâts, la chance d’esquive
ou la réduction de l’esquive adverse occupent un encadré distinct. Les calculs
techniques restent accessibles en mode admin sous ce récapitulatif.

### Transcendance, cooldown et choix de calcul : 0.92.0-dev — 26 novembre 2026

Transcendance accorde des vies supplémentaires suivant une courbe sans plafond à sept
vies. Sa passive unique, Transcendance totale, approche 99 % de protection des vies
avec le ratio progressif d’Intelligence (10,24 % à 150/150). Une réussite déclenche
un cooldown transcendantal de cinq secondes, réduit vers deux secondes par
l’Intelligence lorsque l’Umbra est active. Les protections autonomes partagent
ce cooldown et conservent sa durée de base. Pendant ce délai, les résurrections
consomment normalement leurs vies. Pause, sommeil et rechargement conservent le délai.

Les choix d’ouverture et de fermeture des calculs sont mémorisés séparément par
statistique et par ligne, y compris après rechargement. Seuls les noms des
statistiques X gardent un dégradé ; les passives uniques restent en couleur unie.

### Description selon le bonus : 0.91.0.3-dev — 26 novembre 2026

Les sous-helpers descriptifs reprennent l’état de la statistique qui les ouvre :
formulation habituelle en normal, « fortement » pour + et « énormément » pour X.
Les pictogrammes, couleurs et explications complémentaires sont conservés.

### Lore complet des Umbras : 0.91.0.2-dev — 26 novembre 2026

Les dix textes RP manquants ont été ajoutés pour Brutalité, Indestructibilité,
Inflexion, Transcendance, Équilibre, Mysticisme, Ambidextrie, Ésotérisme, Occultisme
et Vivacité. Les 27 Umbras disposent désormais d’un texte de lore en fin de carte.

### Pictos et présentation des Umbras : 0.91.0.1-dev — 26 novembre 2026

Le helper de présentation affiche les pictogrammes et les couleurs des bonus fixes,
capacités et passives exclusives. Les dégradés reprennent ceux de la carte ; les noms
et pictos ouvrent leur description. La phrase d’introduction utilise une police
légèrement plus petite et un espacement réduit.

### Limites, courbes et plafonds : 0.91.0-dev — 26 novembre 2026

La limite de l’entité (`seuilUmbra`) s’applique individuellement aux 27 Umbras et
aux trois attributs. Les courbes existantes poursuivent leurs cycles jusqu’à cette
limite ; seul leur dépassement utilise la progression résiduelle. Les points bruts
sont conservés : un changement de limite recalcule les gains, les aperçus et les effets.
Les gains naturels conservent 10 % de leur dépassement, les bonus externes 50 % et
les cristaux 100 %. Les malus s’appliquent intégralement jusqu’à zéro ; seule la
portion négative reçoit ce rendement de source.

Les helpers distinguent Bonus, Bonus supérieur et Bonus exceptionnel, ainsi que
leurs malus lorsque la valeur descend sous zéro. Les plafonds d’effets auparavant
fixés à 100 % passent à 99 %. MAX apparaît au plafond ou lorsque l’arrondi affiché
le rejoint, sans modifier la valeur réelle de la courbe. Les contributions plafonnées
restent distinguées des totaux sans plafond, notamment les HP et les vies supplémentaires.

### Contenu du helper de présentation : 0.90.5.8-dev — 26 novembre 2026

Le helper de description d’une Umbra liste ses bonus fixes, les statistiques et
capacités utilisables, puis ses passives exclusives. Les noms et les marqueurs X
proviennent des données de sa carte, sans montant ni détail technique.

### Génération et lore des Umbras : 0.90.5.7-dev — 26 novembre 2026

Le sous-helper du niveau explique comment l’Umbra est générée : investissement
d’un point d’attribut dans une milestone du type et du niveau correspondants.
L’attribut, le type de milestone et son niveau proviennent des données de l’Umbra.
Les textes RP existants retrouvent leur place en fin de carte, en italique,
sous un séparateur et après les statistiques et les passives exclusives.

### Couleurs et lisibilité des sous-helpers : 0.90.5.6-dev — 26 novembre 2026

Les séparateurs du haut, du bas et des sections techniques des sous-helpers
reprennent la couleur de leur attribut. Un ratio d’Intelligence utilise le bleu,
même lorsqu’il est ouvert depuis une Umbra de Force ou d’Agilité. Les explications
sans attribut propre conservent celui de leur contexte, y compris aux niveaux
de sous-helpers suivants.

Les sous-helpers restent à côté de leur statistique d’origine lorsqu’ils tiennent
entièrement à cette hauteur. Sinon, ils remontent pour afficher tout leur contenu,
sans hauteur tronquée ni défilement interne. Les explications longues peuvent
s’élargir avant leur placement pour profiter de l’espace disponible.

### Bonus signés et lignes complètes : 0.90.5.5-dev — 26 novembre 2026

Les cartes d’Umbra s’élargissent à la largeur nécessaire pour garder le nom,
la valeur, le triangle et le calcul sur une même ligne, sans réduire la taille
du texte. Elles retrouvent leur largeur compacte quand les calculs sont refermés.
Les bonus additifs affichent « + » dans la carte et leur sous-helper, notamment
les HP, la Hâte, les vies et les emplacements supplémentaires. Les totaux déjà
calculés, les durées et les seuils conservent leur valeur sans signe d’ajout.
« Confère » reste sans triangle ; ⓘ et les commandes individuelles sont conservés.

### Alignement des lignes de statistiques : 0.90.5.4-dev — 26 novembre 2026

La ligne « Confère » ne contient plus de triangle ni de formule. Les contrôles
restent sur les valeurs principales des statistiques, sans répétition sur les
HP et délais des phrases explicatives. Les lignes retrouvent leur nom à gauche
et leur total à droite, suivi du triangle. Ouvrir le calcul décale le total vers
la gauche pour lui faire de la place ; les formules longues peuvent passer à la
ligne. Les commandes individuelles, le bouton global ⓘ et les sous-helpers
conservent leur fonctionnement.

### Calculs au cas par cas : 0.90.5.3-dev — 26 novembre 2026

En mode admin, un petit ▶ à droite d’une valeur ouvre son calcul à côté,
sans ligne « Détail du calcul ». Les formules longues peuvent passer à la ligne.
Chaque triangle agit sur sa propre occurrence ; ⓘ ouvre tous les calculs si
certains sont fermés, ou les ferme tous s’ils sont déjà ouverts. Son réglage
global reste mémorisé. Les choix individuels sont conservés pendant l’actualisation
de la carte ouverte et sont remplacés par la prochaine commande globale.
Le survol du chiffre conserve son sous-helper de calcul ; nom et picto donnent
toujours la description.

### Sous-helpers des cartes d’Umbra : 0.90.5.2-dev — 26 novembre 2026

Le nom et le pictogramme décrivent la statistique ; sa valeur ouvre le détail
du calcul. Les formules et ratios techniques restent réservés au mode admin,
y compris dans ces sous-helpers. Le bouton ⓘ conserve son action globale sur
les lignes de calcul affichées directement dans les cartes.

Les sous-helpers ne présentent plus de croix de fermeture. Ils apparaissent au
niveau vertical de la statistique qui les appelle, dans les limites de l’écran,
y compris depuis un autre sous-helper. Le clic sur la même valeur et la touche
Échap permettent toujours de les refermer.

### Lisibilité des cartes d’Umbra : 0.90.5.1-dev — 26 novembre 2026

Les liens explicatifs restent sur la même ligne de base que les mots voisins.
La ligne « Confère » inclut les bonus directs calculés par le moteur, notamment
la Puissance physique de Vigueur. Les noms et valeurs renforcés retrouvent leurs
dégradés, des attributs réellement utilisés dans le calcul vers la couleur de
l’Umbra, y compris pour les passives exclusives. Les pictogrammes gardent leurs
couleurs. Le réglage global des calculs et la séparation joueur/admin sont conservés.

Les retouches visuelles utilisent désormais une quatrième composante de version.
Le numéro affiché figure aussi dans `package.json.gameVersion` ; les métadonnées
npm gardent une forme SemVer compatible (`0.90.5-dev.1` pour cette retouche).

### Affichage global des calculs : 0.90.5-dev — 25 novembre 2026

Le bouton ⓘ synchronise les calculs de toutes les cartes d’Umbra ouvertes et
celles ouvertes ensuite. Le choix est conservé au rechargement. Les lignes
« Détail du calcul » retrouvent leur présentation centrée, leur triangle et
leur typographie d’origine, avec les formules juste dessous. Cette commande
reste réservée au mode admin et agit directement dans les cartes.

### Calculs dans la carte d’Umbra : 0.90.4-dev — 25 novembre 2026

En mode admin, le bouton ⓘ déplie ou replie les lignes « Détail du calcul »
et leurs formules directement dans la carte ouverte. Il ne crée aucun second
helper et conserve les valeurs, les textes et les encadrés des passives.
Les sous-helpers des statistiques et des ratios restent disponibles. Les calculs
et leur commande sont absents du mode joueur.

### Cartes d’Umbra et détails : 0.90.3-dev — 25 novembre 2026

La carte conserve sa présentation courte et ses sous-helpers. Les passives
exclusives retrouvent leurs lignes centrées, leurs cadres ornés et leurs pictos
en losange. Le bouton ⓘ reprend les panneaux et résultats encadrés de l’ancienne
mise en page ; en mode admin, les lignes « Détail du calcul » et leurs calculs
sont visibles dès l’ouverture. Les formules restent absentes du mode joueur.

### Sous-helpers des cartes d’Umbra : 0.90.2-dev — 25 novembre 2026

Les introductions, points accordés, catégories, attributs, niveaux, états X et
passives exclusives disposent d’explications ciblées. Les valeurs de contexte
d’Astralité distinguent les HP après survie, l’intervalle d’activation et la durée
du Corps astral. Les phrases d’effet et leurs termes clés ouvrent leurs détails,
avec les calculs toujours réservés au mode admin.

### Cadres des passives exclusives : 0.90.1-dev — 25 novembre 2026

Les pictogrammes des passives exclusives retrouvent leur cadre carré incliné
dans les cartes d’Umbra. La présentation simplifiée et les helpers joueur/admin
sont conservés.

### Helpers des Umbras : 0.90.0-dev — 25 novembre 2026

Les cartes présentent le rôle de l’Umbra et ses effets sans lignes de calcul.
Le nom explique l’effet ; la valeur ouvre son explication chiffrée. Le bouton
ⓘ regroupe les détails, avec les ratios et calculs uniquement en mode admin.
Astralité présente Retour astral et Corps astral comme passives exclusives.
Les règles et les valeurs du combat restent inchangées.

### Pictogrammes distincts d’Astralité : 0.89.8-dev — 25 novembre 2026

L’Umbra Astralité utilise `picto-astrality.svg`, Survie fatale
`picto-actrality-survival.svg` et Corps astral `picto-astra-body.svg`.
Cooldown astral et Retour astral gardent respectivement les pictogrammes
`picto-astrality-cd.svg` et `picto-astrality-reborn.svg`.

### Pictogrammes d’Astralité : 0.89.7-dev — 25 novembre 2026

Cooldown astral utilise `picto-astrality-cd.svg` et Retour astral utilise
`picto-astrality-reborn.svg`. Survie fatale conserve `picto-astrality.svg`.

### Passives d’Astralité : 0.89.6-dev — 24 novembre 2026

Retour astral rejoint Corps astral dans le cadre « Passives exclusives » de la
card d’Astralité. Leurs valeurs, détails de calcul et sous-helpers sont conservés.

### Card d’Astralité simplifiée : 0.89.5-dev — 24 novembre 2026

La card d’Astralité présente les capacités, leurs valeurs et les ratios courts,
comme Adresse. Les paragraphes explicatifs et les formules de conversion longues
sont retirés de la card ; les sous-helpers conservent les explications des effets.
Les calculs et les règles de combat restent inchangés.

### Réutilisation des popups : 0.89.3-dev — 24 novembre 2026

Les nombres de dégâts réutilisent jusqu’à huit cartes HTML par entité.
Les cartes expirées sont retirées du DOM et gardées dans une réserve bornée,
sans animation ; un nouvel impact réutilise leurs éléments avec son montant,
sa nature et sa priorité.
Les huit messages visibles, leur empilement, leurs trajectoires et leurs durées
restent identiques. La réserve est libérée à la fin du combat, et le DOM
existant reste compatible avec la pause et le rechargement de la scène.

### Projectiles magiques rectilignes : 0.89.2-dev — 24 novembre 2026

La queue des projectiles magiques garde une forme fixe, précalculée et partagée
par couleur. Les projectiles magiques suivent désormais leur cible sans aucune
ondulation ajoutée au trajet. Leur queue fixe reste orientée dans le sens du tir.
Les projectiles physiques à distance reprennent le ruban et les trois filaments
de vitesse de la mêlée, avec les couleurs de leur nature. Leurs halos flous
sont retirés, y compris pour les restes physiques d'un projectile mixte.
Les traînées ne redessinent plus de canvas pendant le vol. Les courbes physiques,
le responsive, les règles de ciblage et les délais d'impact sont conservés.

### Courbes et responsive : 0.89.0-dev — 24 novembre 2026

Les projectiles et le plateau partagent le même repère responsive. Les tirs
physiques suivent une courbe visuelle vers leur case visée. Cette version avait
introduit une queue magique déformable, remplacée par une forme fixe en 0.89.1.

### Ondulation du trajet : 0.88.1-dev — 24 novembre 2026

Les projectiles magiques ondulent légèrement autour de leur trajectoire.
L'amplitude diminue à l'arrivée ; le suivi de cible, la vitesse logique et les
impacts restent inchangés. L'effet utilise la transformation déjà écrite par
le déplacement, sans nouvelle boucle ni lecture de géométrie. La pause et la
restauration conservent la phase de l'ondulation.

### Projectiles et déplacement tactile : 0.88.0-dev — 24 novembre 2026

Les projectiles magiques standards utilisent une texture transparente partagée,
avec un noyau lumineux et une traînée orientée vers leur cible. La texture est
calculée une fois par couleur ; les projectiles illustrés spécifiques conservent
leur asset. Les traînées de mêlée prennent la couleur de la nature de l'attaque,
y compris pour Ambidextrie. Les trajectoires, impacts et timings sont conservés.

Sur mobile, maintenir une entité pendant 300 ms permet de la glisser vers une
case puis de la déposer en relâchant. Le déplacement utilise les règles du
plateau existantes, y compris les coûts, échanges, restrictions de camp et pause
tactique. Un appui court conserve la sélection. Le geste fonctionne aussi avec
le paysage automatique et s'annule en cas d'interruption ou de changement de vue.

### Invalidations DOM : 0.87.16-dev — 24 novembre 2026

Les classes de présentation en attente sont publiées en une seule écriture,
sans retirer puis réajouter les modificateurs inchangés. Les compteurs de
déplacement conservent leurs nœuds lors des rafraîchissements ordinaires ;
les gains de déplacement gardent leur animation neuve. Le décompte de
cooldown actualise son texte existant. La sortie d'invisibilité n'écrit plus
les classes et attributs déjà absents. Les valeurs, cadences, animations et
règles de combat restent inchangées.

### Filtres de préparation : 0.87.15-dev — 24 novembre 2026

La phase finale de préparation réutilise le filtre défini par le CSS pour y
ajouter sa luminosité, sans lire le style calculé de chaque effet. Cela évite
des recalculs synchrones après les écritures du HUD. Les couleurs, ombres,
transitions, durées, GIF et règles de combat sont conservés. Les effets externes
ou munis d'un filtre personnalisé en ligne gardent leur lecture de style.
Un contrôle dédié compare les filtres et les poses à 10, 40 et 80 entités,
ainsi que la restauration d'une préparation et le nettoyage des effets.

### Pictogrammes invisibles : 0.87.14-dev — 24 novembre 2026

Les pictogrammes des cases entièrement transparents sont désormais masqués à la
composition. Leur pulsation continue sur la même horloge ; le survol conserve
sa phase et le fondu de sortie se termine avant le masquage. La transition de
visibilité suit les interactions autorisées pendant la pause tactique, tandis
que la pulsation reste figée comme auparavant. Aucun changement des règles de
combat, des GIF, des trajectoires ou du visuel affiché. Les contrôles couvrent
les quatre rôles, l'apparition, la disparition, une inversion du fondu et la
reconstruction du plateau.

### Suivi des positions : 0.87.13-dev — 23 novembre 2026

Le suivi des positions observe les cibles du plateau et leurs dépendances de
placement, sans observer tout le contenu du HUD et des effets. Les déplacements
annoncent une invalidation visuelle ciblée, distincte des effets de gameplay ;
leurs projectiles partagent la nouvelle lecture. Les nouveaux lancements
réutilisent aussi les positions immobiles déjà suivies. Les animations de déplacement
restent suivies jusqu’à leur position finale, puis les lectures s’arrêtent.
Les impacts seuls ne vident plus toutes les positions. Le responsive, les
changements de taille, le remplacement des cibles et les cibles hors plateau
conservent leur prise en compte. Aucun changement des trajectoires, échéances,
statistiques, GIF ou CSS. Un test dédié contrôle le partage des positions, les
mouvements intermédiaires et le nettoyage du suivi à 10, 40 et 80 entités.

### Découplage du HUD : 0.87.12-dev — 23 novembre 2026

Les positions des cibles de projectiles sur le plateau restent en cache entre
les images lorsque seules les informations du HUD changent. Les textes, jauges,
badges et contenus des effets isolés ne réinitialisent plus ces positions.
Les mises à jour d’une case ne vident plus le cache des autres cases. Les cibles
ou ancêtres animés restent mesurés pendant leur mouvement ; les déplacements
réels, changements
de structure ou de style, redimensionnements et défilements invalident le cache.
Les cibles extérieures au plateau gardent leur lecture par image. Les lectures
hors RAF, notamment au lancement et à l'impact, restent fraîches sans effacer
les positions des autres cibles. Le cache sert aussi aux vols isolés et réutilise
leur lecture de lancement. Les trajectoires, échéances, dégâts, GIF, CSS et règles
de combat sont conservés. Un test dédié
compare les coordonnées et les invalidations à 10, 40 et 80 cibles.

### Lectures groupées : 0.87.11-dev — 23 novembre 2026

Les projectiles simultanés lisent ensemble les positions de leurs cibles déjà
connues avant leurs déplacements visuels dans une même image. Cela évite
l'alternance répétée entre une lecture de géométrie et une écriture de style.
Les vrais changements du DOM, les déplacements, le redimensionnement et chaque
nouvelle image conservent l'invalidation des positions. Les nouvelles cibles
restent lues à la demande. Les lectures de lancement et d'impact restent fraîches.
L'ordre des callbacks, les échéances, les dégâts, les GIF et le visuel sont
conservés. Le test ciblé compare les positions avant/après à 10, 40 et 80 cibles.

### JSON des PV et bilans : 0.87.10-dev — 23 novembre 2026

Les sauvegardes de PV et de bilans de combat utilisent désormais les fragments
JSON du cache privé déjà initialisé. Une modification des PV reconvertit le bloc
`stats` ; un bilan reconvertit uniquement ses compteurs et `combatDetails`, sans
reconvertir les autres données de l'entité. Chaque dégât et soin reste traité,
avec les mêmes écritures immédiates, le même format et la même normalisation.
L'initialisation, les modifications externes et les erreurs conservent leur
traitement existant. Aucun changement du gameplay, des timings, des GIF ou du
visuel. Les contrôles couvrent les sauvegardes alternées à 10, 40 et 80 entités.

### JSON de progression : 0.87.9-dev — 23 novembre 2026

Après initialisation, les sauvegardes de progression d'attaque convertissent
uniquement leurs cinq blocs de données en JSON. Les fragments déjà normalisés
des autres champs de l'entité sont réutilisés dans le cache privé du combat.
Les sauvegardes restent immédiates et conservent exactement leur format et leur
normalisation. Les autres écritures gardent le traitement complet et invalident
les fragments concernés ; une modification externe ou une erreur invalide le
cache existant. Aucun changement des gains, déblocages, timings ou visuels.

### Copies de progression : 0.87.8-dev — 23 novembre 2026

La sauvegarde de progression d'attaque remet la copie déjà préparée au premier
destinataire au lieu de la recopier. Les autres destinataires gardent des copies
indépendantes. Les cinq blocs de progression, les écritures immédiates et le
format sauvegardé sont conservés, y compris les essences, les déblocages et la
sélection d'attaques. Un gain de maîtrise rafraîchit immédiatement les valeurs de
puissance de l'entité concernée et les rapports d'armée, sans rafraîchir les
autres propriétaires ni programmer un second passage global à l'image suivante.
Les rafraîchissements périodiques et ceux des autres événements sont conservés.
Les trajectoires, timings, gains, effets, GIF et règles de combat restent inchangés.

### Positions des projectiles : 0.87.7-dev — 23 novembre 2026

Les déplacements des projectiles dans le conteneur responsive
`#game-shell > #game-screen-effects` préservent les rectangles des cibles déjà
lus dans la même image. Le cache reconnaissait uniquement les projectiles placés
directement dans le corps de la page, ce qui annulait le partage après chaque
déplacement depuis le changement de cadrage. Les vrais déplacements des cibles,
les mutations externes, le redimensionnement et les nouvelles images continuent
de rafraîchir les positions. Les trajectoires, impacts, timings, GIF et règles
de combat restent identiques. Le test de partage couvre maintenant le véritable
conteneur responsive et 40 déplacements successifs entre deux lectures.

### Cache des auras : 0.87.6-dev — 23 novembre 2026

Les auras dynamiques conservent leur état avec la vue affichée. Une nouvelle
copie d’une entité avec les mêmes effets ne recrée plus la feuille de style,
ne force plus de lecture de géométrie et ne redémarre plus la pulsation.
Les vrais changements d’aura gardent le même CSS et le redémarrage immédiat.
Le combat et le codex restent indépendants ; la reconstruction de la vue,
le nettoyage et la mort d’une entité sont pris en compte. Les règles de combat,
les filtres, les durées et les GIF sont conservés.

### Continuité des halos : 0.87.5-dev — 23 novembre 2026

Les halos de vie conservent leurs nœuds et leur phase d’animation lors d’un
rafraîchissement de statistiques inchangées. Leur ordre et leurs propriétés CSS
ne sont réécrits que si nécessaire. Sur les cadres de combat calibrés, le
flottement et la pulsation sont composés sur le même élément animé ; les
navigateurs sans composition additive conservent le rendu imbriqué précédent.
Les images, filtres, opacités, trajectoires et durées restent identiques, ainsi
que les règles de combat. Le test navigateur dédié vérifie les trois halos,
13 phases, plusieurs échelles, les rafraîchissements et la consommation des vies.

### Cadrage responsive : 0.87.4-dev — 23 novembre 2026

Le cadrage responsive passe uniquement par `#game-shell` : plateau, paramètres,
journal, aides, commandes de combat, interface admin et version partagent le même
repère. Les dimensions internes ne sont plus recalculées depuis l'écran réel.
Le cadre paysage tourne automatiquement sur un téléphone tenu en portrait,
sans écran bloquant ni bouton de demande d'orientation. Le verrouillage natif est
essayé lors d'une interaction normale quand le navigateur le permet ; la rotation
CSS fonctionne aussi lorsqu'il le refuse. Tourner le téléphone ne met plus le
combat en pause. La pause manuelle et celle de mise en arrière-plan sont conservées.
Les calculs et règles de combat restent inchangés.

### Reflet d'armure : 0.87.3-dev — 23 novembre 2026

Le reflet d'armure se déplace désormais par transformation, sans animer sa position
de mise en page. Son trajet, sa rotation, ses masques, sa durée et son décalage
individuel sont conservés. Le contrôle navigateur compare les positions à plusieurs
tailles et vérifie la suppression du reflet quand l'armure est épuisée.
Les GIF, les halos de vie, la teinte des sprites et les règles de combat sont conservés.

### Rendu DOM des combats : 0.87.2-dev — 23 novembre 2026

Le rendu des combats réutilise les nœuds de texte des compteurs et limite la
propagation des recalculs de mise en page autour des HUD et barres d'attaque.
Les transformations décoratives du moteur ne périment plus les rectangles
partagés des cibles lorsque leur géométrie reste inchangée. Les déplacements
des cibles, les changements externes, le défilement et le redimensionnement
continuent d'invalider ces lectures. Les timings, trajectoires, impacts, GIF
et règles de combat sont conservés.

### Stockage des combats : 0.87.1-dev — 23 novembre 2026

Les sauvegardes de PV, de totaux de combat et de progression réutilisent une
représentation privée des armées et le JSON des entités inchangées. Après la
préparation initiale, seules les entités modifiées sont resérialisées. Les
écritures restent immédiates, avec le même format et le même filtrage des bonus
temporaires. Toute modification externe du stockage invalide la représentation.
Les sessions admin restent isolées et chaque événement de combat est conservé.
Le contrôle de sauvegarde compare 37 scénarios à la version précédente, notamment
les erreurs de quota, les données atypiques et les changements de session.

### Cadrage et contrôles mobiles

Les dimensions logiques se règlent uniquement avec `--game-width` et
`--game-height` dans `docs/css/base.css`. `layoutGameShell` dans
`docs/js/ui/viewport.js` est le seul calcul d'échelle et de rotation.
`#game-windows` contient la scène et ses animations de caméra ; `#game-shell`
contient cette scène et les interfaces. Les aides convertissent les coordonnées
écran dans ce repère commun avant leur placement. Les rotations, les barres du
navigateur et les zones réservées aux encoches sont prises en compte.
Le zoom tactile reste disponible.

`scripts/verify-responsive-browser.mjs` contrôle huit formats, les interactions,
les rotations, les zones sûres et le viewport. Le scénario
`scripts/verify-responsive-combat-browser.mjs` vérifie les plateaux à 10, 40 et
80 entités, les coordonnées et la conservation de l'état pendant la rotation.
Les captures sont dans `outputs/responsive/` et `outputs/responsive-combat/`.

### Optimisations précédentes : 0.86.6-dev — 23 novembre 2026

Une recharge de déplacement qui laisse la réserve inchangée ne relit et ne
sérialise plus l'armée à chaque début de tour. Le premier tour conserve sa
synchronisation initiale ; les recharges réelles et les consommations restent
sauvegardées immédiatement. Les soins de début de tour continuent de s'appliquer
et de se sauvegarder même lorsque la réserve de déplacement est pleine.
Les formats de sauvegarde, le visuel, les GIF et les règles de combat sont conservés.

### Optimisations précédentes : 0.86.5-dev — 22 novembre 2026

Le partage de géométrie n'observe le DOM que pendant les vols simultanés et
libère le suivi dès l'impact ou l'annulation. Les écritures de déplacement
effectuées par le moteur sont isolées des autres mutations : elles ne nécessitent
plus de conserver et de comparer les anciennes chaînes de styles du document.
Les modifications externes continuent d'invalider les rectangles, et le nettoyage
d'un ancien vol ne peut pas désactiver le suivi d'un nouveau. L'ordre des
animations, les trajectoires, les impacts et le suivi des panneaux sont conservés.

### Optimisations précédentes : 0.86.4-dev

Les projectiles partagent les rectangles de leurs cibles pendant une même image
du navigateur. Une modification du DOM, un déplacement, un défilement ou un
redimensionnement invalide ces lectures ; l'ordre des callbacks, les timings et
les impacts restent inchangés. Les six familles de panneaux optionnels sont
suivies lors de leurs insertions, modifications et retraits, ce qui évite les
recherches répétées dans tout le document lorsqu'elles sont absentes. Les GIF,
le visuel et les règles de combat sont conservés.

### Optimisations précédentes : 0.86.3-dev

Les définitions de `makeRules` sont construites à la première demande puis partagées
pendant un même contexte `withStatReadSnapshot`. Chaque calcul conserve ses propres
résultats. Les définitions sont libérées à la fin du traitement synchrone, même en
cas d'exception ; les modifications de configuration sont prises en compte au
calcul suivant. Les formules, le visuel et le gameplay sont conservés.

### Optimisations précédentes : 0.86.2-dev

Première mutualisation des lectures de statistiques des timings : les attaques
d'une même décision partagent un contexte de lecture temporaire, et chaque délai
calculé est réutilisé pour le classement et le choix. Les timings affichés partagent
aussi leurs lectures pendant leur calcul. Le contexte expire à la fin du traitement
synchrone ; buffs, équipement et configuration sont relus au traitement suivant.
L'instant de décision, les formules, le visuel et les règles de combat sont conservés.
Les calculs isolés de vélocité et la définition de `makeRules` restent inchangés.

### Correctifs précédents : 0.86.1-dev

Version corrective : restauration des animations GIF, conservation des spritesheets
pour un usage ultérieur et suppression de la préparation des rafraîchissements de
puissance admin lorsqu'aucun affichage de puissance n'est présent. Le visuel et les
règles de combat sont conservés.

La version apparaît en bas à gauche, dans le cadre responsive `#game-shell`.
Sa source est la constante `GAME_VERSION` en tête de `docs/js/debug/admin.js` ;
ce même module renseigne directement `#game-version` ou le crée s'il est absent.
L'ancien texte éventuel du HTML est remplacé. Ne plus modifier ni republier
`docs/index.html` pour changer le numéro. Synchroniser la constante,
`package.json`, les deux versions racines de `package-lock.json` et la note de version
actuelle du README ; `npm run verify` contrôle cet accord. Chaque mise à jour du jeu
incrémente le troisième nombre pour une correction/optimisation, le deuxième pour
une fonctionnalité. Le suffixe `-dev` identifie la version de développement.

## Structure

- `docs/index.html` : entrée du jeu.
- `docs/js/app/` : démarrage, niveaux, carte et état de la partie.
- `docs/js/entities/`, `combat/`, `board/` : entités, combat et plateau.
- `docs/js/rendering/`, `ui/` : rendu et interface.
- `docs/js/storage/`, `items/`, `data/`, `events/`, `biome/`, `procedural/` : stockage, objets, données et règles associées.
- `docs/js/debug/` : administration, simulation et diagnostics.
- `docs/css/`, `docs/media/` : styles et médias.
- `scripts/` : vérification, tests et serveur local.
- `outputs/` : rapports et captures générés, ignorés par Git.

### Nommage et propriété des modules

`docs/js/entities/` est le seul domaine des modèles d'entités, des statistiques et
de la progression. Ne pas créer de dossiers JavaScript concurrents `entity`,
`entite` ou `entites` : le vérificateur rejette ces variantes. Le catalogue est
`data/entityNest.js`, la projection DOM est `rendering/entities.js` et les
fiches utilisateur vivent dans `ui/codex/` ; leur sujet commun ne justifie pas de
les fusionner. `docs/media/lore/entites/` contient des illustrations de lore,
pas une seconde implémentation du domaine. Ce chemin média existant est conservé.

Les projections visuelles au sol appartiennent au rendu ; `biome/meteo.js`
possède leur activation et leur cycle de vie dans un biome.
Le fichier de test de réinitialisation autrefois publié sous `entities/` se trouve
dans `scripts/browser-fixtures/entityReset.js`, servi uniquement par les tests.
Le code publié ne doit pas importer de fichiers de test ou de `outputs/`.

Les consignes techniques de développement et leur checklist sont dans
[AGENTS.md](AGENTS.md) : organisation des modules, rendu différentiel, statistiques,
stockage, animations, responsive et validation des performances.
Les règles de travail et de publication restent dans [docs/AGENTS.md](docs/AGENTS.md).
La branche de travail est `version-2` ; aucune publication vers `main`.

## État du combat et affichage des timers

Les phases de combat appellent `advanceCombatTimerState(entity)` dans
`docs/js/combat/timerState.js` avant `updateTimerDisplay(entity, timerView)`.
La première fonction applique les transitions existantes sans consulter le DOM ;
la seconde dessine les jauges sans modifier les timers ni les indicateurs du combat.
Conserver la vue retournée : lors d'un nouveau tour, la jauge représente encore
la fin du cycle tandis que le timer logique vient d'être réinitialisé.

Les animations des barres sont dans `docs/js/rendering/timers.js`. Le calcul des
scores est dans `docs/js/combat/score.js` ; `updateScoreDisplay` affiche uniquement
le résultat. Cette séparation conserve la fréquence des mises à jour, l'horloge
et les sauvegardes existantes.

Le scénario `scripts/verify-combat-render-boundary-browser.mjs` vérifie les
transitions sans DOM et les rafraîchissements sans mutation d'état. La variable
`COMBAT_RENDER_BASELINE` permet aussi de comparer le HTML et l'état des jauges
avec une copie antérieure complète de `docs/`.

Pendant un combat actif, `docs/js/rendering/displayBatch.js` regroupe les valeurs
remplaçables des jauges, styles, classes et compteurs jusqu'à la prochaine image.
Une propriété n'est écrite que si sa valeur finale diffère du DOM. Les transitions
logiques et les flashes d'impact continuent à s'exécuter à chaque événement.
La file utilise le rafraîchissement du navigateur, indépendamment de l'horloge
de combat. Elle reste synchrone en simulation, en pause et hors combat.

Avant une capture de pause, une prévisualisation qui lit le DOM ou l'arrêt des
animations d'une entité morte, les valeurs en attente sont appliquées. Un changement
de niveau vide la file ; les nœuds détachés sont ignorés. Les tests d'affichage actif
attendent une image rendue avant de lire les jauges. Le scénario
`scripts/verify-display-batching-browser.mjs` couvre le regroupement, les transitions,
les priorités CSS, les valeurs invalides et le nettoyage de la file.

Les diagnostics de console sont désactivés par défaut au démarrage, y compris
les groupes de messages. Les avertissements, erreurs et le journal du combat
restent disponibles. Pour diagnostiquer une partie, ouvrir `?debugLogs=1` ou
appeler `DarkPitLogs.enable()` dans la console ; `?debugLogs=0` ou
`DarkPitLogs.disable()` les désactive. Mesurer les performances avec ce mode désactivé.

Les impulsions ATB et les compteurs de déplacement ne forcent une lecture de
mise en page que pour redémarrer une animation déjà présente. Le scénario
`scripts/verify-combat-render-costs-browser.mjs` vérifie leurs images clés,
durées, HTML, délais de nettoyage et le contrôle des diagnostics.

## Organisation des styles

Les huit feuilles du jeu sont chargées dans cet ordre, commun à `index.html`,
`index-15.html`, `index-16.html` et `mobile-diagnostic.html` :

| Fichier dans `docs/css/` | Responsabilité |
| --- | --- |
| `base.css` | Police, page, dimensions et utilitaires communs |
| `interface.css` | Menus, dialogues, Codex, inventaire, boutique et administration |
| `stats.css` | Couleurs, pictogrammes, barres, attributs, Umbras et aides de statistiques |
| `combat.css` | Plateau, décors, placement des entités, HUD et objets au sol |
| `animation.css` | Animations communes, keyframes et mouvement réduit |
| `monstre.css` | Dimensions et réglages propres aux monstres |
| `effects.css` | Messages de combat, projectiles et effets visuels |
| `monstre-hitbox.css` | Contours de sélection propres aux monstres |

`vfx-calibrator.css` reste réservé au laboratoire d'effets. Ajouter les règles
dans leur thème existant plutôt que dans un nouveau fichier `style-*`.
L'ordre des feuilles fait partie de la cascade : ne pas le trier arbitrairement.
Les variantes d'une même statistique, dont ses couleurs normales et améliorées,
restent ensemble dans `stats.css`.

Le préchargeur de niveaux parcourt aussi les ressources de `effects.css` avant
que leurs effets soient visibles. Conserver ce lien lors d'un futur renommage.
La réorganisation conserve les règles et les chemins relatifs des médias ;
les trois anciens fichiers `style-2.css`, `style-3.css` et `style-test.css`,
qui n'étaient référencés par aucune page ni aucun module, ont été retirés.

Validation du regroupement : **3 618 règles CSS effectives conservées**, aucun
écart de styles calculés sur **63 scènes** (dont 30 capturées sur le Codex actuel),
et **27 scénarios navigateur ciblés validés après adaptation des montages de test**.
Les contrôles de syntaxe, d'assets et d'imports passent également. Le rapport
local est dans `outputs/css-organization/validation-report.json` ; la suite
navigateur complète n'a pas été relancée pour cette réorganisation.

## Installation et lancement

Prérequis : **Node.js 24**, avec npm. Depuis la racine du projet :

```sh
npm ci
npx playwright install chromium
npm start
```

Le serveur annonce son adresse locale, normalement `http://127.0.0.1:4173/`.
Si ce port est occupé, il choisit le suivant. Arrêt avec `Ctrl+C`.
Ne pas ouvrir `index.html` avec une URL `file://` : les modules utilisent HTTP.

## Contrôles

```sh
npm run verify       # Syntaxe, ressources, chemins et exports utilisés par les tests
npm test             # Régressions Node, sans navigateur
npm run test:smoke   # Démarrage, modules UI et lancement du combat
npm run test:browser # Scénarios navigateur hors mesures de performances
npm run test:all     # Régressions Node et navigateur, hors bancs de performances
```

Pour vérifier le retour après une fuite sur un niveau sans attaque surprise,
lancer le premier combat à la main et fuir jusqu’au retour sur la carte.
Recharger la page, puis rentrer dans ce niveau. Vérifier qu’aucun bouton
« Lancer les combats » n’apparaît, que les deux camps jouent et que l’ordre
de fuite est disponible. Après une victoire, revenir dans le même niveau
et vérifier qu’aucun combat ne démarre.

L'entrée PowerShell existante reste utilisable après `npm ci` :

```powershell
.\scripts\verify.ps1
```

Les tests navigateur utilisent des profils isolés. Ils ne lisent pas les parties
sauvegardées dans votre navigateur habituel. Les résultats, journaux et captures
sont écrits dans `outputs/`. Le lanceur affiche le dossier de son `summary.json`
et renvoie un code non nul si un scénario échoue ou dépasse son délai.

Pour sélectionner un scénario :

```sh
node scripts/verify-suite.mjs --browser verify-combat-pause-browser.mjs
```

Chromium installé par Playwright est utilisé par défaut. Sur Windows, un Chrome
ou Edge déjà installé peut être sélectionné pour les mêmes scénarios :

```powershell
$env:VERIFY_BROWSER = "chrome" # ou "msedge"
npm run test:smoke
Remove-Item Env:VERIFY_BROWSER
```

`VERIFY_WORKERS` règle le nombre de scénarios simultanés (2 par défaut).
`VERIFY_OUTPUT` choisit le dossier du rapport et `VERIFY_TIMEOUT_MS` le délai
maximal par scénario. Les mesures de performances tournent seules.

`npm run test:performance` lance les bancs de mesure. Le banc de simulation
requiert `SIM_REPORT`, chemin d'un rapport HTML exporté par le simulateur ;
une comparaison historique utilise aussi `SIM_BASELINE=1` et `SIM_REFERENCE`.
Ces fichiers personnels ne sont pas nécessaires aux contrôles de publication.

Les contrôles locaux et les tests de démarrage ne garantissent pas à eux seuls
la stabilité de tous les combats, la fluidité ou la reprise après interruption.
Un échec de gameplay doit rester visible jusqu'à sa correction explicite.

### État de la suite au 21 novembre 2026

Campagne du correctif des neuf échecs, avant réorganisation des styles,
avec Node.js 24 et Chromium Playwright : contrôles de syntaxe,
d'assets et d'imports réussis, **17/17 scripts Node et 113/113 scénarios
navigateur validés après relances ciblées**. Les bancs de performances restent
séparés et n'ont pas été exécutés dans cette campagne.

Les neuf scénarios précédemment en échec sont corrigés et restent actifs :

- Les tests Bonus/Malus utilisent les effets par statistique du catalogue actuel.
- La collecte des cristaux distingue le placement d'administration et le déplacement de combat ; les bonus, sauvegardes et consommations uniques restent vérifiés.
- Les attentes de brûlure suivent ses cycles actuels, avec résistance et expiration.
- Les tests du plateau et du mobile attendent la fin des transitions et vérifient le rendu actuel.
- Le laboratoire Umbra distingue le modèle historique et les règles partagées du jeu. Son calcul historique accepte désormais les points fractionnaires sans produire `NaN`.

Une attente asynchrone du test de résurrection a également été corrigée : la
reprise utilise le bouton réel, disponible après l'écriture de la sauvegarde.
Lors de ce correctif des tests, le code du moteur de jeu, les règles de combat,
les styles et les assets n'ont pas été modifiés. Dans `docs/`, seul le calculateur
autonome `index-14.html` a reçu la correction numérique décrite ci-dessus.

La campagne complète a d'abord terminé à 128/130. Le test de résurrection a
ensuite réussi après la correction de synchronisation ; le test des descriptions
de durées a réussi sans modification après réallocation de son port local
(le port Windows 6669 avait été refusé par Chromium avant le chargement).
Le bilan local est conservé dans `outputs/fix-nine/validation-report.json`, avec
les rapports de la campagne initiale et des deux relances.

## Animations GIF et spritesheets conservées

Les combats et les aperçus `index-15.html` et `index-16.html` utilisent les GIF
d'origine, dont Ambidextrie à 100 %. La lecture Canvas des atlas a été retirée
de ces parcours après les saccades observées sous charge.

Les PNG et JSON de `docs/media/assets/spritesheets/`, le lecteur expérimental
et ses outils sont conservés pour de futurs essais. Le jeu et les aperçus
ne chargent plus ce lecteur ni son bundle. Les optimisations antérieures du HUD
et les règles de combat sont conservées.

Après ajout ou remplacement d'un atlas, régénérer les deux fichiers dérivés :

```sh
node scripts/audit-sprite-atlases.mjs --catalog
node scripts/build-sprite-preview.mjs
```

`npm run verify` vérifie les pages, dimensions, frames et fichiers générés.
Le contrôle isolé du lecteur expérimental se lance avec
`node scripts/verify-suite.mjs --browser verify-sprite-atlases-browser.mjs`.
Il vérifie aussi la pause/reprise, le partage des textures, la libération des
lecteurs et les durées de chaque frame. Les écarts de pixels avec les GIF sources
sont consignés dans `outputs/sprite-atlases-browser/frames.json`.
Les GIF restent également la référence de cette comparaison.

Le bundle d'atlas généré reste disponible pour des essais futurs ; sa présence
dans les fichiers ne signifie pas qu'il est actif dans le jeu.

## Publication GitHub Pages

[Le workflow](.github/workflows/pages-version-2.yml) vérifie les propositions
vers `version-2` et les pushes sur cette branche. Avant de publier, il exécute
`npm ci`, `npm run verify`, `npm test` et `npm run test:browser`.
La publication est bloquée si l'un de ces contrôles échoue.
Les journaux et les résumés des tests sont conservés dans l'artefact
`regression-reports` du workflow pendant 14 jours, y compris en cas d'échec.

Après validation d'un push sur `version-2`, seul le contenu de `docs/` est envoyé
à GitHub Pages. Les pull requests ne publient pas. Dans les réglages GitHub du
dépôt, la source de Pages doit être **GitHub Actions** et l'environnement
`github-pages` doit autoriser `version-2`.

Avant un commit, vérifier `git status` et `git diff`, puis ajouter uniquement les
fichiers concernés. Les sources et médias nécessaires doivent être suivis par
Git : un fichier seulement présent sur le disque ne sera pas publié.
L'URL de publication est affichée par l'étape Deploy du workflow ; vérifier sa
réussite avant d'annoncer une mise en ligne. Ce workflow ne configure pas OVH.
