// Compare releases using the text that would actually be present after acceptance.
// These synthetic examples are regression cases, not a sample of anyone's typing.
import GLib from 'gi://GLib';
import {model} from './model.js';

const engine=await model(ARGV[0]??'extension');
const groups={
    accents:[
        ['Je rentre a','à'],['Il est a','à'],['Je vais a','à'],['Rendez-vous a','à'],
        ['Elle a ete','été'],['Cet ete','été'],['Elle est allee','allée'],['Il est arrive','arrivé'],
        ['Vous etes','êtes'],['Etes','Êtes'],['Un cafe','café'],['La foret','forêt'],
        ['Ton frere','frère'],['Le coeur','cœur'],['Un eleve','élève'],['La fenetre','fenêtre'],
        ['Mes collegues','collègues'],['La lumiere','lumière'],['On a recu','reçu'],
        ['Le cout','coût'],['Une tache de travail',''],['Les etudes','études'],
        ['Je suis tres','très'],['Le francais','français'],['Une amelioration','amélioration'],
        ['La securite','sécurité'],['Mon activite','activité'],['La qualite','qualité'],
        ['Il a du','dû'],['Je sais ou','où'],['Le jour ou','où'],['Je suis la','là'],
        ['Le batiment','bâtiment'],['Une cle','clé'],['ca','ça'],['Ca','Ça'],
        ['L’evenement','événement'],['Il faut etre','être'],['Peut-etre','Peut-être'],
        ['Le developpement','développement'],['Un telechargement','téléchargement'],
        ['Une reponse','réponse'],['Un garcon','garçon'],['Une lecon','leçon'],
    ],
    completion:[
        ['Je dois ecri','écrire'],['Nous devons redig','rédiger'],['Je veux telech','télécharger'],
        ['Une bibliothe','bibliothèque'],['La securi','sécurité'],['Un medicam','médicament'],
        ['Je suis en train de redi','rédiger'],['Une amelior','amélioration'],
        ['Il faut reuss','réussir'],['La possibilit','possibilité'],['Votre disponibi','disponibilité'],
        ['Mon teleph','téléphone'],['Un developpeu','développeur'],['Les etudian','étudiants'],
        ['Les different','différents'],['La derniere','dernière'],['Ces dernier','derniers'],
        ['Je dois verifi','vérifier'],['Je vais repon','répondre'],['Une decisi','décision'],
        ['Cette fonctionnali','fonctionnalité'],['Les enfants jou','jouent'],['Nous finiss','finissons'],
        ['Vous travail','travaillez'],['Tu compren','comprends'],['Elles vien','viennent'],
    ],
    verbs:[
        ['Je manges','mange'],['Tu mange','manges'],['Nous mange','mangeons'],['Vous mange','mangez'],
        ['Ils mange','mangent'],['Elles regarde','regardent'],['Les enfants joue','jouent'],
        ['Les enfants jouait','jouaient'],['Tu avait','avais'],['Nous était','étions'],
        ['Ils finirons','finiront'],['Vous ferait','feriez'],['Tu iras',''],['Les adultes travaille','travaillent'],
        ['Elles est','sont'],['Il sont','est'],['Nous avons manger','mangé'],['Vous avez envoyer','envoyé'],
        ['J’ai terminer','terminé'],['Il a ecrire','écrit'],['Nous devons partir',''],
        ['Je veux mangé','manger'],['Vous devez terminé','terminer'],['Tu as prit','pris'],
        ['Ils ont manger','mangé'],['Elles ont finis','fini'],['Il faut que tu fait','fasses'],
        ['Il faut que nous allons','allions'],['Je ne comprend','comprends'],['Tu ne sais',''],
        ['Nous nous demandons',''],['Elle me disent','dit'],['Mes amis arrive','arrivent'],
        ['Les filles sont parti','parties'],['Elles sont aller','allées'],['Elle est tombé','tombée'],
        ['Nous avancons','avançons'],['Vous repondez','répondez'],['Nous ecrivons','écrivons'],
    ],
    agreement:[
        ['Les enfant','enfants'],['Ces voiture','voitures'],['Une grande maison',''],
        ['Les petites fille','filles'],['Des cheval','chevaux'],['Les travaux',''],
        ['Les maisons bleue','bleues'],['Une voiture vert','verte'],['Des livres intéressant','intéressants'],
        ['La porte est ouvert','ouverte'],['Les fenêtres sont ouvert','ouvertes'],
        ['Ces femmes sont heureuse','heureuses'],['Elles sont content','contentes'],
        ['Les informations sont important','importantes'],['Les enfants sont petit','petits'],
        ['Une réponse précis','précise'],['Les fleurs rouge','rouges'],['Un garçon heureuse','heureux'],
        ['Cette idée est bon','bonne'],['La situation est difficile',''],
        ['Une solution efficace',''],['Ces solutions sont efficace','efficaces'],
        ['Les nouvelles règles sont clair','claires'],['Les donnees','données'],
        ['Une femme intelligent','intelligente'],['Les resultats','résultats'],
    ],
};
const controls=[
    'Il a','Elle a','Mon frère a','On a','Il va','Je suis','Ils ont','Elle est','Nous sommes',
    'Les enfants jouent','Tu manges','Nous avançons','Elle est partie','Ils sont partis',
    'Elle a mangé','Elles ont fini','Elles ont été','Je vais aller','Je vais à','Je vais au cinéma',
    'un chat ou','avec ou','le mur','une tache','la cote','la page','Une adresse','Je suis sur le',
    'Je veux du','la voiture verte','Les voitures rouges','Un vieux livre','Ces livres sont chers',
    'Les maisons sont bleues','une jeune fille','Le prix','Le temps','Les gens','Ces enfants sont heureux',
    'Je vous remercie','Il nous aide','Nous le faisons','Tu me manques','Vous êtes','Vous allez',
    'Les lettres que j’ai écrites','Les idées que nous avons reçues','Je voudrais','Il faut que je sois',
    'Il a une maison','J’ai un chat','Je suis très bien','Une bonne idée','Elle est en retard',
    'I have a','I like it','We are here','The best way','hello@example.net','https://example.org/fenetre',
    'src/mes_fichiers','ABC123','getUserName','API','Jean a','Il y a','Un mois de mai','C’est la',
];
function applied(text,answer) {
    if (!answer) return text;
    if (!text.endsWith(answer.replace)) throw Error('Replacement does not match the input');
    return text.slice(0,text.length-answer.replace.length)+answer.insert;
}
function measure(name,rows) {
    let correct=0, wrong=0, missing=0;
    for (const [text,target] of rows) {
        const answer=engine.predict(text,'auto',[],false,0,{generate:ARGV.includes('--generate')});
        const wanted=target ? text.replace(/[\p{L}\p{M}-]+$/u,target) : text;
        const actual=applied(text,answer);
        if (target ? actual===wanted : !answer?.replace) { correct++; continue; }
        if (answer) wrong++;
        else missing++;
        if (ARGV.includes('--verbose') && !name.startsWith('corpus'))
            print(JSON.stringify({text,wanted,actual}));
    }
    print(JSON.stringify({name,total:rows.length,correct,wrong,missing}));
    if (ARGV.includes('--strict') && !name.startsWith('corpus') && (wrong||missing))
        throw Error('Unexpected French result in '+name+' (use --verbose to see examples)');
}
for (const [name,rows] of Object.entries(groups)) measure(name,rows.filter(([,target])=>target));
measure('keep',controls.concat(Object.values(groups).flat().filter(([,t])=>!t).map(([s])=>s)).map(s=>[s,'']));
if (ARGV[1] && !ARGV[1].startsWith('--')) {
    const {fr}=JSON.parse(new TextDecoder().decode(GLib.file_get_contents(ARGV[1])[1]));
    const plain=[],partial=[],original=[];
    for (const item of fr) {
        const [before,target]=item.split('|');
        const folded=target.normalize('NFD').replace(/\p{M}/gu,'');
        original.push([before+target,'']);
        if (target===folded) continue;
        plain.push([before+folded,target]);
        const input=folded.slice(0,-2);
        if (input.length>=3 && input!==target.slice(0,-2)) partial.push([before+input,target]);
    }
    measure('corpus-accents',plain);
    measure('corpus-incomplete',partial);
    measure('corpus-keep',original);
}
