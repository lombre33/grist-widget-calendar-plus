# Fabrique les jeux de données du prototype v3 (même code, données différentes).
import json, random, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
R = random.Random(7)

def add_days(d, n):
    import datetime
    x = datetime.date(int(d[:4]), int(d[5:7]), int(d[8:10])) + datetime.timedelta(days=n)
    return x.isoformat()

def ev(**k):
    base = dict(id='', d='', d2='', h1='', h2='', t='', st='', cat='', tf='', lieu='', ville='', adr='', pub='',
                cib=[], desc='', lien='', org='', parts=[], th=[], mac='', s='Publié', places=0, src='ev', at={})
    base.update(k)
    return base

# ---------------------------------------------------------------- PUI
SDI = json.load(open(os.path.join(HERE, 'sdi.json'), encoding='utf-8'))
pui_events = []
PARTS = {'e5': ['IN', 'INP'], 'e8': ['INRAE', 'REG'], 'e17': ['CNES', 'REG'], 'e19': ['ADI', 'REG', 'INP'], 'e20': ['CNRS'],
         'e6': ['INSERM'], 'e15': ['INRIA'], 'e26': ['ADI'], 'e29': ['UB', 'INP', 'BM']}
FMT = {'Atelier': 'Présentiel', 'Conférence': 'Hybride', 'Table ronde': 'Présentiel', 'Visite': 'Présentiel', 'Salon': 'Présentiel', 'Afterwork': 'Présentiel'}
for e in SDI:
    e = dict(e)
    e['parts'] = PARTS.get(e['id'], [])
    e['src'] = 'ev'; e['d2'] = ''
    e['at'] = {'Format': FMT[e['cat']], 'Inscription': 'Obligatoire' if e['places'] <= 40 else 'Libre'}
    if e['tf']:
        e['at']['Temps fort'] = 'Oui'
    pui_events.append(ev(**e))

def P(id, d, h1, h2, t, cat, org, lieu, ville, pub, cib, th, desc, places=60, st='', parts=None, mac='', s='Publié', d2='', at=None):
    return ev(id=id, d=d, d2=d2, h1=h1, h2=h2, t=t, st=st, cat=cat, org=org, lieu=lieu, ville=ville, adr=lieu + ', ' + ville if ville else lieu,
              pub=pub, cib=cib, th=th, desc=desc, places=places, parts=parts or [], mac=mac, s=s,
              lien='https://pui.u-bordeaux.fr/agenda/' + id, at=at or {'Format': 'En ligne' if cat == 'Webinaire' else 'Présentiel', 'Inscription': 'Obligatoire'})

pui_events += [
    P('p1', '2026-10-08', '11:00', '12:00', 'Financer son projet innovant avec France 2030', 'Webinaire', 'ADI', 'En ligne', '', 'Chercheurs, porteurs de projet', ['Recherche', 'Entreprises'], ['Financement'], 'Tour d’horizon des appels à projets ouverts et des conseils pour monter un dossier solide.', 300),
    P('p2', '2026-10-15', '14:00', '16:00', 'IA générative et propriété intellectuelle', 'Conférence', 'UB', 'Agora du Haut-Carré', 'Talence', 'Chercheurs, juristes, étudiants', ['Recherche', 'Étudiants'], ['IA', 'Valorisation'], 'Qui est l’auteur d’un contenu produit avec une IA ? Juristes et chercheurs croisent leurs regards.', 150, parts=['INRIA']),
    P('p3', '2026-10-22', '09:30', '17:00', 'Rencontres de l’agro-innovation', 'Salon', 'INRAE', 'Campus de la Grande Ferrade', 'Villenave-d’Ornon', 'Entreprises, laboratoires', ['Entreprises', 'Recherche'], ['Transition écologique', 'Industrie'], 'Stands des laboratoires, démonstrateurs et rendez-vous d’affaires avec les entreprises de la filière.', 400, parts=['BSA', 'REG']),
    P('p4', '2026-11-05', '12:30', '14:00', 'Pitcher son projet en trois minutes', 'Atelier', 'PUI', 'Pôle universitaire d’innovation', 'Talence', 'Doctorants, porteurs de projet', ['Étudiants', 'Recherche'], ['Entrepreneuriat'], 'Atelier pratique : structurer son pitch, le tester devant le groupe et recevoir des retours.', 20),
    P('p5', '2026-11-12', '11:00', '12:00', 'Les aides de la Région à l’innovation', 'Webinaire', 'REG', 'En ligne', '', 'Entreprises, startups', ['Entreprises'], ['Financement'], 'Présentation des dispositifs régionaux 2027 et des calendriers de dépôt.', 500),
    P('p6', '2026-11-17', '14:00', '16:00', 'Plateforme de prototypage électronique', 'Visite', 'CATIE', 'CATIE, Talence', 'Talence', 'Entreprises, chercheurs', ['Entreprises', 'Recherche'], ['Industrie', 'Numérique'], 'Visite guidée des équipements et démonstrations de cas d’usage industriels.', 15),
    P('p7', '2026-11-19', '17:30', '19:30', 'L’intrapreneuriat dans les laboratoires', 'Table ronde', 'INP', 'ENSEIRB-MATMECA, amphi A', 'Talence', 'Chercheurs, personnels', ['Recherche', 'Personnels'], ['Entrepreneuriat'], 'Témoignages de chercheurs qui ont créé une activité sans quitter leur laboratoire.', 80),
    P('p8', '2026-12-03', '14:00', '17:00', 'Quantique : du laboratoire au marché', 'Conférence', 'CNRS', 'Institut d’optique d’Aquitaine', 'Talence', 'Chercheurs, entreprises', ['Recherche', 'Entreprises'], ['Industrie', 'Numérique'], 'Où en sont les technologies quantiques et quelles startups émergent en Nouvelle-Aquitaine ?', 200, parts=['UB', 'INP']),
    P('p9', '2026-12-08', '09:30', '12:30', 'Design fiction pour chercheurs', 'Atelier', 'BM', 'Maison de la recherche', 'Pessac', 'Chercheurs, doctorants', ['Recherche', 'Pédagogie'], ['Créativité'], 'Imaginer les futurs possibles de sa recherche pour mieux en parler.', 18),
    P('p10', '2026-12-10', '18:00', '21:00', 'Afterwork des startups universitaires', 'Afterwork', 'UB', 'Station Marne', 'Bordeaux', 'Startups, étudiants, partenaires', ['Entreprises', 'Étudiants'], ['Entrepreneuriat'], 'Rencontres informelles entre startups issues des laboratoires et partenaires.', 120, parts=['ADI']),
    P('p11', '2026-12-15', '10:00', '11:30', 'Science ouverte et valorisation', 'Webinaire', 'UB', 'En ligne', '', 'Chercheurs, bibliothécaires', ['Recherche', 'Personnels'], ['Valorisation'], 'Publier ouvert sans renoncer à valoriser : brevets, licences, logiciels libres.', 300),
    P('p12', '2027-01-14', '11:00', '12:00', 'Appels à projets 2027 : ce qui change', 'Webinaire', 'ADI', 'En ligne', '', 'Chercheurs, entreprises', ['Recherche', 'Entreprises'], ['Financement'], 'Les nouveautés du calendrier 2027 et les points d’attention.', 400),
    P('f1', '2027-01-21', '09:00', '12:30', 'Ouverture du Forum : santé et numérique', 'Conférence', 'UB', 'Amphithéâtre Pitres, campus Carreire', 'Bordeaux', 'Tous publics', ['Recherche', 'Entreprises', 'Étudiants'], ['Santé', 'Numérique'], 'Séance plénière d’ouverture et présentation des projets lauréats.', 300, mac='fis', parts=['INSERM', 'CHU']),
    P('f2', '2027-01-21', '14:00', '17:00', 'Dispositifs médicaux : du prototype au patient', 'Table ronde', 'CHU', 'Amphithéâtre Pitres, campus Carreire', 'Bordeaux', 'Chercheurs, cliniciens, entreprises', ['Recherche', 'Entreprises'], ['Santé', 'Industrie'], 'Parcours réglementaire, essais cliniques et financement des dispositifs médicaux.', 150, mac='fis', parts=['UB']),
    P('f3', '2027-01-22', '09:30', '12:00', 'Hackathon données de santé', 'Atelier', 'INSERM', 'Bâtiment Neurocampus', 'Bordeaux', 'Étudiants, doctorants', ['Étudiants', 'Recherche'], ['Santé', 'IA'], 'Deux jours pour prototyper un service à partir de données de santé ouvertes.', 40, mac='fis', d2='2027-01-23'),
    # propositions à modérer, dans la Semaine
    P('q1', '2026-11-25', '14:00', '16:00', 'Fresque du numérique', 'Atelier', 'LABRI', 'LaBRI, salle 76', 'Talence', 'Étudiants, personnels', ['Étudiants', 'Personnels'], ['Numérique', 'Transition écologique'], 'Atelier collaboratif pour comprendre les impacts environnementaux du numérique.', 16, mac='sdi', s='Proposé'),
    P('q2', '2026-11-26', '16:00', '17:30', 'Visite du FabLab Coh@bit', 'Visite', 'UB', 'Coh@bit, IUT de Bordeaux', 'Gradignan', 'Tous publics', ['Étudiants', 'Pédagogie'], ['Créativité', 'Numérique'], 'Découverte des machines et des projets étudiants du fablab.', 12, mac='sdi', s='Proposé'),
]
for e in pui_events:
    if e['id'].startswith('e'):
        e['mac'] = 'sdi'

ORGS_PUI = {
    'UB': ['Université de Bordeaux', '#a51140'], 'INP': ['Bordeaux INP', '#0b6e99'], 'BM': ['Université Bordeaux Montaigne', '#2e7d32'],
    'SP': ['Sciences Po Bordeaux', '#e65100'], 'IN': ['INRAE', '#00695c'], 'INRAE': ['INRAE', '#00695c'], 'IMS': ['Laboratoire IMS', '#5b3f8c'],
    'BSA': ['Bordeaux Sciences Agro', '#6f7d18'], 'AM': ['Arts et Métiers', '#8a1c2b'], 'CATIE': ['CATIE', '#1f6f8b'], 'ENSAP': ['ENSAP Bordeaux', '#6d4c41'],
    'LABRI': ['LaBRI', '#3949ab'], 'PUI': ['Pôle universitaire d’innovation', '#b5307e'], 'CNRS': ['CNRS', '#1c4f9c'], 'REG': ['Région Nouvelle-Aquitaine', '#c0392b'],
    'ADI': ['ADI Nouvelle-Aquitaine', '#00838f'], 'INRIA': ['Inria', '#c62828'], 'INSERM': ['Inserm', '#455a9c'], 'CNES': ['CNES', '#283593'], 'CHU': ['CHU de Bordeaux', '#00796b'],
}
ETABS = ['UB', 'INP', 'BM', 'SP', 'IN']

def parts_for(events, etabs, scale=1.0):
    out = {}
    for e in events:
        if e['s'] != 'Publié':
            continue
        cap = e['places'] or 40
        n = R.randint(2, min(5, len(etabs)))
        row = {}
        for o in R.sample(etabs, n):
            a = R.randint(1, max(2, int(cap * 0.12 * scale)))
            b = R.randint(0, max(1, int(cap * 0.05 * scale)))
            row[o] = [a, b]
        out[e['id']] = row
    return out

PEOPLE_PUI = [
    {'n': 'Personne A', 'g': 'Communication', 'solde': 18}, {'n': 'Personne B', 'g': 'Communication', 'solde': 9},
    {'n': 'Personne C', 'g': 'Communication', 'solde': 22}, {'n': 'Personne D', 'g': 'Accompagnement', 'solde': 14},
    {'n': 'Personne E', 'g': 'Accompagnement', 'solde': 5}, {'n': 'Personne F', 'g': 'Accompagnement', 'solde': 11},
    {'n': 'Personne G', 'g': 'Direction', 'solde': 16}, {'n': 'Personne H', 'g': 'Direction', 'solde': 20},
]
RES_PUI = [{'n': 'Salle 205', 'g': 'Ressources'}, {'n': 'Amphi IMS', 'g': 'Ressources'}]

def A(id, p, d, d2, ty, st='validée', half='', motif=''):
    return dict(id=id, p=p, d=d, d2=d2, ty=ty, st=st, half=half, motif=motif)

ABS_PUI = [
    A('a1', 'Personne A', '2026-11-16', '2026-11-20', 'CA'), A('a2', 'Personne B', '2026-11-24', '2026-11-24', 'Télétravail'),
    A('a3', 'Personne D', '2026-11-25', '2026-11-27', 'Formation', motif='Formation management'), A('a4', 'Personne E', '2026-11-30', '2026-12-04', 'CA', 'demandée'),
    A('a5', 'Personne F', '2026-11-23', '2026-11-23', 'RTT', half='matin'), A('a6', 'Personne G', '2026-12-01', '2026-12-01', 'Absent', motif='Raison personnelle'),
    A('a7', 'Personne C', '2026-12-07', '2026-12-11', 'CA', 'demandée'), A('a8', 'Personne H', '2026-11-26', '2026-11-26', 'Télétravail'),
    A('a9', 'Personne B', '2026-12-02', '2026-12-02', 'RTT', 'refusée'), A('a10', 'Personne A', '2026-12-21', '2026-12-31', 'CA', 'validée N+1'),
    A('r1', 'Salle 205', '2026-11-25', '2026-11-25', 'Réservation', motif='Réunion de service, 9 h - 11 h'),
    A('r2', 'Amphi IMS', '2026-11-26', '2026-11-26', 'Réservation', motif='Soutenance de thèse, 14 h'),
]
HOL = ['2026-11-01', '2026-11-11', '2026-12-25', '2027-01-01', '2027-04-05', '2027-05-01', '2027-05-08', '2027-05-13', '2027-05-24', '2027-07-14', '2027-08-15']

def S(d, h1, h2, lieu, odj, docs, dec='', st='Prévue'):
    return dict(d=d, h1=h1, h2=h2, lieu=lieu, odj=odj, docs=docs, dec=dec, st=st)

INST_PUI = [
    dict(id='i1', name='COPIL du PUI', sub='Trimestriel · 14 membres', quorum=8, ses=[
        S('2026-09-17', '14:00', '16:00', 'Salle des Conseils', ['Bilan de l’été', 'Programme de la Semaine de l’innovation', 'Budget 2027'], ['Compte rendu de juin.pdf', 'Programme SDI v2.pdf'], 'Programme validé', 'Tenue'),
        S('2026-12-10', '14:00', '16:30', 'Salle des Conseils', ['Bilan de la Semaine de l’innovation', 'Indicateurs 2026', 'Feuille de route 2027'], ['Bilan SDI.pdf', 'Indicateurs 2026.xlsx']),
        S('2027-03-18', '14:00', '16:00', 'Visioconférence', ['Point d’étape', 'Forum Innovation Santé'], [])]),
    dict(id='i2', name='Comité de sélection', sub='Appels à projets · 9 membres', quorum=5, ses=[
        S('2026-10-06', '09:30', '12:30', 'Salle 205', ['Audition de 8 projets', 'Classement'], ['Dossiers AAP.zip'], '5 projets retenus', 'Tenue'),
        S('2026-11-30', '09:30', '12:30', 'Salle 205', ['Projets de maturation', 'Arbitrages'], ['Grille d’évaluation.pdf']),
        S('2027-02-09', '09:30', '12:30', 'Salle 205', ['Appel 2027, première vague'], [])]),
    dict(id='i3', name='Conseil scientifique', sub='Semestriel · 12 membres', quorum=7, ses=[
        S('2026-11-27', '10:00', '12:00', 'Haut-Carré, salle des Conseils', ['Stratégie de valorisation', 'Avis sur les projets de maturation'], ['Note stratégique.pdf']),
        S('2027-05-20', '10:00', '12:00', 'Haut-Carré', ['Bilan à mi-année'], [])]),
    dict(id='i4', name='Jury d’amorçage', sub='Startups · 7 membres', quorum=4, ses=[
        S('2026-12-16', '14:00', '18:00', 'Pôle universitaire d’innovation', ['Pitch de 6 startups', 'Délibération'], ['Dossiers candidats.zip']),
        S('2027-04-14', '14:00', '18:00', 'Pôle universitaire d’innovation', ['Session de printemps'], [])]),
]

MISSIONS_PUI = ['Accueil', 'Orientation', 'Logistique', 'Captation vidéo', 'Café']
VOLS = ['Bénévole ' + str(i) for i in range(1, 13)]

def slot_plan(days, missions, seed, need_range=(1, 3)):
    rr = random.Random(seed)
    out = []
    k = 0
    for d in days:
        for m in missions:
            t = 8 * 2 + rr.randint(0, 3)
            while t < 19 * 2:
                ln = rr.choice([4, 4, 6, 8])
                if t + ln > 20 * 2:
                    break
                need = rr.randint(*need_range)
                got = max(0, need - rr.choice([0, 0, 0, 1, 1, 2]))
                k += 1
                out.append(dict(id='s%d' % k, d=d, m=m, a=t, b=t + ln, need=need, mx=need + 1, got=got))
                t += ln + rr.choice([0, 0, 2])
    return out

def assign_for(slots, vols, seed):
    rr = random.Random(seed)
    asg = {}
    busy = {}
    clash = 0
    for s in slots:
        free = [v for v in vols if not any(x['d'] == s['d'] and x['a'] < s['b'] and s['a'] < x['b'] for x in busy.get(v, []))]
        pick = rr.sample(free, min(s['got'], len(free)))
        if clash == 0 and s['got'] and len(asg) > 6:
            other = [v for v in vols if v not in free]
            if other:
                pick = pick[:-1] + [other[0]]
                clash = 1
        for v in pick:
            busy.setdefault(v, []).append(s)
        asg[s['id']] = pick
    return asg

pui_slots = slot_plan(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'], MISSIONS_PUI, 11)

THEMES = {
    'charte': dict(th='#2f6fed', ths='#eef3fe', thb='#c7dbfd', thi='#2558c4', ff='system-ui'),
    'sdi': dict(th='#b5307e', ths='#fbeaf3', thb='#efc3dc', thi='#8c1f60', ff='Bitter'),
    'fis': dict(th='#0f7c7a', ths='#e3f3f2', thb='#b4dedb', thi='#0b5c5a', ff='Bitter'),
    'fest': dict(th='#d9542b', ths='#fdeee8', thb='#f5c7b6', thi='#a33a18', ff='Bitter'),
}

DS_PUI = dict(
    id='pui', name='Agenda partagé du PUI', pitch='Événements innovation des fondateurs et partenaires, avec la Semaine de l’innovation.',
    today='2026-11-24', now='10:20', view='semaine', focus='2026-11-23', me='UB', meLabel='Vous · Université de Bordeaux',
    ident=dict(title='Agenda de l’innovation', sub='Pôle universitaire d’innovation · Bordeaux', initials='PUI', img='', theme='charte'),
    macros=[dict(id='sdi', name='Semaine de l’innovation', short='SDI', d='2026-11-23', d2='2026-11-27', img='img/logo-semaine-innovation.jpg', theme='sdi',
                 title='Le programme', sub='du 23 au 27 novembre 2026 · Bordeaux'),
            dict(id='fis', name='Forum Innovation Santé', short='FIS', d='2027-01-21', d2='2027-01-23', img='', theme='fis', title='Forum Innovation Santé',
                 sub='21 au 23 janvier 2027 · campus Carreire')],
    macroOn='sdi',
    cats=['Atelier', 'Conférence', 'Table ronde', 'Visite', 'Salon', 'Afterwork', 'Webinaire'],
    aud=dict(label='Pour qui ?', col='Public', values=['Pédagogie', 'Recherche', 'Étudiants', 'Entreprises', 'Personnels']),
    orgs=ORGS_PUI, etabs=ETABS,
    resp=dict(col='Réponse', table='Participations', choices=['Présent·e', 'Peut-être', 'Absent·e']),
    events=pui_events, part=parts_for(pui_events, ETABS), mine={'e6': 'Présent·e', 'e20': 'Peut-être', 'e17': 'Présent·e'},
    people=PEOPLE_PUI, res=RES_PUI, abs=ABS_PUI, hol=HOL, inst=INST_PUI, instResp=['Présent·e', 'Représenté·e', 'Excusé·e'],
    slots=pui_slots, missions=MISSIONS_PUI, vols=VOLS, asg=assign_for(pui_slots, VOLS, 3), slotDays=['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'],
    src=dict(ev=True, abs=False, ses=False, task=None, slots=False),
    srcNames=dict(ev='Événements', abs='Absences de l’équipe', ses='Séances des instances', task='Échéances (Tuesday)', slots='Créneaux bénévoles'),
    tables=dict(ev='Evenements', abs='Absences', ses='Seances', task='', slots='Creneaux'),
    ext=dict(planning=False, pp=True, form=True, bi=True, auto=False),
    attrs=[dict(n='Format', ty='choix', tpl='tag', col='Format'), dict(n='Inscription', ty='choix', tpl='tag', col='Inscription'),
           dict(n='Places', ty='nombre', tpl='ind', col='Places'), dict(n='Thématiques', ty='choix multiple', tpl='tag', col='Thematiques')],
    role='part', jj=False,
    scen=['respond', 'prog', 'propose', 'publish', 'export', 'attr', 'drag'],
)

# ---------------------------------------------------------------- Équipe (congés et présences)
PEOPLE_EQ = [
    {'n': 'Personne A', 'g': 'Pôle développement', 'solde': 21}, {'n': 'Personne B', 'g': 'Pôle développement', 'solde': 12},
    {'n': 'Personne C', 'g': 'Pôle développement', 'solde': 7}, {'n': 'Personne D', 'g': 'Pôle développement', 'solde': 17},
    {'n': 'Personne E', 'g': 'Pôle support', 'solde': 25}, {'n': 'Personne F', 'g': 'Pôle support', 'solde': 3},
    {'n': 'Personne G', 'g': 'Pôle support', 'solde': 14}, {'n': 'Personne H', 'g': 'Pôle support', 'solde': 19},
    {'n': 'Personne I', 'g': 'Encadrement', 'solde': 10}, {'n': 'Personne J', 'g': 'Encadrement', 'solde': 16},
]
RES_EQ = [{'n': 'Salle Turing', 'g': 'Ressources'}, {'n': 'Salle Lovelace', 'g': 'Ressources'}, {'n': 'Véhicule de service', 'g': 'Ressources'}]
ABS_EQ = [
    A('a1', 'Personne A', '2026-11-23', '2026-11-27', 'CA'), A('a2', 'Personne B', '2026-11-24', '2026-11-24', 'Télétravail'),
    A('a3', 'Personne B', '2026-11-26', '2026-11-26', 'Télétravail'), A('a4', 'Personne C', '2026-11-25', '2026-11-25', 'RTT', half='après-midi'),
    A('a5', 'Personne D', '2026-11-30', '2026-12-04', 'CA', 'demandée'), A('a6', 'Personne E', '2026-11-24', '2026-11-25', 'Formation', motif='Formation Grist avancé'),
    A('a7', 'Personne F', '2026-11-23', '2026-11-24', 'Maladie', motif='Arrêt'), A('a8', 'Personne G', '2026-11-27', '2026-11-27', 'RTT', 'demandée'),
    A('a9', 'Personne H', '2026-12-01', '2026-12-02', 'CA', 'validée N+1'), A('a10', 'Personne I', '2026-11-26', '2026-11-27', 'CA'),
    A('a11', 'Personne J', '2026-12-03', '2026-12-03', 'Télétravail'), A('a12', 'Personne C', '2026-12-04', '2026-12-04', 'CA', 'refusée'),
    A('a13', 'Personne E', '2026-12-21', '2027-01-01', 'CA', 'demandée'), A('a14', 'Personne A', '2026-12-28', '2026-12-31', 'CA'),
    A('a15', 'Personne G', '2026-12-07', '2026-12-08', 'Télétravail'), A('a16', 'Personne B', '2026-12-09', '2026-12-11', 'Formation', motif='Sécurité des SI'),
    A('r1', 'Salle Turing', '2026-11-24', '2026-11-24', 'Réservation', motif='Comité technique, 14 h - 16 h'),
    A('r2', 'Salle Turing', '2026-11-24', '2026-11-24', 'Réservation', motif='Entretien annuel, 15 h'),
    A('r3', 'Véhicule de service', '2026-11-26', '2026-11-27', 'Réservation', motif='Déplacement en agence'),
    A('r4', 'Salle Lovelace', '2026-12-04', '2026-12-04', 'Réservation', motif='Séminaire de service'),
]
eq_events = []
for i, d in enumerate(['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']):
    eq_events.append(ev(id='m%d' % i, d=d, h1='09:30', h2='10:15', t='Réunion d’équipe', cat='Réunion', lieu='Salle Turing et visio', org='SN', pub='Tout le service',
                        cib=['Pôle développement', 'Pôle support', 'Encadrement'], desc='Tour de table, priorités de la semaine, points bloquants.', places=0, at={'Format': 'Hybride'}))
eq_events += [
    ev(id='x1', d='2026-11-25', h1='14:00', h2='16:00', t='Comité technique', cat='Réunion', lieu='Salle Turing', org='SN', pub='Encadrement, référents', cib=['Encadrement'], desc='Arbitrages de la feuille de route et des demandes d’évolution.', at={'Format': 'Présentiel'}),
    ev(id='x2', d='2026-11-24', d2='2026-11-25', h1='09:00', h2='17:00', t='Formation Grist avancé', cat='Formation', lieu='Centre de formation', org='SN', pub='Pôle support', cib=['Pôle support'], desc='Formules, règles d’accès, widgets personnalisés.', places=12, at={'Format': 'Présentiel'}),
    ev(id='x3', d='2026-12-04', h1='09:00', h2='17:00', t='Séminaire de service', cat='Convivialité', lieu='Salle Lovelace', org='SN', pub='Tout le service', cib=['Pôle développement', 'Pôle support', 'Encadrement'], desc='Bilan de l’année, ateliers en petits groupes, déjeuner ensemble.', places=30, at={'Format': 'Présentiel'}),
    ev(id='x4', d='2026-12-17', h1='12:00', h2='14:00', t='Repas de fin d’année', cat='Convivialité', lieu='Restaurant d’entreprise', org='SN', pub='Tout le service', cib=['Pôle développement', 'Pôle support', 'Encadrement'], desc='On fête la fin de l’année ensemble.', places=30, at={'Format': 'Présentiel'}),
    ev(id='x5', d='2026-11-27', h1='11:00', h2='12:00', t='Démo de la nouvelle version', cat='Réunion', lieu='Visio', org='SN', pub='Tout le service', cib=['Pôle développement', 'Pôle support'], desc='Présentation des nouveautés et questions.', at={'Format': 'En ligne'}),
    ev(id='t1', d='2026-11-26', t='Livraison de la version 3.2', cat='Échéance', org='SN', src='task', desc='Tâche suivie dans Tuesday (projet Refonte).', at={}),
    ev(id='t2', d='2026-11-30', t='Rapport d’activité trimestriel', cat='Échéance', org='SN', src='task', desc='Tâche suivie dans Tuesday.', at={}),
    ev(id='t3', d='2026-12-11', t='Migration des postes', cat='Échéance', org='SN', src='task', desc='Tâche suivie dans Tuesday.', at={}),
]
DS_EQ = dict(
    id='equipe', name='Congés et présences du service', pitch='Une ligne par personne, les demandes et leur validation, les salles, les réunions.',
    today='2026-11-24', now='10:20', view='equipe', focus='2026-11-23', me='', meLabel='Vous · Pôle support',
    ident=dict(title='Service numérique', sub='Présences, congés et réunions', initials='SN', img='', theme='charte'),
    macros=[], macroOn='',
    cats=['Réunion', 'Formation', 'Convivialité', 'Échéance'],
    aud=dict(label='Pôle', col='Pole', values=['Pôle développement', 'Pôle support', 'Encadrement']),
    orgs={'SN': ['Service numérique', '#465166']}, etabs=[],
    resp=dict(col='Présence', table='Presences', choices=['Sur site', 'En visio', 'Absent·e']),
    events=eq_events, part={e['id']: {'SN': [R.randint(4, 9), R.randint(0, 3)]} for e in eq_events if e['src'] == 'ev'}, mine={'m3': 'Sur site'},
    people=PEOPLE_EQ, res=RES_EQ, abs=ABS_EQ, hol=HOL, inst=[], instResp=[],
    slots=[], missions=[], vols=[], asg={}, slotDays=[],
    src=dict(ev=True, abs=True, ses=None, task=True, slots=None),
    srcNames=dict(ev='Réunions et formations', abs='Absences et réservations', ses='Séances des instances', task='Échéances (Tuesday)', slots='Créneaux bénévoles'),
    tables=dict(ev='Reunions', abs='Absences', ses='', task='Taches', slots=''),
    ext=dict(planning=False, pp=True, form=True, bi=False, auto=False),
    attrs=[dict(n='Format', ty='choix', tpl='tag', col='Format')],
    role='gest', jj=False, threshold=6,
    scen=['validate', 'askabs', 'respond', 'drag', 'attr'],
)

# ---------------------------------------------------------------- Instances
INST_SPI = [
    dict(id='i1', name='Comité de pilotage', sub='Mensuel · 11 membres', quorum=6, ses=[
        S('2026-%02d-%02d' % (m, d), '14:00', '16:00', 'Salle du conseil' if m % 2 else 'Visioconférence',
          ['Avancement des lots', 'Risques et arbitrages', 'Questions diverses'] if m != 12 else ['Bilan annuel', 'Budget 2027', 'Calendrier 2027'],
          ['Relevé de décisions.pdf', 'Tableau de bord.xlsx'] if m < 11 else ['Ordre du jour.pdf'],
          'Décisions consignées' if m < 11 else '', 'Tenue' if m < 11 else 'Prévue') for m, d in [(1, 15), (2, 12), (3, 12), (4, 9), (5, 21), (6, 18), (7, 9), (9, 17), (10, 15), (11, 26), (12, 17)]]),
    dict(id='i2', name='Comité stratégique', sub='Trimestriel · 8 membres', quorum=5, ses=[
        S('2026-03-26', '10:00', '12:00', 'Préfecture, salle Montesquieu', ['Orientations 2026'], ['Note d’orientation.pdf'], 'Orientations adoptées', 'Tenue'),
        S('2026-06-25', '10:00', '12:00', 'Préfecture', ['Bilan semestriel'], ['Bilan S1.pdf'], 'Bilan approuvé', 'Tenue'),
        S('2026-10-01', '10:00', '12:00', 'Préfecture', ['Revue des projets', 'Nouveaux entrants'], ['Revue.pdf'], 'Deux projets ajoutés', 'Tenue'),
        S('2026-12-15', '10:00', '12:00', 'Préfecture', ['Bilan annuel', 'Feuille de route 2027'], ['Projet de feuille de route.pdf'])]),
    dict(id='i3', name='Comité d’engagement', sub='À la demande · 6 membres', quorum=4, ses=[
        S('2026-02-03', '09:00', '10:30', 'Visioconférence', ['Dossier de financement A'], ['Dossier A.pdf'], 'Avis favorable', 'Tenue'),
        S('2026-05-05', '09:00', '10:30', 'Visioconférence', ['Dossiers B et C'], ['Dossiers.pdf'], 'Un avis favorable, un ajourné', 'Tenue'),
        S('2026-11-24', '16:00', '17:30', 'Visioconférence', ['Dossier D', 'Retour sur le dossier C'], ['Dossier D.pdf']),
        S('2027-01-19', '09:00', '10:30', 'Visioconférence', ['Dossiers de janvier'], [])]),
    dict(id='i4', name='Conseil scientifique', sub='Semestriel · 10 membres', quorum=6, ses=[
        S('2026-04-16', '14:00', '17:00', 'Campus, salle des thèses', ['Avis sur les livrables'], ['Livrables.zip'], 'Avis rendu', 'Tenue'),
        S('2026-11-27', '14:00', '17:00', 'Campus, salle des thèses', ['Évaluation à mi-parcours', 'Publications'], ['Rapport mi-parcours.pdf'])]),
    dict(id='i5', name='Groupe de travail usages', sub='Bimensuel · ouvert', quorum=0, ses=[
        S('2026-%02d-%02d' % (m, d), '11:00', '12:00', 'Visio', ['Retours terrain', 'Priorités'], [], '', 'Tenue' if (m, d) < (11, 24) else 'Prévue')
        for m, d in [(9, 8), (9, 22), (10, 6), (10, 20), (11, 3), (11, 17), (12, 1), (12, 15)]]),
]
spi_events = []
k = 0
CAT_I = {'i1': 'COPIL', 'i2': 'Stratégique', 'i3': 'Engagement', 'i4': 'Scientifique', 'i5': 'Groupe de travail'}
for ins in INST_SPI:
    for s in ins['ses']:
        k += 1
        spi_events.append(ev(id='s%d' % k, d=s['d'], h1=s['h1'], h2=s['h2'], t=ins['name'], st=' · '.join(s['odj'][:2]), cat=CAT_I[ins['id']], lieu=s['lieu'], org='SPI',
                             pub=ins['sub'], cib=[], desc='Ordre du jour : ' + ' ; '.join(s['odj']) + '.', places=0, src='ses', at={'Instance': ins['name'], 'Statut de séance': s['st']}, inst=ins['id']))
DS_INST = dict(
    id='instances', name='Instances d’un projet innovation', pitch='Comités et conseils : les séances par instance, l’ordre du jour, les documents.',
    today='2026-11-24', now='10:20', view='liste', focus='2026-11-23', me='', meLabel='Vous · secrétariat',
    ident=dict(title='Suivi projet innovation', sub='Instances et séances 2026', initials='SPI', img='', theme='charte'),
    macros=[], macroOn='',
    cats=['COPIL', 'Stratégique', 'Engagement', 'Scientifique', 'Groupe de travail'],
    aud=None, orgs={'SPI': ['Suivi projet innovation', '#465166']}, etabs=[],
    resp=dict(col='Présence', table='Convocations', choices=['Présent·e', 'Représenté·e', 'Excusé·e']),
    events=spi_events, part={e['id']: {'SPI': [R.randint(3, 9), R.randint(0, 2)]} for e in spi_events}, mine={},
    people=[], res=[], abs=[], hol=HOL, inst=INST_SPI, instResp=['Présent·e', 'Représenté·e', 'Excusé·e'],
    slots=[], missions=[], vols=[], asg={}, slotDays=[],
    src=dict(ev=None, abs=None, ses=True, task=None, slots=None),
    srcNames=dict(ev='Événements', abs='Absences', ses='Séances des instances', task='Échéances (Tuesday)', slots='Créneaux bénévoles'),
    tables=dict(ev='', abs='', ses='Seances', task='', slots=''),
    ext=dict(planning=False, pp=True, form=False, bi=True, auto=False),
    attrs=[dict(n='Instance', ty='référence', tpl='tag', col='Instance'), dict(n='Statut de séance', ty='choix', tpl='tag', col='Statut')],
    role='gest', jj=False, group='inst',
    scen=['twocol', 'session', 'respond', 'addses', 'attr'],
)

# ---------------------------------------------------------------- Festival (Planning+)
FD = ['2027-06-11', '2027-06-12', '2027-06-13']
fest_events = []
PROG = [
    ('2027-06-11', '18:00', '19:00', 'Ouverture : fanfare des Ondes', 'Concert', 'Grande scène', ['Familles', 'Tout public']),
    ('2027-06-11', '19:30', '21:00', 'Le ciel à l’oreille', 'Conférence', 'Chapiteau', ['Tout public']),
    ('2027-06-11', '21:30', '23:00', 'Orchestre de chambre électro', 'Concert', 'Grande scène', ['Tout public']),
    ('2027-06-12', '10:00', '12:00', 'Atelier petits chimistes', 'Atelier', 'Village des sciences', ['Familles', 'Enfants']),
    ('2027-06-12', '10:30', '11:30', 'Balade sonore au jardin', 'Balade', 'Jardin botanique', ['Familles', 'Tout public']),
    ('2027-06-12', '14:00', '15:00', 'Les ondes gravitationnelles expliquées', 'Conférence', 'Chapiteau', ['Tout public']),
    ('2027-06-12', '14:00', '17:00', 'Fabrique ta radio', 'Atelier', 'Village des sciences', ['Enfants', 'Ados']),
    ('2027-06-12', '15:30', '16:30', 'Spectacle : la physique en cirque', 'Spectacle', 'Chapiteau', ['Familles', 'Enfants']),
    ('2027-06-12', '17:00', '18:00', 'Table ronde : sciences et musique', 'Conférence', 'Chapiteau', ['Tout public']),
    ('2027-06-12', '20:30', '22:00', 'Concert : chœurs et synthétiseurs', 'Concert', 'Grande scène', ['Tout public']),
    ('2027-06-12', '22:30', '23:30', 'Projection sous les étoiles', 'Spectacle', 'Pelouse', ['Tout public']),
    ('2027-06-13', '10:00', '11:00', 'Yoga sonore', 'Balade', 'Pelouse', ['Tout public']),
    ('2027-06-13', '10:30', '12:30', 'Atelier robots dessinateurs', 'Atelier', 'Village des sciences', ['Enfants', 'Ados']),
    ('2027-06-13', '14:00', '15:00', 'Les sons de l’océan', 'Conférence', 'Chapiteau', ['Familles', 'Tout public']),
    ('2027-06-13', '15:30', '16:30', 'Spectacle de marionnettes', 'Spectacle', 'Chapiteau', ['Enfants']),
    ('2027-06-13', '17:00', '18:30', 'Clôture : bal participatif', 'Concert', 'Grande scène', ['Familles', 'Tout public']),
]
for i, (d, a, b, t, c, l, cib) in enumerate(PROG):
    fest_events.append(ev(id='f%d' % i, d=d, h1=a, h2=b, t=t, cat=c, lieu=l, ville='Parc des sciences', org='OS', pub=', '.join(cib), cib=cib, th=[], mac='os',
                          desc='Au programme du festival. Entrée libre dans la limite des places.', places=R.choice([80, 120, 200, 400]), at={'Accessible PMR': 'Oui', 'Bénévoles requis': str(R.randint(1, 4))}))
MISSIONS_F = ['Accueil', 'Billetterie', 'Bar', 'Loges artistes', 'Sécurité', 'Montage']
VOLS_F = ['Bénévole ' + str(i) for i in range(1, 17)]
fest_slots = slot_plan(FD, MISSIONS_F, 23, (2, 4))
DS_FEST = dict(
    id='festival', name='Festival et bénévoles', pitch='Programme du festival et créneaux des bénévoles avec l’extension Planning+.',
    today='2027-06-12', now='14:40', view='creneaux', focus='2027-06-07', me='', meLabel='Vous · coordination',
    ident=dict(title='Festival Ondes et Sciences', sub='11 au 13 juin 2027 · Parc des sciences', initials='O&S', img='', theme='fest'),
    macros=[dict(id='os', name='Festival Ondes et Sciences', short='O&S', d='2027-06-11', d2='2027-06-13', img='', theme='fest', title='Le programme', sub='11, 12 et 13 juin 2027')],
    macroOn='os',
    cats=['Concert', 'Conférence', 'Atelier', 'Spectacle', 'Balade'],
    aud=dict(label='Pour qui ?', col='Public', values=['Tout public', 'Familles', 'Enfants', 'Ados']),
    orgs={'OS': ['Ondes et Sciences', '#d9542b']}, etabs=[],
    resp=dict(col='Réponse', table='Participations', choices=['J’y vais', 'Peut-être']),
    events=fest_events, part={e['id']: {'OS': [R.randint(20, 160), R.randint(5, 40)]} for e in fest_events}, mine={'f5': 'J’y vais'},
    people=[], res=[], abs=[], hol=HOL, inst=[], instResp=[],
    slots=fest_slots, missions=MISSIONS_F, vols=VOLS_F, asg=assign_for(fest_slots, VOLS_F, 5), slotDays=FD,
    src=dict(ev=True, abs=None, ses=None, task=None, slots=True),
    srcNames=dict(ev='Programme', abs='Absences', ses='Séances', task='Échéances (Tuesday)', slots='Créneaux bénévoles'),
    tables=dict(ev='Programme', abs='', ses='', task='', slots='Creneaux'),
    ext=dict(planning=True, pp=True, form=True, bi=True, auto=False),
    attrs=[dict(n='Accessible PMR', ty='oui/non', tpl='bool', col='PMR'), dict(n='Bénévoles requis', ty='nombre', tpl='ind', col='Benevoles_requis')],
    role='gest', jj=True,
    scen=['assign', 'jj', 'sheet', 'respond', 'export'],
)

# ---------------------------------------------------------------- Mon agenda (agenda classique, partagé)
CALS_AG = [
    dict(id='moi', name='Mon agenda', sub='Vos rendez-vous', grp='mine', c=['#e8f0fe', '#2558c4', '#2f6fed'], lvl='edit', own=True,
         share=[dict(k='group', n='Pôle support', sub='Groupe de GFS · 8 personnes', lvl='dispo'), dict(k='person', n='Personne B', sub='Annuaire de GFS', lvl='details')]),
    dict(id='taches', name='Mes tâches', sub='Échéances à cocher', grp='mine', c=['#eef1f6', '#3d4a5c', '#5f6b7e'], lvl='edit', own=True, share=[]),
    dict(id='eq', name='Équipe · Pôle support', sub='Groupe de GFS · 8 personnes', grp='team', c=['#dcf1e2', '#1e6b34', '#2f9a5f'], lvl='edit', own=False,
         share=[dict(k='group', n='Pôle support', sub='Groupe de GFS · 8 personnes', lvl='edit')]),
    dict(id='proj', name='Projet Refonte', sub='Espace de GFS · 5 personnes', grp='team', c=['#ece6fb', '#4b2a86', '#7553cf'], lvl='edit', own=False,
         share=[dict(k='space', n='Projet Refonte', sub='Espace de GFS · 5 personnes', lvl='edit')]),
    dict(id='pb', on=False, name='Personne B', sub='Partage tous ses détails', grp='others', c=['#fdf0d8', '#7a4b07', '#d08a1e'], lvl='details', own=False, share=[]),
    dict(id='pd', on=False, name='Personne D', sub='Disponibilités seulement', grp='others', c=['#dcf2ef', '#0f5a50', '#14857a'], lvl='dispo', own=False, share=[]),
    dict(id='fer', name='Jours fériés', sub='Table reliée, lecture seule', grp='others', c=['#f1f3f7', '#4a5568', '#8a94a6'], lvl='lecture', own=False, share=[]),
]
GFS_DIR = [
    dict(k='group', n='Pôle support', sub='Groupe de GFS · 8 personnes'), dict(k='group', n='Pôle développement', sub='Groupe de GFS · 6 personnes'),
    dict(k='group', n='Encadrement', sub='Groupe de GFS · 3 personnes'), dict(k='space', n='Projet Refonte', sub='Espace de GFS · 5 personnes'),
    dict(k='space', n='Comité de direction', sub='Espace de GFS · 7 personnes'),
]
ORGS_AG = {'MOI': ['Vous', '#2f6fed'], 'EQ': ['Pôle support', '#2f9a5f'], 'PRJ': ['Projet Refonte', '#7553cf'], 'PB': ['Personne B', '#d08a1e'], 'PD': ['Personne D', '#14857a']}

def G(id, d, h1, h2, t, cal, cat, lieu='', desc='', inv=False, rec='', d2='', org=None, busy=False, priv=False):
    o = {'moi': 'MOI', 'taches': 'MOI', 'eq': 'EQ', 'proj': 'PRJ', 'pb': 'PB', 'pd': 'PD', 'fer': 'MOI'}[cal]
    return ev(id=id, d=d, d2=d2, h1=h1, h2=h2, t=t, cat=cat, lieu=lieu, desc=desc, org=org or o, cal=cal, inv=inv, rec=rec, busy=busy, priv=priv,
              src='task' if cal == 'taches' else 'ev', at={})

ag_events = []
mondays = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']
for i, m in enumerate(mondays):
    ag_events.append(G('ph%d' % i, m, '09:00', '09:30', 'Point hebdo', 'eq', 'Réunion', 'Salle Turing et visio', 'Tour de table et priorités de la semaine.', inv=True, rec='Chaque lundi'))
    ag_events.append(G('cp%d' % i, add_days(m, 3), '12:15', '13:15', 'Course à pied', 'moi', 'Personnel', 'Parc de la Cité', 'Pause sportive du jeudi.', rec='Chaque jeudi'))
    ag_events.append(G('su%d' % i, add_days(m, 4), '09:30', '09:45', 'Stand-up Refonte', 'proj', 'Réunion', 'Visio', 'Quinze minutes, debout, caméra allumée.', inv=True, rec='Chaque vendredi'))
ag_events += [
    G('a1', '2026-11-23', '10:00', '11:30', 'Atelier de cadrage', 'proj', 'Atelier', 'Salle Lovelace', 'Périmètre du lot 2 et premiers parcours.', inv=True),
    G('a2', '2026-11-23', '12:30', '13:30', 'Déjeuner avec un partenaire', 'moi', 'Rendez-vous', 'Café du Port', 'Présenter la feuille de route 2027.'),
    G('a3', '2026-11-23', '14:00', '15:00', 'Entretien de recrutement', 'moi', 'Rendez-vous', 'Salle Turing', 'Poste de développeur·se, deuxième entretien.'),
    G('a4', '2026-11-23', '16:00', '17:00', 'Revue de code', 'eq', 'Réunion', 'Visio', 'Relecture des demandes de fusion de la semaine.', inv=True),
    G('a5', '2026-11-24', '08:45', '09:15', 'Appel fournisseur', 'moi', 'Rendez-vous', 'Téléphone', 'Renouvellement des licences.'),
    G('a6', '2026-11-24', '11:00', '12:00', 'Rendez-vous médical', 'moi', 'Personnel', '', 'Privé.', priv=True),
    G('a7', '2026-11-24', '14:00', '16:00', 'Comité technique', 'proj', 'Réunion', 'Salle Turing', 'Arbitrages de la feuille de route et des demandes d’évolution.', inv=True),
    G('a8', '2026-11-24', '16:30', '17:30', 'Préparer la démo', 'moi', 'Travail', 'Bureau', 'Temps réservé, sans réunion.'),
    G('a9', '2026-11-25', '', '', 'Télétravail', 'moi', 'Personnel', 'Domicile', ''),
    G('a10', '2026-11-25', '10:00', '10:45', 'Point individuel avec la responsable', 'moi', 'Rendez-vous', 'Visio', 'Objectifs du trimestre.'),
    G('a11', '2026-11-25', '13:30', '15:00', 'Démo du prototype', 'proj', 'Atelier', 'Visio', 'Première démo aux utilisateurs pilotes.', inv=True),
    G('a12', '2026-11-25', '15:30', '16:00', 'Café visio d’équipe', 'eq', 'Convivialité', 'Visio', 'Un moment sans ordre du jour.', inv=True),
    G('a13', '2026-11-26', '09:00', '12:00', 'Formation Grist avancé', 'eq', 'Formation', 'Centre de formation', 'Formules, règles d’accès, widgets personnalisés.', inv=True),
    G('a14', '2026-11-26', '14:00', '14:30', 'Visio client', 'moi', 'Rendez-vous', 'Visio', 'Suivi du déploiement.'),
    G('a15', '2026-11-26', '15:00', '16:30', 'Atelier accessibilité', 'proj', 'Atelier', 'Salle Lovelace', 'Contrastes, clavier, lecteurs d’écran.', inv=True),
    G('a16', '2026-11-27', '11:00', '12:00', 'Démo de la nouvelle version', 'eq', 'Réunion', 'Visio', 'Présentation des nouveautés et questions.', inv=True),
    G('a17', '2026-11-27', '14:00', '15:00', 'Rétrospective', 'proj', 'Atelier', 'Salle Lovelace', 'Ce qui a marché, ce qu’on change.', inv=True),
    G('a18', '2026-11-27', '17:30', '19:30', 'Afterwork du service', 'eq', 'Convivialité', 'Le Comptoir', 'Ouvert à tout le service.', inv=True),
    G('a19', '2026-11-28', '10:00', '12:00', 'Brocante du quartier', 'moi', 'Personnel', 'Place du marché', ''),
    G('a20', '2026-11-30', '10:00', '11:00', 'Atelier de priorisation', 'proj', 'Atelier', 'Salle Lovelace', 'Classer le backlog du lot 2.', inv=True),
    G('a21', '2026-12-01', '14:00', '15:00', 'Entretien annuel', 'moi', 'Rendez-vous', 'Bureau de la responsable', 'Bilan de l’année et souhaits.'),
    G('a22', '2026-12-02', '09:00', '17:00', 'Séminaire de service', 'eq', 'Convivialité', 'Salle Lovelace', 'Bilan de l’année, ateliers, déjeuner ensemble.', inv=True),
    G('a23', '2026-12-03', '17:30', '18:00', 'Dentiste', 'moi', 'Personnel', '', 'Privé.', priv=True),
    G('a24', '2026-12-04', '10:00', '12:00', 'Comité de pilotage', 'proj', 'Réunion', 'Préfecture', 'Avancement et budget.', inv=True),
    G('a25', '2026-12-08', '14:00', '16:00', 'Atelier parcours usagers', 'proj', 'Atelier', 'Salle Lovelace', '', inv=True),
    G('a26', '2026-12-17', '12:00', '14:00', 'Repas de fin d’année', 'eq', 'Convivialité', 'Restaurant d’entreprise', 'On fête la fin de l’année ensemble.', inv=True),
    G('a27', '2026-12-21', '', '', 'Congés', 'moi', 'Personnel', '', '', d2='2027-01-01'),
    G('a28', '2026-11-16', '10:00', '12:00', 'Lancement du projet Refonte', 'proj', 'Atelier', 'Amphi', '', inv=True),
    G('a29', '2026-11-18', '09:00', '12:00', 'Formation RGPD', 'eq', 'Formation', 'Visio', '', inv=True),
    G('a30', '2026-11-19', '18:00', '20:00', 'Rencontre Grist à Bordeaux', 'moi', 'Rendez-vous', 'Tiers-lieu', ''),
    # collègues
    G('b1', '2026-11-23', '14:00', '15:30', 'Atelier design', 'pb', 'Atelier', 'Salle Lovelace'),
    G('b2', '2026-11-24', '10:00', '11:00', 'Rendez-vous client', 'pb', 'Rendez-vous', 'Visio'),
    G('b3', '2026-11-25', '09:00', '12:00', 'Formation sécurité', 'pb', 'Formation', 'Centre de formation'),
    G('b4', '2026-11-26', '14:00', '17:00', 'Atelier utilisateurs', 'pb', 'Atelier', 'Salle Turing'),
    G('b5', '2026-11-27', '10:00', '11:00', 'Point budget', 'pb', 'Réunion', 'Bureau'),
    G('d1', '2026-11-23', '09:00', '12:00', 'Occupé', 'pd', 'Occupé', busy=True),
    G('d2', '2026-11-24', '14:00', '16:00', 'Occupé', 'pd', 'Occupé', busy=True),
    G('d3', '2026-11-25', '10:00', '11:00', 'Occupé', 'pd', 'Occupé', busy=True),
    G('d4', '2026-11-26', '09:00', '10:00', 'Occupé', 'pd', 'Occupé', busy=True),
    G('d5', '2026-11-26', '16:00', '17:00', 'Occupé', 'pd', 'Occupé', busy=True),
    G('d6', '2026-11-27', '13:00', '15:00', 'Occupé', 'pd', 'Occupé', busy=True),
    # jours fériés (table reliée)
    G('f1', '2026-11-11', '', '', 'Armistice', 'fer', 'Férié'), G('f2', '2026-12-25', '', '', 'Noël', 'fer', 'Férié'), G('f3', '2027-01-01', '', '', 'Jour de l’an', 'fer', 'Férié'),
    # tâches
    G('k1', '2026-11-23', '', '', 'Répondre au sondage de la DSI', 'taches', 'Tâche'),
    G('k2', '2026-11-24', '', '', 'Envoyer le compte rendu du comité', 'taches', 'Tâche'),
    G('k3', '2026-11-24', '', '', 'Relire la note de cadrage', 'taches', 'Tâche'),
    G('k4', '2026-11-25', '', '', 'Commander les badges', 'taches', 'Tâche'),
    G('k5', '2026-11-26', '', '', 'Mettre à jour la feuille de route', 'taches', 'Tâche'),
    G('k6', '2026-11-27', '', '', 'Remplir la note de frais', 'taches', 'Tâche'),
    G('k7', '2026-11-30', '', '', 'Préparer l’entretien annuel', 'taches', 'Tâche'),
    G('k8', '2026-12-02', '', '', 'Réserver la salle du séminaire', 'taches', 'Tâche'),
]
inv_ids = [e['id'] for e in ag_events if e.get('inv')]
DS_AG = dict(
    id='agenda', name='Mon agenda et ceux de l’équipe', pitch='Un agenda classique : vos rendez-vous, vos tâches, les agendas d’équipe et ceux que vos collègues partagent.',
    today='2026-11-24', now='10:20', view='semaine', wkMode='heures', focus='2026-11-23', me='MOI', meLabel='Vous · Pôle support',
    ident=dict(title='Mon agenda', sub='Rendez-vous, tâches et agendas partagés', initials='MA', img='', theme='charte'),
    macros=[], macroOn='',
    cats=['Rendez-vous', 'Réunion', 'Atelier', 'Formation', 'Convivialité', 'Personnel', 'Travail'],
    aud=None, orgs=ORGS_AG, etabs=[],
    resp=dict(col='Réponse', table='Invitations', choices=['Oui', 'Peut-être', 'Non']),
    events=ag_events, part={i: ({'EQ': [R.randint(3, 7), R.randint(0, 2)]} if i.startswith(('ph', 'a4', 'a12', 'a13', 'a16', 'a18', 'a22', 'a26', 'a29')) else {'PRJ': [R.randint(2, 5), R.randint(0, 1)]}) for i in inv_ids},
    mine={'a1': 'Oui', 'a7': 'Oui', 'ph3': 'Oui', 'a13': 'Oui', 'a11': 'Peut-être'},
    people=[], res=[], abs=[], hol=HOL, inst=[], instResp=[],
    slots=[], missions=[], vols=[], asg={}, slotDays=[],
    src=dict(ev=True, abs=None, ses=None, task=True, slots=None),
    srcNames=dict(ev='Événements', abs='Absences', ses='Séances', task='Mes tâches', slots='Créneaux bénévoles'),
    tables=dict(ev='Evenements', abs='', ses='', task='Taches', slots=''),
    ext=dict(planning=False, pp=True, form=True, bi=False, auto=False),
    attrs=[dict(n='Lien de visio', ty='texte (lien)', tpl='link', col='Lien_visio'), dict(n='Rappel', ty='choix', tpl='tag', col='Rappel')],
    role='contrib', jj=False, moder=False,
    cals=CALS_AG, gfsDir=GFS_DIR, tdone={'k1': True, 'k3': True},
    scen=['quick', 'mode', 'task', 'share', 'fiche', 'drag2'],
)
for D in (DS_PUI, DS_EQ, DS_INST, DS_FEST):
    D.setdefault('cals', []); D.setdefault('gfsDir', GFS_DIR); D.setdefault('tdone', {}); D.setdefault('moder', True)
DS_PUI['wkMode'] = 'cartes'
for D in (DS_EQ, DS_INST, DS_FEST):
    D['wkMode'] = 'heures'
DS_PUI['scen'] = ['respond', 'mode', 'quick', 'prog', 'propose', 'publish', 'export', 'attr']
DS_EQ['scen'] = ['validate', 'askabs', 'quick', 'respond', 'drag2', 'attr']
DS_INST['scen'] = ['twocol', 'session', 'respond', 'addses', 'fiche']
DS_FEST['scen'] = ['assign', 'jj', 'sheet', 'quick', 'export']

DATA = dict(ds=[DS_AG, DS_PUI, DS_EQ, DS_INST, DS_FEST], themes=THEMES)
js = 'var DATA = ' + json.dumps(DATA, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(HERE, 'data.js'), 'w', encoding='utf-8').write(js)
print('data.js', len(js), 'octets;', [len(d['events']) for d in DATA['ds']], 'événements;', [len(d['slots']) for d in DATA['ds']], 'créneaux')
