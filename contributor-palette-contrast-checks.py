"""Conservative pixel contrast over the actual card text reading zones."""
import json
import math
import re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
cards = json.loads((ROOT / 'screenshots/contributor-palette-reading-zones.json').read_text())

def luminance(rgb):
    linear = [value / 255 / 12.92 if value / 255 <= .04045 else ((value / 255 + .055) / 1.055) ** 2.4 for value in rgb[:3]]
    return sum(value * weight for value, weight in zip(linear, [.2126, .7152, .0722]))

for card in cards:
    image = Image.open(ROOT / card['image']).convert('RGB')
    for zone in card['zones']:
        foreground = luminance([int(value) for value in re.findall(r'\d+', zone['color'])[:3]])
        ratios = []
        for rect in zone['rectangles']:
            for y in range(max(0, math.ceil(rect['y'])), min(image.height, math.floor(rect['y'] + rect['height']))):
                for x in range(max(0, math.ceil(rect['x'])), min(image.width, math.floor(rect['x'] + rect['width']))):
                    background = luminance(image.getpixel((x, y)))
                    ratios.append((max(foreground, background) + .05) / (min(foreground, background) + .05))
        minimum = min(ratios)
        threshold = 3 if zone['selector'] == 'h3' else 4.5
        assert minimum >= threshold, f"{card['name']} {zone['selector']}: {minimum:.2f}:1 below {threshold}:1"
        print(f"PASS {card['name']} {zone['selector']}: minimum {minimum:.2f}:1")
