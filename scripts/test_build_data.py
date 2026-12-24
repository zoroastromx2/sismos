#!/usr/bin/env python3
"""Pruebas mínimas de la escritura atómica y el intercambio del directorio de datos."""
import contextlib
import io
import sys
import tempfile
import unittest
from pathlib import Path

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


if __name__ == "__main__":
    unittest.main()
