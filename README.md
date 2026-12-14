# GhostType

**GhostType propose la suite de ce que tu écris, directement au curseur dans GNOME.** Une pression sur <kbd>Tab</kbd> complète le texte en gris. Tu peux aussi continuer à écrire ou ignorer la proposition avec <kbd>Échap</kbd>.

[Installer GhostType](https://github.com/jude-bayiha/GhostType/releases/latest) · [Guide d’utilisation](docs/utilisation.md) · [Contribuer](CONTRIBUTING.md) · [Signaler un problème](https://github.com/jude-bayiha/GhostType/issues/new/choose)

![Dans un champ de démonstration GTK, la saisie « Je voulais te dem » est suivie en gris de « ander si tu étais disponible demain ».](docs/ghosttype.png)

*Dans cette démonstration, <kbd>Alt</kbd> + <kbd>→</kbd> termine uniquement « demander ». <kbd>Tab</kbd> accepte toute la suite.*

## Installation

GhostType 4.0 cible **GNOME Shell 51 sous Wayland** avec une disposition de clavier XKB. Le paquet contient les données de français et d’anglais. Il fonctionne hors ligne, sans compte ni modèle à télécharger.

1. [Télécharge l’extension au format ZIP](https://github.com/jude-bayiha/GhostType/releases/latest/download/ghosttype.shell-extension.zip) et garde le fichier compressé.
2. Ouvre un terminal dans le dossier du téléchargement et exécute la commande suivante.

   ```sh
   gnome-extensions install ./ghosttype.shell-extension.zip
   ```

3. Ferme puis rouvre ta session GNOME. Active GhostType dans l’application **Extensions** ou avec `gnome-extensions enable ghosttype@local`.
4. Dans l’Éditeur de texte de GNOME, saisis `Je travaille ac`. La suite `tuellement` devrait apparaître en gris. Appuie sur <kbd>Tab</kbd> pour l’insérer.

Pour les mises à jour, le diagnostic et la désinstallation, consulte le [guide d’utilisation](docs/utilisation.md). Pour construire le paquet à partir du code, suis le [guide de contribution](CONTRIBUTING.md).

## Une même amorce, plusieurs suites

GhostType 4.0 combine la fréquence, la grammaire et les liens entre les mots de la phrase. Il reconnaît par exemple le lien entre « billet » et « train » dans « réserver un billet de tr ». Le moteur privilégie le français et peut passer à l’anglais en fonction du texte.

Le paquet comprend 17 607 associations calculées à l’avance et des règles pour les constructions ambiguës. Le [protocole et les résultats de la comparaison avec la 3.2](docs/semantique.md) détaillent les progrès et les limites sur 12 694 exemples.

| Tu écris | Après validation |
| --- | --- |
| Réserver un billet de tr | Réserver un billet de **train** |
| Le mécanicien répare le mo | Le mécanicien répare le **moteur** |
| Une faute d’o | Une faute d’**orthographe** |
| Apprendre à jouer au te | Apprendre à jouer au **tennis** |
| Apprendre à jouer au pia | Apprendre à jouer **du piano** |
| Je travaille ac | Je travaille **actuellement** |
| La situation ac | La situation **actuelle** |
| Les dernières actu | Les dernières **actualités** |
| Peux-tu m’apprendre à jouer au foot | Peux-tu m’apprendre à jouer au **football** |
| I am curr | I am **currently** |
| Les enfants joue | Les enfants **jouent** |

Une correction s’affiche avec le symbole **↦**. Le texte reste intact tant que tu n’as pas accepté le changement.

| Raccourci par défaut | Action |
| --- | --- |
| <kbd>Tab</kbd> ou <kbd>→</kbd> | Accepter toute la proposition |
| <kbd>Alt</kbd> + <kbd>→</kbd> | Accepter un seul mot ou la correction entière |
| <kbd>Échap</kbd> | Fermer la proposition |

Les raccourcis agissent seulement quand une proposition valable est visible. Le menu de la barre supérieure permet de suspendre GhostType, de consulter les statistiques et de régler la langue, les délais, les raccourcis et les applications à exclure.

## Confidentialité et compatibilité

- Le moteur local reçoit jusqu’à 160 caractères avant le curseur. GhostType n’envoie aucun texte sur le réseau et ne conserve aucun journal de frappe.
- L’apprentissage est désactivé par défaut. Si tu l’actives, les expressions apprises restent en mémoire pendant la session et peuvent être proposées dans d’autres applications. Les expressions que tu ajoutes manuellement sont enregistrées dans les préférences.
- Les champs déclarés sensibles, les mots de passe signalés et les terminaux reconnus sont exclus. Une application peut mal signaler un champ. Ajoute les applications confidentielles à la liste d’exclusion en cas de doute.
- La compatibilité dépend du champ. Des tests ont été réalisés dans des champs GTK 3, GTK 4, Qt 6 et Electron. Quand le texte ou le curseur ne sont pas communiqués correctement à GNOME, GhostType peut rester silencieux.

## Contribuer

Une mauvaise suggestion est un bon point de départ. [Propose un exemple](https://github.com/jude-bayiha/GhostType/issues/new/choose) avec une phrase inventée, le curseur marqué par `|` et la suite que tu attendais. Le [guide de contribution](CONTRIBUTING.md) explique comment ajouter un test et organiser les changements en microcommits.

## Licences

Le code original de GhostType est distribué sous [licence MIT](LICENSE) par [Jude Bayiha](https://github.com/jude-bayiha). Les ressources linguistiques conservent leurs licences respectives.

| Ressource | Licence et crédits |
| --- | --- |
| Listes de mots issues de wordfreq | [CC BY-SA 4.0](extension/SOURCES.txt) |
| Fréquences et associations issues de Tatoeba via ManyThings | [CC BY 2.0 France](extension/TATOEBA.txt) |
| Formes fléchies issues du lexique de Grammalecte | [MPL 2.0](extension/GRAMMALECTE.txt) |
