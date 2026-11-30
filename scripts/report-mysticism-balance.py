"""Read saved combat trials, validate coverage, and write the balance report.

Usage: python scripts/report-mysticism-balance.py [output-folder] [--partial]
No game rules are reimplemented or modified here.
Run the full and budget AUDIT_PLAN campaigns first, sharing AUDIT_SOURCE.
"""
import collections
import csv
import html
import json
import math
from pathlib import Path
import statistics
import sys

ROOT = Path(__file__).resolve().parents[1]
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = Path(args[0]).resolve() if args else ROOT / 'outputs/mysticism-balance-20261130-final'
PARTIAL = '--partial' in sys.argv
read = lambda name: json.loads((OUT / name).read_text(encoding='utf-8'))
specs = read('cases.json')
trials = [json.loads(line) for line in (OUT / 'trials.jsonl').read_text(encoding='utf-8').splitlines() if line]
excluded_long_groups = []
if (OUT / 'coverage-exceptions.json').exists():
    # Keep successful long-window pilots in their original JSONL, but never pool
    # them with shorter group windows. Preserve the failed attempt as evidence.
    group_ids = {s['id'] for s in specs if s['mode'] == 'group'}
    excluded_long_groups = [t for t in trials if t['caseId'] in group_ids]
    specs = [s for s in specs if s['mode'] != 'group']
    trials = [t for t in trials if t['caseId'] not in group_ids]
    groups_folder = (OUT / read('coverage-exceptions.json')['groups']['replacement']).resolve()
    if (groups_folder / 'trials.jsonl').exists():
        groups_read = lambda name: json.loads((groups_folder / name).read_text(encoding='utf-8'))
        assert groups_read('source-hashes.json') == read('source-hashes.json'), 'Group engine sources differ'
        group_names = {}
        for s in groups_read('cases.json'):
            if s['mode'] == 'group':
                group_names[s['id']] = s['id']+f"-{s['durationMs']}ms"
                specs.append({**s, 'id': group_names[s['id']], 'trace': '../'+groups_folder.name+'/'+s['id']+'-trace.json'})
        group_rows = [json.loads(line) for line in (groups_folder / 'trials.jsonl').read_text(encoding='utf-8').splitlines() if line]
        assert all(t['caseId'].startswith('group-') for t in group_rows)
        trials += [{**t, 'caseId': group_names[t['caseId']]} for t in group_rows]
        if not PARTIAL:
            assert not groups_read('run.json')['errors']
    else:
        assert PARTIAL, 'Replacement group campaign missing'
budget_folder = OUT.parent / (OUT.name.removesuffix('-final') + '-budget')
if (budget_folder / 'trials.jsonl').exists():
    budget_read = lambda name: json.loads((budget_folder / name).read_text(encoding='utf-8'))
    assert budget_read('source-hashes.json') == read('source-hashes.json'), 'Budget engine sources differ'
    specs += [{**s, 'trace': '../'+budget_folder.name+'/'+s['id']+'-trace.json'} for s in budget_read('cases.json')]
    trials += [json.loads(line) for line in (budget_folder / 'trials.jsonl').read_text(encoding='utf-8').splitlines() if line]
    if not PARTIAL:
        assert not budget_read('run.json')['errors']
else:
    assert PARTIAL, 'Equal-budget campaign missing'
assert len({(t['caseId'], t['index']) for t in trials}) == len(trials), 'Duplicate trials'
assert all(t['caseId'] in {s['id'] for s in specs} for t in trials)
# At the preserved 150/150 calibration, compare the same seeds, not averages
# from different repetition counts (legacy has fewer diagnostic samples).
trial_lookup = {(t['caseId'], t['index']): t for t in trials}
paired_legacy_checks = 0
for t in trials:
    if t['caseId'].startswith('dps-150-legacy-'):
        current = trial_lookup.get((t['caseId'].replace('-legacy-', '-mysticism-'), t['index']))
        if current:
            for key in ['damage', 'actions', 'procs', 'hitTimes', 'hitDamage']:
                assert t[key] == current[key], ('150 calibration changed', t['caseId'], key)
            paired_legacy_checks += 1
if not PARTIAL:
    run = read('run.json')
    assert not run['errors'], run
    assert len(trials) == sum(s['count'] for s in specs)


def wilson(wins, count):
    z = 1.959963984540054
    p = wins / count
    den = 1 + z*z/count
    center = (p + z*z/(2*count)) / den
    radius = z*math.sqrt(p*(1-p)/count + z*z/(4*count*count)) / den
    return [100*max(0, center-radius), 100*min(1, center+radius)]


def distribution(values):
    return dict(mean=statistics.mean(values), minimum=min(values), maximum=max(values),
                median=statistics.median(values), sd=statistics.stdev(values) if len(values) > 1 else None)


results = []
for s in specs:
    rows = sorted((t for t in trials if t['caseId'] == s['id']), key=lambda t: t['index'])
    if not rows:
        assert PARTIAL, s['id']
        continue
    if not PARTIAL:
        assert [t['index'] for t in rows] == list(range(s['count'])), s['id']
        if s['count'] % 2 == 0:
            assert collections.Counter(t['subjectSide'] for t in rows) == {'A': len(rows)//2, 'B': len(rows)//2}
    for t in rows:
        assert t['end'] in {'victory', 'draw', 'timeout'}, (s['id'], t['end'])
        assert len(t['entities']) == s['population']
        assert t['actions'] > 0, 'Subject never acts'
        assert math.isfinite(t['damage']) and t['damage'] >= 0
        assert t['hitCount'] == len(t['hitDamage']) == len(t['hitTimes'])
        if t['end'] == 'victory':
            assert all(e['dead'] and e['hpEnd'] <= 0 for e in t['entities'] if e['side'] != t['winner'])
        if s['mode'] == 'dps':
            assert t['end'] == 'timeout' and t['durationMs'] == s['durationMs']
            assert all(not e['dead'] for e in t['entities'])
            dummy = [e for e in t['entities'] if e['side'] != t['subjectSide']]
            assert sum(e['damage'] for e in dummy) == 0, 'Target dummy fought back'
    wins = sum(t['winner'] == t['subjectSide'] for t in rows)
    losses = sum(bool(t['winner']) and t['winner'] != t['subjectSide'] for t in rows)
    actions = sum(t['actions'] for t in rows)
    procs = sum(t['procs'] for t in rows)
    own = [[e for e in t['entities'] if e['side'] == t['subjectSide']] for t in rows]
    hit_damage = [d for t in rows for d in t['hitDamage']]
    result = {**s, 'completed': len(rows), 'dps': distribution([t['damage']/(t['durationMs']/1000) for t in rows]),
              'wins': wins, 'losses': losses, 'ends': dict(collections.Counter(t['end'] for t in rows)),
              'winRate': 100*wins/len(rows), 'win95': wilson(wins, len(rows)),
              'seconds': distribution([t['durationMs']/1000 for t in rows]),
              'actions': actions, 'procs': procs, 'procRate': 100*procs/actions,
              'hits': sum(t['hitCount'] for t in rows), 'formulas': rows[0]['formulas'] if s['build'] != 'legacy' else None,
              'expected': rows[0]['expected'], 'peerFormulas': rows[0]['peerFormulas'],
              'hitDamage': distribution(hit_damage) if hit_damage else None,
              'firstHitSeconds': distribution([t['hitTimes'][0]/1000 for t in rows if t['hitTimes']]) if hit_damage else None,
              'survivingSubjects': distribution([sum(not e['dead'] for e in army) for army in own]),
              'wallSeconds': sum(t['wallMs']/1000 for t in rows)}
    results.append(result)

by_id = {r['id']: r for r in results}
for r in results:
    if r['mode'] == 'dps':
        control = by_id.get(f"dps-{r['points']}-none-{r['profile']}")
        # The threshold150 case changes the supporting Agility too. It needs its
        # own control to claim a causal DPS factor; do not divide by limit1500.
        if control and r['limit'] == control['limit']:
            r['dpsFactor'] = r['dps']['mean']/control['dps']['mean']

summary = {'partial': PARTIAL, 'combats': len(trials), 'conditions': len(results),
           'planned': sum(s['count'] for s in specs), 'cases': results,
           'excludedLongGroupPilots': len(excluded_long_groups),
           'pairedLegacyCalibrationChecks': paired_legacy_checks,
           'sourceSha256': read('source-hashes.json'),
           'fixtureSha256': (OUT / 'fixture-sha256.txt').read_text(),
           'excludedPilot': '../mysticism-balance-20261130/EXCLUDED.json'}
(OUT / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
(OUT / 'included-trials.jsonl').write_text(''.join(json.dumps(t, ensure_ascii=False)+'\n' for t in trials), encoding='utf-8')
(OUT / 'included-cases.json').write_text(json.dumps(specs, ensure_ascii=False, indent=2), encoding='utf-8')
with (OUT / 'summary.csv').open('w', encoding='utf-8-sig', newline='') as file:
    writer = csv.writer(file, delimiter=';')
    writer.writerow(['case', 'n', 'DPS_moyen', 'DPS_min', 'DPS_max', 'facteur_témoin', 'victoires', 'défaites', 'timeouts', 'transes', 'préparations'])
    for r in results:
        writer.writerow([r['id'], r['completed'], r['dps']['mean'], r['dps']['minimum'], r['dps']['maximum'],
                         r.get('dpsFactor', ''), r['wins'], r['losses'], r['ends'].get('timeout', 0), r['procs'], r['actions']])

esc = lambda value: html.escape(str(value))
fmt = lambda value, digits=2: f'{value:,.{digits}f}'.replace(',', '\u202f').replace('.', ',')
names = {'none': 'Sans Umbra', 'mysticism': 'Mysticisme', 'ambidextry': 'Ambidextrie', 'criticalPower': 'Puissance critique',
         'legacy': 'Ancien Mysticisme', 'mysticism+ambidextry': 'Mysticisme + Ambidextrie', 'mysticism+criticalPower': 'Mysticisme + Puissance critique'}
profiles = {'fast': '0,1 s', 'standard': '1,5 s', 'slow': '6 s'}


def table(headers, rows):
    return '<div class="table"><table><thead><tr>' + ''.join(f'<th>{esc(h)}</th>' for h in headers) + '</tr></thead><tbody>' + ''.join(
        '<tr>' + ''.join(f'<td>{v}</td>' for v in row) + '</tr>' for row in rows) + '</tbody></table></div>'


core = table(['Points', 'Umbra', 'Combats', 'DPS moyen', 'Étendue entre combats', '× témoin'], [
    [r['points'], names[r['build']], r['completed'], fmt(r['dps']['mean']),
     f"{fmt(r['dps']['minimum'])}–{fmt(r['dps']['maximum'])}", fmt(r.get('dpsFactor', 0))]
    for r in results if r['points'] in (150, 1500) and r['mode'] == 'dps' and r['profile'] == 'standard'
    and r['build'] in ('none', 'mysticism', 'ambidextry', 'criticalPower') and not r.get('idSuffix')])
formulas = table(['Mysticisme / Intelligence', 'Limite', 'Chance', 'Durée max.', 'Accélération préparation', 'Bonus dégâts'], [
    [f"{r['expected']['mysticism']} / {r['expected']['intelligence']}", r['limit'],
     fmt(r['formulas']['proc'])+' %', fmt(r['formulas']['trance'])+' s', '+'+fmt(r['formulas']['preparation'])+' %', '+'+fmt(r['formulas']['damage'])+' %']
    for r in results if r['mode'] == 'dps' and r['build'] == 'mysticism' and r['profile'] == 'standard'])
speed = table(['Points', 'Préparation', 'DPS × témoin', 'Premier impact médian', 'Transes / préparations'], [
    [r['points'], profiles[r['profile']], fmt(r['dpsFactor']), fmt(r['firstHitSeconds']['median'])+' s', f"{r['procs']} / {r['actions']}"]
    for r in results if r['mode'] == 'dps' and r['build'] == 'mysticism' and r['points'] in (150,1500)
    and not r.get('idSuffix')])
duels = table(['Points', 'Préparation', 'HP chacun', 'Adversaire', 'Victoires Mysticisme', 'Intervalle 95 %', 'Hors durée', 'Durée moyenne'], [
    [r['points'], profiles[r['profile']], fmt(r['hp'], 0), names[r['opponent']], f"{r['wins']} / {r['completed']}",
     '–'.join(fmt(v, 1) for v in r['win95'])+' %', r['ends'].get('timeout',0), fmt(r['seconds']['mean'])+' s']
    for r in results if r['mode'] == 'duel'])
groups = table(['Entités au total', 'Points', 'Victoires Mysticisme', 'Hors durée', 'Survivants Mysticisme moyens', 'Durée moyenne'], [
    [r['population'], r['points'], f"{r['wins']} / {r['completed']}", r['ends'].get('timeout',0),
     fmt(r['survivingSubjects']['mean'], 1), fmt(r['seconds']['mean'])+' s'] for r in results if r['mode'] == 'group'])
combos = table(['Points', 'Deux Umbras', 'DPS × témoin', 'DPS × partenaire seul'], [
    [r['points'], names[r['build']], fmt(r['dpsFactor']),
     fmt(r['dps']['mean']/by_id[f"dps-{r['points']}-{r['build'].split('+')[1]}-standard"]['dps']['mean'])]
    for r in results if '+' in r['build'] and not r.get('idSuffix')])
budget = table(['Budget total Umbra', 'Répartition', 'Partenaire', 'DPS moyen', '× partenaire seul au même budget', 'Essais'], [
    [r['points'], ('1 + 1 499' if r['id'].endswith('-dip') else f"{fmt(r['umbraPoints'],0)} + {fmt(r['umbraPoints'],0)}"),
     names[r['build'].split('+')[1]], fmt(r['dps']['mean']),
     fmt(r['dps']['mean']/by_id[f"dps-{r['points']}-{r['build'].split('+')[1]}-standard"]['dps']['mean']), r['completed']]
    for r in results if '-budget-' in r['id']])
details = []
for r in results:
    details.append(f'<details><summary>{esc(r["id"])} — {r["completed"]} essais</summary><p>DPS : {fmt(r["dps"]["mean"])} ; '
                   f'étendue {fmt(r["dps"]["minimum"])}–{fmt(r["dps"]["maximum"])}. '
                   f'{r["hits"]} impacts, {r["procs"]} transes sur {r["actions"]} préparations. '
                   f'<a href="{esc(r.get("trace",r["id"]+"-trace.json"))}">Journal du premier essai</a>.</p></details>')
editorial = (OUT / 'conclusions.html').read_text(encoding='utf-8') if (OUT / 'conclusions.html').exists() else '<p>Analyse en cours.</p>'
document = f'''<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Équilibrage Mysticisme — 30 novembre 2026</title><style>
:root{{color-scheme:dark;font-family:system-ui,sans-serif;background:#111721;color:#e5eaf3}}body{{max-width:1120px;margin:auto;padding:36px 22px;line-height:1.55}}
h1,h2{{color:#bcb3ff}}h1{{font-size:32px}}h2{{margin-top:42px}}a{{color:#9ed2ff}}p,li{{max-width:1000px}}.lead{{padding:20px 24px;border-left:4px solid #a397ff;background:#1e2634}}
.table{{overflow-x:auto}}table{{width:100%;border-collapse:collapse;font-size:14px}}th,td{{padding:10px 12px;text-align:left;border-bottom:1px solid #344053}}th{{background:#232c3a;color:#c9c0ff}}td{{font-variant-numeric:tabular-nums}}tr:nth-child(even){{background:#161f2c}}
details{{border-bottom:1px solid #344053;padding:12px 0}}summary{{cursor:pointer}}.small{{font-size:13px;color:#adb9cc}}code{{color:#c9c0ff}}
</style><h1>Mysticisme : audit d’équilibrage</h1>
<p>30 novembre 2026 · Jeu 0.93.10-dev · <strong>{len(trials)} combats / {len(results)} conditions</strong>{' · PARTIEL' if PARTIAL else ''}</p>
<section class="lead">{editorial}</section>
<h2>Dégâts soutenus</h2><p>60 secondes contre une cible sans riposte, sans mort possible. Même attaque perçante jaune pure, même puissance de base 100,
mêmes attributs Force/Agilité/Intelligence. La nature jaune autorise réellement Ambidextrie et Puissance critique. La pureté et les autres règles normales du moteur restent actives.
Les facteurs sont calculés par rapport au témoin du même palier et de la même préparation. La limite est 150 à 150 points, et 1 500 à 1 500 points.</p>{core}
<p>Ce sont des comparaisons de mécanismes à points égaux, pas de coût de progression égal : Mysticisme est utilitaire 3, Ambidextrie attaque 3 et Puissance critique attaque 2.
Leurs bonus peuvent se cumuler. Ce tableau seul ne désigne donc pas une Umbra « gagnante » dans toutes les constructions.</p>
<h2>Préparation et premier coup</h2>{speed}
<h2>Duels</h2><p>Mêmes attributs, attaque et HP dans les deux camps. Les côtés A/B alternent entre répétitions. Les intervalles de Wilson à 95 % rendent visible
l’incertitude : six victoires sur six ne prouvent pas 100 % de victoire dans le jeu. Limite de simulation : 120 secondes ; les combats inachevés restent signalés.</p>{duels}
<h2>Armées contre armées</h2><p>10, 40 et 80 entités au total, réparties également. Mysticisme contre Ambidextrie, 2 000 HP par entité, <strong>4 secondes maximum</strong>.
La première tentative sur 60 secondes à 40 entités a dépassé les 120 secondes de calcul autorisées par le simulateur (<a href="failure.json">échec conservé</a>).
La tentative sur huit secondes à 80 entités / 1 500 points a aussi dépassé cette limite (<a href="../mysticism-balance-20261130-groups8s/failure.json">second échec conservé</a>).
Les pilotes terminés sur les fenêtres plus longues sont archivés séparément et exclus des moyennes ci-dessous.
Deux graines seulement par condition : contrôle exploratoire du début du combat, pas estimation précise du taux de victoire. Les combats non terminés restent comptés comme tels.
Ces essais vérifient uniquement les premiers coups et ne valident pas l’équilibre d’un combat prolongé à 40 ou 80 entités. Ce ne sont pas des mesures de FPS.</p>{groups}
<h2>Cumuls</h2><p>Chaque Umbra reçoit le nombre indiqué de points ; ces configurations ont donc deux allocations d’Umbra. Même puissance de base.</p>{combos}
<h2>Cumuls à budget égal</h2><p>La somme des points de Mysticisme et du partenaire reste égale à l’allocation du témoin à Umbra unique.
Force, Intelligence et Agilité restent identiques. La première valeur de la répartition est Mysticisme.
Ce contrôle égalise le total de points Umbra, pas le coût de déblocage des différentes milestones.</p>{budget}
<h2>Progression et débordement de limite</h2>{formulas}
<p>Les valeurs ci-dessus viennent des calculs du jeu après application de la limite. Le scénario « 1 500 points saisis, limite 150 » est séparé des scénarios à limite 1 500.
Les tests M1 évaluent le déblocage par un seul point de Mysticisme avec beaucoup d’Intelligence ; le test I1 fait l’inverse.</p>
<h2>Ce que fait réellement la durée de transe</h2><p>Un jet a lieu au début de chaque préparation. La transe se termine au lancement de cette attaque, même s’il reste du temps.
La durée affichée est donc une fenêtre maximale pour préparer l’attaque, et non un buff couvrant toutes les attaques des prochaines secondes.
Sans ralentissement ni interruption, 150/150 couvre jusqu’à environ 35,88 secondes de préparation de base ; 1 500/1 500 environ 96,37 secondes.
Avec les préparations de 0,1, 1,5 et 6 secondes testées, cette durée n’est plus un facteur limitant aux deux paliers principaux.</p>
<h2>Méthode et limites</h2><ul>
<li>Vrai moteur via <code>simulateTrial</code>, horloge virtuelle déterministe, navigateur Chrome isolé. Aucun coefficient de production modifié.</li>
<li>Graines <code>0x5A170000 + index × 7919</code>, ordre des conditions inversé une répétition sur deux, une seule simulation à la fois.
Les mêmes graines sont partagées entre conditions, mais les mécanismes consomment les jets aléatoires différemment.</li>
<li>Sources JS/HTML/CSS figées en mémoire pour toute l’exécution. Archives <a href="source-snapshot.json">sources</a>, <a href="source-hashes.json">SHA-256</a>,
<a href="fixture-sha256.txt">empreinte du script</a>, <a href="included-cases.json">conditions incluses</a>, <a href="included-trials.jsonl">essais inclus dans les résultats</a>
et journal complet du premier essai de chaque condition. Les JSONL originaux restent dans les dossiers de chaque campagne ; le fichier inclus réunit les essais retenus et précise la fenêtre dans les identifiants des groupes.</li>
<li>Les DPS d’un duel sont tronqués par les morts et ne servent pas à classer les dégâts soutenus. Les tests contre cible utilisent un milliard de HP.</li>
<li>Sans équipement, défense, soins, contrôle, résurrection ni déplacement volontaire. Les cartes, la progression économique, les autres natures,
les attaques de zone et les constructions réelles des joueurs ne sont pas couvertes par cet audit.</li>
<li>Ancien Mysticisme : seuls les quatre résultats de l’ancienne formule dépendant de l’Intelligence sont rétablis dans la configuration de l’iframe jetable.
Ce n’est pas un rejeu complet d’une ancienne version du moteur.</li>
<li>Le premier pilote physique a été exclu : il désactivait Ambidextrie naturelle. Le pilote corrigé est aussi conservé séparément ; aucune de ses lignes n’est comptée ici.</li>
</ul><p><a href="summary.json">Résumé JSON</a> · <a href="summary.csv">Table CSV</a></p>
<h2>Toutes les conditions</h2>{''.join(details)}</html>'''
(OUT / 'rapport.html').write_text(document, encoding='utf-8')
print(json.dumps({'combats': len(trials), 'conditions': len(results), 'partial': PARTIAL,
                  'report': str(OUT / 'rapport.html')}, ensure_ascii=False))
