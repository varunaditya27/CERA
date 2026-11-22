"""Repair by evidence: choose between reward weight settings by the lift their batches produced (UCB1)."""
import copy
import math
import statistics

EXPLORATION = 0.5


class WeightArms:
    def __init__(self, spec):
        explore = copy.deepcopy(spec)
        explore['terms']['uncertainty_penalty']['weight'] = 0.0
        explore['terms']['distance_penalty']['weight'] = 0.0
        self.specs = [copy.deepcopy(spec), explore]
        self.lifts = [[], []]

    def choose(self):
        for arm, lifts in enumerate(self.lifts):
            if not lifts:
                return arm
        total = sum(map(len, self.lifts))
        scores = [statistics.fmean(lifts) + EXPLORATION * math.sqrt(2 * math.log(total) / len(lifts))
                  for lifts in self.lifts]
        return max(range(len(self.specs)), key=lambda arm: (scores[arm], -arm))

    def observe(self, arm, batch_scores, known_scores):
        spread = statistics.pstdev(known_scores) or 1.0
        self.lifts[arm].append((statistics.fmean(batch_scores) - statistics.fmean(known_scores)) / spread)
