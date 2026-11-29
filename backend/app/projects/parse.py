"""Read an uploaded starting sequence and variant list into checked variants."""
import csv
import io
import math
import re

AMINO = set('ACDEFGHIKLMNPQRSTVWY')
MAX_LENGTH = 1000
MAX_VARIANTS = 3000
MAX_MUTATIONS = 12
MUTATION = re.compile(r'([A-Z])(\d+)([A-Z])')


class UploadError(ValueError):
    pass


def clean_sequence(text):
    lines = [line.strip() for line in str(text).splitlines() if line.strip() and not line.startswith('>')]
    sequence = ''.join(lines).upper().replace(' ', '')
    if not sequence or set(sequence) - AMINO:
        raise UploadError('The starting sequence must use only the 20 standard amino-acid letters.')
    if len(sequence) > MAX_LENGTH:
        raise UploadError(f'The starting sequence is longer than {MAX_LENGTH} letters.')
    return sequence


def parse_mutations(text, sequence):
    """Return a canonical key (changes sorted by position, joined by ':') and the variant's full sequence."""
    text = (text or '').strip().upper()
    if text in ('', 'WT'):
        return 'WT', sequence
    letters, seen = list(sequence), set()
    changes = []
    for part in re.split(r'[:,;+\s]+', text):
        found = MUTATION.fullmatch(part)
        if not found:
            raise UploadError(f'"{part}" is not a change like A12G.')
        old, number, new = found.group(1), int(found.group(2)), found.group(3)
        if not 1 <= number <= len(sequence):
            raise UploadError(f'Position {number} is outside the starting sequence (1 to {len(sequence)}).')
        if sequence[number - 1] != old:
            raise UploadError(f'Position {number} is {sequence[number - 1]} in the starting sequence, not {old}.')
        if new not in AMINO or new == old:
            raise UploadError(f'"{part}" does not change the letter to another standard amino acid.')
        if number in seen:
            raise UploadError(f'Position {number} is changed twice in "{text}".')
        seen.add(number)
        changes.append((number, part))
        letters[number - 1] = new
    if len(changes) > MAX_MUTATIONS:
        raise UploadError(f'"{text}" has more than {MAX_MUTATIONS} changes.')
    return ':'.join(part for _, part in sorted(changes)), ''.join(letters)


def parse_upload(sequence, csv_text):
    """Return (sequence, variants) where each variant is {'key', 'sequence', 'score'} and score may be None."""
    lines = str(csv_text).lstrip('\ufeff').splitlines()
    comments = [line.lstrip('# ').strip() for line in lines if line.startswith('#')]
    embedded = next((c.split(':', 1)[1] for c in comments if c.lower().startswith('sequence:')), '')
    sequence = clean_sequence(sequence if str(sequence).strip() else embedded)
    reader = csv.DictReader(io.StringIO('\n'.join(line for line in lines if not line.startswith('#'))))
    columns = {(name or '').strip().lower(): name for name in reader.fieldnames or []}
    if 'mutations' not in columns or 'score' not in columns:
        raise UploadError('The file needs two columns named "mutations" and "score".')
    variants, seen = [], set()
    for line, row in enumerate(reader, start=2):
        try:
            key, full = parse_mutations(row[columns['mutations']], sequence)
        except UploadError as error:
            raise UploadError(f'Row {line}: {error}') from None
        if key in seen:
            raise UploadError(f'Row {line}: "{key}" appears more than once.')
        seen.add(key)
        raw = (row[columns['score']] or '').strip()
        score = None
        if raw:
            try:
                score = float(raw)
            except ValueError:
                raise UploadError(f'Row {line}: score "{raw}" is not a number.') from None
            if not math.isfinite(score):
                raise UploadError(f'Row {line}: score "{raw}" is not a finite number.')
        variants.append({'key': key, 'sequence': full, 'score': score})
        if len(variants) > MAX_VARIANTS:
            raise UploadError(f'The file has more than {MAX_VARIANTS} variants.')
    if not variants:
        raise UploadError('The file has no variants.')
    return sequence, variants
