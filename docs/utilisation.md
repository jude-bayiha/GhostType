# Utiliser GhostType

[Retour au projet](../README.md) · [Télécharger la dernière version](https://github.com/jude-bayiha/GhostType/releases/latest)

## Premier essai

Pour installer l’extension, suis les [instructions du README](../README.md#installation). Tu peux vérifier la version de GNOME avec `gnome-shell --version` et le type de session avec `echo "$XDG_SESSION_TYPE"`.

Tape les débuts de phrase suivants. Les lettres à saisir dépendent de la phrase et des expressions personnelles. Ces exemples correspondent aux réglages par défaut.

| Saisie | Résultat après validation |
| --- | --- |
| Je travaille ac | Je travaille actuellement |
| Le problème act | Le problème actuel |
| La situation ac | La situation actuelle |
| Les dernières actu | Les dernières actualités |
| Je veux act | Je veux activer |
| Peux-tu m’apprendre à jouer au foot | Peux-tu m’apprendre à jouer au football |
| J’ai manger | J’ai mangé |
| Les enfants joue | Les enfants jouent |
| I am curr | I am currently |

La suite apparaît en gris près du curseur. Une correction est précédée de ↦. Un encart apparaît si le champ contient déjà du texte à droite ou si la place est insuffisante. Le placement dépend du rectangle que l’application communique à GNOME.

- **Tab ou →** valide la proposition complète.
- **Alt + →** accepte un mot ou la correction entière.
- **Échap** ignore la proposition et laisse le texte intact. On peut aussi continuer à écrire.

Les raccourcis agissent seulement sur une proposition visible et encore valable. Une correction peut rester disponible après une espace. GhostType vérifie de nouveau la fenêtre, le champ, la position et le texte avant de remplacer les caractères concernés.

Le **délai adaptatif** est actif par défaut. GhostType vise 15 ms pour une suggestion jugée très probable, 30 ms pour les autres propositions ordinaires et 60 ms en cas d’ambiguïté. Ces délais commencent à la réception du texte mis à jour et incluent le calcul. Le temps de transmission du champ, la charge du système et le rendu à l’écran peuvent allonger l’attente perçue.

Quand une proposition est visible, GhostType prépare la réponse pour la première lettre de cette proposition. Si tu tapes cette lettre, il vérifie que le texte, le curseur, le champ et l’application correspondent toujours. Si la suite est identique, elle s’affiche sans attendre une nouvelle temporisation. En cas de différence, le moteur réévalue la saisie. La lettre anticipée ne sert jamais à l’apprentissage. Le délai fixe désactive cette anticipation.

Le moteur utilise notamment l’écart entre les meilleurs candidats, la longueur du préfixe et les indices contextuels. Cette estimation ne garantit pas que le mot soit juste. Désactive le délai adaptatif dans les préférences pour utiliser un délai fixe de 15 à 1 200 ms. La valeur fixe précédente est conservée.

## Suggestions contextuelles

La 6.0 utilise aussi les noms et associations de la phrase précédente dans la même ligne. Compare « Mon clavier est cassé. Je cherche mon cla » et « Ma connexion est lente. Je dois vérifier la con ». Un saut de ligne coupe ce contexte. La fenêtre entière reste limitée à 160 caractères et le moteur ne lit aucun autre document. Après un lien ou un chemin, les propositions reprennent au premier mot de texte courant. Un sujet évoqué plus tôt peut devenir hors de propos, auquel cas continue à taper pour ignorer la proposition.

Essaie `Je réserve un billet de tr` puis `Je réserve un billet d’av`. Le moteur utilise le nom « billet », la préposition et les lettres saisies pour privilégier « train » puis « avion ». Les associations et le modèle de classement sont fournis avec le paquet. Ils fonctionnent même quand l’apprentissage personnel est désactivé. Avec « Peux-tu changer la photo de ton pr », le modèle privilégie « profil ».

Une correction peut concerner un groupe de mots. Après `Je veux jouer au pia`, l’aperçu ↦ du piano propose de remplacer `au pia`. Tab ou → accepte le changement complet. Échap laisse `au pia` intact. Une construction qui admet plusieurs suites peut rester sans réponse pendant les premières lettres.

## Statistiques et qualité

Dans le menu de GhostType, « Statistiques de la session » affiche des compteurs en mémoire. Ils ne contiennent aucun texte ni nom d’application. La remise à zéro, la désactivation de l’extension ou la fin de la session les effacent. Ils sont indépendants de l’apprentissage.

- **Validations** rapporte les validations complètes ou partielles aux propositions affichées. Une suite qui se raccourcit à l’identique reste une seule proposition.
- **Frappes évitées** additionne les caractères complétés moins le coût estimé du raccourci, avec un minimum de zéro par validation. Les corrections sont exclues de cette estimation.
- **Lettres avant suggestion validée** donne la longueur moyenne du préfixe lors de la première apparition des complétions finalement acceptées. Un nouveau mot proposé après une espace commence à zéro.
- **Refus par Échap** mesure seulement les refus explicites. Continuer à écrire ne prouve pas qu’une suggestion était mauvaise.

Pour vérifier la pertinence indépendamment des habitudes d’une personne, exécute `gjs -m tests/quality.js`. Le script rejoue tous les préfixes de 48 mots français et anglais dans des phrases écrites pour ce test, puis 12 cas où aucune suggestion n’est attendue. Il compare la suite entière avec la cible, compte une seule validation par mot à la première proposition exacte et inclut les absences de réponse dans le nombre de positions. Une autre suite plausible peut donc être comptée comme erreur. Le jeu inclut des exemples de développement et sert à comparer les versions. Ses résultats ne mesurent pas la qualité sur des textes inconnus.

## Paramètres et confidentialité

Le menu du clavier dans la barre supérieure permet de mettre GhostType en pause, d’ouvrir les préférences et d’effacer les habitudes apprises. Il indique le résultat du dernier essai sans en afficher le texte. « Recharger le moteur » relance le processus linguistique local et efface sa mémoire temporaire. Cette action permet aussi de charger de nouveaux dictionnaires sans redémarrer le Shell.

Le moteur reçoit au plus les 160 caractères précédant le curseur via des tubes privés. L’extension vérifie aussi la limite du mot à droite. Elle n’envoie rien sur le réseau et ne tient aucun journal de frappe. Elle exclut les champs signalés comme sensibles, les mots de passe déclarés, les terminaux reconnus et les applications exclues. Une application peut omettre ou tarder à communiquer la nature du champ, notamment si un champ normal devient confidentiel sans perdre le focus. Exclure dans les préférences les applications confidentielles qui ne signalent pas leurs champs correctement.

### Apprentissage local par application

**L’apprentissage est activé par défaut depuis la 4.3.** Une valeur explicitement enregistrée pour le désactiver est respectée lors de la mise à jour. Pour le couper, ouvre le menu GhostType et désactive « Apprentissage local par application ». Tu peux aussi utiliser la section « Habitudes » des préférences.

Le moteur compte des groupes de deux à cinq mots connus, une fois l’espace ou la ponctuation de fin confirmé par le champ. Une expression peut être proposée à partir de sa deuxième occurrence. Essaie de saisir deux fois « nous aimons les chats » suivi d’une espace dans un document vide. Puis commence « nous aimons les c » dans la même application. GhostType devrait proposer « hats ».

Par défaut, les groupes sont conservés uniquement en mémoire, avec une limite globale de 1 500. Le moteur reçoit un numéro temporaire par application. Les différents documents, fenêtres et onglets d’une même application peuvent donc partager une habitude. Certaines applications exposent un identifiant commun à plusieurs fenêtres. Le filtrage écarte notamment les lignes contenant des chiffres, une adresse avec @ ou un chemin avec /. Des mots courants peuvent néanmoins être confidentiels. Désactive l’apprentissage ou exclus l’application concernée avant leur saisie.

### Sauvegarde des habitudes

Dans **Préférences → Habitudes**, « Retenir les habitudes après redémarrage » est désactivé par défaut. L’activer commence une nouvelle mémoire et permet de retrouver les groupes répétés après un redémarrage. Les observations isolées ne sont jamais sauvegardées. Les groupes sont enregistrés en clair avec un compteur et une empreinte SHA-256 de l’identifiant de l’application. L’empreinte est stable et ne rend pas l’application anonyme. Le dossier est privé (0700) et le fichier est réservé à ton compte (0600). L’emplacement est `$XDG_STATE_HOME/ghosttype/habits.json`, généralement `~/.local/state/ghosttype/habits.json`.

La pause, la désactivation de l’apprentissage et la relance du moteur effacent uniquement la mémoire temporaire. Pour effacer aussi le fichier, choisis **Effacer les habitudes apprises** dans le menu, ou désactive la sauvegarde dans les préférences pendant que l’extension est active. Si le menu affiche « Sauvegarde locale indisponible », vérifie le fichier et les permissions. GhostType continue à proposer des mots sans écraser un fichier illisible.

Les expressions ajoutées manuellement restent dans les préférences GNOME et sont utilisables dans toutes les applications autorisées.


## Si aucune proposition n’apparaît

1. Vérifie l’état de l’extension avec `gnome-extensions info ghosttype@local`. Si elle est introuvable après installation, ferme puis rouvre la session GNOME et active l’extension.
2. Teste une amorce du tableau dans un document vierge de l’Éditeur de texte GNOME. Vérifie que GhostType est actif dans le menu du clavier de la barre supérieure.
3. Consulte la ligne d’état. Le message « Moteur arrêté » permet d’identifier un problème du processus local. Utilise alors « Recharger le moteur ». « Champ exclu ou incompatible » invite à vérifier la liste d’exclusion et le type de champ. « Texte non actualisé par l’application » indique que le champ n’a pas transmis le texte à temps.
4. Si le résultat varie d’une application à l’autre, [signale le cas](https://github.com/jude-bayiha/GhostType/issues/new/choose) avec la version de l’application et une phrase inventée. Les champs XWayland, certaines vues WebKitGTK et les méthodes de saisie autres que XKB peuvent ne pas fournir les informations attendues.

Le moteur peut s’abstenir même dans un champ compatible. Une sélection active, un mot déjà complet ou un préfixe trop court peuvent suffire à empêcher une proposition.

## Mettre à jour

Télécharge le nouveau paquet dans un dossier vide. Depuis ce dossier, remplace l’extension installée avec la commande suivante.

```sh
gnome-extensions install --force ./ghosttype.shell-extension.zip
```

Ferme puis rouvre ta session et vérifie l’état de GhostType. Les paramètres GNOME sont conservés. Le menu « Recharger le moteur » ne recharge que le processus linguistique.

<details>
<summary>Option avancée pour passer à la version 6.0 sans fermer la session</summary>

Cette procédure est propre à la version 6.0. Elle suppose que GhostType est déjà actif et que les nouveaux fichiers sont installés. Vérifie la provenance du paquet avant d’exécuter du code dans la console GNOME.

Ouvre la console Looking Glass avec Alt + F2, saisis `lg` et valide. Exécute la ligne suivante puis ferme la console avec Échap.

```js
await (await import(Main.extensionManager.lookup('ghosttype@local').dir.get_uri()+'/activer.js?v=12')).activer()
```

Le menu doit afficher « GhostType 6.0 ». « Recharger le moteur » seul actualise uniquement le processus linguistique. Le fonctionnement complet de la sauvegarde, du menu d’accents et des relances dans Electron exige la nouvelle interface. Le gestionnaire GNOME peut conserver le numéro de la version initiale jusqu’à la prochaine session. Les réglages sont conservés et les compteurs temporaires repartent de zéro.

</details>

## Désactiver ou désinstaller

Pour une pause temporaire, utilise l’interrupteur du menu GhostType. Pour désactiver l’extension, exécute `gnome-extensions disable ghosttype@local`. Pour supprimer aussi les habitudes enregistrées, efface-les dans le menu avant de désactiver l’extension. Pour la désinstaller, utilise `gnome-extensions uninstall ghosttype@local`. Les expressions saisies manuellement dans les préférences peuvent persister après la désinstallation. Efface-les avant de retirer GhostType si tu souhaites les supprimer.

## Accents et menus concurrents

GhostType propose des corrections comme « Je vais a » → « Je vais à », « Je dois ecri » → « Je dois écrire » ou « À l’ecol » → « À l’école ». Valide avec Tab ou →. Échap ou la poursuite de la saisie laisse le texte d’origine intact. Le contexte reste ambigu pour certains homographes.

Avec Accent Hold 2.10 en mode « même touche », tu peux activer « Valider la variante avec une autre touche » dans les préférences de GhostType. Maintiens E puis relâche. E ou les flèches déplacent la sélection. W, A ou Maj la valident sans être écrites. Échap annule. Le réglage est désactivé par défaut et ne modifie aucun fichier d’Accent Hold. Il utilise les fonctions internes de son menu d’appui prolongé. Une mise à jour d’Accent Hold peut en changer le comportement.

Dans les éditeurs Electron, le moteur réessaie de lire le texte du champ pendant 180 ms après une frappe si la première mise à jour manque. La ligne d’état du menu distingue un texte non actualisé d’une absence de suggestion. GhostType ne reconstitue jamais le texte à partir de l’historique des touches.

## Suites de mots

Après une espace, le moteur peut enchaîner deux ou trois mots quand les suites du corpus sont suffisamment fréquentes et dominantes. Essaie « Si tu as » suivi d’une espace pour obtenir « besoin de ». Les expressions fournies et celles que tu ajoutes peuvent être plus longues. Par exemple, « Est-ce que tu pourrais m’ » → « expliquer comment » est une expression fournie. Une proposition peut rester ambiguë même si son premier mot convient. Alt + → permet de ne prendre que celui-ci.
