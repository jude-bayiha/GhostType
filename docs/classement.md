# Classement et anticipation dans GhostType 4.3

Quand tu écris « Peux-tu changer la photo de ton pr », la 4.0 privilégie « problème ». La 4.3 propose « profil ». Le dictionnaire contient déjà les deux mots. La différence vient du poids donné au contexte.

## Comment le moteur choisit un mot

1. Le moteur applique les règles de langue et de grammaire et consulte les [associations de la 4.0](semantique.md). Il conserve cinq candidats au maximum, dans un ordre stable.
2. Le [classement appris](../extension/ranking.js) compare treize indices, notamment la fréquence du mot et celle des enchaînements, la pertinence grammaticale et les liens sémantiques. Des coefficients supplémentaires tiennent compte du français et des préfixes de deux lettres ou moins. Les [39 coefficients](../extension/weights.js) sont livrés avec l’extension.
3. Un concurrent doit avoir un indice contextuel pour remplacer le premier mot. Il doit aussi préserver la priorité de la langue et les indices grammaticaux forts. Les élisions, les préfixes vides, les constructions explicites, les corrections et les expressions prioritaires gardent leurs règles. Une proposition reclassée reçoit au plus une confiance normale.

L’entraînement se déroule sur le poste de développement avec Python et GJS. Il ne dépend d’aucune saisie personnelle. Le premier octet de l’empreinte SHA-256 des propositions normalisées détermine la répartition. Les valeurs de 0 à 9 servent au contrôle et celles de 10 à 47 à l’entraînement. Une amorce identique à une amorce de contrôle est exclue de l’entraînement. Le générateur a retenu 44 882 exemples et 46 454 positions où le mot attendu figurait parmi les concurrents. La régression logistique apprend les coefficients en dix passages.

L’[apprentissage personnel](utilisation.md#apprentissage-local-par-application) reste indépendant de ce modèle. Il sert à retrouver les groupes de mots répétés dans une même application pendant la session.

## Ce que les mesures montrent

Les deux versions ont reçu les mêmes 74 469 débuts de texte pour 12 694 mots, sans apprentissage personnel, avec la langue automatique. Une autre formulation plausible compte comme une erreur. Une validation coûte une touche. La moyenne de précocité porte uniquement sur les mots trouvés.

| Indicateur | 4.0 | 4.3 |
| --- | ---: | ---: |
| Propositions affichées en simulation | 47 724 | 47 724 |
| Précision stricte | 68,46 % | 68,92 % |
| Frappes potentiellement économisées | 23 128 | 23 272 |
| Lettres avant la première suggestion exacte | 2,73 | 2,72 |
| Propositions hors cible | 15 054 | 14 833 |
| Mots trouvés au moins une fois | 10 773 | 10 801 |

Le bilan comprend 332 réponses devenues exactes et 111 qui ont perdu leur exactitude. Les anciennes tables de fréquence des deux versions ont déjà vu le corpus Tatoeba complet. Les résultats sur ce corpus ne suffisent pas à évaluer des conversations nouvelles.

Un second jeu de [60 messages fictifs](../tests/messages.json) contient 40 textes français et 20 anglais, écrits après l’entraînement. Les deux versions obtiennent les mêmes résultats sur ces 415 positions, avec 183 propositions exactes sur 265 et 136 frappes potentiellement économisées. Ce petit échantillon ne montre donc aucun gain global de précision.

## Temps de réponse

Sur cinq passages alternés de 2 040 requêtes distinctes, la médiane de l’aller-retour local est de 138 µs en 4.0 et de 151 µs en 4.3. Le 95ᵉ centile est respectivement de 361 et 378 µs. Ces valeurs varient avec la charge du poste. Ce test sollicite directement le moteur, sans anticipation, délai d’affichage ou rendu graphique.

Dans une simulation séparée, la 4.3 prépare la suite après la première lettre d’une proposition. Sur les 2 040 frappes, 799 utilisent l’une des 850 réponses préparées. Les 2 040 réponses coïncident avec le calcul à la demande. Le scénario suppose que le calcul se termine entre les frappes. Si la réponse manque ou si le contexte change, le client recalcule la proposition. L’anticipation demande donc du travail supplémentaire.

Les tests GTK 3 et GTK 4 vérifient qu’une suite confirmée peut être présentée dans la même mise à jour, sans temporisation. Ils ne mesurent pas l’instant où les pixels deviennent visibles.

## Reproduire la comparaison

Utilise un clone avec le tag `v4.0`. Les deux premières évaluations et la mesure de latence fonctionnent hors ligne avec les seules données du dépôt.

```sh
mkdir -p .build
ref=$(mktemp -d .build/v40.XXXXXX)
git archive v4.0:extension | tar -xf - -C "$ref"
gjs -m tests/quality.js "$ref" tests/messages.json
gjs -m tests/quality.js extension tests/messages.json
gjs -m tests/anticipation.js
python3 tests/benchmark.py "$ref" extension --runs 5
```

Pour le contrôle sur 12 694 cibles et la reproduction des coefficients, place l’archive de référence dans `.build/fra-eng.zip`. Sa provenance et son empreinte sont indiquées dans la [notice du corpus](../extension/TATOEBA.txt).

```sh
python3 tools/semantics.py --sample-only
gjs -m tests/quality.js "$ref" .build/semantic-sample.json
gjs -m tests/quality.js extension .build/semantic-sample.json
python3 tools/train.py --check
```
