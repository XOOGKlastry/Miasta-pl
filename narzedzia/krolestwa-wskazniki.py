#!/usr/bin/env python3
"""Deterministic county indicators from a pinned Polish Atlas BDL snapshot."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import logging
import math
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

ATLAS = 'dbfc8e7c4560496e1d07e4124cf97b49d1b8c7b5'
GAME = '2d038dfc79daf04cbd000d9ae4a0696776ae1206'
BASE = 'https://raw.githubusercontent.com/xoogklastry/'
ATLAS_URL = f'{BASE}plots/{ATLAS}/docs/data/gus-energia.json'
GAME_URL = f'{BASE}Miasta-pl/{GAME}/gospodarka/resources.json'
ATLAS_SHA = 'b9271e115626ccee646348a6cac8524f811cb6e0063da334e7321f7d081fb304'
GAME_SHA = '9dd44dc79978f51ba59fe75abb81acc2226dc1176164344d4650b0db0fed9943'
UNEMP_URL = 'https://opoczno.praca.gov.pl/documents/1714330/0/liczba_bezrobotnych_i_stopa_bezrobocia_12_2025%281%29%2B%281%29.xlsx/cd8beb9a-e960-0351-0a67-2e9aba8d7453?t=1769684991809'
UNEMP_SHA = 'b0a30a479abc7c535868cbbe33efd8ba0907400b9992d55ca381d6cc115041c5'
UNEMP_PAGE = 'https://opoczno.praca.gov.pl/rynek-pracy/aktualnosci/-/asset_publisher/8VCc6CLiHUaO/content/stopa-bezrobocia.-stan-na-koniec-grudnia-2025-r.?p_r_p_assetEntryId=58666302'
YEAR = 2025
FIELDS = {
    'unemploymentRate': {'label':'Stopa bezrobocia rejestrowanego', 'unit':'%', 'year':YEAR, 'date':'2025-12-31','method':'Bezpośrednia oficjalna wartość GUS na poziomie powiatu (Tablica 1a, liczba bezrobotnych zarejestrowanych w cywilnej ludności aktywnej zawodowo).', 'sourceUrl':UNEMP_URL, 'sourcePage':UNEMP_PAGE, 'sourceSha256':UNEMP_SHA},
    'unemploymentWorkingAgePct': {'label': 'Bezrobotni zarejestrowani wśród ludności w wieku produkcyjnym', 'unit': '%', 'year': YEAR, 'bdlIds': [10514, 60563, 72305, 79214], 'method': '100 × suma liczby bezrobotnych / suma oszacowanej liczby ludności w wieku produkcyjnym, wyliczonej z ludności i wskaźnika obciążenia demograficznego. To nie stopa bezrobocia rejestrowanego.'},
    'businessesPer1000': {'label': 'Podmioty zarejestrowane w REGON na 1000 mieszkańców', 'unit': 'podmioty/1000 os.', 'year': YEAR, 'bdlIds': [60530, 72305], 'method': 'Średnia wskaźników gminnych (jednostka Atlasu /1000) ważona liczbą ludności 31 XII. Wskaźnik przybliżony z opublikowanych wartości zaokrąglonych.'},
    'localTaxRevenuePerPerson': {'label': 'Podatki i opłaty lokalne gmin na mieszkańca', 'unit': 'zł/os.', 'year': YEAR, 'bdlIds': [76982, 72305], 'method': 'Średnia dochodów z podatków i opłat lokalnych gmin na mieszkańca ważona ludnością 31 XII; przybliżenie, nie dochód budżetu powiatu.'},
    'touristBedsPer1000': {'label': 'Miejsca noclegowe w obiektach turystycznych na 1000 mieszkańców', 'unit': 'miejsca/1000 os.', 'year': YEAR, 'bdlIds': [40936, 72305], 'method': '1000 × suma miejsc noclegowych w lipcu / suma ludności 31 XII. Potencjał bazy turystycznej, nie liczba turystów ani udzielonych noclegów.'},
}
REQUIRED_KEYS = ['ludnosc','bdl_10514','bezrobocie_proc','obciazenie_demograficzne','firmy_na_1000','doch_podatki_lok_os','bdl_40936']


def load_bytes_checked(path: Path | None, url: str, expected_hash: str) -> bytes:
    """Load exactly the pinned bytes (local or public GitHub)."""
    if path:
        raw = path.read_bytes()
    else:
        with urlopen(url, timeout=90) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != expected_hash:
        raise ValueError(f'Checksum mismatch: {path or url}')
    return raw


def load_checked(path: Path | None, url: str, expected_hash: str) -> dict:
    return json.loads(load_bytes_checked(path,url,expected_hash))


def unemployment_from_xlsx(raw: bytes) -> dict[str,float]:
    """Read official GUS Table 1a, exclude nation and voivodeship total rows."""
    from openpyxl import load_workbook
    workbook=load_workbook(io.BytesIO(raw),data_only=True,read_only=True)
    try:
        sheet=workbook['Tabl.1a']
        rows=list(sheet.values)
    finally:
        workbook.close()
    if 'grudnia 2025' not in str(rows[2][0]) or 'powiatów' not in str(rows[0][0]):
        raise ValueError('Wrong unemployment workbook')
    result={}
    for r in rows[9:]:
        woj,pow_,_,_,rate,*_=r
        if str(woj).isdigit() and str(pow_).isdigit() and int(woj)>0 and int(pow_)>0:
            code=f'{int(woj):02}{int(pow_):02}'
            if code in result or not isinstance(rate,(int,float)) or not 0<=rate<=100:
                raise ValueError(f'Bad unemployment row {code}')
            result[code]=float(rate)
    if len(result)!=380:
        raise ValueError('Unemployment county coverage mismatch')
    return result


def quantiles(values: list[float]) -> list[float]:
    """Empirical nearest-rank 20/40/60/80th percentiles, no missing values."""
    sorted_values = sorted(values)
    if not sorted_values:
        return []
    return [sorted_values[math.ceil(q*len(sorted_values))-1] for q in (.2,.4,.6,.8)]


def build(atlas: dict, game: dict, unemployment: dict[str,float]) -> dict:
    """Aggregate counts or population-weighted rates, with strict completeness."""
    units = atlas['units']
    if len(units) != len(set(units)) or len(units) != 2479 or any(len(x)!=7 or not x.isdigit() or x[-1] not in '123' for x in units):
        raise ValueError('Unexpected Atlas municipality codes')
    variables = {v['key']:v for v in atlas['variables']}
    rows = {k:variables[k]['values'][variables[k]['years'].index(YEAR)] for k in REQUIRED_KEYS}
    if any(len(v)!=len(units) for v in rows.values()):
        raise ValueError('Indicator unit alignment failure')
    grouped: dict[str,list[int]] = defaultdict(list)
    for i, teryt in enumerate(units):
        grouped[teryt[:4]].append(i)
    codes = set(game['counties'])
    if set(grouped)!=codes or set(unemployment)!=codes or len(codes)!=380:
        raise ValueError('County geography mismatch')
    def complete(keys: list[str], ids: list[int]) -> bool:
        return all(isinstance(rows[k][i],(int,float)) and math.isfinite(rows[k][i]) and rows[k][i]>=0 for k in keys for i in ids)
    counties = {}
    max_unemployment_residual = 0.0
    for code, ids in sorted(grouped.items()):
        if not complete(['ludnosc'], ids):
            raise ValueError(f'Missing source population {code}')
        pop = sum(rows['ludnosc'][i] for i in ids)
        if pop != game['counties'][code]['recruitment']['population'] or pop <= 0:
            raise ValueError(f'Population mismatch {code}')
        out = {k:None for k in FIELDS}
        out['unemploymentRate']=unemployment[code]
        if complete(['bdl_10514','obciazenie_demograficzne','bezrobocie_proc'],ids):
            working = [rows['ludnosc'][i]/(1 + rows['obciazenie_demograficzne'][i]/100) for i in ids]
            for i, w in zip(ids,working):
                residual = abs(100*rows['bdl_10514'][i]/w-rows['bezrobocie_proc'][i])
                max_unemployment_residual = max(max_unemployment_residual,residual)
                if residual > .1:
                    raise ValueError(f'Working-age denominator inconsistent with BDL reported rate: {units[i]}')
            out['unemploymentWorkingAgePct'] = round(100*sum(rows['bdl_10514'][i] for i in ids)/sum(working),1)
        for field,key in [('businessesPer1000','firmy_na_1000'),('localTaxRevenuePerPerson','doch_podatki_lok_os')]:
            if complete([key],ids):
                out[field] = round(sum(rows[key][i]*rows['ludnosc'][i] for i in ids)/pop,1)
        if complete(['bdl_40936'],ids):
            out['touristBedsPer1000'] = round(1000*sum(rows['bdl_40936'][i] for i in ids)/pop,1)
        counties[code]=out
    thresholds = {k:quantiles([o[k] for o in counties.values() if o[k] is not None]) for k in FIELDS}
    coverage = {k:sum(o[k] is not None for o in counties.values()) for k in FIELDS}
    logging.info('Municipalities: %d; counties: %d; population matches 380/380; max unemployment rounding difference %.4f ppt; coverage %s',len(units),len(counties),max_unemployment_residual,coverage)
    return {'version':1, 'sources':{'title':'GUS Bank Danych Lokalnych, przez snapshot Polskiego Atlasu', 'year':YEAR, 'snapshotBuilt':atlas['built'], 'snapshotRetrievedAt':atlas.get('retrievedAt'), 'snapshotUrl':ATLAS_URL, 'snapshotSha256':ATLAS_SHA, 'countyReferenceUrl':GAME_URL, 'countyReferenceSha256':GAME_SHA, 'officialUnemploymentSource':UNEMP_PAGE, 'officialUnemploymentFile':UNEMP_URL, 'officialUnemploymentSha256':UNEMP_SHA, 'licence':'CC BY 4.0 (GUS BDL), https://creativecommons.org/licenses/by/4.0/', 'fields':FIELDS}, 'thresholds':thresholds, 'thresholdMethod':'Empiryczne kwintyle: najbliższa wyższa pozycja w uporządkowanym zbiorze 380 powiatów (20, 40, 60, 80%). Jeżeli wartość <= próg, trafia do niższej grupy; remisy nie są rozdzielane. Brak danych nie jest zerem.', 'coverage':coverage, 'counties':counties}


def main() -> None:
    logging.basicConfig(level=logging.INFO,format='%(message)s')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--atlas',type=Path,help='Optional local copy of pinned Atlas snapshot')
    parser.add_argument('--resources',type=Path,help='Optional local copy of pinned game resources')
    parser.add_argument('--unemployment',type=Path,help='Optional local copy of pinned official XLSX')
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    payload=build(load_checked(args.atlas,ATLAS_URL,ATLAS_SHA),load_checked(args.resources,GAME_URL,GAME_SHA),unemployment_from_xlsx(load_bytes_checked(args.unemployment,UNEMP_URL,UNEMP_SHA)))
    args.output.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n',encoding='utf-8')


if __name__=='__main__':
    main()
