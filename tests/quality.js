import GLib from 'gi://GLib';
// Scénarios écrits pour le test. Le séparateur précède le mot visé.
// Les cas difficiles restent dans le jeu de référence, même en cas d’échec.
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
                // Une seule validation par mot, avec Tab ou la flèche droite.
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

// Une seule offre exacte acceptée sur « abcd », même si elle reste disponible.
const control=evaluate(s=>s==='a'?{insert:'bcd'}:s==='ab'?{insert:'cd'}:
    s==='stop'?{insert:'x'}:null,['|abcd','|é'],['stop']);
if (control.saved!==2 || control.total!==5 || control.hit!==1 || control.early!==1 ||
    control.correct!==2 || control.incorrect!==1 || control.attempts!==6)
    throw Error('Comptage incorrect');
const multiple=evaluate(()=>({insert:'train de'}),['Il est en |train'],[]);
if (multiple.correct!==0 || multiple.firstCorrect!==1) throw Error('Comptage des suites longues');
const engine=await model(ARGV[0]??'extension');
const sample=ARGV[1] && ARGV[1]!=='--json' ? JSON.parse(new TextDecoder().decode(GLib.file_get_contents(ARGV[1])[1])) : null;
const predict=text=>engine.predict(text);
const groups=sample ? [['fr',sample.fr,[]],['en',sample.en,[]],['total',[...sample.fr,...sample.en],[]]] :
    [['exemples',targets,stops]];
const fraction=(n,d)=>d ? (n/d).toFixed(2).replace('.',',') : '—';
const percent=(n,d)=>d ? fraction(100*n,d)+' %' : '—';
for (const [name,goals,negative] of groups) {
    const r=evaluate(predict,goals,negative);
    if (ARGV.includes('--json')) {
        print(JSON.stringify({name,...r}));
        continue;
    }
    print(name);
    print(r.targets,'mots cibles, dont',r.hit,'trouvés au moins une fois');
    print('Précision stricte',r.correct,'sur',r.shown,percent(r.correct,r.shown));
    print('Premier mot exact',r.firstCorrect,'sur',r.shown,percent(r.firstCorrect,r.shown));
    print('Frappes évitables',r.saved,'sur',r.total,percent(r.saved,r.total));
    print('Première offre exacte après',fraction(r.early,r.hit),'lettres en moyenne');
    print('Offres hors cible',r.incorrect,'sur',r.attempts,'positions',percent(r.incorrect,r.attempts));
    if (r.stops) print('Dont',r.falseAlarms,'sur',r.stops,'cas où aucune suite n’est attendue');
    for (const [key,{hits,offers}] of Object.entries(r.levels))
        print('Confiance',key,hits,'sur',offers,percent(hits,offers));
}
