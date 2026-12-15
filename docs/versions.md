# Mesures de GhostType 4.3 à 6.0

**Exemple de la 6.0** — Écris « Mon clavier est en panne. Je rencontre un problème avec » puis une espace. La proposition devient « mon clavier ». Avec « Ma connexion est lente » dans la première phrase, le moteur propose « ma connexion ». Ces deux cas font partie des [tests du contexte](../tests/discourse.js).

## Ce qui change à chaque étape

- **4.4** — Diagnostic des finalistes, corrections accentuées, validation étendue avec Accent Hold et récupération du texte tardif des éditeurs.
- **5.0** — Deux réseaux de neurones classent les mots concurrents à partir des quatre derniers mots. Ils ont été entraînés sur 1 026 032 positions en français et 815 913 en anglais. Les matrices quantifiées et les vocabulaires occupent ensemble 864 053 octets dans le fichier JSON.
- **5.1** — Les fréquences du corpus permettent d’enchaîner jusqu’à trois mots après une espace. Des expressions éditoriales couvrent également des demandes courantes.
- **5.2** — Sauvegarde locale facultative des groupes de mots répétés par application.
- **6.0** — Les noms et associations du contexte plus éloigné peuvent départager des complétions. Le moteur reconnaît aussi quelques constructions comme « problème avec » et adapte le possessif à un équipement cité plus tôt. Les indices s’arrêtent au changement de ligne. Le réseau et les règles utilisent le texte du champ, sans service distant. Le classement linéaire est réentraîné sur 46 201 positions.

## Résultats sur 12 694 mots

Les versions ont reçu les mêmes 74 469 préfixes du jeu de contrôle Tatoeba, avec apprentissage personnel désactivé. Sur la 4.3, le mot attendu figurait parmi les cinq finalistes mais perdait au classement dans 6 220 cas. Ce diagnostic a motivé le travail de la 5.0.

| Version | Offres | Suite exacte | Premier mot exact | Frappes évitables |
| --- | ---: | ---: | ---: | ---: |
| 4.3 | 47 724 | 68,92 % | 69,13 % | 23 272 |
| 4.4 | 47 788 | 68,82 % | 69,03 % | 23 272 |
| 5.0 | 47 788 | 71,29 % | 71,49 % | 24 527 |
| 5.1 | 47 853 | 70,61 % | 71,51 % | 24 298 |
| 5.2 | 47 853 | 70,61 % | 71,51 % | 24 298 |
| 6.0 | 47 853 | 70,60 % | 71,51 % | 24 296 |

La suite exacte exige que toute la proposition termine uniquement le mot attendu. Le second indicateur accepte une suite plus longue si son premier mot est juste. Le calcul des frappes économisées compte une validation d’une touche par cible, à la première offre strictement exacte. Ces mesures expliquent en partie le recul du score strict après la 5.0. Elles ne disent rien sur la pertinence des mots suivants.

Chaque cible du corpus est connue du lexique et les anciennes tables de fréquences ont vu le corpus complet. Le test sur des clauses isolées ne mesure ni la reprise de la phrase voisine, ni la correction d’accents manquants, ni la personnalisation. Sur [60 messages fictifs](../tests/messages.json), les scores passent de 183 à 186 suites exactes sur 265 offres, de la 4.3 à la 6.0. Ces messages ont aussi servi à vérifier les changements pendant le développement. Mesurer la généralisation demanderait un nouvel échantillon indépendant.

## Temps de réponse et compatibilité

Cinq passages alternés sur le même PC, avec 2 040 requêtes par passage et par version, donnent une médiane de 128 µs en 4.3 et 151 µs en 6.0 pour l’aller-retour du processus. Les 95ᵉ centiles sont de 278 et 339 µs. Ces mesures excluent l’affichage, l’anticipation et les écritures sur disque. La 6.0 ne démontre aucune accélération par dix. Dans la simulation d’anticipation, 805 réponses préparées sont réutilisées et les 2 040 résultats sont identiques au calcul à la demande.

Les tests d’intégration utilisent des profils temporaires sous GNOME 51 et des champs GTK 3, GTK 4, Qt 6 et Electron. Le champ Electron est un éditeur de test avec le moteur de T3 Code. La saisie dans les conversations réelles reste à vérifier. Une application qui ne fournit pas son texte ou sa position de curseur peut rester incompatible.

## Refaire les mesures

Utilise un clone avec les tags et l’archive de développement indiquée dans le [guide de contribution](../CONTRIBUTING.md). Le contrôle des réseaux exige NumPy et un environnement de calcul compatible. Les mesures de qualité utilisent le script de la 6.0 pour toutes les versions.

```sh
python3 tools/semantics.py --sample-only
python3 tools/neural.py --check
python3 tools/train.py --check
base=$(mktemp -d .build/mesures.XXXXXX)
for ver in 4.3 4.4 5.0 5.1 5.2 6.0; do
    mkdir "$base/$ver"
    git archive "v$ver:extension" | tar -xf - -C "$base/$ver"
    gjs -m tests/quality.js "$base/$ver" .build/semantic-sample.json
    gjs -m tests/quality.js "$base/$ver" tests/messages.json
done
gjs -m tools/diagnose.js "$base/4.3" .build/semantic-sample.json
python3 tests/benchmark.py "$base/4.3" "$base/6.0" --runs 5
```
