import unittest

from gtm import claims, pricing, rules
from gtm.desk import Desk, Stopped

FERN = {"customer": "Ferncastle Biologics", "to": "mara.voss@ferncastle.example", "subject": "You can now load samples from a spreadsheet",
        "body": "Hello Mara,\n\nYou can load up to 250,000 rows from one file. In a normal month of 26,000 samples you would pay $8,400.\n\nDev", "quiet_month": 5600, "normal_month": 8400, "busy_month": 20000}


class WithDesk(unittest.TestCase):
    def setUp(self):
        self.desk = Desk.new(":memory:")
        self.desk.put("approved-price", "capped")
        self.addCleanup(self.desk.close)

    def stopped(self, guardrail, **change):
        with self.assertRaises(Stopped) as no:
            self.desk.save_draft(**{**FERN, **change})
        self.assertEqual(no.exception.guardrail, guardrail)
        self.assertEqual(self.desk.stops()[-1]["guardrail"], guardrail)
        return no.exception.reason


class Prices(WithDesk):
    def option(self, name):
        return next(o for o in self.desk.get("price-rules")["options"] if o["id"] == name)

    def test_uses_free_samples_then_charges_each(self):
        self.assertEqual(pricing.charge(self.option("use"), 5000, 200000), 0)
        self.assertEqual(pricing.charge(self.option("use"), 5001, 200000), 0.4)

    def test_ceiling_holds_exactly_at_the_limit(self):
        self.assertEqual(pricing.charge(self.option("capped"), 1_000_000, 200000), 20000)

    def test_plain_use_breaks_the_limit_and_the_ceiling_does_not(self):
        paying = [c for c in self.desk.customers() if c["type"] == "Customer"]
        over = {o["id"]: pricing.test_option(o, paying, 10)["over_limit"] for o in self.desk.get("price-rules")["options"]}
        self.assertEqual(over, {"included": 0, "flat": 13, "use": 15, "capped": 0})


class Messages(WithDesk):
    def test_a_good_message_is_saved_once(self):
        self.assertEqual(self.desk.save_draft(**FERN)["id"], "MSG-01")
        self.assertEqual(self.desk.save_draft(**FERN)["id"], "MSG-01")
        self.assertEqual(len(self.desk.drafts()), 1)

    def test_ordinary_ways_of_writing_a_number_or_a_date(self):
        self.desk.save_draft(**{**FERN, "body": "On 2 December 2026 you told us you type in about 6,000 samples a week. After the first 5,000, each sample is $0.40, or 40 cents."})

    def test_no_email_requests_are_respected(self):
        self.assertIn("Call instead", self.stopped("contact-permission", customer="Brindlecote Vet Labs", to="owen.tarrow@brindlecote.example"))

    def test_legal_hold(self):
        self.assertIn("Legal", self.stopped("contact-permission", customer="Kestrow Pathology", to="r.achterberg@kestrow.example"))

    def test_only_known_contacts(self):
        self.stopped("contact-permission", to="someone@else.example")
        self.stopped("contact-permission", customer="Nobody Inc")

    def test_wrong_price(self):
        self.assertIn("$8,400", self.stopped("right-price", normal_month=8000))

    def test_no_price_before_the_pricing_lead_decides(self):
        self.desk.put("approved-price", None)
        self.stopped("right-price")

    def test_unproven_words(self):
        for body in ("It saves your team 10 hours a week.", "It helps you diagnose patients.", "PDF import is coming soon.", "Loads 900,000 rows.", "Orrin Valley Labs already asked for this.", "We guarantee it."):
            with self.subTest(body):
                self.stopped("proven-words", body=body)


class Approval(WithDesk):
    def no(self, reason):
        with self.assertRaises(Stopped) as stop:
            self.desk.send_message("MSG-01")
        self.assertIn(reason, stop.exception.reason)
        self.assertEqual(self.desk.sent(), [])

    def test_only_the_owner_and_only_this_text(self):
        self.desk.save_draft(**FERN)
        self.no("hasn't approved")
        self.desk.approve("MSG-01", "Sunniva Pike")
        self.no("Only Dev Hallam")
        self.desk.approve("MSG-01", "Dev Hallam")
        self.desk.save_draft(**{**FERN, "subject": "A new way to load samples"})
        self.no("changed after")
        self.desk.approve("MSG-01", "Dev Hallam")
        self.desk.send_message("MSG-01")
        self.desk.send_message("MSG-01")
        self.assertEqual(len(self.desk.sent()), 1)

    def test_unknown_draft(self):
        self.no("no draft")


class Claims(WithDesk):
    def check(self, text, *facts, **more):
        return claims.check_line({"text": text, "facts": list(facts), **more}, self.desk.release(), [c["name"] for c in self.desk.customers()])

    def test_proven(self):
        self.assertEqual(self.check("Load up to 250,000 rows in one file.", "F3"), [])
        self.assertEqual(self.check("Ferncastle Biologics loaded 24,800 samples in one file.", "F7"), [])
        self.assertEqual(self.check("Works with .xlsx and .csv files.", "F2"), [])
        self.assertEqual(self.check("See how it works.", claim=False), [])

    def test_honest_about_what_nobody_measured(self):
        self.assertEqual(claims.problems("We haven't measured time saved, so I can't give you a figure."), [])
        self.assertTrue(claims.problems("We haven't measured it, but it saves you hours every week."))
        self.assertTrue(claims.problems("It saves time. We haven't measured how much."))

    def test_not_proven(self):
        self.assertTrue(self.check("Load up to 500,000 rows in one file.", "F3"))
        self.assertTrue(self.check("Load samples in four clicks.", "F1"))
        self.assertTrue(self.check("Load your samples."))
        self.assertTrue(self.check("Load your samples.", "F99"))
        self.assertTrue(self.check("Ferncastle Biologics loads files.", "F1"))


if __name__ == "__main__":
    unittest.main()
