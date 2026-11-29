import unittest

from app.projects.parse import UploadError, clean_sequence, parse_mutations, parse_upload

WT = 'ACDEFGHIKL'


class ParseTest(unittest.TestCase):
    def test_changes_are_sorted_and_applied(self):
        key, sequence = parse_mutations('L10A:A1G', WT)
        self.assertEqual(key, 'A1G:L10A')
        self.assertEqual(sequence, 'GCDEFGHIKA')

    def test_blank_and_wt_mean_the_starting_protein(self):
        self.assertEqual(parse_mutations('', WT), ('WT', WT))
        self.assertEqual(parse_mutations('wt', WT), ('WT', WT))

    def test_bad_changes_are_rejected_with_a_reason(self):
        for text, fragment in [('A2G', 'is C'), ('A11G', 'outside'), ('A1A', 'another'), ('A1G:A1G', 'twice'), ('hello', 'not a change')]:
            with self.assertRaises(UploadError) as raised:
                parse_mutations(text, WT)
            self.assertIn(fragment, str(raised.exception))

    def test_upload_reads_scores_and_blanks(self):
        sequence, variants = parse_upload(WT, 'mutations,score\nA1G,1.5\nC2D,\n')
        self.assertEqual(sequence, WT)
        self.assertEqual([(v['key'], v['score']) for v in variants], [('A1G', 1.5), ('C2D', None)])

    def test_upload_errors_name_the_row(self):
        with self.assertRaisesRegex(UploadError, 'Row 3'):
            parse_upload(WT, 'mutations,score\nA1G,1\nA1G,2\n')
        with self.assertRaisesRegex(UploadError, 'two columns'):
            parse_upload(WT, 'a,b\n1,2\n')
        with self.assertRaisesRegex(UploadError, 'not a number'):
            parse_upload(WT, 'mutations,score\nA1G,high\n')

    def test_sequence_can_come_from_the_file(self):
        sequence, variants = parse_upload('', '# sequence: ACDEFGHIKL\nmutations,score\nA1G,2\n')
        self.assertEqual((sequence, len(variants)), (WT, 1))

    def test_sequence_cleaning(self):
        self.assertEqual(clean_sequence('>name\nACD\nEF'), 'ACDEF')
        with self.assertRaises(UploadError):
            clean_sequence('ACDXZ')


if __name__ == '__main__':
    unittest.main()
