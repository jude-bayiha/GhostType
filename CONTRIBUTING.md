# Contribuer à GhostType

[Présentation](README.md) · [Guide d’utilisation](docs/utilisation.md) · [Discussions autour des problèmes](https://github.com/jude-bayiha/GhostType/issues)

## Construire le paquet

Pour exécuter les tests du moteur, installe Bash, GJS avec les modules GLibUnix et GioUnix, `glib-compile-schemas`, `timeout`, `zip` et `unzip`. Le développement et les tests de l’interface ont été effectués sous Fedora 45 avec GNOME Shell 51. Les données linguistiques sont déjà présentes dans le dépôt.

```sh
git clone https://github.com/jude-bayiha/GhostType.git
cd GhostType
./pack.sh
```

La commande valide les schémas, exécute les tests du moteur et de la communication, puis crée deux archives.

- `ghosttype@local.shell-extension.zip` s’installe avec `gnome-extensions install ./ghosttype@local.shell-extension.zip`. Dans les versions publiées sur GitHub, le fichier s’appelle `ghosttype.shell-extension.zip`.
- `GhostType-sources.zip` contient les sources, la documentation et les tests. Les sauvegardes et journaux de développement restent dans `.build/`.

## Travailler en microcommits

Chaque commit doit porter sur **une seule intention** et pouvoir être relu séparément. Garde les tests ciblés avec la modification quand ils vérifient le même comportement. Sépare les changements indépendants, même lorsqu’ils concernent le même fichier. Évite les commits qui mélangent formatage global, nouvelles fonctionnalités et documentation.

Utilise un préfixe court et un verbe à l’infinitif en français. Une amélioration de l’accord au pluriel pourrait se décomposer ainsi.

1. `feat: reconnaître le pluriel après un déterminant`
2. `test: couvrir les noms ambigus en contexte`
3. `docs: illustrer une correction d’accord`

Vérifie la sélection avec `git diff --cached` et `git diff --cached --check`. Indique les tests exécutés dans la demande de fusion. Utilise uniquement des exemples fictifs sans identifiants ni texte privé.

## Où intervenir

| Composant | Rôle |
| --- | --- |
| [extension.js](extension/extension.js) | Intégration avec GNOME, affichage au curseur et validation |
| [guard.js](extension/guard.js) | Limites de mot, vérification de la sélection et des raccourcis |
| [engine.js](extension/engine.js) et [french.js](extension/french.js) | Index de préfixes, classement contextuel, flexions et corrections |
| [semantics.js](extension/semantics.js) | Pondération des associations à distance et constructions rares ou ambiguës |
| [ranking.js](extension/ranking.js) et [weights.js](extension/weights.js) | Reclassement des cinq premiers candidats et coefficients entraînés hors ligne |
| [habits.js](extension/habits.js) | Mémoire temporaire par application, index par préfixe et éviction des groupes les plus anciens |
| [client.js](extension/client.js) et [worker.js](extension/worker.js) | Communication asynchrone avec le moteur GJS local |
| [feedback.js](extension/feedback.js) | Délais adaptatifs et compteurs en mémoire |
| [prefs.js](extension/prefs.js) et [schéma GSettings](extension/schemas/org.gnome.shell.extensions.ghosttype.gschema.xml) | Préférences et valeurs par défaut |

Le moteur ne produit pas de phrases inédites. Les complétions de plusieurs mots s’appuient sur les expressions intégrées, personnelles ou apprises. Le classement utilise les fréquences, jusqu’à trois mots de contexte pour les enchaînements et des règles grammaticales. Les [associations sémantiques](docs/semantique.md) portent sur les huit derniers mots de la proposition. La détection de langue regarde jusqu’à cinq mots précédents. Une réponse devenue obsolète est ignorée par le client.

## Vérifier une modification

```sh
gjs -m tests/engine.js
gjs -m tests/semantics.js
gjs -m tests/ranking.js
gjs -m tests/anticipation.js
gjs -m tests/habits.js
gjs -m tests/feedback.js
gjs -m tests/quality.js
gjs -m tests/quality.js extension tests/messages.json
gjs -m tests/client.js
gjs -m tests/transport.js
```

Pour un changement linguistique, ajoute à [tests/engine.js](tests/engine.js) un cas qui doit aboutir et un cas voisin où le moteur doit proposer autre chose ou se taire. Le [jeu d’évaluation](tests/quality.js) contient 48 mots cibles et 12 cas de silence. Consulte le [détail du calcul](docs/utilisation.md#statistiques-et-qualité) avant de comparer les résultats.

### Interface GNOME

```sh
./tests/session.sh gtk4
./tests/session.sh gtk3
```

Ces scénarios démarrent GNOME Shell dans une session Wayland isolée, avec un répertoire personnel et un bus D-Bus temporaires. Ils utilisent Python 3, PyGObject, GTK, IBus et les outils de GNOME Shell. Ils vérifient la saisie dans un vrai champ, la validation partielle, Tab, Échap, les délais, les préférences et les champs sensibles. Si les touches virtuelles ne suffisent pas à produire le texte, le scénario l’insère avec la méthode de saisie du bureau de test.

Les variantes facultatives `qt` et `electron` utilisent respectivement PySide6 dans `.build/qt` et un exécutable de démonstration dans `.build/electron/gt-test` avec [tests/electron.js](tests/electron.js) comme point d’entrée. Le scénario `webkit` renvoie 77 lorsque le champ ne communique pas le texte. Avec les tags correspondants, `bash tests/reload.sh 43` vérifie la migration depuis la 4.3, y compris la relance du moteur par le client précédent. `GT_OPT_OUT=yes bash tests/reload.sh 32` part de la 3.2 avec l’apprentissage explicitement désactivé. Les variantes plus anciennes dépendent d’archives de développement locales.

### Performances

```sh
gjs -m tests/benchmark.js extension
```

Pour comparer une modification locale à la dernière version validée, lance les commandes suivantes depuis la racine d’un clone Git. Le script Python alterne l’ordre d’exécution et produit des temps en microsecondes. La vérification de parité doit réussir si les suggestions sont censées rester identiques.

```sh
mkdir -p .build
base=$(mktemp -d .build/reference.XXXXXX)
git archive HEAD extension | tar -x -C "$base"
gjs -m tests/parity.js "$base/extension"
python3 tests/benchmark.py "$base/extension" extension --runs 7 --output .build/mesures.json
```

Les résultats distinguent le démarrage du processus, les allers-retours à vide et les prédictions sur 510 ou 2 040 saisies. Les délais d’affichage et le rendu à l’écran sont exclus. Les [mesures historiques](MESURES.md) documentent les versions antérieures à la première publication GitHub.

## Régénérer les données

Cette étape est facultative. Les scripts réécrivent les tables de l’extension et leurs crédits. Vérifie les sources, les licences et les sommes de contrôle avant de mettre à jour les données.

| Script | Entrée attendue |
| --- | --- |
| [tools/lexique.py](tools/lexique.py) | Python avec wordfreq 3.1.1, par exemple `uv run --python 3.12 --with wordfreq==3.1.1 tools/lexique.py` |
| [tools/context.py](tools/context.py) | [Corpus ManyThings](https://www.manythings.org/anki/fra-eng.zip) dans `.build/fra-eng.zip` |
| [tools/semantics.py](tools/semantics.py) | Même archive ManyThings que pour les fréquences, avec la somme SHA-256 indiquée dans [TATOEBA.txt](extension/TATOEBA.txt) |
| [tools/train.py](tools/train.py) et [tools/candidates.js](tools/candidates.js) | Même archive, GJS et Python 3. La commande `python3 tools/train.py --check` compare les coefficients sans réécrire le fichier. |
| [tools/morphology.py](tools/morphology.py) | [Lexique Grammalecte 7.7](https://www.grammalecte.net/dic/lexique-grammalecte-fr-v7.7.zip) dans `.build/lexique.zip` |

Lance d’abord la génération des lexiques puis les autres scripts avec Python 3 depuis la racine. Exécute le script de contexte avant celui des associations. Une fois toutes les tables en place, régénère les réseaux avec `python3 tools/neural.py`, puis le classement avec `python3 tools/train.py`. Le corpus reste dans le répertoire ignoré `.build/`. Vérifie les nouvelles attributions si tu changes de corpus. Les corpus peuvent évoluer indépendamment du code. Les [notices de licence](README.md#licences) identifient les sources distribuées.

### Diagnostic des propositions

Exécute `gjs -m tools/diagnose.js extension tests/messages.json` ou utilise `.build/semantic-sample.json`. Chaque position appartient à une seule catégorie. `exact` compte les suites exactes, `missing` les mots absents du lexique de la langue, `ranking` les cibles battues parmi les cinq finalistes, `filtered` les cibles écartées ou sans offre et `other` les autres réponses prioritaires comme les corrections. Le grand jeu Tatoeba a été sélectionné dans les lexiques. Il ne permet donc pas de mesurer la couverture de textes libres.

### Réseaux de la 5.0

Les deux réseaux dans `extension/network.json` utilisent les quatre mots précédents, 16 valeurs par mot et 32 neurones avec activation tanh. Chaque langue possède son propre vocabulaire. L’entraînement utilise les autres destinations du lot comme exemples négatifs. Le score mesure une association contextuelle, sans fournir directement une probabilité. Les matrices sont quantifiées sur 8 bits et déquantifiées au chargement. Seuls les finalistes comparables et présents dans le réseau sont départagés.

Pour régénérer le fichier, place l’archive Tatoeba créditée dans `.build/fra-eng.zip`. Dans un environnement Python isolé avec NumPy (essais avec 2.5.5 sur x86-64), exécute `python3 tools/neural.py`. L’option `--check` compare les octets sans les réécrire, à environnement de calcul identique. GNOME n’utilise ni Python ni NumPy pendant la saisie.
