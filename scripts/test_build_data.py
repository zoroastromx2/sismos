#!/usr/bin/env python3
"""Pruebas mínimas de la escritura atómica y el intercambio del directorio de datos."""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import build_data


class BuildAtomicTest(unittest.TestCase):
    def test_cache_ok_rejects_broken_files(self):
        with tempfile.TemporaryDirectory() as td:
            d = Path(td)
            ok = d / "ok.json"
            ok.write_text('{"a": 1}', encoding="utf-8")
            bad = d / "bad.json"
            bad.write_text('{"a":', encoding="utf-8")
            xyz = d / "slab.xyz"
            xyz.write_text("1,2,3\n" * 100, encoding="utf-8")
            self.assertTrue(build_data.cache_ok(ok))
            self.assertFalse(build_data.cache_ok(bad))
            self.assertFalse(build_data.cache_ok(xyz, ".xyz"))

    def test_write_atomic(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "out.txt"
            build_data.write_atomic(p, "hola")
            self.assertEqual(p.read_text(encoding="utf-8"), "hola")
            self.assertFalse((Path(td) / "out.txt.tmp").exists())

    def _run_main(self, root, fake_build):
        old = (build_data.ROOT, build_data.OUT, build_data.build_outputs, sys.argv)
        build_data.ROOT = root
        build_data.OUT = root / "site" / "data"
        build_data.build_outputs = fake_build
        sys.argv = ["build_data.py"]
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                build_data.main()
        finally:
            build_data.ROOT, build_data.OUT, build_data.build_outputs, sys.argv = old

    def test_failed_build_keeps_old_data(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            out = root / "site" / "data"
            out.mkdir(parents=True)
            (out / "scene.json").write_text("old", encoding="utf-8")

            def boom(_force):
                raise RuntimeError("fallo simulado")

            with self.assertRaises(RuntimeError):
                self._run_main(root, boom)
            self.assertEqual((out / "scene.json").read_text(encoding="utf-8"), "old")
            self.assertFalse((root / "site" / ".data_stage").exists())
            self.assertFalse((root / "site" / ".data_prev").exists())

    def test_success_swaps_stage(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            out = root / "site" / "data"
            out.mkdir(parents=True)
            (out / "old.json").write_text("old", encoding="utf-8")

            def fake(_force):
                (build_data.OUT / "new.json").write_text("new", encoding="utf-8")
                return {"ok": True}

            self._run_main(root, fake)
            self.assertTrue((out / "new.json").exists())
            self.assertFalse((out / "old.json").exists())
            self.assertFalse((root / "site" / ".data_stage").exists())
            self.assertFalse((root / "site" / ".data_prev").exists())

    def test_pager_xml_and_json_bins(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            raw, out = root / "raw", root / "out"
            (raw / "details").mkdir(parents=True)
            (raw / "pager").mkdir()
            out.mkdir()
            detail = lambda contents, props: {"properties": {"products": {"losspager": [{
                "properties": props, "contents": contents}]}}}
            (raw / "details" / "jsonid.geojson").write_text(json.dumps(detail(
                {"json/exposures.json": {"url": "http://example/e.json"}},
                {"alertlevel": "green", "maxmmi": "4.0"})), encoding="utf-8")
            (raw / "pager" / "jsonid_exposures.json").write_text(json.dumps({
                "population_exposure": {"mmi": [1, 2, 3, 4, 5, 6], "aggregated_exposure": [0, 10, 20, 30, 40, 50]}
            }), encoding="utf-8")
            (raw / "details" / "xmlid.geojson").write_text(json.dumps(detail(
                {"exposure.xml": {"url": "http://example/e.xml"}},
                {"alertlevel": "yellow", "maxmmi": "9.0"})), encoding="utf-8")
            (raw / "pager" / "xmlid_exposure.xml").write_text(
                '<exposure><features>'
                '<feature><measure type="population" value="100"/><measure type="MMI" value="8.6"/></feature>'
                '<feature><measure type="population" value="50"/><measure type="MMI" value="7.2"/></feature>'
                '</features></exposure>', encoding="utf-8")
            rows = [
                (0, "jsonid", 6.0, 10, 15, -95, "", ""),
                (1, "xmlid", 6.5, 10, 15, -95, "", ""),
            ]
            old = (build_data.RAW, build_data.OUT)
            build_data.RAW, build_data.OUT = raw, out
            try:
                with contextlib.redirect_stdout(io.StringIO()):
                    res = build_data.build_pager(rows, force=False)
            finally:
                build_data.RAW, build_data.OUT = old
            self.assertEqual(res, {"count": 2})
            p = json.loads((out / "pager.json").read_text(encoding="utf-8"))["events"]
            self.assertEqual(p["0"]["src"], "json")
            self.assertEqual(p["0"]["alert"], "green")
            self.assertEqual(p["0"]["mmi"][5], 50)
            self.assertEqual(p["1"]["src"], "xml")
            self.assertEqual(p["1"]["alert"], "yellow")
            self.assertEqual(p["1"]["mmi"][7], 100)  # MMI 8.6 -> piso VIII
            self.assertEqual(p["1"]["mmi"][6], 50)   # MMI 7.2 -> piso VII
            self.assertEqual(sum(p["1"]["mmi"]), 150)

    def test_gvp_dates_clamp_invalid_days(self):
        d = build_data.utc_date(2020, 4, 31)
        self.assertEqual((d.year, d.month, d.day), (2020, 4, 30))
        self.assertEqual(build_data.utc_date(2021, 2, 30).day, 28)

    def test_ensure_raw_marks_dirty_downloads(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            raw = root / "data" / "raw"
            old = (build_data.ROOT, build_data.RAW, list(build_data.DOWNLOADED))
            build_data.ROOT, build_data.RAW = root, raw
            try:
                class Resp:
                    content = b'{"ok": true}'
                    def raise_for_status(self):
                        pass
                with mock.patch.object(build_data.requests, "get", return_value=Resp()):
                    with contextlib.redirect_stdout(io.StringIO()):
                        p = build_data.ensure_raw("https://example.test/x.json", raw / "x.json", force=True)
                self.assertTrue(p.exists())
                self.assertTrue((raw / build_data.DOWNLOADS_DIRTY).exists())
            finally:
                build_data.ROOT, build_data.RAW, build_data.DOWNLOADED[:] = old

    def test_generated_artifacts(self):
        data_dir = Path(__file__).resolve().parent.parent / "site" / "data"
        models = json.loads((data_dir / "ruptures.json").read_text(encoding="utf-8"))["models"]
        self.assertEqual(len(models), 9)
        self.assertIn("us2000ahv0", {m["id"] for m in models})
        total = 0
        for m in models:
            self.assertNotIn("patches", m)
            self.assertGreater(m["patchCount"], 0)
            full = json.loads((data_dir / f"rupture_{m['id']}.json").read_text(encoding="utf-8"))
            self.assertEqual(len(full["patches"]), m["patchCount"])
            self.assertGreater(full["maxSlip"], 0)
            self.assertGreater(full["duration"], 0)
            total += m["patchCount"]
        self.assertEqual(total, 3184)
        pager = json.loads((data_dir / "pager.json").read_text(encoding="utf-8"))["events"]
        self.assertEqual(len(pager), 46)
        self.assertEqual({v["src"] for v in pager.values()}, {"json", "xml"})
        scene = json.loads((data_dir / "scene.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(scene["slab"]["validCells"], 22000)
        self.assertIn("built", scene)


if __name__ == "__main__":
    unittest.main()
