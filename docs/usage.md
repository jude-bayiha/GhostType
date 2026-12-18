# Using GhostType

[Project overview](../README.md) · [Download the latest release](https://github.com/jude-bayiha/GhostType/releases/latest)

## First steps

Follow the [installation instructions](../README.md#installation). Check your GNOME version with `gnome-shell --version` and your session type with `echo "$XDG_SESSION_TYPE"`. GhostType 7.0 uses English menu labels.

Try these examples with the default settings. Context and personal phrases can change how many letters you need to type.

| Input | After acceptance |
| --- | --- |
| I am curr | I am currently |
| I look fo | I look forward to hearing from you |
| Je travaille ac | Je travaille actuellement |
| Le problème act | Le problème actuel |
| La situation ac | La situation actuelle |
| Les dernières actu | Les dernières actualités |
| Je veux act | Je veux activer |
| Peux-tu m’apprendre à jouer au foot | Peux-tu m’apprendre à jouer au football |
| J’ai manger | J’ai mangé |
| Les enfants joue | Les enfants jouent |

The continuation appears in gray near the cursor. A ↦ marks a proposed correction. When text follows the cursor or space is tight, GhostType uses a separate preview. Its position depends on the cursor rectangle the app reports to GNOME.

- **Tab or →** accepts the full suggestion.
- **Alt + →** accepts one word or the entire correction.
- **Esc** dismisses the suggestion and leaves the original text intact. You can also keep typing.

Shortcuts apply only to a visible, current suggestion. A correction can remain available after one space. GhostType checks the window, field, cursor position, and text again before replacing characters.

### Timing

**Adaptive delay** is on by default. The target is 15 ms for high confidence, 30 ms for normal confidence, and 60 ms for ambiguous input. Timing starts when the field reports updated text and includes computation. Input delivery, system load, and screen rendering can add to the time you perceive.

While a suggestion is visible, the engine prepares a response for its first letter. If you type that letter, GhostType verifies the text, cursor, field, and application. A matching continuation appears without another delay. A mismatch triggers a new prediction. The engine never learns from a hypothetical keystroke.

Confidence depends on the gap between candidates, prefix length, and context. It cannot guarantee correctness. Turn off adaptive delay to use a fixed delay from 15 to 1,200 ms. This disables prefetching and restores your previous fixed value.

## Contextual suggestions

By default, GhostType can use nouns and associations from the previous sentence on the same line. Try `Mon clavier est cassé. Je cherche mon cla` and `Ma connexion est lente. Je dois vérifier la con`. A newline ends this context. The engine sees at most 160 preceding characters and does not read other documents. Suggestions resume on ordinary words after links and paths. Keep typing if the previous topic is no longer relevant.

**Use previous paragraphs** is off by default. Turn it on in Preferences to include up to two earlier paragraphs in the active field, within a total of 640 preceding characters. For example, write `Le clavier est cassé.` on one line and type `Je vais changer mon cl` on the next. The engine looks for a matching dictionary word after a determiner, skips ambiguous or private-looking passages, and forgets the wider context between requests. Learning still uses at most 160 characters. Some applications supply only the current line.

Compare `Je réserve un billet de tr` and `Je réserve un billet d’av`. The word *billet*, the preposition, and the prefix point to *train* and *avion* respectively. The bundled associations and ranking model work even when personal learning is off. With `Peux-tu changer la photo de ton pr`, the model favors *profil*.

A correction can replace several words. After `Je veux jouer au pia`, the preview **↦ du piano** proposes replacing `au pia`. Tab or → accepts the entire change. Esc leaves `au pia` intact. Ambiguous constructions may produce no suggestion for the first few letters.

### Multiword suggestions

After a space, the engine can suggest two or three words if the corpus shows a frequent, dominant continuation. Type `Si tu as` followed by a space to get `besoin de`. Built-in phrases and your own phrases can be longer. Try `Please let me kn` for `ow if you have any questions`. When only the first word fits, use Alt + →.

### Optional local generation

Turn on **Preferences → Suggestions → Generate short continuations locally**. The worker loads two small language models from the package. Each looks at up to five previous words and the first zero, one or two letters of the next word. It can offer up to four words when the other predictors are silent. It does not write to the field by itself.

Try `Je n’avais au` for `cune idée`, `Il était malade la se` for `maine dernière`, or `You never listen ` for `to me`. A trailing space is part of the last example. Press Alt + → to keep just the first word. The generator may produce a grammatical but unintended suggestion. Esc dismisses it.

The model has a small, fixed vocabulary. It never trains on personal input. You can disable it independently of paragraph context or learning. If the menu says **Optional generator unavailable**, other suggestions remain available. Reinstall a complete release package if a model file is missing.

### Accents and Accent Hold

Try `Je vais a` → `Je vais à`, `Je dois ecri` → `Je dois écrire`, or `À l’ecol` → `À l’école`. Accept with Tab or →. Esc or continued typing leaves the original text intact. Some words remain ambiguous.

With Accent Hold 2.10 in same-key mode, enable **Confirm the selected variant with another key** in GhostType preferences. Hold E and release it. Press E again or use the arrows to move the selection. Press W, A, or Shift to confirm without inserting an extra character. Esc cancels. This option is off by default and leaves Accent Hold files untouched. It relies on internal popup functions that could change in future Accent Hold versions.

## Session statistics and quality

**Session statistics** shows in-memory counters without text or application names. Choose **Reset statistics**, disable the extension, or end the session to clear them. These counters are independent of learning.

- **Accepted** counts full or partial acceptances relative to suggestions shown. A continuation that simply shortens as you type counts once.
- **Estimated keystrokes saved** subtracts the shortcut cost from the inserted characters, with a minimum of zero per acceptance. Corrections are excluded.
- **Letters typed before an accepted suggestion** averages the prefix length when an accepted completion first appeared. A word offered after a space starts at zero.
- **Dismissed with Esc** counts explicit dismissals. Continued typing alone does not indicate a bad suggestion.
- **No matching suggestion** counts requests that received text but produced no preview.
- **Late text updates recovered** counts usable updates after one or more retries.
- **Unavailable field updates** counts timeouts while waiting for a usable field. Rapidly superseded requests are dropped without counting a timeout.

Run `gjs -m tests/quality.js` to evaluate predictions independently of personal habits. It replays all prefixes of 48 French and English target words and 12 cases where silence is expected. It compares the entire suggestion with the target, counts one acceptance per word at the first exact match, and includes silent positions in the total. Plausible alternatives can count as errors. This set includes development examples and supports version comparisons. It cannot estimate performance on unseen text.

## Settings and privacy

The keyboard menu in the top bar lets you pause GhostType, open preferences, and clear learned phrases. The status line reports the latest outcome without showing your text. **Reload engine** restarts the local worker, clears temporary memory, and loads updated dictionaries without restarting GNOME Shell. If a running worker exits unexpectedly, GhostType attempts one automatic restart within a 30-second window. It discards pending edits. Repeated exits or startup failures require a manual reload.

The worker receives up to 160 preceding characters through private pipes by default, or up to 640 when you opt in to paragraph context. The extension also checks the word boundary on the right. GhostType sends nothing over the network and keeps no keystroke log. It skips reported sensitive fields, declared password fields, recognized terminals, and excluded apps. Some apps report field types late or incorrectly, especially if a focused field becomes confidential. Add these apps to **Excluded apps** before entering sensitive text.

### Per-app learning

**Learning has been on by default since 4.3.** Upgrades preserve an explicit opt-out. Turn off **Learn locally for each app** in the keyboard menu or under **Preferences → Learning**.

The engine counts groups of two to five known words after the field confirms a space or punctuation mark. After the second occurrence, a phrase can appear as a suggestion. In an empty document, type `nous aimons les chats` twice, each time followed by a space. Then type `nous aimons les c` in the same app. GhostType should suggest `hats`.

By default, up to 1,500 groups across all apps stay in memory. Each app gets a temporary ID. Windows, documents, and browser tabs that share an app ID can share learned phrases. Filters skip lines containing digits, an address with `@`, or a path with `/`, among other exclusions. Ordinary words can still be confidential. Disable learning or exclude the app before typing them.

### Saving learned phrases

**Preferences → Learning → Keep learned phrases after restart** is off by default. Enabling it starts a new learning history. Only repeated phrases are saved. GhostType stores them **in plain text** with a count and a stable SHA-256 hash of the application ID. This hash does not anonymize the app. The directory is private (`0700`) and the file is accessible only to your account (`0600`). The path is `$XDG_STATE_HOME/ghosttype/habits.json`, usually `~/.local/state/ghosttype/habits.json`.

Pausing, disabling learning, or restarting the engine clears temporary memory only. To delete the file too, choose **Clear learned phrases** or turn off persistence while GhostType is running. If you see **Local storage unavailable**, check the file and its permissions. Predictions continue without overwriting unreadable files.

Phrases entered under **My phrases** stay in GNOME settings and are available to every allowed application.

## Troubleshooting missing suggestions

1. Run `gnome-extensions info ghosttype@local`. If GNOME cannot find a new installation, sign out, sign back in, and enable it.
2. Check the top bar switch and try a first-steps example in a blank GNOME Text Editor document.
3. Read the menu status. For **Engine stopped**, choose **Reload engine**. For **Excluded or unsupported field**, check the exclusion list and field type. **The app has not updated the text** means the field did not supply fresh text in time. **Text received, no suggestion** means the engine received text and declined to complete it.
4. If behavior varies by app, [report the issue](https://github.com/jude-bayiha/GhostType/issues/new/choose) with the app version and a fictional sentence. XWayland fields, some WebKitGTK views, and non-XKB input methods may omit required information.

GhostType retries missing updates for about half a second after a keystroke and drops a request after 650 ms without usable text. No preview is accepted if the focus, caret, or field contents have changed. It never reconstructs text from keystroke history. An active selection, a complete word, or a very short prefix can also suppress suggestions in a compatible field.

## Updating

Download the new package into an empty directory. From that directory, replace the installed extension.

```sh
gnome-extensions install --force ./ghosttype.shell-extension.zip
```

Sign out and back in, then check the GhostType menu. GNOME preserves your settings. **Reload engine** only refreshes the language worker.

<details>
<summary>Advanced option for upgrading to 7.0 without signing out</summary>

If the 7.0 files are already in the active extension directory and GhostType is running, you can reload its interface in the current session. Only run code from a verified package. Press Alt + F2, enter `lg` and press Enter to open Looking Glass. Paste this line, press Enter and then Esc.

```js
await (await import(Main.extensionManager.lookup('ghosttype@local').dir.get_uri()+'/activate.js?v=17')).activate()
```

Check for **GhostType 7.0** in the keyboard menu. The GNOME Extensions app may still report the older metadata until the next session. Restarting only the worker loads the new language data and generator. An older interface can still limit the input to 160 characters and cannot send acceptance feedback. The new interface enables the wider context, feedback and updated input handling. Settings survive an upgrade. Temporary counters reset.

</details>

## Disabling or removing GhostType

Use the menu switch for a temporary pause. Before disabling the extension, clear saved phrases if you want them removed. Manually entered phrases can survive removal, so delete those from preferences separately if needed.

```sh
gnome-extensions disable ghosttype@local
gnome-extensions uninstall ghosttype@local
```

## Explicit feedback

With local learning enabled, two explicit acceptances can bring a completion forward in the same app after the same two words. GhostType respects word boundaries, corrections, and competing choices. Two Esc dismissals of the same word in context hide it until you type further. Typing past a suggestion, moving the cursor, or closing the field does not count as a rejection. Partial acceptance counts for the first word only.

This feedback is limited to 512 entries across all apps and stays in the worker’s memory even when phrase storage is enabled. Clearing learned phrases, disabling learning, or restarting the worker clears these decisions.

## French accents and agreement

Type normally, with or without accents. A gray suffix extends the current word. A preview with an arrow replaces the indicated ending only after you accept it. Press Esc or continue typing to decline. A correction can remain available after one space.

| Input | Text after acceptance |
| --- | --- |
| Le coeur | Le cœur |
| Vous ecrivez | Vous écrivez |
| Nous finiss | Nous finissons |
| Les enfants jouait | Les enfants jouaient |
| Les fenêtres sont ouvert | Les fenêtres sont ouvertes |
| Vous avez envoyer | Vous avez envoyé |
| Il faut que tu fait | Il faut que tu fasses |
| Mon pren | Mon prénom |
| Les lettres que nous avons ecri | Les lettres que nous avons écrites |
| Les etudiantes sont arrivee | Les etudiantes sont arrivées |

The engine uses a nearby subject, auxiliary or noun phrase to narrow the choices. It can miss distant subjects and unusual word orders. Homophones and words with several valid spellings remain ambiguous. Review the suggestion before accepting it. Select **English** to disable French suggestions.
