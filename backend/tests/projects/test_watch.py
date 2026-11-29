import unittest

from app.projects.watch import assess


def result(score, mean, half=1.0):
    return {'score': score, 'mean': mean, 'lower': mean - half, 'upper': mean + half}


class WatchTest(unittest.TestCase):
    def test_few_results_wait(self):
        verdict = assess([result(1, 1)] * 3)
        self.assertEqual(verdict['status'], 'waiting')
        self.assertIn('2 more results', verdict['reason'])

    def test_accurate_guesses_are_trusted(self):
        verdict = assess([result(i + 0.1, i) for i in range(8)])
        self.assertEqual(verdict['status'], 'trusted')
        self.assertEqual(verdict['coverage'], 1.0)

    def test_misses_with_low_guesses_are_unreliable(self):
        verdict = assess([result(i - 5, i) for i in range(8)])
        self.assertEqual(verdict['status'], 'unreliable')
        self.assertIn('too high', verdict['reason'])

    def test_some_misses_drift(self):
        rows = [result(i, i) for i in range(5)] + [result(i + 9, i) for i in range(3)]
        self.assertEqual(assess(rows)['status'], 'drifting')

    def test_wrong_order_blocks_trust(self):
        rows = [result(10 - i, i, half=20) for i in range(8)]
        verdict = assess(rows)
        self.assertEqual(verdict['status'], 'drifting')
        self.assertIn('order', verdict['reason'])


if __name__ == '__main__':
    unittest.main()
