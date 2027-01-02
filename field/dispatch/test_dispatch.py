"""Standard-library checks on public fixtures, independent of the Node host."""
import copy
import itertools
import json
import runpy
import unittest
from pathlib import Path
from types import SimpleNamespace


HERE = Path(__file__).resolve().parent
EXAMPLES = HERE.parent / "example"
RELAY = HERE.parent / "relay" / "example"
operation = runpy.run_path(str(HERE / "check.py"))
digest = operation["digest"]
align = operation["align"]
check = operation["check_dispatch"]


class MemoryFile:
    """Serve modified bytes entirely in memory."""
    def __init__(self, obj):
        self.data = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False).encode("utf-8")

    def stat(self):
        return SimpleNamespace(st_size=len(self.data))

    def read_bytes(self):
        return self.data

    def read_text(self, encoding):
        return self.data.decode(encoding)


def packet(reply, **changes):
    value = {**reply, **changes}
    del value["digest"]
    value["digest"] = digest(value)
    return value


class Dispatch(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads((RELAY / "Plan.json").read_bytes())
        self.reply = json.loads((RELAY / "Reply.json").read_bytes())
        self.rows = self.reply["readings"]
        self.final = json.loads((EXAMPLES / "Repeat-receipt.json").read_bytes())

    def compare(self, **changes):
        args = dict(decisions=EXAMPLES / "Decisions.json", plan=RELAY / "Plan.json",
                    reply=RELAY / "Reply.json", receipt=EXAMPLES / "Repeat-receipt.json",
                    workbook=EXAMPLES / "After-repeats.xlsx")
        args.update({k: MemoryFile(v) for k, v in changes.items()})
        return check(**args)

    def test_public_reconstruction(self):
        report = self.compare()
        self.assertTrue(report["matches"])
        self.assertEqual([r["replyPosition"] for r in report["mapping"]], [3, 2, 1])
        self.assertEqual(report["verifiedExport"]["before"], dict(kept=15, repeats=[450, 750, 850], g=9.8280141173))
        self.assertEqual(report["verifiedExport"]["after"], dict(kept=18, repeats=[], g=9.8245121127))

    def test_every_complete_and_partial_order(self):
        for k in range(1, 4):
            for order in itertools.permutations(self.rows, k):
                with self.subTest(k=k, ids=[r["id"] for r in order]):
                    candidate = packet(self.reply, readings=list(order))
                    self.assertEqual(align(self.plan, candidate), sorted(order, key=lambda r: r["id"]))
                    result = self.compare(reply=candidate)
                    self.assertEqual(result["status"], "MATCH" if k == 3 else "DIFFERENT_COVERAGE")
                    self.assertEqual(result["matches"], k == 3)

    def test_different_plan_stops_before_mapping(self):
        other = packet(self.reply, plan="1" * 64)
        result = self.compare(reply=other)
        self.assertEqual(result["status"], "WRONG_PLAN")
        self.assertFalse(result["matches"])
        self.assertEqual(result["mapping"], [])

    def test_recomputed_reply_identifies_the_exact_changed_cell(self):
        for field, value, ref in (("cycles", "19", "C37"), ("seconds", "36.89", "D37"),
                                  ("note", "计时另核", "E37")):
            with self.subTest(field=field):
                changed = [{**self.rows[0], field: value}, *self.rows[1:]]
                result = self.compare(reply=packet(self.reply, readings=changed))
                self.assertEqual(result["status"], "READING_DIFFERS")
                self.assertEqual(result["differences"], [{"id": "R003", "field": field, "cell": "Trials!" + ref}])

    def test_invalid_even_with_a_recomputed_digest(self):
        for change in ({"id": "R001"}, {"id": "R123"}, {"length": "750"}, {"cycles": "1.5"},
                       {"cycles": "0"}, {"cycles": "9007199254741000"}, {"cycles": 20},
                       {"seconds": "-2"}, {"seconds": "1e2"}, {"seconds": "1.234567890123456"},
                       {"note": "a\nb"}, {"note": "学" * 241}, {"note": "🕒" * 121}, {"choice": "use"}):
            with self.subTest(change=change):
                rows = [{**self.rows[0], **change}, *self.rows[1:]]
                with self.assertRaises(ValueError):
                    align(self.plan, packet(self.reply, readings=rows))
        with self.assertRaises(ValueError):
            align(self.plan, packet(self.reply, readings=[]))

    def test_plan_reply_and_workbook_integrity(self):
        with self.assertRaisesRegex(ValueError, "Reply digest"):
            self.compare(reply={**self.reply, "readings": self.rows[::-1]})
        with self.assertRaisesRegex(ValueError, "Plan differs"):
            self.compare(plan={**self.plan, "demo": 1})
        with self.assertRaisesRegex(ValueError, "Repeated JSON"):
            self.compare(reply=b'{"schema":"repeated","schema":"repeated"}')
        with self.assertRaisesRegex(ValueError, "teaching export"):
            self.compare(workbook=(EXAMPLES / "After-repeats.xlsx").read_bytes() + b"extra")

    def test_parent_and_child_stay_separate(self):
        changed = copy.deepcopy(self.final)
        changed["history"][0]["draft"]["items"][0]["choice"] = "hold"
        with self.assertRaisesRegex(ValueError, "Original review"):
            self.compare(receipt=changed)
        changed = copy.deepcopy(self.final)
        changed["ledger"][0]["result"]["accepted"] = 19
        with self.assertRaisesRegex(ValueError, "Stored total or fit"):
            self.compare(receipt=changed)
        changed = copy.deepcopy(self.final)
        changed["ledger"][0]["draft"]["items"][0]["choice"] = "hold"
        with self.assertRaisesRegex(ValueError, "Decision digest"):
            self.compare(receipt=changed)


if __name__ == "__main__":
    unittest.main()
