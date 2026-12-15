import {confirmAccent} from '../extension/accent.js';
function check(ok) { if (!ok) throw Error('Validation d’accent incorrecte'); }
let choices=0, committed=0;
const hold={
    _machine:{state:'open',index:1,held:18,candidates:['é','è','ê'],
        candidateClicked(i){choices++;return [['replace','e',this.candidates[i]]];}},
    _popup:{}, _pickMode:'same-key',
    _run(actions){check(actions[0][2]==='è'); committed++;},
    _key(value,code,state){return state;},
};
for (const letter of 'abcdfghijklmnopqrstuvwxyz') check(confirmAccent(hold,letter.charCodeAt(0),17,{}));
for (const shift of [0xffe1,0xffe2]) check(confirmAccent(hold,shift,42,{modifier:true}));
check(!confirmAccent(hold,101,18,{}));
for (const state of [{shortcut:true},{modifier:true},{release:true},
    ...['Escape','Left','Right','Up','Down','KP_Right'].map(name=>({name}))])
    check(!confirmAccent(hold,1,17,state));
for (const other of [null,{}, {...hold,_pickMode:'release'}, {...hold,_popup:null}])
    check(!confirmAccent(other,1,17,{}));
check(choices===27 && committed===choices);
print('Accent Hold, navigation, 25 autres lettres et Maj vérifiées');
