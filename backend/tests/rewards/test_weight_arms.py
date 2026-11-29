import json
import unittest
from pathlib import Path

from app.rewards.reward_spec import validate_spec
from app.rewards.weight_arms import WeightArms

SPEC = json.loads((Path(__file__).resolve().parents[3] / 'configs/reward_spec_example.json').read_text())


class WeightArmsTests(unittest.TestCase):
    def test_arms_are_valid_and_explore_drops_penalties(self):
        arms = WeightArms(SPEC)
        for spec in arms.specs:
            validate_spec(spec)
        self.assertEqual(arms.specs[0], SPEC)
        self.assertEqual(arms.specs[1]['terms']['uncertainty_penalty']['weight'], 0.0)
        self.assertEqual(arms.specs[1]['terms']['diversity_bonus']['weight'], SPEC['terms']['diversity_bonus']['weight'])

    def test_each_arm_is_tried_then_the_better_one_wins(self):
        arms = WeightArms(SPEC)
        known = [0.0, 1.0, 2.0, 3.0]
        self.assertEqual(arms.choose(), 0)
        arms.observe(0, [0.5, 0.5], known)
        self.assertEqual(arms.choose(), 1)
        arms.observe(1, [3.0, 3.0], known)
        self.assertEqual(arms.choose(), 1)
        for _ in range(6):
            arms.observe(0, [0.5, 0.5], known)
            arms.observe(1, [3.0, 3.0], known)
        self.assertEqual(arms.choose(), 1)


if __name__ == '__main__':
    unittest.main()
