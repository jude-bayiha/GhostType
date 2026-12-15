// Inséré uniquement dans la copie de prefs.js du bureau de test.
{
    if (!learning.active) throw Error('Apprentissage inactif par défaut');
    for (const mode of [false,true]) {
        learning.active=mode;
        if (settings.get_boolean('learn')!==mode) throw Error('Réglage apprentissage non transmis');
    }
    if (save.active) throw Error('Sauvegarde active sans accord');
    for (const value of [true,false]) {
        save.active=value;
        if (settings.get_boolean('persist')!==value) throw Error('Réglage de sauvegarde non transmis');
    }
    const initial=adaptive.active;
    const duration=delay.value;
    for (const mode of [true,false,true]) {
        adaptive.active=mode;
        if (settings.get_boolean('adaptive-delay')!==mode || delay.sensitive===mode ||
            delay.value!==duration) throw Error('État du délai fixe incorrect');
    }
    adaptive.active=initial;
    GLib.file_set_contents(GLib.get_home_dir()+'/prefs-ok','ok');
}
