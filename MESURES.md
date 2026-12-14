# Performances historiques de GhostType 3.1 sur GNOME 51.2

Essais du 14 décembre 2026 avec GJS 1.90.2 sur le poste local. Les temps ci-dessous sont en microsecondes. Chaque cellule de latence donne la médiane des résultats de sept passages, avec alternance de l’ordre des deux versions. Le 95ᵉ centile caractérise les requêtes les plus lentes en excluant les 5 % les plus longues.

| Parcours | Médiane v3 | Médiane v3.1 | Gain médian | 95ᵉ centile v3 | 95ᵉ centile v3.1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 510 allers-retours du test initial | 371 | 148 | 2,51× | 1 247 | 366 |
| 2 040 allers-retours distincts | 290 | 104 | 2,79× | 803 | 220 |
| 510 allers-retours à vide | 127 | 53 | 2,40× | 181 | 85 |
| Calcul seul, 510 premières requêtes | 152 | 37 | 4,11× | 824 | 196 |
| Calcul seul, 2 040 requêtes distinctes | 95 | 20 | 4,75× | 394 | 86 |
| Calcul seul, 510 requêtes rejouées à chaud | 115 | 12 | 9,58× | 559 | 43 |

Les 510 requêtes rejouent 17 amorces 30 fois. Les 2 040 entrées distinctes proviennent du corpus fourni. Aucun historique de saisie n’a servi au test. La recherche par préfixe et la préparation des données de classement demandent un travail initial supplémentaire. Le lancement du processus passe de 417 à 516 ms en médiane.

Pour une accélération de 10× sur le premier parcours, il faudrait descendre à 37,1 µs. L’échange à vide prend déjà 53 µs en médiane sur cette machine. Cette mesure varie selon l’ordonnancement et la charge du poste. Elle explique pourquoi un calcul seul proche de 10× ne donne pas le même facteur pour une requête complète. Le délai de 90 ms et le rendu à l’écran restent en dehors des mesures.

Un essai complémentaire de sept passages du test initial avec le client 3 et le moteur 3.1 a donné 172 µs en médiane et 370 µs au 95ᵉ centile. Cette configuration reproduit le cas où GNOME garde le code de l’extension en mémoire après le redémarrage du seul moteur. Ces essais séparés n’ont pas été alternés avec les deux versions complètes.

Les 28 337 appels comparés ont produit les mêmes propositions, corrections et absences de réponse. Les essais sous GTK 3 et GTK 4, la mise à jour en session GNOME isolée et les tests de communication ont réussi.

Le [guide de développement](CONTRIBUTING.md) décrit les parcours. Ces chiffres précèdent la première version publiée sur GitHub. Les archives de développement des versions 3 et 3.1 ne font pas partie du dépôt.
