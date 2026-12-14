# Les associations de GhostType 4.0

Dans « le mécanicien doit réparer le mo », un classement fondé sur les mots qui suivent souvent « le » privilégiait « monde ». La 4.0 utilise aussi « mécanicien » et « réparer » pour proposer « moteur ». Ces liens sont calculés avant la distribution du paquet.

## Construction et utilisation

[Le générateur](../tools/semantics.py) utilise le corpus français-anglais de [Tatoeba via ManyThings](../extension/TATOEBA.txt) déjà employé pour les fréquences de mots consécutifs. Il normalise et déduplique les propositions, puis en réserve une fraction pour l’évaluation avant de compter les paires. Les mots très fréquents et les noms écartés par le générateur ne servent pas d’indices.

Une paire orientée est comptée au plus une fois par proposition dans une fenêtre de huit mots. Le score pondère l’information mutuelle par le nombre d’observations. Le seuil de trois observations et la limite de vingt suites par indice réduisent le poids des coïncidences et la taille du paquet. Les tables finales regroupent 10 814 liens français et 6 793 liens anglais. Elles occupent 323 304 octets avant compression.

À la frappe, [le classeur](../extension/semantics.js) utilise les mots proches de la langue dominante, atténue les indices plus lointains et évite de compter deux fois un indice répété. Les candidats qui reçoivent un bonus sont évalués avant la recherche par fréquence. Des constructions écrites à la main couvrent aussi des associations rares et des prépositions comme « billet de » et « billet d’ ». Si une construction précise ne laisse qu’un choix pour l’initiale saisie, celui-ci peut apparaître dès la première lettre.

Les expressions personnelles et les corrections existantes restent prioritaires. Dans les constructions directes avec « jouer au » ou « jouer du », le moteur peut proposer une autre préposition à partir de trois lettres si un seul complément incompatible correspond. Il attend une validation explicite. Aucun modèle génératif, appel réseau ou apprentissage personnel n’est nécessaire.

## Résultats sur le corpus de contrôle

Les deux versions ont reçu les mêmes 74 469 débuts de texte pour 12 694 mots cibles, dont 6 895 en français et 5 799 en anglais. La langue était en mode automatique. Ces exemples sont exclus de la construction des **nouvelles** tables. Les anciennes tables de fréquence des deux versions ont déjà utilisé le corpus complet. Le test mesure donc l’effet de la mise à jour sur ce corpus. Il ne prédit pas le taux d’acceptation d’une personne.

| Indicateur | 3.2 | 4.0 |
| --- | ---: | ---: |
| Suggestions égales à la suite cible parmi les suggestions affichées | 67,89 % | 68,46 % |
| Frappes potentiellement économisées | 22 769 | 23 128 |
| Lettres avant la première suggestion exacte en moyenne | 2,76 | 2,73 |
| Positions avec une suggestion hors cible | 20,52 % | 20,22 % |
| Mots trouvés au moins une fois | 10 725 | 10 773 |

Les gains nets sont de 359 frappes et 226 offres hors cible en moins. La précision stricte progresse de 67,97 % à 68,54 % en français et de 67,78 % à 68,35 % en anglais. Une autre suite plausible est comptée comme une erreur. Une seule validation, coûtant une touche, est simulée à la première proposition exacte par mot. Les mots jamais trouvés ne comptent pas dans la moyenne de précocité.

### Cas de développement

Sur les 48 cibles écrites pour le développement, la précision passe de 79,20 % à 87,72 %, les frappes évitables de 172 à 203 sur 353 et la première réponse exacte de 2,62 à 2,13 lettres. Les offres hors cible passent de 57 à 35 sur 365 positions. Les deux versions s’abstiennent sur les 12 cas de silence. Certaines constructions ont été conçues à partir de ces exemples, qui servent surtout aux tests de régression.

### Temps de réponse

Sur le poste de développement, cinq passages alternés sur 2 040 requêtes distinctes ont donné une médiane de 0,131 ms pour la 3.2 et de 0,138 ms pour la 4.0, communication locale comprise. Le 95ᵉ centile passe de 0,316 à 0,338 ms. Ces résultats varient selon la charge du poste et excluent les délais d’affichage de 15, 30 ou 60 ms et le rendu à l’écran.

## Reproduire les mesures

Depuis la racine d’un clone Git avec le tag `v3.2`, place l’archive de référence dans `.build/fra-eng.zip`. Le lien et l’empreinte SHA-256 figurent dans la [notice du corpus](../extension/TATOEBA.txt). Une archive plus récente peut avoir une autre empreinte. Les tests ordinaires de `./pack.sh` ne nécessitent aucun corpus externe.

```sh
mkdir -p .build
ref=$(mktemp -d .build/v32.XXXXXX)
git archive v3.2:extension | tar -xf - -C "$ref"
python3 tools/semantics.py --sample-only
for version in "$ref" extension; do
    gjs -m tests/quality.js "$version"
    gjs -m tests/quality.js "$version" .build/semantic-sample.json
done
python3 tests/benchmark.py "$ref" extension --runs 5
```

La séparation repose sur le premier octet du SHA-256 de chaque proposition normalisée. Une valeur inférieure à 10 la réserve au contrôle. Un autre segment de l’empreinte choisit une cible d’au moins quatre lettres parmi les mots connus qui suivent au moins trois mots. Les doublons de préfixe et de cible sont retirés. Les fragments ainsi produits restent dans `.build/` et sont exclus des archives distribuées.

Pour reconstruire aussi les deux tables, exécute `python3 tools/semantics.py` sans option. Pour les autres scénarios, consulte le [guide de contribution](../CONTRIBUTING.md).
