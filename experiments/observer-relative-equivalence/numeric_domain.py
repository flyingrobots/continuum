"""The only way into Axio's jcs.py and evaluator.py: refuse numbers this lab does not use.

jcs.py is an unmodified copy. It writes an integer with all its decimal digits, while
RFC 8785 writes the nearest IEEE-754 double. The two agree up to 2**53 and can differ
beyond it. The lab stays far inside, and this module makes that a checked fact.
Widen the range if an extension needs it, but never past 2**53 - 1.
"""
import jcs

# The smallest and the largest integer the complete lab encodes or evaluates.
MIN, MAX = -1, 36864

class OutsideDomain(ValueError):
    """A number that this lab must not hand to Axio's files."""

def checked(value):
    """Return the value, or raise if it holds a float or an integer outside the domain."""
    if isinstance(value, float):
        raise OutsideDomain(f'{value!r}: the lab uses integers only')
    if isinstance(value, int) and not isinstance(value, bool) and not MIN <= value <= MAX:
        raise OutsideDomain(f'{value} is outside the numeric domain [{MIN}, {MAX}]')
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
    import evaluator
    reached = []
    jcs.canonicalize_bytes = evaluator.evaluate_document = reached.append
    allowed = [MIN, MAX, True, None, 'text']
    encode(allowed)
    evaluate(allowed)
    if reached != [allowed, allowed]:
        raise SystemExit('A value inside the domain did not reach Axio')
    for enter in (encode, evaluate):
        for bad in (MIN - 1, MAX + 1, [[2**53 + 1]], {'grant': {'last_tick': 10**21}}, {'x': 1.0}):
            try:
                enter(bad)
            except OutsideDomain:
                pass
            else:
                raise SystemExit(f'{enter.__name__} accepted {bad!r}')
    if len(reached) != 2:
        raise SystemExit('A refused value reached Axio')
    print(f'Integers outside [{MIN}, {MAX}] and all floats are refused before Axio sees them')
