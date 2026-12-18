import GLib from 'gi://GLib';
// Custom test scenarios. The separator precedes the target word. Keep difficult cases in the
// baseline even when they fail.
import {model} from './model.js';

const targets=[
    'Je travaille |actuellement','La situation |actuelle','Le problème |actuel',
    'Les dernières |actualités','Je veux |activer','Je voudrais |actualiser',
    'Cette application est très |pratique','Je dois réserver un billet de |train',
    'Pour traverser la rivière, je vais prendre le |bateau',
    'Le mécanicien doit réparer le |moteur','Je dois corriger une erreur de |syntaxe',
    'Mon téléphone n’a plus de |batterie','Il faut corriger cette faute d’|orthographe',
    'Pour naviguer sur Internet il faut un |navigateur',
    'Je dois changer de |clavier','Je dois fermer cette |fenêtre',
    'Je vais attendre le train à la |gare','Je vais faire réparer ma voiture au |garage',
    'Je vais écrire une ligne de |code','Je vais manger une part de |gâteau',
    'Peux-tu m’apprendre à jouer au |football','C’est un excellent |footballeur',
    'Il a reçu un carton |rouge','Nous avons un |problème','Je vais au |cinéma',
    'Merci pour votre |disponibilité','Je veux envoyer un |message',
    'Le médecin m’a prescrit un |médicament','Je dois entrer mon mot de |passe',
    'Je veux écouter de la |musique','Je dois traduire ce |texte',
    'Je vais prendre un |rendez-vous','Je suis à la |maison','Je vais à l’|école',
    'Je vous envoie le |document','Le ciel est bleu et le soleil |brille',
    'I am |currently','I have a |question','I will call you |tomorrow',
    'I am |working','Thanks for your |feedback','I have a |problem',
    'We need to fix this |issue','I am working on a |project',
    'The train arrives at the |station','Please open the |window',
    'We need to reset the |password','Thank you for your |help',
];
const stops=[
    'Je suis allé au cinéma','Les enfants jouent','Je vais jouer au football',
    'Merci beaucoup.','Je suis déjà','Nous sommes','I have a problem',
    'Une idée ?','nom@exemple.fr','https://exemple.org/test','dossier/fichier','nom_utilisateur',
];

function evaluate(predict,goals,negative) {
    const levels={};
    function classify(result,exact) {
        const key=result.confidence??'inconnu';
        const group=levels[key]??={offers:0,hits:0};
        group.offers++;
        if (exact) group.hits++;
    }
    let attempts=0, shown=0, correct=0, firstCorrect=0, saved=0, total=0, hit=0, early=0, falseAlarms=0;
    for (const entry of goals) {
        const [head,goal]=entry.split('|');
        const letters=Array.from(goal);
        total+=letters.length;
        let found=false;
        for (let n=0;n<letters.length;n++) {
            attempts++;
            const result=predict(head+letters.slice(0,n).join(''));
            if (!result) continue;
            shown++;
            const exact=!result.replace && result.insert===letters.slice(n).join('');
            if (!result.replace && result.insert.split(' ',1)[0]===letters.slice(n).join('')) firstCorrect++;
            classify(result,exact);
            if (!exact) continue;
            correct++;
            if (!found) {
                found=true;
                hit++;
                early+=n;
                // Count a single acceptance per word using Tab or Right Arrow.
                saved+=letters.length-n-1;
            }
        }
    }
    for (const text of negative) {
        attempts++;
        const result=predict(text);
        if (result) {
            classify(result,false);
            shown++;
            falseAlarms++;
        }
    }
    return {levels,targets:goals.length,attempts,shown,correct,firstCorrect,total,saved,hit,early,
        incorrect:shown-correct,falseAlarms,stops:negative.length};
}

// Count only one exact suggestion for “abcd” even if it stays available.
const control=evaluate(s=>s==='a'?{insert:'bcd'}:s==='ab'?{insert:'cd'}:
    s==='stop'?{insert:'x'}:null,['|abcd','|é'],['stop']);
if (control.saved!==2 || control.total!==5 || control.hit!==1 || control.early!==1 ||
    control.correct!==2 || control.incorrect!==1 || control.attempts!==6)
    throw Error('Incorrect counts');
const multiple=evaluate(()=>({insert:'train de'}),['Il est en |train'],[]);
if (multiple.correct!==0 || multiple.firstCorrect!==1) throw Error('Incorrect multiword counts');
const engine=await model(ARGV[0]??'extension');
const sample=ARGV[1] && !ARGV[1].startsWith('--') ? JSON.parse(new TextDecoder().decode(GLib.file_get_contents(ARGV[1])[1])) : null;
const options={generate:ARGV.includes('--generate')};
const predict=text=>engine.predict(text,'auto',[],false,0,options);
const groups=sample ? [['fr',sample.fr,[]],['en',sample.en,[]],['total',[...sample.fr,...sample.en],[]]] :
    [['examples',targets,stops]];
const fraction=(n,d)=>d ? (n/d).toFixed(2) : '—';
const percent=(n,d)=>d ? fraction(100*n,d)+'%' : '—';
for (const [name,goals,negative] of groups) {
    const r=evaluate(predict,goals,negative);
    if (ARGV.includes('--json')) {
        print(JSON.stringify({name,...r}));
        continue;
    }
    print(name);
    print(r.targets,'target words,',r.hit,'matched at least once');
    print('Exact completion accuracy',r.correct,'of',r.shown,percent(r.correct,r.shown));
    print('First-word accuracy',r.firstCorrect,'of',r.shown,percent(r.firstCorrect,r.shown));
    print('Potential keystrokes saved',r.saved,'of',r.total,percent(r.saved,r.total));
    print('First exact suggestion after',fraction(r.early,r.hit),'letters on average');
    print('Incorrect suggestions',r.incorrect,'of',r.attempts,'positions',percent(r.incorrect,r.attempts));
    if (r.stops) print('Including',r.falseAlarms,'of',r.stops,'cases where no suggestion was expected');
    for (const [key,{hits,offers}] of Object.entries(r.levels))
        print('Confidence',key,hits,'of',offers,percent(hits,offers));
}
