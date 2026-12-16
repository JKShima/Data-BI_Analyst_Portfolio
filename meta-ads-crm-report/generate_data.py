"""Builds a fully fictional "Meta DS" sheet that works with n8n_report_en.js.

It reads no real file: programs, codes, campaigns and metrics are all invented here.
Usage:  python generate_data.py   ->  meta_ds_fake.csv  and  meta_ds_fake.xlsx
"""
import csv
import random
from datetime import date, timedelta
from pathlib import Path

from openpyxl import Workbook

random.seed(2027)
AQUI = Path(__file__).parent
INICIO, FIN = date(2026, 10, 1), date(2026, 12, 15)

ENCABEZADOS = [
    "Area", "Program", "Day", "Concat", "Date", "Campaign name", "Campaign start date",
    "AdSet name", "AdSet status", "Ad name", "Ad Configured Status", "Impressions", "CPM",
    "Clicks", "CPC", "Landing page views", "Cost per landing page views", "Frequency",
    "On Facebook Leads", "Cost per On Facebook Leads", "Website leads", "Contacts", "Total Cost",
    "Message", "Total Leads", "Lead", "First Contact", "Validated Interest", "Enrolled",
    "Not Interested", "Profile Mismatch", "No Answer", "Ticket", "Program Code",
    "Objective", "Type", "Format", "Lead Source",
]

# (area, program, code, budget weight, base CPL in dollars, lead quality 0-1)
PROGRAMAS = [
    ("Business", "Demo Executive MBA", "XMBA", 1.8, 34, .55),
    ("Business", "Master's in Applied Finance", "XFIN", 1.2, 29, .50),
    ("Business", "Diploma in Digital Marketing", "XMKD", 1.0, 13, .35),
    ("Business", "Diploma in Sales Management", "XGCO", .7, 16, .38),
    ("Technology & Data", "Master's in Applied Data Science", "XDAT", 1.6, 21, .60),
    ("Technology & Data", "Diploma in Artificial Intelligence", "XIAR", 1.4, 11, .42),
    ("Technology & Data", "Diploma in Cybersecurity", "XCIB", .9, 17, .48),
    ("Health", "Master's in Hospital Management", "XHOS", 1.0, 26, .52),
    ("Health", "Diploma in Sports Nutrition", "XNUT", .6, 12, .33),
    ("Design & Communication", "Master's in Service Design", "XDSE", .8, 31, .50),
    ("Design & Communication", "Diploma in Video Production", "XAUD", .6, 15, .30),
    ("Sustainability", "Master's in Ecological Transition", "XENR", .9, 28, .57),
    ("Sustainability", "Diploma in Circular Economy", "XECI", .5, 18, .40),
    ("Digital Education", "Master's in Teaching Innovation", "XPED", .8, 22, .46),
    ("Digital Education", "Diploma in Online Tutoring", "XTUT", .5, 10, .36),
]
# Share of ad leads that reaches the CRM, different for each program
LLEGADA = {p[2]: random.uniform(.68, .97) for p in PROGRAMAS} | {"XMAR": 1}
MARCA = ("Institutional", "Demo Brand Campaign", "XMAR", 1.5, 0, 0)

# objective, suffix, format, lead source, dollars/day, CPM, CTR, views/click
PLANTILLAS = {
    "reco":  ("Awareness", "awareness_reach", "Video", "Not lead gen", 38, 4.2, .0045, .25),
    "traf":  ("Traffic", "traffic_views", "Link Ads", "Not lead gen", 46, 7.5, .0210, .68),
    "inter": ("Engagement", "engagement_messages", "Link Ads", "Not lead gen", 24, 9.0, .0160, .10),
    "form":  ("Lead generation", "leads_form", "Lead Ads", "Form", 92, 17.0, .0130, .04),
    "web":   ("Lead generation", "leads_web", "Link Ads", "Web", 55, 19.0, .0150, .62),
}
PUBLICOS = ["interests", "lookalike"]
PIEZAS = [("imageA", "General information"), ("imageB", "Value proposition"),
          ("videoA", "Testimonial"), ("carouselA", "Comparison")]


def conteo(media):
    """Random integer with the given mean (Poisson; normal when the mean is large)."""
    if media <= 0:
        return 0
    if media > 60:
        return max(0, round(random.gauss(media, media ** .5)))
    limite, k, p = 2.718281828459045 ** -media, 0, 1.0
    while True:
        p *= random.random()
        if p <= limite:
            return k
        k += 1


def binomial(n, p):
    return sum(random.random() < p for _ in range(n))


def ratio(a, b):
    return round(a / b, 2) if b else 0


def estados_crm(leads, calidad, dia, llegada):
    """Spreads leads across CRM statuses. Recent ones are still being worked."""
    antiguedad = (FIN - dia).days
    madurez = min(1.0, .25 + antiguedad / 28)
    e = dict(lead=0, primero=0, interes=0, inscrito=0, no_int=0, no_cumple=0, no_contesta=0)
    for _ in range(binomial(leads, llegada if antiguedad > 2 else llegada * .8)):  # the rest never reach the CRM
        if random.random() > madurez:
            e["lead" if random.random() < .45 else "primero"] += 1
            continue
        x = random.random()
        p_ins, p_int = .075 * calidad, .34 * calidad
        if x < p_ins:
            e["inscrito"] += 1
        elif x < p_ins + p_int:
            e["interes"] += 1
        elif x < p_ins + p_int + .22:
            e["primero"] += 1
        elif x < p_ins + p_int + .36:
            e["no_cumple"] += 1
        else:
            e["no_int"] += 1
            e["no_contesta"] += random.random() < .6  # subset of "Not Interested"
    return e


def campanas():
    ticket = 9100
    for prog in PROGRAMAS + [MARCA]:
        ticket += 1
        es_marca = prog is MARCA
        tipos = ["reco", "traf", "inter"] if es_marca else ["reco", "traf", "form", "web"]
        if not es_marca and prog[3] < .7:
            tipos.remove("web")
        base = INICIO + timedelta(days=random.randint(0, 12))
        for n, t in enumerate(tipos, 1):
            ini = base + timedelta(days=0 if t in ("reco", "traf") else random.randint(2, 7))
            fin = FIN if t != "reco" else min(FIN, ini + timedelta(days=random.randint(30, 45)))
            yield prog, "Brand" if es_marca else "Admissions", t, n, ticket, ini, fin
        if prog[3] >= 1.0 and not es_marca:  # three-week info session campaign
            ini = date(2026, 11, 2) + timedelta(days=random.randint(0, 12))
            yield prog, "Info session", "form", 9, ticket + 50, ini, ini + timedelta(days=20)


def filas():
    for prog, tipo, t, n, ticket, ini, fin in campanas():
        area, programa, codigo, peso, cpl_base, calidad = prog
        objetivo, sufijo, formato, cap, gasto, cpm0, ctr0, lpv0 = PLANTILLAS[t]
        campana = f"DEMO{ticket}_{codigo}_{n:02d}_2027A_{sufijo}" + ("_infosession" if tipo == "Info session" else "")
        f_cpl = random.uniform(.8, 1.25) * (1.25 if t == "web" else 1) * (.75 if tipo == "Info session" else 1)
        anuncios = []
        for publico in PUBLICOS:
            for pieza, motivo in random.sample(PIEZAS, 2):
                anuncios.append((publico, pieza, motivo, random.uniform(.5, 1.5), random.uniform(.75, 1.3)))
        total_peso = sum(a[3] for a in anuncios)
        dia = ini
        while dia <= fin:
            semana = .78 if dia.weekday() >= 5 else 1.06
            empuje = 1.45 if date(2026, 11, 23) <= dia <= date(2026, 11, 30) else 1  # enrollment deadline push
            avance = min(1, .5 + (dia - ini).days / 12)  # learning phase
            for publico, pieza, motivo, w, acierto in anuncios:
                coste = round(gasto * peso * w / total_peso * semana * empuje * avance * random.uniform(.75, 1.25), 2)
                imp = max(1, round(coste / (cpm0 * random.uniform(.85, 1.18)) * 1000))
                clics = min(imp, conteo(imp * ctr0 * acierto))
                lpv = binomial(clics, lpv0)
                leads = conteo(coste / (cpl_base * f_cpl / acierto)) if cpl_base and objetivo == "Lead generation" else 0
                meta, web = (leads, 0) if t == "form" else (0, leads)
                contactos = conteo(coste / 6) if t == "inter" else 0
                e = estados_crm(leads, calidad, dia, LLEGADA[codigo])
                conjunto = f"{campana}_{publico}"
                anuncio = f"{conjunto}_{pieza}"
                dia_txt = f"{dia.day}/{dia.month}/{dia.year}"
                yield [
                    area, programa, dia_txt, dia_txt + anuncio, dia, campana, ini, conjunto,
                    "ACTIVE" if fin == FIN else "CAMPAIGN_PAUSED", anuncio, "ACTIVE",
                    imp, ratio(coste * 1000, imp), clics, ratio(coste, clics), lpv, ratio(coste, lpv),
                    round(random.uniform(1.02, 1.6), 2), meta, ratio(coste, meta), web, contactos, coste,
                    motivo, leads, e["lead"], e["primero"], e["interes"], e["inscrito"], e["no_int"],
                    e["no_cumple"], e["no_contesta"], ticket, codigo, objetivo, tipo, formato, cap,
                ]
            dia += timedelta(days=1)


def main():
    datos = sorted(filas(), key=lambda r: (r[4], r[5], r[9]))
    with open(AQUI / "meta_ds_fake.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(ENCABEZADOS)
        w.writerows(datos)
    libro = Workbook()
    hoja = libro.active
    hoja.title = "Meta DS"
    hoja.append(ENCABEZADOS)
    for fila in datos:
        hoja.append(fila)
    for fila in hoja.iter_rows(min_row=2):
        fila[4].number_format = fila[6].number_format = "yyyy-mm-dd"
    hoja.freeze_panes = "A2"
    libro.save(AQUI / "meta_ds_fake.xlsx")
    print(len(datos), "rows")


if __name__ == "__main__":
    main()
