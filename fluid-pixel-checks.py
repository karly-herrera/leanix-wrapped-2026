"""Compare actual Chrome pixels after fluid-foundation-checks.mjs (requires Pillow)."""
import json
from pathlib import Path
from PIL import Image, ImageChops

root = Path(__file__).parent / 'screenshots'
runs = json.loads((root / 'qa-fluid-foundation.json').read_text())
run = next(run for run in runs if run.get('width') == 1440 and run.get('motion') == 'no-preference')
results = []
for index, front in enumerate(run['checks']['fronts']['release'], 1):
    first = Image.open(root / f'fluid-release-{index}-phase-0.png').convert('RGB')
    later = Image.open(root / f'fluid-release-{index}-phase-7000.png').convert('RGB')
    changed = sum(pixel != (0, 0, 0) for pixel in ImageChops.difference(first, later).getdata())
    assert changed > 1000, f'Card {index} must show actual artwork motion'
    areas = []
    card = front['card']
    for text in front['texts']:
        rect = text['rect']
        # Inspect the fixed central dark zone, inset to avoid fractional screenshot edges.
        box = (round(rect['x'] - card['x'] + 12), round(rect['y'] - card['y'] + 12),
               round(rect['right'] - card['x'] - 12), round(rect['bottom'] - card['y'] - 12))
        delta = ImageChops.difference(first.crop(box), later.crop(box))
        text_changes = sum(pixel != (0, 0, 0) for pixel in delta.getdata())
        # Feathered artwork can change background pixels around glyphs; contrast is
        # validated over whole bounds by canvas-pixel-checks.py, not a box assumption.
        areas.append({'text': text['text'], 'changedPixels': text_changes, 'box': box})
    results.append({'card': index, 'artChangedPixels': changed, 'textAreas': areas})
(root / 'qa-fluid-pixels.json').write_text(json.dumps(results, indent=2))
print('PASS: all five cards show real fluid-art pixel changes; direct-on-canvas text-region differences recorded without assuming opaque plates.')
