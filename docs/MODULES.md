# Frontières des modules

Le jeu charge des modules JavaScript natifs depuis `docs/js/`. Un nom de dossier
désigne une responsabilité, comme défini dans [AGENTS.md](../AGENTS.md).
Il existe un seul domaine `entities/`, sans doublon `entite/` ou `entites/`.

## Propriétaires des données et des opérations

| Responsabilité | Modules propriétaires |
| --- | --- |
| Identité, catalogue et construction des entités | `entities/identity.js`, `catalog.js`, `model.js` |
| Formules, entrées et lectures des statistiques | `entities/statFormula.js`, `statInputs.js`, `statRead.js` |
| Lecture partagée pendant un calcul synchrone | `entities/statReadContext.js` ; libération dans `finally`, aucun contexte au-delà d'un événement |
| Modèles d'affichage des statistiques | `entities/statSystem.js` ; consomme les calculs, sans lancer le combat |
| Calculs de combat et prévisions | `combat/statCalculations.js` ; décisions et jets dans `statistics.js` |
| État de la bataille, des ordres et de la surprise | `combat/battleState.js`, `orderState.js`, `surprise.js` |
| Phases, tours et impacts | `combat/phases.js`, `loop.js`, `attackExecution.js`, `vitals.js` |
| Effets actifs et passifs | `combat/effects.js`, `passives.js` ; état partagé des passifs dans `passiveState.js` |
| Sémantique des effets utilisée par le calcul Power | `data/effectMechanics.js` ; les gestionnaires réels partagent les mêmes métadonnées |
| Occupation et placements du plateau | `board/occupancy.js`, `placement.js`, `hexRegistry.js` ; mouvement de combat dans `combat/movement.js` |
| Projection des entités, réserves et effets | `rendering/entities.js`, `lifeBars.js`, `resourceCounters.js`, `effectFeedback.js`, `footprints.js` |
| Inspection, cartes d'attaques et préparation d'armée | `ui/entityInspection.js`, `attackSummary.js`, `armySetup.js` |
| Écritures et copies de sauvegarde | `storage/valueStorage.js`, `equipmentStorage.js`, `gameSession.js`, `playerState.js`, `lootStorage.js` |
| Compteurs de combat et de progression | `storage/combatLedger.js` ; les écritures de ressources restent dans `entityStorage.js` |

Les anciens points d'entrée peuvent réexporter des fonctions pour leurs appelants
existants. Un nouveau consommateur importe le module propriétaire, sans passer par
un agrégateur qui chargerait inutilement d'autres domaines. Le redémarrage complet
est une opération d'application : `app/state.js`, et non une API de stockage.

## Appels réciproques sans cycle d'import

Un effet peut infliger des dégâts ou relancer un tour. Cela reste une interaction
du moteur, mais ne nécessite pas que son module importe tout l'ordonnanceur :

- `vitals.js` installe ses deux fonctions dans `impactDispatch.js` ; les effets,
  invocations et consommables utilisent exactement ces fonctions.
- `loop.js` installe ses fonctions dans `turnRequests.js`. Aucun second ordonnanceur,
  file d'événements ou timer n'est créé par ce raccordement.
- `app/state.js` installe le contrôle de fin de bataille dans `battleState.js`.
  Les résultats, erreurs et effets synchrones restent propagés à l'appelant.
- Les stages raccordent leurs boutons au combat, et la carte raccorde sa
  reconstruction au retour de niveau. L'inventaire raccorde les opérations
  d'équipement et la restauration des objets au sol à leurs propriétaires.
- Les vues réagissent aux notifications synchrones de création d'entité,
  recrutement, sélection et remise à zéro. Les mutations et sauvegardes restent
  réalisées avant leur projection dans les interfaces.

Ces raccordements conservent uniquement des fonctions de module, sans référence
à une entité ou un nœud DOM. Les API d'exécution requièrent l'initialisation de
l'application ; les calculs et données restent importables indépendamment.
Les tests vérifient l'identité des résolveurs et l'absence de double initialisation.

## Contrôle automatique

`npm run verify` exécute `scripts/verify-module-graph.mjs`. Le contrôle inspecte
les imports statiques, les réexports et les imports différés à chemin littéral.
Il rejette les composantes circulaires, y compris un auto-import, et les
affectations à des variables importées. Ses régressions sont exécutées par
`npm test`.

Déplacer un import dans `import()` ne permet donc pas de masquer un cycle.
Le graphe décrit les dépendances des modules, pas l'absence de toute récursion
fonctionnelle dans les règles du jeu. Les gains de fluidité doivent être établis
séparément par les [références de combat](../scripts/COMBAT_REFERENCE.md).
