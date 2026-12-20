# GhostType

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

**Offline autocomplete for GNOME Shell.** GhostType shows the rest of a word or phrase in gray at your cursor. Press <kbd>Tab</kbd> to accept it, press <kbd>Esc</kbd> to dismiss it, or keep typing.

[Download](https://github.com/jude-bayiha/GhostType/releases/latest) · [User guide](docs/usage.md) · [Benchmarks](docs/7.0.md) · [Contribute](CONTRIBUTING.md) · [Report a bug](https://github.com/jude-bayiha/GhostType/issues/new/choose)

![A GTK message field showing “Please let me kn” followed by the gray suggestion “ow if you have any questions”.](docs/ghosttype.png)

*Press <kbd>Alt</kbd> + <kbd>→</kbd> to finish “know” or <kbd>Tab</kbd> to accept the full sentence.*

## Installation

GhostType 7.0 targets **GNOME Shell 51 on Wayland** with an XKB keyboard layout. The package includes English and French language data. It needs no account, network connection, or additional model download.

**Local learning is on by default.** GhostType keeps learned phrases in memory for the session, separately for each app. [Saving phrases to disk](docs/usage.md#saving-learned-phrases) is optional. You can clear learned phrases or turn off learning in the keyboard menu.

1. [Download the extension ZIP](https://github.com/jude-bayiha/GhostType/releases/latest/download/ghosttype.shell-extension.zip) and leave it compressed.
2. Open a terminal in the download directory and run the following command.

   ```sh
   gnome-extensions install ./ghosttype.shell-extension.zip
   ```

3. Sign out of GNOME and back in. Enable GhostType in **Extensions** or run `gnome-extensions enable ghosttype@local`.
4. In GNOME Text Editor, type `I am curr`. You should see `ently` in gray. Press <kbd>Tab</kbd> to insert it.

Already using GhostType? Follow the [upgrade instructions](docs/usage.md#updating) to replace the extension and keep your settings. The [user guide](docs/usage.md) covers troubleshooting and removal.

## How context changes a suggestion

In French, `ac` can lead to *actuellement* after a verb or *actuelle* after a feminine noun. GhostType combines word frequency, grammatical cues, and associations between words. Automatic mode prefers French and switches to English when the context supports it. You can also select a language in Preferences.

| You type | After acceptance |
| --- | --- |
| Please let me kn | Please let me **know if you have any questions** |
| I need to book a fl | I need to book a **flight** |
| I will play the pi | I will play the **piano** |
| I have a ques | I have a **question** |
| Je travaille ac | Je travaille **actuellement** |
| La situation ac | La situation **actuelle** |
| Les dernières actu | Les dernières **actualités** |
| Je vais a | Je vais **à** |
| Je dois ecri | Je dois **écrire** |
| `Si tu as ` | Si tu as **besoin de** |
| Peux-tu changer la photo de ton pr | Peux-tu changer la photo de ton **profil** |
| Réserver un billet de tr | Réserver un billet de **train** |
| Le mécanicien répare le mo | Le mécanicien répare le **moteur** |
| Une faute d’o | Une faute d’**orthographe** |
| Apprendre à jouer au te | Apprendre à jouer au **tennis** |
| Apprendre à jouer au pia | Apprendre à jouer **du piano** |
| Peux-tu m’apprendre à jouer au foot | Peux-tu m’apprendre à jouer au **football** |
| Les enfants joue | Les enfants **jouent** |
| Nous avons ecri | Nous avons **écrit** |
| Les lettres que nous avons ecri | Les lettres que nous avons **écrites** |
| Les fenêtres sont ouvert | Les fenêtres sont **ouvertes** |
| Je parle franca | Je parle **français** |

Two built-in neural networks compare candidates using the previous four words. They work alongside 17,607 associations and 39 ranking weights. GhostType can also pick up a topic from the previous sentence and prepare the next suggestion while you type. The engine considers nearby verbs, subjects and determiners before suggesting a French ending. When several continuations compete, it can wait for more letters.

### Optional features in 7.0

Open **Preferences → Suggestions**. Both options start off and work offline.

- **Use previous paragraphs** can recover a noun from up to two previous paragraphs in the same field. Try typing `Le clavier est cassé.` on one line and `Je vais changer mon cl` on the next.
- **Generate short continuations locally** can add up to four words when conventional completion has no strong answer. Try `Cet ordinateur ne f` → `Cet ordinateur ne fonctionne pas` or `What are we supposed ` → `What are we supposed to do`. Every suggestion requires confirmation.

See the [quality and latency results](docs/7.0.md) for the limits of these features and the changes in 6.1, 6.2, 6.3 and 6.4.

## Shortcuts

A **↦** marks a correction. GhostType leaves your text untouched until you accept the change.

| Default shortcut | Action |
| --- | --- |
| <kbd>Tab</kbd> or <kbd>→</kbd> | Accept the full suggestion |
| <kbd>Alt</kbd> + <kbd>→</kbd> | Accept one word or the entire correction |
| <kbd>Esc</kbd> | Dismiss the suggestion |

Shortcuts apply only while a valid suggestion is visible. The top bar menu lets you pause GhostType, view session statistics, and adjust language, timing, shortcuts, and excluded apps.

With Accent Hold in same-key mode, you can [confirm a highlighted variant with another letter](docs/usage.md#accents-and-accent-hold).

## Privacy and compatibility

- The local engine receives up to 160 preceding characters by default or up to 640 with paragraph context enabled. Learning still uses at most 160 characters. GhostType sends no text over the network and keeps no keystroke log.
- After two occurrences, a phrase may appear in other windows of the same app, including other browser tabs. Phrases you add manually are saved in your preferences and shared across allowed apps.
- GhostType skips fields marked as sensitive, reported password fields, and recognized terminals. Apps can misreport fields. Exclude confidential apps when in doubt.
- Tests cover GTK 3, GTK 4, Qt 6, and Electron fields. Suggestions may be unavailable when an app fails to report text or cursor coordinates to GNOME.

## Contributing

[Share a suggestion that missed the mark](https://github.com/jude-bayiha/GhostType/issues/new/choose). Use a made-up sentence, mark the cursor with `|`, and include your expected completion. The [contributing guide](CONTRIBUTING.md) explains how to add a regression test and organize changes into small commits.

## Licenses

[Jude Bayiha](https://github.com/jude-bayiha) licenses the original GhostType code and documentation under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE). This source-available license excludes Anthropic, PBC and the other parties defined in Section 2. Redistributions and derivative works must preserve that exclusion.

The following language resources and models retain their own licenses.

| Resource | License and attribution |
| --- | --- |
| Word lists derived from wordfreq | [CC BY-SA 4.0](extension/SOURCES.txt) |
| Frequencies, associations, ranking weights, and networks derived from Tatoeba via ManyThings | [CC BY 2.0 France](extension/TATOEBA.txt) |
| Inflected forms and conjugation tables derived from Grammalecte | [MPL 2.0](extension/GRAMMALECTE.txt) |
