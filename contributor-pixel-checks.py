"""Conservative whole-text-bound contrast on actual composited Google Chrome pixels."""
import json
import math
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw

root = Path(__file__).parent
runs = json.loads((root / 'screenshots/qa-contributor-backgrounds.json').read_text())

def luminance(color):
    channels = [c / 255 for c in color]
    linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels]
    return sum(c * w for c, w in zip(linear, [.2126, .7152, .0722]))

results = []
for run in runs:
    image = Image.open(root / run['path']).convert('RGB')
    areas = []
    for area in run['areas']:
        box = [math.ceil(area['box'][0]), math.ceil(area['box'][1]), math.floor(area['box'][2]), math.floor(area['box'][3])]
        maximum = max(luminance(pixel) for pixel in image.crop(box).getdata())
        contrast = (luminance(area['color']) + .05) / (maximum + .05)
        assert contrast >= 4.5, f"{run['path']} {area['text']}: {contrast:.2f}:1"
        areas.append({'text': area['text'], 'minimumContrast': round(contrast, 2)})
    if 'controlAreas' in run:
        controls = Image.open(root / run['controlPath']).convert('RGB')
        for area in run['controlAreas']:
            box = [math.ceil(area['box'][0]), math.ceil(area['box'][1]), math.floor(area['box'][2]), math.floor(area['box'][3])]
            foreground = luminance(area['color'])
            contrast = min((max(foreground, luminance(pixel)) + .05) / (min(foreground, luminance(pixel)) + .05) for pixel in controls.crop(box).getdata())
            assert contrast >= 4.5, f"{run['controlPath']} {area['text']}: {contrast:.2f}:1"
            areas.append({'text': area['text'], 'minimumContrast': round(contrast, 2)})
    results.append({**{k:v for k,v in run.items() if k != 'areas'}, 'areas': areas})
(root / 'screenshots/qa-contributor-contrast.json').write_text(json.dumps(results, indent=2))
for width in [1440, 1280, 1024, 920]:
    sheet = Image.new('RGB', (900, 1020), '#17151e')
    draw = ImageDraw.Draw(sheet)
    for i, run in enumerate(r for r in runs if r['width'] == width):
        image = Image.open(root / run['visual']).convert('RGB')
        image = ImageOps.contain(image, (280, 470))
        x, y = (i % 3) * 300 + 10, (i // 3) * 510 + 30
        sheet.paste(image, (x, y))
        draw.text((x, y - 20), f"{width}px {run['motion']} card {run['index']}", fill='white')
    sheet.save(root / f'screenshots/contributor-direct-sheet-{width}.jpg', quality=90)
    if (root / f'screenshots/contributor-navigation-{width}-reduce-3.png').exists():
        navigation = Image.new('RGB', (900, 1020), '#17151e')
        draw = ImageDraw.Draw(navigation)
        for i, (motion, index) in enumerate((motion, index) for motion in ['no-preference', 'reduce'] for index in [1, 2, 3]):
            image = Image.open(root / f'screenshots/contributor-navigation-{width}-{motion}-{index}.png').convert('RGB')
            image = ImageOps.contain(image, (290, 470))
            x, y = (i % 3) * 300 + 5, (i // 3) * 510 + 30
            navigation.paste(image, (x, y))
            draw.text((x, y - 20), f'{width}px {motion} card {index}', fill='white')
        navigation.save(root / f'screenshots/contributor-navigation-sheet-{width}.jpg', quality=90)
print(f"PASS: {len(runs)} actual Chrome backgrounds; minimum whole-text-bound contrast {min(a['minimumContrast'] for r in results for a in r['areas'])}:1.")
