"""Test against the actual reviewed 1.30.22 source files, not fake apps."""
import os
import sys
import unittest
from pathlib import Path
from contextlib import redirect_stdout
from io import StringIO
from sync_shared_editions import (BLOCKS, check, generate, read, replace_version,
                                  derive_ios, region, skeleton, version)

class SharedEditionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.free, cls.pro, cls.ios = [read(os.environ[k]) for k in ("OD_FREE","OD_PRO","OD_IOS")]
    def quiet(self, fn, *args):
        with redirect_stdout(StringIO()):
            return fn(*args)
    def test_actual_release(self):
        self.quiet(check, self.free, self.pro, self.ios)
    def test_no_change_is_byte_identical(self):
        p,i=self.quiet(generate,self.free,self.free,self.pro,self.ios)
        self.assertEqual(p,self.pro)
        self.assertEqual(i,self.ios)
    def test_single_change_propagation_and_version(self):
        # This is a synthetic source edit only, never shipped or deployed.
        old=self.free
        current=version(old)
        parts=current.split(".")
        next_version=".".join(parts[:-1]+[str(int(parts[-1])+1)])
        new=replace_version(old,current,next_version)
        marker="function refHasId(text,id){"
        self.assertEqual(new.count(marker),1)
        new=new.replace(marker,marker+"\n  // SYNTHETIC_SHARED_TEST",1)
        pro,ios=self.quiet(generate,old,new,self.pro,self.ios)
        self.assertIn("SYNTHETIC_SHARED_TEST",pro)
        self.assertIn("SYNTHETIC_SHARED_TEST",ios)
        self.assertIn("const PRO_PHOTO_LIMIT=15",pro)
        self.assertIn(f'content="{next_version}"',pro)
        self.assertIn(f'content="{next_version}"',ios)
        self.assertEqual(skeleton(pro),skeleton(self.pro))
    def test_pro_drift_prevents_generation(self):
        drift=self.pro.replace("function refHasId(text,id){","function refHasId(text,id){\n // DRIFT",1)
        with self.assertRaisesRegex(ValueError,"diverges"):
            self.quiet(generate,self.free,self.free,drift,self.ios)
    def test_ios_drift_prevents_generation(self):
        with self.assertRaisesRegex(ValueError,"not an exact"):
            self.quiet(check,self.free,self.pro,self.ios+"\n<!-- DRIFT -->")
    def test_unmanaged_free_change_requires_review(self):
        with self.assertRaisesRegex(ValueError,"outside managed"):
            self.quiet(generate,self.free,self.free.replace("<title>Object Detective</title>","<title>Not the same app</title>",1),self.pro,self.ios)
    def test_missing_anchor_rejected(self):
        with self.assertRaisesRegex(ValueError,"anchor"):
            self.quiet(generate,self.free,self.free.replace("function refWords(s){","function refWordsChanged(s){",1),self.pro,self.ios)

if __name__ == "__main__":
    unittest.main()
