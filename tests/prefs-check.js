// Inséré uniquement dans la copie de prefs.js du bureau de test.
{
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
