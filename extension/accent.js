// Le gestionnaire d’Accent Hold reste propriétaire du menu et du remplacement.
// Le pont ne s’applique qu’au mode « même touche » avec une variante visible.
export function confirmAccent(hold, value, code, state) {
    const machine=hold?._machine;
    if (!hold?._popup || hold._pickMode!=='same-key' || machine?.state!=='open' ||
        !Number.isInteger(machine.index) || !machine.candidates?.[machine.index] ||
        code===machine.held || typeof hold._key!=='function' ||
        typeof machine.candidateClicked!=='function' || typeof hold._run!=='function') return false;
    const key=hold._key(value,code,state);
    if (key.release || key.shortcut || (key.modifier && value!==0xffe1 && value!==0xffe2) ||
        /^(?:Escape|(?:KP_)?(?:Left|Right|Up|Down))$/.test(key.name)) return false;
    const actions=machine.candidateClicked(machine.index);
    if (!actions?.length) return false;
    hold._run(actions);
    return true;
}
