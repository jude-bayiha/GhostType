// Insert only in the test desktop copy of prefs.js.
{
    if (!learning.active) throw Error('Learning disabled by default');
    for (const mode of [false,true]) {
        learning.active=mode;
        if (settings.get_boolean('learn')!==mode) throw Error('Learning setting did not propagate');
    }
    if (save.active) throw Error('Storage enabled without consent');
    for (const value of [true,false]) {
        save.active=value;
        if (settings.get_boolean('persist')!==value) throw Error('Storage setting did not propagate');
    }
    if (generator.active) throw Error('Generator enabled without opt-in');
    for (const mode of [true,false]) {
        generator.active=mode;
        if (settings.get_boolean('local-generator')!==mode) throw Error('Generator setting did not propagate');
    }
    if (paragraphs.active) throw Error('Extended context enabled without opt-in');
    for (const mode of [true,false]) {
        paragraphs.active=mode;
        if (settings.get_boolean('paragraph-context')!==mode) throw Error('Paragraph setting did not propagate');
    }
    const initial=adaptive.active;
    const duration=delay.value;
    for (const mode of [true,false,true]) {
        adaptive.active=mode;
        if (settings.get_boolean('adaptive-delay')!==mode || delay.sensitive===mode ||
            delay.value!==duration) throw Error('Incorrect fixed delay state');
    }
    adaptive.active=initial;
    GLib.file_set_contents(GLib.get_home_dir()+'/prefs-ok','ok');
}
