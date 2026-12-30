import tempfile
import unittest
from pathlib import Path

from gtm.cycle import Cycle
from gtm.desk import Desk
from gtm.steps import Problem


class MustRead(unittest.TestCase):
    """An agent once said nobody had asked for the feature. It had never opened the feedback."""

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.desk = Desk.new(Path(self.folder.name) / "desk.db")
        self.step = {"runs": [], "moves": [], "sent_back": []}

    def tearDown(self):
        self.desk.close()
        self.folder.cleanup()

    def cycle(self, reads_on_try):
        self.prompts = []

        def agent(name, prompt, schema, on_move, **more):
            self.prompts.append(prompt)
            if len(self.prompts) >= reads_on_try:
                on_move({"type": "call", "tool": "customer-records.read_feedback"})
            return {"messages": []}, {"agent": name, "usd": 0, "seconds": 0}

        return Cycle(self.desk, {"steps": []}, agent=agent)

    def test_a_guess_is_sent_back(self):
        self.assertEqual(self.cycle(2).ask(self.step, "request-finder", "Find them", {}), {"messages": []})
        self.assertIn("never used read_feedback", self.prompts[1])
        self.assertEqual(len(self.step["sent_back"]), 1)

    def test_it_stops_after_three_guesses(self):
        with self.assertRaises(Problem):
            self.cycle(9).ask(self.step, "request-finder", "Find them", {})
        self.assertEqual(len(self.prompts), 3)


if __name__ == "__main__":
    unittest.main()
