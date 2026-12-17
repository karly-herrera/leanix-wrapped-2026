"""Conservative contrast checks across entire text bounds on actual text-hidden Chrome pixels."""
import json
import math
from pathlib import Path
from PIL import Image

root = Path(__file__).parent
runs = json.loads((root / 'screenshots/qa-canvas-backgrounds.json').read_text())

def luminance(color):
    channels = [c / 255 for c in color]
    channels = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels]
    return sum(c * w for c, w in zip(channels, [.2126, .7152, .0722]))

results = []
for run in runs:
    image = Image.open(root / run['path']).convert('RGB')
    areas = []
    for area in run['areas']:
        box = [math.ceil(area['box'][0]), math.ceil(area['box'][1]), math.floor(area['box'][2]), math.floor(area['box'][3])]
        maximum = max(luminance(pixel) for pixel in image.crop(box).getdata())
        contrast = (luminance(area['color']) + .05) / (maximum + .05)
        assert contrast >= 4.5, f"{run['path']} {area['text']}: {contrast:.2f}:1"
        areas.append({'text':area['text'],'minimumContrast':round(contrast,2),'brightestBackgroundLuminance':round(maximum,4)})
    results.append({**{k:v for k,v in run.items() if k != 'areas'},'areas':areas})
(root / 'screenshots/qa-canvas-contrast.json').write_text(json.dumps(results,indent=2))
print(f"PASS: {len(runs)} Chrome canvases; minimum contrast {min(a['minimumContrast'] for r in results for a in r['areas'])}:1 over complete text bounds, across four widths and six fluid-art phases.")
