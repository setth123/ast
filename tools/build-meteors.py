#!/usr/bin/env python3
"""Reads Table 5 (Working List of Visual Meteor Showers) of the IMO Meteor Shower Calendar into data/meteors.json.

Usage: python3 tools/build-meteors.py <calendar.txt, the calendar PDF run through pdftotext -layout> [output]

Kept: showers with a numeric ZHR of at least 5 and a real maximum date, leaving out the daytime showers
(Daytime Arietids, Daytime Sextantids), which cannot be watched. The peak is stored as the solar longitude
(J2000.0), because the date of the maximum moves from year to year but the longitude does not.
"""
import json, re, sys

MONTHS = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
DAYTIME = {'ARI', 'DSX'}
# International names, in the form people search for (the table prints Greek letters and abbreviations).
NAMES = {
    'QUA': 'Quadrantids', 'ACE': 'Alpha Centaurids', 'LYR': 'Lyrids', 'ETA': 'Eta Aquariids', 'GDR': 'July Gamma Draconids',
    'SDA': 'Southern Delta Aquariids', 'CAP': 'Alpha Capricornids', 'PER': 'Perseids', 'AUR': 'Aurigids',
    'SPE': 'September Epsilon Perseids', 'OCT': 'October Camelopardalids', 'DRA': 'Draconids', 'ORI': 'Orionids',
    'STA': 'Southern Taurids', 'NTA': 'Northern Taurids', 'LEO': 'Leonids', 'HYD': 'Sigma Hydrids', 'GEM': 'Geminids',
    'URS': 'Ursids',
}

ROW = re.compile(
    r'\((?P<num>\d{3}) (?P<code>[A-Z]{3})\)\s+'
    r'(?P<m1>[A-Z][a-z]{2}) (?P<d1>\d{2})\s*[–-]\s*(?P<m2>[A-Z][a-z]{2}) (?P<d2>\d{2})\s+'
    r'(?P<pm>[A-Z][a-z]{2}) (?P<pd>\d{2})\s+'
    r'(?P<lam>\d+)\s*◦(?:\s*\.\s*(?P<lamf>\d+))?\s+'
    r'(?P<ra>\d+)\s*◦\s+(?P<sign>[+−-])(?P<dec>\d+)\s*◦\s+'
    r'(?P<v>\d+)\s+(?P<r>\d\.\d)\s+(?P<zhr>\d+|Var)\s*$')

def main():
    src = open(sys.argv[1], encoding='utf-8').read()
    dst = sys.argv[2] if len(sys.argv) > 2 else 'data/meteors.json'
    start = src.index('Table 5. Working List of Visual Meteor Showers')
    end = src.index('Table 6 (next page)')
    rows = {}
    for line in src[start:end].splitlines():
        m = ROW.search(line)
        if not m: continue
        g = m.groupdict()
        rows[g['code']] = g
    showers = []
    for code, name in NAMES.items():
        g = rows[code]   # KeyError means the table layout changed: fail loudly rather than drop a shower
        assert g['zhr'] != 'Var' and int(g['zhr']) >= 5 and code not in DAYTIME, code
        lam = int(g['lam']) + (int(g['lamf']) / 10 ** len(g['lamf']) if g['lamf'] else 0)
        showers.append({
            'id': code, 'name': name,
            'from': [MONTHS[g['m1']], int(g['d1'])], 'to': [MONTHS[g['m2']], int(g['d2'])],
            'peakLambda': lam, 'peakRef': [MONTHS[g['pm']], int(g['pd'])],
            'ra': int(g['ra']), 'dec': (-1 if g['sign'] in '−-' else 1) * int(g['dec']),
            'v': int(g['v']), 'r': float(g['r']), 'zhr': int(g['zhr']),
        })
    showers.sort(key=lambda s: (s['peakRef'][0], s['peakRef'][1]))
    json.dump({'source': 'IMO 2026 Meteor Shower Calendar, Table 5 (working list); lambda is solar longitude J2000.0',
               'showers': showers}, open(dst, 'w'), ensure_ascii=False, indent=1)
    print(f'{len(rows)} rows read, {len(showers)} showers kept')

main()
