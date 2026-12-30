// Every word of the game, in French and in English.
import { settings } from './settings.js';
import { ARRIVALS, EN, FR } from './story.js';

const s = (n) => (n > 1 ? 's' : '');
const TEXT = {
  fr: {
    title: 'Zone 51', subtitle: 'La descente', floor: (n) => `Étage ${n}`, squadOf: (n) => (n > 1 ? `équipe de ${n}` : 'en solitaire'), fullSquad: 'équipe complète',
    continue: 'Continuer', newGame: 'Nouvelle partie', settings: 'Réglages', rules: 'Règles', credits: 'À propos', back: 'Retour', menu: 'Menu', resume: 'Reprendre', restart: 'Recommencer l’étage', quit: 'Écran titre',
    difficulty: 'Difficulté', normal: 'Normal', easy: 'Facile',
    permanent: 'Dans les deux cas, un mort l’est pour de bon.',
    file: (n) => `Dossier ${String(n).padStart(2, '0')}`, enter: 'Entrer', goingIn: (names) => `Entrent : ${names}.`, healed: 'Les blessures sont soignées avant la suite.', toBeContinued: 'L’étage suivant n’est pas encore construit.',
    goalTitle: 'Objectif', goalRoom: (room) => `C’est la pièce « ${room} », encadrée en jaune sur le plan.`, goalMarked: 'L’endroit est encadré en jaune sur le plan.', goalUnknown: 'L’endroit n’est pas encore sur votre plan : il faut explorer.', goalTogether: 'Faites-y entrer tout le monde avant de descendre : ceux qui restent dehors sont perdus.',
    goalExtras: (list) => `Utile, mais pas obligatoire : ${list}.`, goalBriefing: 'Ce que vous savez', goalTip: 'Bon à savoir', goalShow: 'Voir sur le plan',
    ordersWhat: 'Un ordre, c’est une seconde en plus pour l’équipier de votre choix, quand il n’a plus de temps. Chaque tour en donne de 1 à 6, au hasard. Ils ne se gardent pas.',
    ordersRedraw: (name, n) => `${name}, cheffe d’équipe, peut relancer une fois par tour, avant toute action. Le nouveau nombre remplace les ${n} : ${6 - n ? `${6 - n} chance${s(6 - n)} sur 6 d’avoir mieux` : 'vous ne pouvez pas avoir mieux'}.`,
    ordersUsed: 'On ne peut plus relancer ce tour-ci : c’est une seule fois, et avant la première action.', ordersNoChief: 'Sans la cheffe d’équipe, on ne peut pas relancer.',
    ordersKeep: (n) => `Garder ${n > 1 ? `mes ${n} ordres` : 'mon ordre'}`, ordersAgain: 'Relancer',
    meets: ARRIVALS.fr,
    floors: {
      1: {
        name: 'L’accueil', briefing: 'La base ne répond plus depuis trois jours. Vous entrez à cinq.',
        briefing2: 'L’ascenseur demande un badge. Ce garde, photographié la semaine dernière, en a un. Il était de service au poste.',
        normalNote: 'Deux échos au départ, puis du monde deux tours sur trois.', easyNote: 'Un écho au départ, puis du monde un tour sur deux.',
        goalFirst: 'Prenez le badge au poste de garde.', goalThen: 'Rejoignez l’ascenseur avec le badge.', goalLeave: 'Faites entrer les autres, puis descendez.',
        tipFirst: (n) => `${n} est en main. Bleu : ses cases. Orange : en dépensant des ordres. Touchez la porte bleue du haut pour l’ouvrir.`,
        tipLeave: 'L’ascenseur est prêt. Ceux qui restent dehors sont perdus.', won: 'L’ascenseur descend', all: 'Personne n’est resté en haut.',
      },
      2: {
        name: 'Les bureaux', briefing: 'L’ascenseur s’arrête là. Pour descendre encore, il reste l’escalier de secours.',
        briefing2: 'Le plan officiel montre un couloir direct, sans une seule pièce à traverser.',
        normalNote: 'Trois échos au départ. Dès le tour 6, du monde à chaque tour.', easyNote: 'Deux échos au départ, puis du monde un tour sur deux.',
        goalFirst: 'Rejoignez l’escalier de secours.', goalThen: 'Rejoignez l’escalier par les bureaux.', goalLeave: 'Faites entrer les autres, puis descendez.',
        tipFirst: () => 'Une porte que vous fermez est verrouillée : ils doivent la forcer. Le plan montre un couloir droit vers l’escalier.',
        tipLeave: 'L’escalier est libre. Ceux qui restent derrière sont perdus.', won: 'L’escalier descend', all: 'Personne n’est resté derrière.',
      },
      ...FR,
    },
    collapse: 'Le couloir est bouché', collapse1: 'La poussière est vieille. Il s’est effondré il y a des années.', collapse2: 'Pourtant, le plan porte la date d’hier, et la base est muette depuis trois jours. Qui l’a dessiné ?',
    notThere: 'Le plan montre un couloir ici. Personne ne l’a encore vu.', forced: 'Porte forcée', brokenTip: 'Cette porte a été forcée. Elle ne ferme plus.', closeNote: 'la verrouille', tipClose: 'Fermer cette porte la verrouille. Ils devront la forcer.',
    turn: (n) => `Tour ${n}`, orders: (n) => `ordre${s(n)}`, redraw: 'relancer', ordersTitle: 'Secondes en plus pour toute l’équipe',
    short: (n) => `${n} s`, seconds: (n) => `${n} seconde${s(n)}`, end: 'Fin du tour', endLeft: (n) => `Fin du tour (reste ${n} seconde${s(n)})`,
    swap: 'Échanger le plan et la caméra', whole: 'Voir tout le plan',
    noTime: (n) => `${n} n’a plus de temps.`, tooFar: 'Trop loin pour ce tour.', doorFar: 'Trop loin de la porte pour ce tour.',
    seated: 'Le garde, assis, ne bouge pas. Le badge est sur lui : approchez quelqu’un.', echoTip: 'Un écho : un, deux ou trois ennemis. On le saura en le voyant.',
    move: 'Avancer', cancel: 'Annuler', open: 'Ouvrir la porte', close: 'Fermer la porte',
    needBadge: 'Cette porte demande un badge. Celui du poste de garde l’ouvre.', badgeWith: (n) => `Cette porte demande le badge : c’est ${n} qui l’a.`,
    shoot: (p) => `Tirer : ${p}`, freeShot: 'gratuit après un pas', strike: (p) => `Frapper : ${p}`, risk: (p) => `risque ${p}`,
    jammedTip: 'Son arme est enrayée jusqu’à la fin du tour.', cannotSee: (n) => `${n} ne le voit pas d’ici.`, noGun: (n) => `${n} n’a pas de fusil.`,
    burn: 'Brûler ici', burnEach: 'chacun : 83 %', burnFriends: (n) => `touche aussi ${n}`, noFlames: 'Les flammes ne vont pas là.',
    flames: 'Flammes', charges: (n) => `${n} coup${s(n)}`, watch: 'Veille', watchNote: 'tire seul', guard: 'Garde', guardNote: 'pare mieux', giveBadge: (n) => `Badge à ${n}`,
    leave: 'Descendre', leaveAll: 'toute l’équipe est là', leaveLose: (n) => `on perd ${n}`, left: 'Pivoter à gauche (1 seconde)', right: 'Pivoter à droite (1 seconde)',
    lost: 'perdu', jammed: 'enrayé', watching: 'veille', guarding: 'garde', wounded: 'blessure', badge: 'badge',
    theyMove: 'Ils bougent…', hit: 'Touché', miss: 'Raté', jam: 'Enrayé', behind: 'De dos !', contact: 'Contact', parried: 'Paré', wound: 'Blessure', down: (n) => `${n} est à terre`, bang: 'Ils frappent', gotBadge: 'Badge',
    guardRises: 'Le garde se lève', guardRises1: 'Il ne répond pas. Il vient droit sur vous.', guardRises2: 'Le badge est toujours sur sa poitrine.',
    tipBurnAgain: 'Touchez encore pour brûler toute cette pièce. Elle restera fermée jusqu’à la fin du tour.', tipBurn: 'Touchez une zone orange : toute la pièce prendra feu.',
    tipConfirm: 'Touchez encore au même endroit, ou le bouton jaune, pour confirmer.', tipAim: 'Retirer sur le même, sans bouger, donne presque deux fois plus de chances.', tipShoot: 'Touchez un ennemi, sur le plan ou à la caméra, pour lui tirer dessus.',
    tipNobody: 'Plus de temps pour personne : finissez le tour.', tipSpent: (n) => `${n} n’a plus de temps. Touchez quelqu’un d’autre, ou ses cases orange pour utiliser des ordres.`,
    tipMelee: 'Un ennemi au contact ne frappe qu’une fois par tour. Le premier coup blesse, le second tue.', tipWatch: 'On ne voit que devant soi. Avant de finir, tournez un fusil vers l’arrière et mettez-le en veille.',
    tipPost: 'Le poste de garde est derrière la porte. Personne n’a dit dans quel état est le garde.', tipCarrier: (n) => `${n} porte le badge. On peut le donner à un équipier voisin.`,
    roles: { chef: ['Cheffe d’équipe', 'Permet de relancer les ordres une fois par tour. Un peu meilleure au contact.'], fusilier1: ['Fusilier', 'Fait un bon guetteur.'], fusilier2: ['Fusilière', 'Fait un bon guetteur.'], flammes: ['Porte-flammes', 'Embrase toute une pièce du plan. 6 coups, aucune veille.'], bouclier: ['Bouclier', 'Tient au contact, de face. Ne tire pas.'], novak: ['Électricienne', 'Ouvre les portes à badge sans badge. Pistolet : 5 cases au plus, pas de veille.'], haddad: ['Fusilier', 'Fait un bon guetteur.'], ferrer: ['Médecin', 'Soigne une blessure par étage. Pistolet : 5 cases au plus, pas de veille.'], whitlock: ['Gardien des plans', 'Montre où le plan ment. Pistolet : 5 cases au plus, pas de veille.'], silva: ['Fusil à pompe', 'Touche trois fois sur quatre, à 4 cases au plus. Pas de veille.'], aronsen: ['Chercheuse', 'Dit combien d’ennemis cache un écho. Pistolet : 5 cases au plus, pas de veille.'], petrov: ['Foreur', 'Dégage un éboulement par étage. Tient au contact, ne tire pas.'], vidal: ['La relève', 'Fait un bon guetteur.'], ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => i + 1).map((n) => [`releve${n}`, ['La relève', 'Fait un bon guetteur.']])) },
    normalNote: 'Du monde presque à chaque tour.', easyNote: 'Moitié moins de monde.', goalLeave: 'Faites entrer les autres, puis descendez.', tipLeave: 'La voie est libre. Ceux qui restent derrière sont perdus.', all: 'Personne n’est resté derrière.',
    myDescent: 'Ma descente', chooseFloor: 'Choisir un étage', chooseFloorNote: 'pour essayer, équipe type', chooseSquad: 'Qui descend ?', chooseSquadNote: (n) => `Six au plus. Les autres suivent et pourront entrer à l’étage suivant. Choisis : ${n}.`,
    tries: (n, first) => `Étages ${first} à ${first + 4} : vous pouvez encore recommencer ${n} fois un étage raté. Ensuite, retour à l’étage ${first}.`, backToEra: (n) => `Plus d’essai : en cas d’échec, retour à l’étage ${n}, avec l’équipe d’alors.`, tooLate: 'Trop tard', tooLate1: 'Le passage s’est fermé. Personne n’en est sorti.', arrived: (n) => `${n} rejoi${n.includes(',') ? 'gnent' : 'nt'} l’équipe.`,
    left2: (n) => `il reste ${n} tour${s(n)}`, done: (a, b) => `${a} sur ${b}`,
    tasks: { fuse: 'Remettre le fusible', panel: 'Prendre le panneau', vents: 'Fermer une gaine', valve: 'Tourner la vanne', voice: 'Parler', archive: 'Prendre le plan', power: 'Remettre le courant', generator: 'Brancher le générateur', relay: 'Rallumer le relais', phone: 'Décrocher', lever: 'Baisser le levier', mirror: 'Poser le panneau', person: 'Parler' },
    taskTip: 'Venez sur cette case ou juste à côté pour agir.', relayTip: 'Il faut d’abord brancher le générateur.', personTip: 'Quelqu’un attend ici. Venez juste à côté pour lui parler.', wagonTip: 'Mettez-vous derrière le wagon pour le pousser.', wallTip: 'C’est un mur.', remoteTip: 'Cette porte s’ouvre d’ailleurs.', trapTip: 'L’ascenseur est là, portes ouvertes. Quelque chose vous retient.',
    comeWith: 'Venez avec nous', stayHere: 'Partir sans cette personne', lookClose: 'Regardez bien avant de décider.', whichVent: 'Quelle gaine fermer ?', vent: (n) => `Gaine ${n}`, ventsLeft: (n) => `Encore ${n} possible${s(n)}. Les numéros sont sur le plan.`,
    twinAsk: 'Qui vient avec vous ?', twinLeft: 'À gauche', twinRight: 'À droite', twinNote: (n) => `Les deux disent s’appeler ${n}. Regardez bien : il faut choisir maintenant.`,
    climb: 'Prendre l’échelle', push: 'Pousser le wagon', clearRoots: 'Couper les racines', dig: 'Dégager le passage', heal: (n) => `Soigner ${n}`, takeTrap: 'Prendre l’ascenseur', trapTitle: 'L’ascenseur n’a pas de fond', trap1: 'Les portes se sont fermées. Il n’y a pas eu de bruit.', trap2: 'Quelqu’un vous avait pourtant prévenus.',
    opened: 'Passage', healedWord: 'Soigné', joined: 'Rejoint l’équipe', resists: 'Il encaisse', shocked: 'Le courant passe', planMoved: 'Le plan vient de changer.', floodTip: 'L’eau monte.', crumbleTip: 'Le sol s’effondre derrière vous.', walledTitle: 'La porte est murée', walled1: 'Des briques neuves, encore humides. Le plan montre pourtant un passage.', walled2: 'Il faut faire le tour par le bas.', ambush: 'Ce n’était pas quelqu’un',
    ends: {
      real: ['Il pleut', 'Vous remontez à pied, étage par étage. Personne ne bouge plus. Tous les badges sont côté cœur.', 'Dehors, dans la boue, cinq statues grises portent vos visages. Ce sont ceux qui étaient rentrés chez vous.'],
      copy: ['Quelqu’un ne remonte pas', (n) => `Dans le monte-charge, ${n} s’arrête au milieu d’une phrase. Sa peau devient grise, puis dure.`, 'Le badge n’était pas côté cœur. Personne ne l’avait dit à voix haute.'],
      alone: ['Une seule personne', (n) => `${n} remonte sans personne. Dans l’acier de l’ascenseur, un reflet.`, 'Le badge est du bon côté. Enfin, sur le reflet.'],
    }, theEnd: 'Fin', endStats: (n, d) => `${n} de retour, ${d} disparu${s(d)}.`,
    rooms: { Hall: 'Hall', Vestiaire: 'Vestiaire', 'Poste de garde': 'Poste de garde', Ascenseur: 'Ascenseur', Bureaux: 'Bureaux', Direction: 'Direction', Archives: 'Archives', Courrier: 'Courrier', Escalier: 'Escalier', Chenil: 'Chenil', Dressage: 'Dressage', 'Local électrique': 'Local électrique', 'Monte-charge': 'Monte-charge', Bandes: 'Bandes', Contrôle: 'Contrôle', Serveurs: 'Serveurs', Onduleurs: 'Onduleurs', Câblage: 'Câblage', Préparation: 'Préparation', Tri: 'Tri', 'Chambre froide': 'Chambre froide', Vestibule: 'Vestibule', Sas: 'Sas', Décontamination: 'Décontamination', 'Poste de ventilation': 'Ventilation', Pompes: 'Pompes', Vannes: 'Vannes', Réserve: 'Réserve', Échelle: 'Échelle', 'Dortoir A': 'Dortoir A', 'Dortoir B': 'Dortoir B', 'Dortoir C': 'Dortoir C', Réfectoire: 'Réfectoire', Infirmerie: 'Infirmerie', Écluse: 'Écluse', Bassins: 'Bassins', 'Serre A': 'Serre A', 'Serre B': 'Serre B', Compost: 'Compost', Arrosage: 'Arrosage', 'Monte-plantes': 'Monte-plantes', Reproduction: 'Reproduction', 'Salle des plans': 'Salle des plans', Relevés: 'Relevés', 'Tapis du courrier': 'Tapis du courrier', Électricité: 'Électricité', Commandement: 'Commandement', Transmissions: 'Transmissions', 'Salle basse': 'Salle basse', Armurerie: 'Armurerie', Coffre: 'Coffre', Puits: 'Puits', Bennes: 'Bennes', Treuil: 'Treuil', Outils: 'Outils', 'Pied du treuil': 'Pied du treuil', Taille: 'Taille', Étais: 'Étais', Dynamite: 'Dynamite', 'Fond du puits': 'Fond du puits', Forge: 'Forge', Écurie: 'Écurie', Remblai: 'Remblai', Triage: 'Triage', Lampisterie: 'Lampisterie', Citerne: 'Citerne', 'Relais est': 'Relais est', 'Relais ouest': 'Relais ouest', 'Relais sud': 'Relais sud', Carrefour: 'Carrefour', 'Maison 1': 'Maison 1', 'Maison 2': 'Maison 2', 'Maison 3': 'Maison 3', 'Maison 4': 'Maison 4', 'Maison 5': 'Maison 5', Épicerie: 'Épicerie', Coiffeur: 'Coiffeur', Cave: 'Cave', Carottes: 'Carottes', Compresseurs: 'Compresseurs', Foreuse: 'Foreuse', Déblais: 'Déblais', 'Le trou': 'Le trou', Dortoir: 'Dortoir', Serre: 'Serre', 'Entrée principale': 'Entrée principale', 'Grande salle': 'Grande salle', 'Double porte': 'Double porte', 'Leviers ouest': 'Leviers ouest', 'Leviers est': 'Leviers est', 'Verrou ouest': 'Verrou ouest', 'Verrou est': 'Verrou est', Jonction: 'Jonction', Descente: 'Descente', 'L’Origine': 'L’Origine' },
    compass: ['N', 'E', 'S', 'O'], cam: 'Cam', signalLost: 'Signal perdu', noCamera: 'Caméra coupée',
    lostAll: 'Plus personne ne répond', lostNames: (n) => `Perdus : ${n}.`, wonNames: (n, all, names) => `<b>${n} sur ${all}</b> : ${names}.`,
    stats: (t, k) => `${t} tour${s(t)}, ${k} copie${s(k)} abattue${s(k)}.`, statsLost: (t, k) => `L’équipe a tenu ${t} tour${s(t)} et abattu ${k} copie${s(k)}.`, again: 'Rejouer l’étage',
    set: { language: 'Langue', music: 'Ambiance', effects: 'Bruitages', quality: 'Image 3D', grain: 'Grain de la caméra', flashes: 'Néons et tirs qui clignotent', speed: 'Tour des ennemis', touches: 'Confirmer une action', vibration: 'Vibrations', bigText: 'Grand texte', fullscreen: 'Plein écran' },
    opt: { high: 'Haute', medium: 'Moyenne', low: 'Basse', off: 'Sans', normal: 'Normal', fast: 'Rapide', two: 'Deux touchers', one: 'Un toucher', yes: 'Oui', no: 'Non' },
    about: 'Un jeu personnel, au tour par tour, dans l’esprit des jeux de plateau d’escouade. Les images et les personnages ont été créés par une IA sur un ordinateur de bureau, le code écrit avec Claude. Les bruits d’armes sont de vrais enregistrements du domaine public, les autres sons sont calculés par le navigateur. Rien n’est envoyé sur Internet.',
    aboutTools: 'Outils libres : three.js (MIT), Roboto Condensed (Apache 2.0). Bruits d’armes (CC0) : The Free Firearm Sound Library, untamedpixels, artisticdude.',
    help: `<li><b>Quatre secondes</b> par équipier et par tour, trois après une blessure. Un pas, un quart de tour, un tir ou une porte en prend une, reculer en prend deux. Le temps ne passe que quand vous agissez.</li>
<li><b>Les ordres</b>, tirés au hasard, sont des secondes en plus pour n’importe qui. La cheffe d’équipe peut relancer ce tirage une fois par tour, avant toute action.</li>
<li><b>L’objectif</b> est écrit en haut de l’écran et encadré en jaune sur le plan. Touchez-le pour le relire.</li>
<li><b>On ne voit que devant soi</b>, et les équipiers bouchent la vue. La caméra montre exactement ce que voit l’équipier en main.</li>
<li><b>Tir :</b> 31 % de chances, 56 % si on retire sans bouger. Un tir est offert après chaque pas.</li>
<li><b>Veille :</b> l’équipier tire seul sur tout ce qui bouge devant lui, mais un double aux dés enraye son arme.</li>
<li><b>Contact :</b> le premier coup blesse, le second tue, pour de bon. De dos, on ne peut pas riposter.</li>
<li><b>Échos rouges :</b> un à trois ennemis, révélés quand on les voit. Quelqu’un à moins de 7 cases d’une entrée les y retient un tour.</li>
<li><b>Portes :</b> celle que vous fermez est verrouillée. Un ennemi met une à plusieurs secondes à la forcer, et elle ne ferme plus ensuite.</li>`,
    keys: 'Un doigt pour déplacer le plan, deux pour zoomer. Au clavier : 1 à 6, flèches gauche et droite, V, Entrée, F, C pour la caméra, O pour l’objectif, Échap.',
  },
  en: {
    title: 'Area 51', subtitle: 'The Descent', floor: (n) => `Floor ${n}`, squadOf: (n) => (n > 1 ? `team of ${n}` : 'alone'), fullSquad: 'full squad',
    continue: 'Continue', newGame: 'New game', settings: 'Settings', rules: 'Rules', credits: 'About', back: 'Back', menu: 'Menu', resume: 'Resume', restart: 'Restart this floor', quit: 'Title screen',
    difficulty: 'Difficulty', normal: 'Normal', easy: 'Easy',
    permanent: 'Either way, the dead stay dead.',
    file: (n) => `File ${String(n).padStart(2, '0')}`, enter: 'Go in', goingIn: (names) => `Going in: ${names}.`, healed: 'Wounds are treated before the next floor.', toBeContinued: 'The next floor is not built yet.',
    goalTitle: 'Goal', goalRoom: (room) => `It is the room “${room}”, framed in yellow on the plan.`, goalMarked: 'The place is framed in yellow on the plan.', goalUnknown: 'The place is not on your plan yet: you have to explore.', goalTogether: 'Bring everyone in before going down: those left outside are lost.',
    goalExtras: (list) => `Useful, but not required: ${list}.`, goalBriefing: 'What you know', goalTip: 'Good to know', goalShow: 'Show on the plan',
    ordersWhat: 'An order is one more second for the soldier of your choice, once they have no time left. Each turn gives 1 to 6 of them, at random. They cannot be kept.',
    ordersRedraw: (name, n) => `${name}, the squad leader, can roll again once per turn, before any action. The new number replaces the ${n}: ${6 - n ? `${6 - n} chance${s(6 - n)} in 6 to get more` : 'you cannot get more'}.`,
    ordersUsed: 'No more rolling this turn: only once, and before the first action.', ordersNoChief: 'Without the squad leader, you cannot roll again.',
    ordersKeep: (n) => `Keep my ${n > 1 ? `${n} orders` : 'order'}`, ordersAgain: 'Roll again',
    meets: ARRIVALS.en,
    floors: {
      1: {
        name: 'Reception', briefing: 'The base went silent three days ago. Five of you are going in.',
        briefing2: 'The lift needs a badge. This guard, photographed last week, has one. He was on duty at the guard post.',
        normalNote: 'Two echoes at the start, then more on two turns out of three.', easyNote: 'One echo at the start, then more every other turn.',
        goalFirst: 'Get the badge from the guard post.', goalThen: 'Reach the lift with the badge.', goalLeave: 'Bring the others in, then go down.',
        tipFirst: (n) => `${n} is selected. Blue: squares within reach. Orange: by spending orders. Touch the blue door above to open it.`,
        tipLeave: 'The lift is ready. Anyone left outside is lost.', won: 'The lift goes down', all: 'Nobody was left behind.',
      },
      2: {
        name: 'Offices', briefing: 'The lift stops here. The only way further down is the emergency staircase.',
        briefing2: 'The official plan shows a direct corridor, without a single room to cross.',
        normalNote: 'Three echoes at the start. From turn 6, more on every turn.', easyNote: 'Two echoes at the start, then more every other turn.',
        goalFirst: 'Reach the emergency staircase.', goalThen: 'Reach the staircase through the offices.', goalLeave: 'Bring the others in, then go down.',
        tipFirst: () => 'A door you shut is locked: they have to force it. The plan shows a straight corridor to the staircase.',
        tipLeave: 'The staircase is clear. Anyone left behind is lost.', won: 'The stairs go down', all: 'Nobody was left behind.',
      },
      ...EN,
    },
    collapse: 'The corridor is blocked', collapse1: 'The dust is old. It caved in years ago.', collapse2: 'Yet the plan carries yesterday’s date, and the base has been silent for three days. Who drew it?',
    notThere: 'The plan shows a corridor here. Nobody has seen it yet.', forced: 'Door forced', brokenTip: 'This door was forced. It no longer shuts.', closeNote: 'locks it', tipClose: 'Shutting this door locks it. They will have to force it.',
    turn: (n) => `Turn ${n}`, orders: (n) => `order${s(n)}`, redraw: 'reroll', ordersTitle: 'Extra seconds for the whole squad',
    short: (n) => `${n} s`, seconds: (n) => `${n} second${s(n)}`, end: 'End turn', endLeft: (n) => `End turn (${n} second${s(n)} left)`,
    swap: 'Swap plan and camera', whole: 'See the whole plan',
    noTime: (n) => `${n} is out of time.`, tooFar: 'Too far for this turn.', doorFar: 'Too far from the door for this turn.',
    seated: 'The guard sits still. The badge is on him: send someone closer.', echoTip: 'An echo: one, two or three enemies. You will know when you see it.',
    move: 'Move', cancel: 'Cancel', open: 'Open the door', close: 'Close the door',
    needBadge: 'This door needs a badge. The one at the guard post opens it.', badgeWith: (n) => `This door needs the badge: ${n} has it.`,
    shoot: (p) => `Shoot: ${p}`, freeShot: 'free after a step', strike: (p) => `Strike: ${p}`, risk: (p) => `risk ${p}`,
    jammedTip: 'That weapon is jammed until the end of the turn.', cannotSee: (n) => `${n} can’t see it from here.`, noGun: (n) => `${n} has no rifle.`,
    burn: 'Burn here', burnEach: 'each one: 83%', burnFriends: (n) => `also hits ${n}`, noFlames: 'The flames can’t reach there.',
    flames: 'Flames', charges: (n) => `${n} charge${s(n)}`, watch: 'Watch', watchNote: 'fires alone', guard: 'Guard', guardNote: 'parries better', giveBadge: (n) => `Badge to ${n}`,
    leave: 'Go down', leaveAll: 'the whole squad is in', leaveLose: (n) => `you lose ${n}`, left: 'Turn left (1 second)', right: 'Turn right (1 second)',
    lost: 'lost', jammed: 'jammed', watching: 'watch', guarding: 'guard', wounded: 'wounded', badge: 'badge',
    theyMove: 'They are moving…', hit: 'Hit', miss: 'Missed', jam: 'Jammed', behind: 'From behind!', contact: 'Contact', parried: 'Parried', wound: 'Wounded', down: (n) => `${n} is down`, bang: 'Pounding', gotBadge: 'Badge',
    guardRises: 'The guard stands up', guardRises1: 'He does not answer. He walks straight at you.', guardRises2: 'The badge is still on his chest.',
    tipBurnAgain: 'Touch again to burn this whole piece. It stays closed until the end of the turn.', tipBurn: 'Touch an orange area: the whole piece will catch fire.',
    tipConfirm: 'Touch the same place again, or the yellow button, to confirm.', tipAim: 'Shooting the same one again, without moving, almost doubles your chances.', tipShoot: 'Touch an enemy, on the plan or on camera, to shoot.',
    tipNobody: 'Nobody has any time left: end the turn.', tipSpent: (n) => `${n} is out of time. Touch someone else, or an orange square to spend orders.`,
    tipMelee: 'An enemy next to you strikes once per turn. The first blow wounds, the second kills.', tipWatch: 'You only see ahead. Before ending the turn, face a rifle backwards and set it to watch.',
    tipPost: 'The guard post is behind that door. Nobody said what state the guard is in.', tipCarrier: (n) => `${n} carries the badge. It can be handed to a teammate next to them.`,
    roles: { chef: ['Squad leader', 'Lets you redraw the orders once per turn. A little better up close.'], fusilier1: ['Rifleman', 'Makes a good lookout.'], fusilier2: ['Riflewoman', 'Makes a good lookout.'], flammes: ['Flamethrower', 'Sets a whole piece of the plan on fire. 6 charges, cannot watch.'], bouclier: ['Shield', 'Holds up close, facing the enemy. Does not shoot.'], novak: ['Electrician', 'Opens badge doors without a badge. Pistol: 5 squares at most, cannot watch.'], haddad: ['Rifleman', 'Makes a good lookout.'], ferrer: ['Doctor', 'Treats one wound per floor. Pistol: 5 squares at most, cannot watch.'], whitlock: ['Keeper of the plans', 'Shows where the plan lies. Pistol: 5 squares at most, cannot watch.'], silva: ['Shotgun', 'Hits three times out of four, within 4 squares. Cannot watch.'], aronsen: ['Researcher', 'Tells how many enemies an echo hides. Pistol: 5 squares at most, cannot watch.'], petrov: ['Driller', 'Clears one cave-in per floor. Holds up close, does not shoot.'], vidal: ['Relief', 'Makes a good lookout.'], ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => i + 1).map((n) => [`releve${n}`, ['Relief', 'Makes a good lookout.']])) },
    normalNote: 'Company on almost every turn.', easyNote: 'Half as many of them.', goalLeave: 'Bring the others in, then go down.', tipLeave: 'The way is clear. Anyone left behind is lost.', all: 'Nobody was left behind.',
    myDescent: 'My descent', chooseFloor: 'Choose a floor', chooseFloorNote: 'to try it, typical squad', chooseSquad: 'Who goes down?', chooseSquadNote: (n) => `Six at most. The others follow and can go in on the next floor. Chosen: ${n}.`,
    tries: (n, first) => `Floors ${first} to ${first + 4}: you can still replay a lost floor ${n > 1 ? `${n} times` : 'once'}. After that, back to floor ${first}.`, backToEra: (n) => `No retry left: if you fail, back to floor ${n}, with the squad you had then.`, tooLate: 'Too late', tooLate1: 'The way out has shut. Nobody made it.', arrived: (n) => `${n} join${n.includes(',') ? '' : 's'} the squad.`,
    left2: (n) => `${n} turn${s(n)} left`, done: (a, b) => `${a} of ${b}`,
    tasks: { fuse: 'Put the fuse back', panel: 'Take the panel', vents: 'Shut a vent', valve: 'Turn the valve', voice: 'Talk', archive: 'Take the plan', power: 'Switch the current on', generator: 'Plug the generator in', relay: 'Light the relay', phone: 'Pick up', lever: 'Pull the lever', mirror: 'Set up the panel', person: 'Talk' },
    taskTip: 'Come onto this square, or right beside it, to act.', relayTip: 'The generator must be plugged in first.', personTip: 'Someone is waiting here. Come right beside them to talk.', wagonTip: 'Stand behind the cart to push it.', wallTip: 'This is a wall.', remoteTip: 'This door opens from somewhere else.', trapTip: 'The lift is there, doors open. Something holds you back.',
    comeWith: 'Come with us', stayHere: 'Leave without them', lookClose: 'Look carefully before you decide.', whichVent: 'Which vent to shut?', vent: (n) => `Vent ${n}`, ventsLeft: (n) => `${n} more possible. The numbers are on the plan.`,
    twinAsk: 'Who comes with you?', twinLeft: 'On the left', twinRight: 'On the right', twinNote: (n) => `Both say their name is ${n}. Look carefully: you must choose now.`,
    climb: 'Take the ladder', push: 'Push the cart', clearRoots: 'Cut the roots', dig: 'Clear the way', heal: (n) => `Treat ${n}`, takeTrap: 'Take the lift', trapTitle: 'The lift has no bottom', trap1: 'The doors shut. There was no sound.', trap2: 'Someone did warn you.',
    opened: 'Way through', healedWord: 'Treated', joined: 'Joins the squad', resists: 'Still standing', shocked: 'The current is on', planMoved: 'The plan has just changed.', floodTip: 'The water is rising.', crumbleTip: 'The ground is falling behind you.', walledTitle: 'The door is walled up', walled1: 'New bricks, still damp. Yet the plan shows a way through.', walled2: 'You have to go round by the bottom.', ambush: 'That was nobody',
    ends: {
      real: ['It is raining', 'You climb back on foot, floor after floor. Nothing moves any more. Every badge is on the heart side.', 'Outside, in the mud, five grey statues wear your faces. They are the ones who had come home in your place.'],
      copy: ['Someone does not make it up', (n) => `In the lift, ${n} stops in the middle of a sentence. The skin turns grey, then hard.`, 'The badge was not on the heart side. Nobody had said it out loud.'],
      alone: ['One person', (n) => `${n} goes back up with nobody else. In the steel of the lift, a reflection.`, 'The badge is on the right side. On the reflection, that is.'],
    }, theEnd: 'The end', endStats: (n, d) => `${n} came back, ${d} missing.`,
    rooms: { Hall: 'Hall', Vestiaire: 'Lockers', 'Poste de garde': 'Guard post', Ascenseur: 'Lift', Bureaux: 'Offices', Direction: 'Director', Archives: 'Archives', Courrier: 'Mail room', Escalier: 'Stairs', 'Chenil': 'Kennel', 'Dressage': 'Training', 'Local électrique': 'Electrical room', 'Monte-charge': 'Service lift', 'Bandes': 'Tapes', 'Contrôle': 'Control', 'Serveurs': 'Servers', 'Onduleurs': 'Power supplies', 'Câblage': 'Cabling', 'Préparation': 'Preparation', 'Tri': 'Sorting', 'Chambre froide': 'Cold room', 'Vestibule': 'Vestibule', 'Sas': 'Airlock', 'Décontamination': 'Decontamination', 'Poste de ventilation': 'Ventilation', 'Pompes': 'Pumps', 'Vannes': 'Valves', 'Réserve': 'Storeroom', 'Échelle': 'Ladder', 'Dortoir A': 'Dormitory A', 'Dortoir B': 'Dormitory B', 'Dortoir C': 'Dormitory C', 'Réfectoire': 'Mess hall', 'Infirmerie': 'Infirmary', 'Écluse': 'Lock gate', 'Bassins': 'Basins', 'Serre A': 'Greenhouse A', 'Serre B': 'Greenhouse B', 'Compost': 'Compost', 'Arrosage': 'Watering', 'Monte-plantes': 'Plant hoist', 'Reproduction': 'Copying', 'Salle des plans': 'Map room', 'Relevés': 'Surveys', 'Tapis du courrier': 'Mail belt', 'Électricité': 'Electricity', 'Commandement': 'Command', 'Transmissions': 'Signals', 'Salle basse': 'Low room', 'Armurerie': 'Armoury', 'Coffre': 'Vault', 'Puits': 'Shaft', 'Bennes': 'Skips', 'Treuil': 'Winch', 'Outils': 'Tools', 'Pied du treuil': 'Foot of the winch', 'Taille': 'Coal face', 'Étais': 'Props', 'Dynamite': 'Dynamite', 'Fond du puits': 'Shaft bottom', 'Forge': 'Forge', 'Écurie': 'Stable', 'Remblai': 'Backfill', 'Triage': 'Sorting yard', 'Lampisterie': 'Lamp room', 'Citerne': 'Tank', 'Relais est': 'East relay', 'Relais ouest': 'West relay', 'Relais sud': 'South relay', 'Carrefour': 'Crossing', 'Maison 1': 'House 1', 'Maison 2': 'House 2', 'Maison 3': 'House 3', 'Maison 4': 'House 4', 'Maison 5': 'House 5', 'Épicerie': 'Grocery', 'Coiffeur': 'Hairdresser', 'Cave': 'Cellar', 'Carottes': 'Core samples', 'Compresseurs': 'Compressors', 'Foreuse': 'Drill', 'Déblais': 'Spoil heap', 'Le trou': 'The hole', 'Dortoir': 'Dormitory', 'Serre': 'Greenhouse', 'Entrée principale': 'Main entrance', 'Grande salle': 'Great hall', 'Double porte': 'Double doors', 'Leviers ouest': 'West levers', 'Leviers est': 'East levers', 'Verrou ouest': 'West lock', 'Verrou est': 'East lock', 'Jonction': 'Junction', 'Descente': 'Way down', 'L’Origine': 'The Origin' },
    compass: ['N', 'E', 'S', 'W'], cam: 'Cam', signalLost: 'Signal lost', noCamera: 'Camera off',
    lostAll: 'Nobody answers any more', lostNames: (n) => `Lost: ${n}.`, wonNames: (n, all, names) => `<b>${n} out of ${all}</b>: ${names}.`,
    stats: (t, k) => `${t} turn${s(t)}, ${k} cop${k !== 1 ? 'ies' : 'y'} put down.`, statsLost: (t, k) => `The squad held for ${t} turn${s(t)} and put down ${k} cop${k !== 1 ? 'ies' : 'y'}.`, again: 'Play this floor again',
    set: { language: 'Language', music: 'Ambience', effects: 'Sound effects', quality: '3D picture', grain: 'Camera grain', flashes: 'Flickering lights and flashes', speed: 'Enemy turn', touches: 'Confirming an action', vibration: 'Vibration', bigText: 'Large text', fullscreen: 'Full screen' },
    opt: { high: 'High', medium: 'Medium', low: 'Low', off: 'Off', normal: 'Normal', fast: 'Fast', two: 'Two touches', one: 'One touch', yes: 'Yes', no: 'No' },
    about: 'A personal turn-based game in the spirit of squad board games. The pictures and characters were made by an AI on a desktop computer, the code was written with Claude. The weapon sounds are real recordings in the public domain, the others are computed by the browser. Nothing is sent over the Internet.',
    aboutTools: 'Free tools: three.js (MIT), Roboto Condensed (Apache 2.0). Weapon sounds (CC0): The Free Firearm Sound Library, untamedpixels, artisticdude.',
    help: `<li><b>Four seconds</b> per soldier and per turn, three once wounded. A step, a quarter turn, a shot or a door takes one, stepping back takes two. Time only passes when you act.</li>
<li><b>Orders</b>, drawn at random, are extra seconds for anyone. The squad leader can roll them again once per turn, before any action.</li>
<li><b>The goal</b> is written at the top of the screen and framed in yellow on the plan. Touch it to read it again.</li>
<li><b>You only see ahead</b>, and teammates block the view. The camera shows exactly what the soldier in hand can see.</li>
<li><b>Shooting:</b> 31% chance, 56% if you shoot again without moving. One free shot after each step.</li>
<li><b>Watch:</b> the soldier fires alone at anything that moves ahead, but a double on the dice jams the weapon.</li>
<li><b>Contact:</b> the first blow wounds, the second kills, for good. From behind, there is no fighting back.</li>
<li><b>Red echoes:</b> one to three enemies, revealed when seen. Someone within 6 squares of an entry holds them there for one turn.</li>
<li><b>Doors:</b> one you shut is locked. An enemy needs one or more seconds to force it, and then it no longer shuts.</li>`,
    keys: 'One finger moves the plan, two fingers zoom. Keyboard: 1 to 6, left and right arrows, V, Enter, F, C for the camera, O for the goal, Esc.',
  },
};
export const LANGUAGES = Object.keys(TEXT);
/** The words for `name`, in the chosen language. */
export function t(name, ...values) {
  const found = name.split('.').reduce((at, part) => at?.[part], TEXT[settings.language] ?? TEXT.fr);
  return typeof found === 'function' ? found(...values) : found ?? name;
}
export const percent = (x) => Math.round(100 * x) + (settings.language === 'fr' ? ' %' : '%');
export const ALL_TEXT = TEXT; // for the tests
