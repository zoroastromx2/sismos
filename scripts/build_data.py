#!/usr/bin/env python3
"""Descarga las fuentes públicas y construye los archivos de site/data/.

Uso:
    python scripts/build_data.py [--force]

Fuentes: USGS ComCat, Slab2 (región Central America), GMRT, GVP (Smithsonian),
PB2002 (Bird, 2003, vía fraxen/tectonicplates) y Natural Earth.
"""
import argparse
import calendar
import concurrent.futures
import json
import math
import os
import shutil
import struct
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import requests
from osgeo import gdal
from PIL import Image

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
DOWNLOADED = []
DOWNLOADS_DIRTY = ".downloads_dirty"


def mark_download_dirty():
    try:
        (RAW / DOWNLOADS_DIRTY).touch()
    except OSError:
        pass


def write_atomic(path, data):
    """Escribe en un temporal de la misma carpeta y lo renombra al final."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    try:
        if isinstance(data, str):
            tmp.write_text(data, encoding="utf-8")
        else:
            tmp.write_bytes(data)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def cache_ok(path, suffix=None):
    """Comprueba que un archivo crudo en caché se pueda leer y no esté truncado."""
    if not path.exists() or path.stat().st_size == 0:
        return False
    suffix = suffix or path.suffix.lower()
    try:
        if suffix in (".json", ".geojson"):
            json.loads(path.read_text(encoding="utf-8"))
        elif suffix == ".xml":
            ET.fromstring(path.read_bytes())
        elif suffix == ".tif":
            ds = gdal.Open(str(path))
            if ds is None or ds.RasterCount < 1:
                return False
            ds = None
        elif suffix == ".xyz":
            lines = path.read_text(encoding="utf-8").splitlines()
            if len(lines) < 300000:
                return False
            for line in (lines[0], lines[-1]):
                a = line.split(",")
                if len(a) < 3:
                    return False
                float(a[0]), float(a[1]), float(a[2])
        return True
    except Exception:
        return False


def ensure_raw(url, path, params=None, force=False, timeout=240):
    if not force and cache_ok(path):
        return path
    print(f"  descargando {path.relative_to(ROOT)} ...")
    r = requests.get(url, params=params, headers=UA, timeout=timeout)
    r.raise_for_status()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    try:
        tmp.write_bytes(r.content)
        if not cache_ok(tmp, path.suffix.lower()):
            raise ValueError(f"archivo descargado inválido: {url}")
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)
    DOWNLOADED.append(path.relative_to(ROOT).as_posix())
    mark_download_dirty()
    return path


def fetch(url, name, params=None, force=False, timeout=240):
    return ensure_raw(url, RAW / name, params, force, timeout)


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


def slab_xyz_grid(rows, step=0.05, lon0=-113.0, lon1=-79.0, lat0=3.0, lat1=27.0, sign=-1.0):
    """Rejilla (km, ×10) en el orden de la rejilla. La profundidad xyz es negativa; el espesor positivo."""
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
            dep = sign * float(a[2])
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
    dep_path = RAW / "slab2_cam_dep.xyz"
    thk_path = RAW / "slab2_cam_thk.xyz"
    missing_dep = force or not cache_ok(dep_path)
    missing_thk = force or not cache_ok(thk_path)
    if missing_dep or missing_thk:
        item = requests.get("https://www.sciencebase.gov/catalog/item/5aa31127e4b0b1c392ea3e68",
                            params={"format": "json"}, headers=UA, timeout=90).json()
        files = {x["name"]: x["url"] for x in item["files"]}
        if missing_dep:
            dep_path = fetch(files["cam_slab2_dep_02.24.18.xyz"], "slab2_cam_dep.xyz", force=force)
        if missing_thk:
            thk_path = fetch(files["cam_slab2_thk_02.24.18.xyz"], "slab2_cam_thk.xyz", force=force)
    grid = slab_xyz_grid(dep_path.read_text(encoding="utf-8").splitlines(), sign=-1.0)
    thk = slab_xyz_grid(thk_path.read_text(encoding="utf-8").splitlines(), sign=1.0)
    # recorte a la caja: lon -113..-86, lat 27..14 (filas de norte a sur)
    c1 = int(round((-86.0 - (-113.0)) / 0.05)) + 1
    r1 = int(round((27.0 - 14.0) / 0.05)) + 1
    crop = grid[:r1, :c1].copy()
    crop_thk = thk[:r1, :c1].copy()
    assert np.array_equal(crop != -32768, crop_thk != -32768), "máscaras de profundidad y espesor distintas"
    valid = crop[crop != -32768].astype(np.float32) / 10.0
    valid_thk = crop_thk[crop_thk != -32768].astype(np.float32) / 10.0
    max_depth = float(valid.max()) if valid.size else 0.0
    (OUT / "slab.bin").write_bytes(crop.astype("<i2").tobytes())
    (OUT / "slab_thk.bin").write_bytes(crop_thk.astype("<i2").tobytes())
    print(f"  losa: {crop.shape[1]}x{crop.shape[0]} celdas, {valid.size} válidas, prof. máx {max_depth:.1f} km, "
          f"espesor {valid_thk.min():.1f}-{valid_thk.max():.1f} km")
    return {"lon0": -113.0, "lat0": 27.0, "step": 0.05, "cols": int(crop.shape[1]),
            "rows": int(crop.shape[0]), "maxDepth": round(max_depth, 1), "validCells": int(valid.size),
            "thkMin": round(float(valid_thk.min()), 1), "thkMax": round(float(valid_thk.max()), 1)}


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
        if geom is None:
            continue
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


def build_layers(force):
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
                "num": p.get("Volcano_Number"), "name": p.get("Volcano_Name") or "", "lon": lon, "lat": lat,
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


def qform(c, ur, ut, up_):
    mrr, mtt, mpp, mrt, mrp, mtp = c
    return mrr * ur * ur + mtt * ut * ut + mpp * up_ * up_ + 2 * mrt * ur * ut + 2 * mrp * ur * up_ + 2 * mtp * ut * up_


def axis_dir(azimuth, plunge):
    """Dirección (r=arriba, t=sur, p=este) a partir de azimut (° desde norte) y echado."""
    az, pl = math.radians(azimuth), math.radians(plunge)
    north = math.cos(pl) * math.cos(az)
    east = math.cos(pl) * math.sin(az)
    up = -math.sin(pl)
    return up, -north, east


def fault_type(rake):
    a = abs(rake)
    if a <= 45 or a >= 135:
        return "transcurrente"
    return "inversa" if rake > 0 else "normal"


def build_mechanisms(rows, force):
    """Descarga los tensores de momento (M>=6) y dibuja un atlas de bolas de playa.

    Proyección equiárea de la esfera inferior; naranja = cuadrantes comprimidos
    (empuje inicial hacia afuera), claro = dilatados. Convención USGS (r=arriba,
    t=sur, p=este).
    """
    det_dir = RAW / "details"
    det_dir.mkdir(parents=True, exist_ok=True)
    sel = [(i, r[1], r[2]) for i, r in enumerate(rows) if r[2] >= 6.0]

    def fetch_detail(eid):
        url = f"https://earthquake.usgs.gov/earthquakes/feed/v1.0/detail/{eid}.geojson"
        ensure_raw(url, det_dir / f"{eid}.geojson", force=force, timeout=60)

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        list(ex.map(fetch_detail, [x[1] for x in sel]))
    print(f"  mecanismos: {len(sel)} detalles disponibles")

    entries = []
    for i, eid, mag in sel:
        d = json.loads((det_dir / f"{eid}.geojson").read_text(encoding="utf-8"))
        prods = d["properties"].get("products", {}).get("moment-tensor", [])
        pr = next((p for p in prods if "tensor-mrr" in p.get("properties", {})), None)
        if pr is None:
            continue
        pp = pr["properties"]
        comp = [float(pp[f"tensor-{k}"]) for k in ("mrr", "mtt", "mpp", "mrt", "mrp", "mtp")]
        scale = max(abs(c) for c in comp) or 1.0
        comp = [c / scale for c in comp]
        # Convención USGS: los cuadrantes del eje T (q>0) son comprimidos (coloreados)
        # y los del eje P (q<0) dilatados (claros).
        if "p-axis-azimuth" in pp and "t-axis-azimuth" in pp:
            ok = 0
            for axis, sign in (("p", -1), ("t", 1)):
                q = qform(comp, *axis_dir(float(pp[f"{axis}-axis-azimuth"]), float(pp[f"{axis}-axis-plunge"])))
                ok += 1 if q * sign > 0 else 0
            assert ok == 2, f"convención de tensor inesperada en {eid}"
        rake = float(pp.get("nodal-plane-1-rake", 0.0))
        entries.append({
            "i": i, "m": [round(c, 6) for c in comp], "rake": round(rake, 1),
            "type": fault_type(rake), "dc": round(float(pp.get("percent-double-couple") or 0), 2),
        })
    entries.sort(key=lambda e: e["i"])
    print(f"  mecanismos con tensor: {len(entries)}")

    cols, cell, ss = 10, 112, 2
    rown = math.ceil(len(entries) / cols)
    atlas = np.zeros((rown * cell, cols * cell, 4), dtype=np.uint8)
    S = cell * ss
    lin = (np.arange(S) + 0.5) / S * 2 - 1
    xx, yy = np.meshgrid(lin, -lin)  # x = este (derecha), y = norte (arriba)
    rho2 = xx * xx + yy * yy
    inside = rho2 < 1.0
    rho = np.sqrt(np.minimum(rho2, 1.0))
    cos_t = 1.0 - rho2  # equiárea, theta desde la vertical hacia abajo
    sin_t = rho * np.sqrt(np.maximum(0.0, 2.0 - rho2))
    ur, up_, ut = -cos_t, sin_t * xx, -sin_t * yy
    shade = (1.0 - 0.24 * rho2)[..., None]
    rim = (rho > 0.94) & inside
    for k, e in enumerate(entries):
        mrr, mtt, mpp, mrt, mrp, mtp = e["m"]
        s = (mrr * ur * ur + mtt * ut * ut + mpp * up_ * up_
             + 2 * mrt * ur * ut + 2 * mrp * ur * up_ + 2 * mtp * ut * up_)
        col = np.where((s > 0)[..., None], np.array([0.976, 0.573, 0.310]), np.array([0.910, 0.937, 0.947]))
        col = col * shade
        col[rim] = np.array([0.045, 0.070, 0.095])
        rgba = np.dstack([np.clip(col, 0, 1), np.where(inside, 1.0, 0.0)])
        img = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").resize((cell, cell), Image.LANCZOS)
        r, c = divmod(k, cols)
        atlas[(r * cell):((r + 1) * cell), (c * cell):((c + 1) * cell)] = np.asarray(img)
    Image.fromarray(atlas, "RGBA").save(OUT / "mechs.png", optimize=True)
    out = {
        "cols": cols, "rows": rown, "cell": cell,
        "entries": [{"i": e["i"], "type": e["type"], "rake": e["rake"], "dc": e["dc"], "m": e["m"]} for e in entries],
    }
    (OUT / "mechs.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return entries


def build_ruptures(rows, force):
    """Modelos de ruptura finita del USGS (FFM.geojson) para todos los M6+ que los tienen."""
    by_id = {r[1]: i for i, r in enumerate(rows)}
    det_dir = RAW / "details"
    models = []
    for path in sorted(det_dir.glob("*.geojson")):
        eid = path.stem
        if eid not in by_id:
            continue
        d = json.loads(path.read_text(encoding="utf-8"))
        prods = d["properties"].get("products", {}).get("finite-fault", [])
        cand = [p for p in prods if "FFM.geojson" in p.get("contents", {})]
        if not cand:
            continue
        cand.sort(key=lambda p: p.get("properties", {}).get("updateTime", ""))
        ff = cand[-1]
        url = ff["contents"]["FFM.geojson"]["url"]
        ffm_path = RAW / f"ffm_{eid}.geojson"
        ensure_raw(url, ffm_path, force=force, timeout=120)
        gj = json.loads(ffm_path.read_text(encoding="utf-8"))
        patches = []
        for f in gj["features"]:
            p = f["properties"]
            ring = f["geometry"]["coordinates"][0]
            corners = ring[:4]  # [lon, lat, profundidad en metros]
            pts = [[round(float(c[0]), 4), round(float(c[1]), 4), round(float(c[2]) / 1000.0, 2)] for c in corners]
            patches.append({"c": pts, "s": round(float(p["slip"]), 3),
                            "t": round(float(p["trup"]), 1), "r": round(float(p["rise"]), 1)})
        if not patches:
            continue
        patches.sort(key=lambda x: (x["t"], x["s"]))
        max_slip = max(x["s"] for x in patches)
        max_t = max(x["t"] for x in patches)
        max_rise = max(x["r"] for x in patches)
        duration = round(max(x["t"] + x["r"] for x in patches), 1)

        def fnum(v, default=0.0):
            try:
                return float(v)
            except (TypeError, ValueError):
                return default

        fp = ff["properties"]
        ms = d["properties"]["time"]
        origin = datetime.fromtimestamp(ms / 1000.0, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        model = {
            "id": eid, "i": by_id[eid], "title": d["properties"].get("title") or eid,
            "place": rows[by_id[eid]][6],
            "mag": float(d["properties"]["mag"]), "time": ms, "origin": origin,
            "strike": fnum(fp.get("model-strike")), "dip": fnum(fp.get("model-dip")),
            "rake": fnum(fp.get("model-rake")),
            "lengthKm": fnum(fp.get("model-length")), "widthKm": fnum(fp.get("model-width")),
            "depthTopKm": fnum(fp.get("model-top")),
            "maxSlip": max_slip, "maxTrup": max_t, "maxRise": max_rise, "duration": duration,
            "patches": patches,
        }
        models.append(model)
        print(f"  ruptura {eid}: M {model['mag']:.1f}, {len(patches)} parches, "
              f"slip máx {max_slip:.2f} m, duración {duration:.1f} s")
    models.sort(key=lambda m: (m["time"], m["id"]))
    assert len(models) >= 8, f"faltan modelos de ruptura: {len(models)}"
    metas = []
    for m in models:
        full = json.dumps(m, ensure_ascii=False, separators=(",", ":"))
        (OUT / f"rupture_{m['id']}.json").write_text(full, encoding="utf-8")
        metas.append({k: v for k, v in m.items() if k != "patches"} | {"patchCount": len(m["patches"])})
    (OUT / "ruptures.json").write_text(json.dumps({"models": metas}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT / "rupture.json").unlink(missing_ok=True)
    tehu = next(m for m in models if m["id"] == "us2000ahv0")
    summary = {k: tehu[k] for k in ("mag", "strike", "dip", "rake", "lengthKm", "widthKm", "depthTopKm",
                                    "maxSlip", "maxTrup", "duration")}
    summary |= {"patches": len(tehu["patches"]), "models": len(models),
                "events": [{"i": m["i"], "id": m["id"], "mag": m["mag"], "patches": len(m["patches"])} for m in models]}
    print(f"  rupturas: {len(models)} modelos, {sum(len(m['patches']) for m in models)} parches")
    return summary


def build_pager(rows, force):
    """Exposición de población del USGS PAGER (JSON o exposure.xml) para los M6+ que la tienen."""
    out_dir = RAW / "pager"
    out_dir.mkdir(parents=True, exist_ok=True)
    events = {}
    rank = {"green": 1, "yellow": 2, "orange": 3, "red": 4}
    for i, r in enumerate(rows):
        if r[2] < 6.0:
            continue
        eid = r[1]
        det = RAW / "details" / f"{eid}.geojson"
        if not det.exists() or det.stat().st_size == 0:
            continue
        d = json.loads(det.read_text(encoding="utf-8"))
        prods = d["properties"].get("products", {}).get("losspager", [])
        cand = [p for p in prods if "json/exposures.json" in p.get("contents", {}) or "exposure.xml" in p.get("contents", {})]
        if not cand:
            continue
        cand.sort(key=lambda p: p.get("properties", {}).get("updateTime", ""))
        pr = cand[-1]
        cont = pr["contents"]
        pp = pr.get("properties", {})
        alert = (pp.get("alertlevel") or "").strip().lower() or None
        try:
            max_mmi = float(pp["maxmmi"]) if pp.get("maxmmi") not in (None, "") else None
        except (TypeError, ValueError):
            max_mmi = None
        bins = [0.0] * 10
        if "json/exposures.json" in cont:
            src = "json"
            path = out_dir / f"{eid}_exposures.json"
            ensure_raw(cont["json/exposures.json"]["url"], path, force=force, timeout=60)
            ej = json.loads(path.read_text(encoding="utf-8"))
            pe = ej.get("population_exposure", {})
            for m, v in zip(pe.get("mmi", []), pe.get("aggregated_exposure", [])):
                mi = int(m)
                if 1 <= mi <= 10:
                    bins[mi - 1] += float(v)
            if alert is None and "json/alerts.json" in cont:
                ap = out_dir / f"{eid}_alerts.json"
                ensure_raw(cont["json/alerts.json"]["url"], ap, force=force, timeout=60)
                aj = json.loads(ap.read_text(encoding="utf-8"))
                levels = [str(v.get("level", "")).lower() for v in aj.values() if isinstance(v, dict)]
                levels = [lv for lv in levels if lv in rank]
                if levels:
                    alert = max(levels, key=lambda lv: rank[lv])
        else:
            src = "xml"
            path = out_dir / f"{eid}_exposure.xml"
            ensure_raw(cont["exposure.xml"]["url"], path, force=force, timeout=60)
            root = ET.fromstring(path.read_bytes())
            for feat in root.iter():
                if not feat.tag.endswith("feature"):
                    continue
                pop = mmi = None
                for m in feat:
                    if not m.tag.endswith("measure"):
                        continue
                    typ = m.attrib.get("type", "")
                    try:
                        val = float(m.attrib.get("value", "nan"))
                    except ValueError:
                        continue
                    if typ == "population":
                        pop = val
                    elif typ == "MMI":
                        mmi = val
                if pop is not None and mmi is not None and math.isfinite(pop) and math.isfinite(mmi):
                    mi = max(1, min(10, int(math.floor(mmi))))
                    bins[mi - 1] += max(0.0, pop)
        events[str(i)] = {"alert": alert, "maxMmi": None if max_mmi is None else round(max_mmi, 1),
                          "mmi": [int(round(v)) for v in bins], "src": src}
    (OUT / "pager.json").write_text(json.dumps({"events": events}, separators=(",", ":")), encoding="utf-8")
    print(f"  PAGER: {len(events)} eventos con exposición de población")
    return {"count": len(events)}


def utc_date(year, month, day):
    """Fecha UTC válida; un día fuera del mes se ajusta al último día del mes."""
    last = calendar.monthrange(year, month)[1]
    return datetime(year, month, min(day, last), tzinfo=timezone.utc)


def build_eruptions(volcanoes, force):
    """Erupciones del GVP (capa WFS de erupciones holocenas) que tocan 2000-2025."""
    url = "https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows"
    params = {"service": "WFS", "version": "1.0.0", "request": "GetFeature",
              "typeName": "GVP-VOTW:Smithsonian_VOTW_Holocene_Eruptions",
              "outputFormat": "application/json", "maxFeatures": 20000}
    path = fetch(url, "gvp_holocene_eruptions.json", params, force, timeout=240)
    gj = json.loads(path.read_text(encoding="utf-8"))
    by_num = {v.get("num"): i for i, v in enumerate(volcanoes)}

    def date_secs(y, m, d):
        try:
            y = int(y)
        except (TypeError, ValueError):
            return None
        if y < 1000 or y > 2100:
            return None
        try:
            m = int(m) if m not in (None, "", 0) and 1 <= int(m) <= 12 else 1
        except (TypeError, ValueError):
            m = 1
        try:
            d = int(d) if d not in (None, "", 0) and 1 <= int(d) <= 31 else 1
        except (TypeError, ValueError):
            d = 1
        return int((utc_date(y, m, d) - EPOCH).total_seconds())

    start_limit = int((datetime(2026, 1, 1, tzinfo=timezone.utc) - EPOCH).total_seconds())
    end_limit = int((datetime(2000, 1, 1, tzinfo=timezone.utc) - EPOCH).total_seconds())
    out = []
    for f in gj.get("features", []):
        p = f.get("properties", {})
        vi = by_num.get(p.get("Volcano_Number"))
        if vi is None:
            continue
        start = date_secs(p.get("StartDateYear"), p.get("StartDateMonth"), p.get("StartDateDay"))
        if start is None or start >= start_limit:
            continue
        end_year = p.get("EndDateYear")
        end_mod = str(p.get("EndDateYearModifier") or "")
        sy = int(p.get("StartDateYear"))
        if end_year in (None, ""):
            if sy >= 1990:
                ongoing, end = True, start_limit
            else:
                ongoing, end = False, start + 364 * 86400
        elif end_mod in (">", ">=") or int(end_year) >= 2026:
            ongoing, end = True, start_limit
        else:
            ongoing = False
            ey = int(end_year)
            m = p.get("EndDateMonth")
            d = p.get("EndDateDay")
            try:
                m = int(m) if m not in (None, "", 0) and 1 <= int(m) <= 12 else 12
            except (TypeError, ValueError):
                m = 12
            try:
                d = int(d) if d not in (None, "", 0) and 1 <= int(d) <= 31 else 28
            except (TypeError, ValueError):
                d = 28
            end = int((utc_date(ey, m, d) - EPOCH).total_seconds())
            if end < start:
                end = start
        if end <= end_limit or start >= start_limit:
            continue
        vei = p.get("ExplosivityIndexMax")
        try:
            vei = int(vei)
        except (TypeError, ValueError):
            vei = None
        out.append({"v": vi, "from": start, "to": end, "ongoing": ongoing, "vei": vei,
                    "start": str(p.get("StartDateYear")) + ("-" + str(p.get("StartDateMonth")) if p.get("StartDateMonth") else "")
                             + ("-" + str(p.get("StartDateDay")) if p.get("StartDateDay") else "")})
    out.sort(key=lambda e: (e["from"], e["v"]))
    (OUT / "eruptions.json").write_text(json.dumps({"list": out}, separators=(",", ":")), encoding="utf-8")
    hot = sorted({e["v"] for e in out if e["to"] >= int((datetime(2024, 1, 1, tzinfo=timezone.utc) - EPOCH).total_seconds())})
    warm = sorted({e["v"] for e in out} - set(hot))
    names = [volcanoes[i]["name"] for i in hot]
    print(f"  erupciones 2000-2025: {len(out)} en {len({e['v'] for e in out})} volcanes; recientes: {names}")
    return {"count": len(out), "volcanoes": len({e["v"] for e in out}), "hotIdx": hot, "warmIdx": warm}


def build_shakemaps(rows, terrain_meta, terrain_arr, force):
    """ShakeMap (MMI) compacto para los sismos M6+ que lo tienen: grilla + contornos."""
    raw_dir = RAW / "shakemaps"
    raw_dir.mkdir(parents=True, exist_ok=True)
    tm = terrain_meta
    sel = [(i, r[1], r[2]) for i, r in enumerate(rows) if r[2] >= 6.0]
    grids = bytearray()
    events, contours = {}, {}
    for i, eid, mag in sel:
        det = RAW / "details" / f"{eid}.geojson"
        if not det.exists() or det.stat().st_size == 0:
            continue
        d = json.loads(det.read_text(encoding="utf-8"))
        sms = d["properties"].get("products", {}).get("shakemap", [])
        cand = [p for p in sms if "download/coverage_mmi_low_res.covjson" in p.get("contents", {})
                and "download/cont_mmi.json" in p.get("contents", {})]
        if not cand:
            continue
        cand.sort(key=lambda p: p.get("properties", {}).get("process-timestamp", ""))
        p = cand[-1]
        cont = p["contents"]
        cov_path = raw_dir / f"{eid}_cov.json"
        cont_path = raw_dir / f"{eid}_cont.json"
        for path, key in ((cov_path, "download/coverage_mmi_low_res.covjson"), (cont_path, "download/cont_mmi.json")):
            ensure_raw(cont[key]["url"], path, force=force, timeout=90)
        cov = json.loads(cov_path.read_text(encoding="utf-8"))
        reg = cov["ranges"]["MMI"]
        ax = cov["domain"]["axes"]
        x0, x1, nx = float(ax["x"]["start"]), float(ax["x"]["stop"]), int(ax["x"]["num"])
        y0, y1, ny = float(ax["y"]["start"]), float(ax["y"]["stop"]), int(ax["y"]["num"])
        vals = np.array(reg["values"], dtype=np.float64)
        if reg.get("axisNames") == ["x", "y"]:
            vals = vals.reshape(nx, ny).T
        else:
            vals = vals.reshape(ny, nx)
        dx = (x1 - x0) / (nx - 1)
        dy = (y1 - y0) / (ny - 1)
        q = np.clip(np.rint(vals * 10), 0, 127).astype(np.int8)
        offset = len(grids)
        grids.extend(q.tobytes())
        # intensidad máxima sobre tierra (usando la rejilla de terreno)
        lons = x0 + np.arange(nx) * dx
        lats = y0 + np.arange(ny) * dy
        ci = np.rint((lons - tm["lon0"]) / tm["step"]).astype(int)
        ri = np.rint((tm["lat0"] - lats) / tm["step"]).astype(int)
        vc = (ci >= 0) & (ci < tm["cols"])
        vr = (ri >= 0) & (ri < tm["rows"])
        max_land = None
        if vc.any() and vr.any():
            sub_elev = terrain_arr[np.ix_(ri[vr], ci[vc])]
            sub_mmi = vals[np.ix_(vr, vc)]
            mask = sub_elev > 0
            if mask.any():
                max_land = float(sub_mmi[mask].max())
        events[str(i)] = {
            "offset": offset, "cols": nx, "rows": ny,
            "x0": round(x0, 5), "y0": round(y0, 5), "dx": round(dx, 6), "dy": round(dy, 6),
            "maxLand": None if max_land is None else round(max_land, 1),
            "maxGrid": round(float(vals.max()), 1),
            "version": str(p.get("properties", {}).get("version", "")),
            "timestamp": p.get("properties", {}).get("process-timestamp", ""),
        }
        cc = json.loads(cont_path.read_text(encoding="utf-8"))
        lev = []
        for f in cc.get("features", []):
            v = float(f["properties"]["value"])
            if v < 2.5 or v > 9.5:
                continue
            geom = f["geometry"]
            lines = geom["coordinates"] if geom["type"] == "MultiLineString" else [geom["coordinates"]]
            out_lines = []
            for line in lines:
                if len(line) < 2:
                    continue
                arr, last = [], None
                for pt in line:
                    p2 = [round(float(pt[0]), 3), round(float(pt[1]), 3)]
                    if last is None or p2 != last:
                        arr.extend(p2)
                        last = p2
                if len(arr) >= 4:
                    out_lines.append(arr)
            if out_lines:
                lev.append({"v": v, "lines": out_lines})
        contours[str(i)] = lev
    (OUT / "shakemaps.bin").write_bytes(bytes(grids))
    (OUT / "shakemaps.json").write_text(json.dumps({"events": events}, separators=(",", ":")), encoding="utf-8")
    (OUT / "shakemaps_contours.json").write_text(json.dumps(contours, separators=(",", ":")), encoding="utf-8")
    print(f"  sacudida: {len(events)} eventos con ShakeMap, {len(grids) / 1024:.0f} KB de grillas, "
          f"{len((OUT / 'shakemaps_contours.json').read_bytes()) / 1024:.0f} KB de contornos")
    return {"count": len(events)}


def haversine_km(a, b):
    lon1, lat1 = a
    lon2, lat2 = b
    r = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def build_history(force):
    """Secuencia del M 8.0 del 19 de septiembre de 1985 (USGS, 1985-09-19 a 1985-12-31)."""
    url = "https://earthquake.usgs.gov/fdsnws/event/1/query"
    params = {"format": "geojson", "starttime": "1985-09-19T00:00:00", "endtime": "1986-01-01T00:00:00",
              "minmagnitude": MINMAG, "minlatitude": SOUTH, "maxlatitude": NORTH,
              "minlongitude": WEST, "maxlongitude": EAST,
              "eventtype": "earthquake", "orderby": "time-asc"}
    path = fetch(url, "usgs_1985_m45.geojson", params, force)
    gj = json.loads(path.read_text(encoding="utf-8"))
    events = []
    for f in sorted(gj["features"], key=lambda x: x["properties"]["time"]):
        lon, lat, depth = f["geometry"]["coordinates"][:3]
        p = f["properties"]
        events.append({"id": f["id"], "place": p.get("place") or "", "magType": p.get("magType") or "",
                       "mag": float(p["mag"]), "depth": float(depth), "lon": float(lon), "lat": float(lat),
                       "time": int(p["time"])})
    main_idx = next(i for i, e in enumerate(events) if e["id"] == "usp0002jwe")
    after_idx = next(i for i, e in enumerate(events) if e["id"] == "usp0002jyp")

    det = RAW / "details" / "usp0002jwe.geojson"
    ensure_raw("https://earthquake.usgs.gov/earthquakes/feed/v1.0/detail/usp0002jwe.geojson",
               det, force=force, timeout=60)
    dd = json.loads(det.read_text(encoding="utf-8"))
    mech = {}
    fms = dd["properties"].get("products", {}).get("focal-mechanism", [])
    if fms:
        mech[str(main_idx)] = fault_type(float(fms[0]["properties"].get("nodal-plane-1-rake", 0.0)))

    main, aft = events[main_idx], events[after_idx]
    cdmx_km = round(haversine_km((main["lon"], main["lat"]), (-99.1332, 19.4326)))
    t0 = datetime(1985, 9, 19, tzinfo=timezone.utc).timestamp() * 1000
    t1 = datetime(1985, 10, 19, tzinfo=timezone.utc).timestamp() * 1000
    first_month = sum(1 for e in events if t0 <= e["time"] < t1)
    out = {
        "label": "1985", "count": len(events),
        "start": "1985-09-19T00:00:00Z", "end": "1986-01-01T00:00:00Z",
        "ids": [e["id"] for e in events], "places": [e["place"] for e in events],
        "magTypes": [e["magType"] for e in events],
        "lon": [e["lon"] for e in events], "lat": [e["lat"] for e in events],
        "depth": [round(e["depth"], 2) for e in events], "mag": [e["mag"] for e in events],
        "time": [e["time"] for e in events],
        "featured": {"mainshock": main_idx, "aftershock": after_idx},
        "firstMonth": first_month, "cdmxKm": cdmx_km, "mech": mech,
    }
    (OUT / "history1985.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  historia 1985: {len(events)} sismos ({first_month} en el primer mes), M {main['mag']} principal, "
          f"prof. {main['depth']:.1f} km, {cdmx_km} km a CDMX")
    return {"count": len(events), "firstMonth": first_month, "mainIdx": main_idx, "aftershockIdx": after_idx,
            "mainMag": main["mag"], "mainDepth": round(main["depth"], 1), "aftershockMag": aft["mag"],
            "cdmxKm": cdmx_km, "mech": mech}


def build_outputs(force):
    RAW.mkdir(parents=True, exist_ok=True)
    DOWNLOADED.clear()
    downloads_dirty = (RAW / DOWNLOADS_DIRTY).exists()
    print("Construyendo datos de Bajo México")
    rows = build_quakes(force)
    slab = build_slab(force)
    terrain = build_terrain(force)
    terrain_arr = np.frombuffer((OUT / "terrain.bin").read_bytes(), dtype="<i2").reshape(terrain["rows"], terrain["cols"])
    shakemaps = build_shakemaps(rows, terrain, terrain_arr, force)
    volcanoes = build_layers(force)
    eruptions = build_eruptions(volcanoes, force)
    mechs = build_mechanisms(rows, force)
    rupture = build_ruptures(rows, force)
    pager = build_pager(rows, force)
    history1985 = build_history(force)
    built = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    prev_retrieved = None
    try:
        prev_retrieved = json.loads((RAW / "sources.json").read_text(encoding="utf-8")).get("retrieved_utc")
    except Exception:
        pass
    retrieved = built if DOWNLOADED or downloads_dirty or not prev_retrieved else prev_retrieved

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

    dt_list = [EPOCH + timedelta(seconds=int(s)) for s in secs]
    sep19_idx = [i for i, d in enumerate(dt_list) if d.month == 9 and d.day == 19]
    sep19_m7 = [i for i in sep19_idx if mags[i] >= 7]
    m7_idx = [i for i in range(len(rows)) if mags[i] >= 7]
    m7_dates = Counter((dt_list[i].month, dt_list[i].day) for i in m7_idx)
    repeated_dates = {f"{m:02d}-{d:02d}": int(c) for (m, d), c in m7_dates.items() if c > 1}
    day_counts = Counter((d.month, d.day) for d in dt_list)
    max_day, max_day_n = max(day_counts.items(), key=lambda kv: kv[1])
    sep19_n = int(day_counts[(9, 19)])
    n7 = len(m7_idx)
    p_day = 1 / 365
    p_any = 1 - math.prod((365 - i) / 365 for i in range(n7))
    p_fixed_two = 1 - (1 - p_day) ** n7 - n7 * p_day * (1 - p_day) ** (n7 - 1)
    p_fixed_one = 1 - (1 - p_day) ** n7
    sep19_facts = {
        "catalogCount": sep19_n,
        "m7Years": sorted(int(dt_list[i].year) for i in sep19_m7),
        "m7RepeatedDates": repeated_dates,
        "m7Count": n7,
        "maxDay": {"date": f"{max_day[0]:02d}-{max_day[1]:02d}", "count": int(max_day_n)},
        "daysWithMore": int(sum(1 for v in day_counts.values() if v > sep19_n)),
        "pAnyPairSameDay": round(p_any, 3),
        "pFixedDateTwo": round(p_fixed_two, 5),
        "pFixedDateOne": round(p_fixed_one, 3),
    }

    year_counts = Counter(d.year for d in dt_list)
    top_years = sorted(year_counts.items(), key=lambda kv: (-kv[1], kv[0]))
    annual_facts = {
        "average": round(len(rows) / len(year_counts), 1),
        "maxYear": int(top_years[0][0]), "max": int(top_years[0][1]),
        "minYear": int(min(year_counts, key=lambda y: (year_counts[y], y))),
        "min": int(min(year_counts.values())),
        "top": [[int(y), int(c)] for y, c in top_years[:3]],
    }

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
        "faultTypes": {t: sum(1 for e in mechs if e["type"] == t) for t in ("inversa", "normal", "transcurrente")},
        "rupture": rupture,
        "history1985": history1985,
        "sep19": sep19_facts,
        "annual": annual_facts,
        "shakemaps": shakemaps,
        "pager": pager,
        "eruptions": {k: eruptions[k] for k in ("count", "volcanoes", "hotIdx", "warmIdx")},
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
    assert slab.get("validCells", 0) >= 22000, f"cobertura de losa insuficiente: {slab.get('validCells')}"
    assert slab.get("thkMax", 0) > 20 and (OUT / "slab_thk.bin").stat().st_size == (OUT / "slab.bin").stat().st_size, "espesor de losa inesperado"
    assert terrain["cols"] == 641 and terrain["rows"] == 381, "terreno inesperado"
    assert len(volcanoes) == 46, f"volcanes inesperados: {len(volcanoes)}"
    assert {"tehuantepec", "puebla", "michoacan", "sierra2010", "chiapas2025"} <= set(featured), "faltan eventos destacados"
    assert facts["gulf"]["ge70"] == 0 and facts["gulf"]["count"] > 400, "Golfo: se esperaban solo sismos someros"
    assert facts["magDepth"]["m7MaxDepth"] < 50 and facts["magDepth"]["m6Deep"] > 0, "relación magnitud–profundidad inesperada"
    assert facts["y2025"]["shallow"] + facts["y2025"]["intermediate"] == y2025, "2025 no suma"
    assert len(mechs) >= 95, f"faltan mecanismos: {len(mechs)}"
    assert (OUT / "mechs.png").exists() and (OUT / "mechs.png").stat().st_size > 5000, "atlas de mecanismos vacío"
    assert rupture["patches"] == 192 and rupture["duration"] < 120 and rupture["maxSlip"] > 10, "ruptura finita inesperada"
    assert rupture["models"] >= 8, f"faltan modelos de ruptura finita: {rupture['models']}"
    assert pager["count"] >= 40, f"PAGER insuficiente: {pager['count']}"
    assert history1985["count"] == 33 and history1985["firstMonth"] == 18, "serie histórica 1985 inesperada"
    assert history1985["mainMag"] == 8.0 and history1985["aftershockMag"] == 7.6, "magnitudes de 1985 inesperadas"
    assert 370 <= history1985["cdmxKm"] <= 400, "distancia a CDMX inesperada"
    assert sep19_facts["catalogCount"] == 19 and sep19_facts["m7Years"] == [2017, 2022], "19 de septiembre inesperado"
    assert sep19_facts["m7RepeatedDates"].get("09-19") == 2 and sep19_facts["m7RepeatedDates"].get("09-08") == 2, "fechas repetidas inesperadas"
    assert annual_facts["maxYear"] == 2017 and annual_facts["max"] == 282, "año pico inesperado"
    assert annual_facts["minYear"] == 2003 and annual_facts["min"] == 61, "año mínimo inesperado"
    assert annual_facts["average"] == 116.0, "promedio anual inesperado"
    assert shakemaps["count"] >= 70, f"ShakeMaps insuficientes: {shakemaps['count']}"
    assert (OUT / "shakemaps.bin").stat().st_size > 500000, "grillas de sacudida vacías"
    assert eruptions["count"] >= 10 and len(eruptions["hotIdx"]) == 3, "erupciones GVP inesperadas"

    scene = {
        "retrieved": retrieved,
        "built": built,
        "bounds": {"west": WEST, "east": EAST, "south": SOUTH, "north": NORTH},
        "start": START, "end": END, "magMin": MINMAG,
        "count": len(rows),
        "slab": slab, "terrain": terrain,
        "facts": facts, "featured": featured,
    }
    (OUT / "scene.json").write_text(json.dumps(scene, ensure_ascii=False, indent=1), encoding="utf-8")
    sources = {
        "retrieved_utc": retrieved,
        "built_utc": built,
        "usgs": {"url": "https://earthquake.usgs.gov/fdsnws/event/1/query",
                 "params": {"starttime": START, "endtime": END, "minmagnitude": MINMAG,
                            "minlatitude": SOUTH, "maxlatitude": NORTH,
                            "minlongitude": WEST, "maxlongitude": EAST,
                            "eventtype": "earthquake", "orderby": "time-asc"}},
        "slab2": {"url": "https://www.sciencebase.gov/catalog/item/5aa31127e4b0b1c392ea3e68",
                  "citation": "Hayes et al. (2018), Science 362, doi:10.1126/science.aat4723"},
        "gmrt": {"url": "https://www.gmrt.org/services/GridServer",
                 "citation": "Ryan et al. (2009), doi:10.1029/2008GC002332"},
        "pager": {"url": "https://earthquake.usgs.gov/data/pager/",
                  "products": "losspager (json/exposures.json o exposure.xml)"},
        "gvp": {"url": "https://volcano.si.edu/", "layer": "Smithsonian_VOTW_Holocene_Volcanoes"},
        "gvp_eruptions": {"url": "https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows",
                          "layer": "Smithsonian_VOTW_Holocene_Eruptions", "filter": "episodios que tocan 2000-2025"},
        "plates": {"url": "https://github.com/fraxen/tectonicplates", "citation": "Bird (2003), doi:10.1029/2001GC000252"},
        "coast": {"url": "https://www.naturalearthdata.com/", "layer": "ne_50m_coastline"},
    }
    write_atomic(RAW / "sources.json", json.dumps(sources, ensure_ascii=False, indent=1))
    (RAW / DOWNLOADS_DIRTY).unlink(missing_ok=True)
    return facts


def main():
    global OUT
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="redescargar aunque existan los crudos")
    args = ap.parse_args()
    real_out = ROOT / "site" / "data"
    stage = ROOT / "site" / ".data_stage"
    backup = ROOT / "site" / ".data_prev"
    if backup.exists():
        if real_out.exists():
            shutil.rmtree(backup)
        else:
            backup.rename(real_out)
    if stage.exists():
        shutil.rmtree(stage)
    stage.mkdir(parents=True)
    OUT = stage
    published = False
    try:
        facts = build_outputs(args.force)
        if real_out.exists():
            real_out.rename(backup)
        try:
            stage.rename(real_out)
            published = True
        except Exception:
            if backup.exists() and not real_out.exists():
                backup.rename(real_out)
            raise
        shutil.rmtree(backup, ignore_errors=True)
    finally:
        OUT = real_out
        if not published and stage.exists():
            shutil.rmtree(stage, ignore_errors=True)
    print(json.dumps(facts, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
