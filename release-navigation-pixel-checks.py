import json
import math
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw

root = Path(__file__).parent
runs = json.loads((root / 'screenshots/qa-release-navigation-backgrounds.json').read_text())

def luminance(color):
    c = [v / 255 for v in color]
    c = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
    return sum(v * w for v, w in zip(c, [.2126, .7152, .0722]))

results = []
for run in runs:
    image = Image.open(root / run['path']).convert('RGB')
    areas = []
    for area in run['areas']:
        box = [math.ceil(area['box'][0]), math.ceil(area['box'][1]), math.floor(area['box'][2]), math.floor(area['box'][3])]
        f = luminance(area['color'])
        contrast = min((max(f, luminance(p)) + .05) / (min(f, luminance(p)) + .05) for p in image.crop(box).getdata())
        assert contrast >= 4.5, f"{run['path']} {area['text']}: {contrast:.2f}:1"
        areas.append({'text':area['text'],'minimumContrast':round(contrast,2)})
    results.append({**{k:v for k,v in run.items() if k != 'areas'},'areas':areas})
(root / 'screenshots/qa-release-navigation-contrast.json').write_text(json.dumps(results,indent=2))
for width in [1440,1280,1024,920]:
    sheet = Image.new('RGB',(1400,700),'#17151e')
    draw = ImageDraw.Draw(sheet)
    for i, run in enumerate(r for r in runs if r['width'] == width):
        image = ImageOps.contain(Image.open(root / run['visual']).convert('RGB'),(270,315))
        x, y = (i % 5) * 280 + 5, (i // 5) * 350 + 25
        sheet.paste(image,(x,y));draw.text((x,y-20),f"{width} {run['motion']} {run['index']}",fill='white')
    sheet.save(root / f'screenshots/release-navigation-sheet-{width}.jpg',quality=90)
print(f"PASS: {len(runs)} actual composited Chrome backgrounds; all release values, labels, arrow strokes and positions ≥4.5:1, minimum {min(a['minimumContrast'] for r in results for a in r['areas'])}:1.")
