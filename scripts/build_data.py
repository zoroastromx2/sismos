#!/usr/bin/env python3
"""Descarga las fuentes públicas y construye los archivos de site/data/.

Uso:
    python scripts/build_data.py [--force]

Fuentes: USGS ComCat, Slab2 (región Central America), GMRT, GVP (Smithsonian),
PB2002 (Bird, 2003, vía fraxen/tectonicplates) y Natural Earth.
"""
import argparse
import json
import math
import struct
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import requests
from osgeo import gdal

gdal.UseExceptions()

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "site" / "data"

WEST, EAST, SOUTH, NORTH = -118.0, -86.0, 14.0, 33.0
START = "2000-01-01T00:00:00"
END = "2026-01-01T00:00:00"
MINMAG = 4.5
EPOCH = datetime(2000, 1, 1, tzinfo=timezone.utc)

UA = {"User-Agent": "sismos-mx-build/1.0 (github pages map)"}


def fetch(url, name, params=None, force=False, timeout=240):
    path = RAW / name
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.stat().st_size > 0 and not force:
        return path
    print(f"  descargando {name} ...")
    r = requests.get(url, params=params, headers=UA, timeout=timeout)
    r.raise_for_status()
    path.write_bytes(r.content)
    return path


def build_quakes(force):
    url = "https://earthquake.usgs.gov/fdsnws/event/1/query"
    params = {
        "format": "geojson", "starttime": START, "endtime": END,
        "minmagnitude": MINMAG, "minlatitude": SOUTH, "maxlatitude": NORTH,
        "minlongitude": WEST, "maxlongitude": EAST,
        "eventtype": "earthquake", "orderby": "time-asc",
    }
    path = fetch(url, "usgs_mexico_m45_2000_2025.geojson", params, force)
    gj = json.loads(path.read_text(encoding="utf-8"))
    feats = gj["features"]
    rows = []
    for f in feats:
        lon, lat, depth = f["geometry"]["coordinates"][:3]
        p = f["properties"]
        t = p["time"]
        if not (WEST <= lon <= EAST and SOUTH <= lat <= NORTH):
            continue
        if p.get("mag") is None or p["mag"] < MINMAG:
            continue
        secs = int(round((t / 1000.0 - EPOCH.timestamp())))
        rows.append((secs, f["id"], p["mag"], depth, lat, lon, p.get("place") or "", p.get("magType") or ""))
    rows.sort()
    assert len({r[1] for r in rows}) == len(rows), "ids duplicados"
    print(f"  sismos: {len(rows)}")

    buf = bytearray()
    for secs, _id, mag, depth, lat, lon, _place, _mt in rows:
        buf += struct.pack("<ffffI", lon, lat, depth, mag, secs)
    (OUT / "quakes.bin").write_bytes(buf)
    events = {
        "ids": [r[1] for r in rows],
        "places": [r[6] for r in rows],
        "magTypes": [r[7] for r in rows],
    }
    (OUT / "events.json").write_text(json.dumps(events, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return rows


def slab_xyz_grid(rows, step=0.05, lon0=-113.0, lon1=-79.0, lat0=3.0, lat1=27.0):
    """Rejilla de profundidad (km, positiva hacia abajo) en el orden de la rejilla."""
    cols = int(round((lon1 - lon0) / step)) + 1
    rows_n = int(round((lat1 - lat0) / step)) + 1
    grid = np.full((rows_n, cols), np.int16(-32768), dtype=np.int16)
    for line in rows:
        line = line.strip()
        if not line:
            continue
        a = line.split(",")
        lon = float(a[0])
        if lon > 180:
            lon -= 360
        lat = float(a[1])
        try:
            dep = -float(a[2])  # el xyz trae profundidades negativas
        except ValueError:
            continue
        if not math.isfinite(dep):
            continue
        c = int(round((lon - lon0) / step))
        r = int(round((lat1 - lat) / step))  # fila 0 = lat1 (norte)
        if 0 <= r < rows_n and 0 <= c < cols:
            grid[r, c] = np.int16(round(dep * 10))
    return grid


def build_slab(force):
    item = requests.get("https://www.sciencebase.gov/catalog/item/5aa31127e4b0b1c392ea3e68",
                        params={"format": "json"}, headers=UA, timeout=60).json()
    f = next(x for x in item["files"] if x["name"] == "cam_slab2_dep_02.24.18.xyz")
    path = fetch(f["url"], "slab2_cam_dep.xyz", force=force)
    grid = slab_xyz_grid(path.read_text(encoding="utf-8").splitlines())
    # recorte a la caja: lon -113..-86, lat 27..14 (filas de norte a sur)
    c1 = int(round((-86.0 - (-113.0)) / 0.05)) + 1
    r1 = int(round((27.0 - 14.0) / 0.05)) + 1
    crop = grid[:r1, :c1].copy()
    valid = crop[crop != -32768].astype(np.float32) / 10.0
    max_depth = float(valid.max()) if valid.size else 0.0
    (OUT / "slab.bin").write_bytes(crop.astype("<i2").tobytes())
    print(f"  losa: {crop.shape[1]}x{crop.shape[0]} celdas, {valid.size} válidas, prof. máx {max_depth:.1f} km")
    return {"lon0": -113.0, "lat0": 27.0, "step": 0.05, "cols": int(crop.shape[1]),
            "rows": int(crop.shape[0]), "maxDepth": round(max_depth, 1)}


def build_terrain(force):
    url = "https://www.gmrt.org/services/GridServer"
    params = {"minlongitude": WEST, "maxlongitude": EAST, "minlatitude": SOUTH,
              "maxlatitude": NORTH, "format": "geotiff", "resolution": "med", "layer": "topo"}
    path = fetch(url, "gmrt_mexico_med.tif", params, force, timeout=300)
    step = 0.05
    cols = int(round((EAST - WEST) / step)) + 1
    rows = int(round((NORTH - SOUTH) / step)) + 1
    src = gdal.Open(str(path))
    warped = gdal.Warp("", src, format="MEM", outputBounds=(WEST, SOUTH, EAST, NORTH),
                       width=cols, height=rows, resampleAlg="bilinear")
    band = warped.GetRasterBand(1)
    arr = band.ReadAsArray().astype(np.float64)
    nodata = band.GetNoDataValue()
    if nodata is not None:
        arr[arr == nodata] = 0
    arr = np.nan_to_num(arr, nan=0.0)
    arr = np.clip(arr, -11000, 6000).round().astype("<i2")
    (OUT / "terrain.bin").write_bytes(arr.tobytes())
    print(f"  terreno: {cols}x{rows}, rango {int(arr.min())}..{int(arr.max())} m")
    return {"lon0": WEST, "lat0": NORTH, "step": step, "cols": cols, "rows": rows}


def clip_lines(features, margin=0.15):
    """Recorta LineString/MultiLineString a la caja; devuelve listas de [lon, lat]."""
    w, e, s, n = WEST - margin, EAST + margin, SOUTH - margin, NORTH + margin
    out = []
    for feat in features:
        geom = feat["geometry"]
        lines = [geom["coordinates"]] if geom["type"] == "LineString" else geom["coordinates"]
        for line in lines:
            run = []
            for i, pt in enumerate(line):
                lon, lat = pt[0], pt[1]
                inside = w <= lon <= e and s <= lat <= n
                if inside:
                    run.append([round(lon, 3), round(lat, 3)])
                else:
                    if len(run) >= 2:
                        out.append(run)
                    run = []
            if len(run) >= 2:
                out.append(run)
    return out


def build_layers(force, usgs_feats):
    # volcanes
    gvp_url = "https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows"
    gvp_params = {"service": "WFS", "version": "1.0.0", "request": "GetFeature",
                  "typeName": "GVP-VOTW:Smithsonian_VOTW_Holocene_Volcanoes",
                  "outputFormat": "application/json", "maxFeatures": 5000}
    gvp_path = fetch(gvp_url, "gvp_holocene_volcanoes.json", gvp_params, force)
    gvp = json.loads(gvp_path.read_text(encoding="utf-8"))
    volcanoes = []
    for f in gvp["features"]:
        p = f["properties"]
        lat, lon = p.get("Latitude"), p.get("Longitude")
        if lat is None or lon is None:
            continue
        if SOUTH <= lat <= NORTH and WEST <= lon <= EAST:
            volcanoes.append({
                "name": p.get("Volcano_Name") or "", "lon": lon, "lat": lat,
                "elev": p.get("Elevation"), "country": p.get("Country") or "",
                "last": p.get("Last_Eruption_Year"), "type": p.get("Primary_Volcano_Type") or "",
            })
    volcanoes.sort(key=lambda v: v["name"])
    print(f"  volcanes en la caja: {len(volcanoes)}")

    # fronteras de placas
    plates_url = "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json"
    plates_path = fetch(plates_url, "pb2002_boundaries.json", force=force)
    plates = json.loads(plates_path.read_text(encoding="utf-8"))
    plate_lines = clip_lines(plates["features"])
    print(f"  placas: {len(plate_lines)} tramos")

    # costa
    coast_url = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_coastline.geojson"
    coast_path = fetch(coast_url, "ne_50m_coastline.geojson", force=force)
    coast = json.loads(coast_path.read_text(encoding="utf-8"))
    coast_lines = clip_lines(coast["features"], margin=0.05)
    print(f"  costa: {len(coast_lines)} tramos")

    labels = [
        {"t": "México", "lon": -103.2, "lat": 23.6, "kind": "country"},
        {"t": "Guatemala", "lon": -90.9, "lat": 16.15, "kind": "country"},
        {"t": "Honduras", "lon": -87.35, "lat": 15.35, "kind": "country"},
        {"t": "Ciudad de México", "lon": -99.13, "lat": 19.43, "kind": "city"},
        {"t": "Guadalajara", "lon": -103.35, "lat": 20.67, "kind": "city"},
        {"t": "Monterrey", "lon": -100.32, "lat": 25.67, "kind": "city"},
        {"t": "Oaxaca", "lon": -96.73, "lat": 17.07, "kind": "city"},
        {"t": "Golfo de México", "lon": -94.5, "lat": 25.0, "kind": "water"},
        {"t": "Océano Pacífico", "lon": -111.0, "lat": 18.0, "kind": "water"},
        {"t": "Fosa Mesoamericana", "lon": -104.9, "lat": 16.9, "kind": "feature"},
    ]
    layers = {"volcanoes": volcanoes, "plates": plate_lines, "coast": coast_lines, "labels": labels}
    (OUT / "layers.json").write_text(json.dumps(layers, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return volcanoes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="redescargar aunque existan los crudos")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    RAW.mkdir(parents=True, exist_ok=True)
    print("Construyendo datos de Bajo México")
    rows = build_quakes(args.force)
    slab = build_slab(args.force)
    terrain = build_terrain(args.force)
    volcanoes = build_layers(args.force, rows)
    retrieved = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    mags = np.array([r[2] for r in rows])
    depths = np.array([r[3] for r in rows])
    lats = np.array([r[4] for r in rows])
    lons = np.array([r[5] for r in rows])
    secs = np.array([r[0] for r in rows])
    ids = [r[1] for r in rows]
    places = [r[6] for r in rows]

    def counts_edges(vals):
        return {"lt70": int((vals < 70).sum()), "d70_150": int(((vals >= 70) & (vals < 150)).sum()),
                "d150_300": int(((vals >= 150) & (vals < 300)).sum()), "ge300": int((vals >= 300).sum())}

    def ysecs(y, m=1, d=1):
        return int(datetime(y, m, d, tzinfo=timezone.utc).timestamp() - EPOCH.timestamp())

    deepest = int(np.argmax(depths))
    mx = [i for i in range(len(rows)) if "Mexico" in places[i]]
    deepest_mx = max(mx, key=lambda i: depths[i])
    largest = int(np.argmax(mags))
    by_id = {eid: i for i, eid in enumerate(ids)}
    y2017 = int(((secs >= ysecs(2017)) & (secs < ysecs(2018))).sum())
    sep2017 = int(((secs >= ysecs(2017, 9)) & (secs < ysecs(2017, 10))).sum())
    y2025 = int(((secs >= ysecs(2025)) & (secs < ysecs(2026))).sum())
    inter = depths >= 70
    south_inter = int((inter & (lats >= 14) & (lats < 18)).sum())
    north_inter = int((inter & (lats >= 19)).sum())
    gulf = (lons < -108.5) & (lats > 22.0)
    apr2010 = (secs >= ysecs(2010, 4)) & (secs < ysecs(2010, 5))
    y2025m = (secs >= ysecs(2025)) & (secs < ysecs(2026))
    m7 = mags >= 7
    m6 = mags >= 6
    m6deep = m6 & inter

    facts = {
        "total": len(rows),
        "shallow": counts_edges(depths),
        "mag": {"ge5": int((mags >= 5).sum()), "ge6": int((mags >= 6).sum()), "ge7": int((mags >= 7).sum())},
        "years": {"2017": y2017, "2025": y2025, "sep2017": sep2017},
        "deepest": {"depth": round(float(depths[deepest]), 1), "place": places[deepest], "id": ids[deepest]},
        "deepestMexico": {"depth": round(float(depths[deepest_mx]), 1), "place": places[deepest_mx], "id": ids[deepest_mx]},
        "largest": {"mag": float(mags[largest]), "depth": round(float(depths[largest]), 1), "place": places[largest], "id": ids[largest]},
        "intermediateSouth": south_inter,
        "intermediateNorth": north_inter,
        "volcanoes": len(volcanoes),
        "gulf": {"count": int(gulf.sum()), "ge70": int((gulf & inter).sum()),
                 "maxMag": float(mags[gulf].max())},
        "apr2010": {"count": int(apr2010.sum()), "gulfCount": int((apr2010 & gulf).sum()),
                    "maxMag": float(mags[apr2010].max())},
        "magDepth": {"m7MaxDepth": round(float(depths[m7].max()), 1), "m7MinDepth": round(float(depths[m7].min()), 1),
                     "m6Deep": int(m6deep.sum()), "m6DeepMax": round(float(depths[m6deep].max()), 1)},
        "y2025": {"maxMag": float(mags[y2025m].max()),
                  "maxMagDepth": round(float(depths[y2025m][np.argmax(mags[y2025m])]), 1),
                  "deepestDepth": round(float(depths[y2025m].max()), 1),
                  "deepestMag": float(mags[y2025m][np.argmax(depths[y2025m])]),
                  "shallow": int((y2025m & ~inter).sum()), "intermediate": int((y2025m & inter).sum())},
    }
    featured = {}
    for key, eid in {"tehuantepec": "us2000ahv0", "puebla": "us2000ar20", "michoacan": "us7000i9bw"}.items():
        if eid in by_id:
            featured[key] = by_id[eid]
    featured["sierra2010"] = next(i for i, p in enumerate(places) if "Sierra El Mayor" in p)
    featured["chiapas2025"] = deepest_mx

    # comprobaciones de integridad de los datos generados
    assert len(rows) > 0, "catálogo vacío"
    assert sum(counts_edges(depths).values()) == len(rows), "las clases de profundidad no suman el total"
    assert facts["shallow"]["ge300"] == 0, "hay sismos de 300 km o más: revisar la historia"
    assert slab["cols"] == 541 and slab["rows"] == 261 and slab["maxDepth"] > 0, "losa inesperada"
    assert terrain["cols"] == 641 and terrain["rows"] == 381, "terreno inesperado"
    assert len(volcanoes) == 46, f"volcanes inesperados: {len(volcanoes)}"
    assert {"tehuantepec", "puebla", "michoacan", "sierra2010", "chiapas2025"} <= set(featured), "faltan eventos destacados"
    assert facts["gulf"]["ge70"] == 0 and facts["gulf"]["count"] > 400, "Golfo: se esperaban solo sismos someros"
    assert facts["magDepth"]["m7MaxDepth"] < 50 and facts["magDepth"]["m6Deep"] > 0, "relación magnitud–profundidad inesperada"
    assert facts["y2025"]["shallow"] + facts["y2025"]["intermediate"] == y2025, "2025 no suma"

    scene = {
        "retrieved": retrieved,
        "bounds": {"west": WEST, "east": EAST, "south": SOUTH, "north": NORTH},
        "start": START, "end": END, "magMin": MINMAG,
        "count": len(rows),
        "slab": slab, "terrain": terrain,
        "facts": facts, "featured": featured,
    }
    (OUT / "scene.json").write_text(json.dumps(scene, ensure_ascii=False, indent=1), encoding="utf-8")
    sources = {
        "retrieved_utc": retrieved,
        "usgs": {"url": "https://earthquake.usgs.gov/fdsnws/event/1/query",
                 "params": {"starttime": START, "endtime": END, "minmagnitude": MINMAG,
                            "minlatitude": SOUTH, "maxlatitude": NORTH,
                            "minlongitude": WEST, "maxlongitude": EAST,
                            "eventtype": "earthquake", "orderby": "time-asc"}},
        "slab2": {"url": "https://www.sciencebase.gov/catalog/item/5aa31127e4b0b1c392ea3e68",
                  "citation": "Hayes et al. (2018), Science 362, doi:10.1126/science.aat4723"},
        "gmrt": {"url": "https://www.gmrt.org/services/GridServer",
                 "citation": "Ryan et al. (2009), doi:10.1029/2008GC002332"},
        "gvp": {"url": "https://volcano.si.edu/", "layer": "Smithsonian_VOTW_Holocene_Volcanoes"},
        "plates": {"url": "https://github.com/fraxen/tectonicplates", "citation": "Bird (2003), doi:10.1029/2001GC000252"},
        "coast": {"url": "https://www.naturalearthdata.com/", "layer": "ne_50m_coastline"},
    }
    (RAW / "sources.json").write_text(json.dumps(sources, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(facts, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
