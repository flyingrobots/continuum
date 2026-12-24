"""The only way into Axio's jcs.py and evaluator.py: refuse numbers this lab does not use.

jcs.py is an unmodified copy. It writes an integer with all its decimal digits, while
RFC 8785 writes the nearest IEEE-754 double. The two agree up to 2**53 and can differ
beyond it. The lab stays far inside, and this module makes that a checked fact.
Widen the range if an extension needs it, but never past 2**53 - 1.
"""
import jcs

# The smallest and the largest integer the complete lab encodes or evaluates.
MIN, MAX = -1, 36864

def checked(value):
    """Return the value, or raise if it holds a float or an integer outside the domain."""
    if isinstance(value, float):
        raise ValueError(f'{value!r}: the lab uses integers only')
    if isinstance(value, int) and not isinstance(value, bool) and not MIN <= value <= MAX:
        raise ValueError(f'{value} is outside the numeric domain [{MIN}, {MAX}]')
    if isinstance(value, dict):
        for item in value.values():
            checked(item)
    elif isinstance(value, (list, tuple)):
        for item in value:
            checked(item)
    return value

def encode(value):
    return jcs.canonicalize_bytes(checked(value))

def evaluate(document):
    import evaluator  # the solver's isolated process has no evaluator
    return evaluator.evaluate_document(checked(document))

if __name__ == '__main__':
    encode([MIN, MAX, True, None, 'text'])
    grant = dict(schema='axio.m0.2.input/1', grant=dict(last_tick=10**21))
    for enter, bad in [(encode, MIN - 1), (encode, MAX + 1), (encode, [[2**53 + 1]]),
                       (encode, {'x': 1.0}), (evaluate, grant)]:
        try:
            enter(bad)
        except ValueError as refusal:
            if 'domain' not in str(refusal) and 'integers only' not in str(refusal):
                raise
        else:
            raise SystemExit(f'{enter.__name__} accepted {bad!r}')
    print(f'Integers outside [{MIN}, {MAX}] and all floats are refused before Axio sees them')
