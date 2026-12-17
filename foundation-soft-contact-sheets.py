"""Small contact sheets for desktop visual inspection, without page-length captures."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).parent / 'screenshots'
fluid = json.loads((root / 'qa-fluid-foundation.json').read_text())
readability = json.loads((root / 'qa-readability.json').read_text())
for width in [1440, 1280, 1024, 920]:
    sheet = Image.new('RGB', (960, 880), '#25222c')
    draw = ImageDraw.Draw(sheet)
    for row, motion in enumerate(['no-preference', 'reduce']):
        for index in range(1, 4):
            image = Image.open(root / f'foundation-soft-{width}-{motion}-{index}.png').convert('RGB')
            image.thumbnail((280, 405))
            x, y = (index - 1) * 320, row * 440
            draw.text((x + 12, y + 8), f'{width} / {motion} / {index}', fill='#eee4ff')
            sheet.paste(image, (x + (320 - image.width)//2, y + 30))
    sheet.save(root / f'foundation-soft-sheet-{width}.jpg', quality=85)
    sheet = Image.new('RGB', (1000, 750), '#25222c')
    draw = ImageDraw.Draw(sheet)
    for row, motion in enumerate(['no-preference', 'reduce']):
        mode = 'normal' if motion == 'no-preference' else 'reduced'
        run = next(r for r in fluid if r.get('width') == width and r['motion'] == motion)
        other = next(r for r in readability if r['width'] == width and r['motion'] == motion)
        cards = []
        for index, front in enumerate(other['checks']['contributorFronts'], 1):
            cards.append(('contributor', index, front['card'], f'readability-contributor-{width}-{mode}-{index}.png'))
        for index, front in enumerate(run['checks']['fronts']['release'], 1):
            cards.append(('release', index, front['card'], f'fluid-release-{width}-{mode}-{index}.png'))
        for col, (kind, index, rect, name) in enumerate(cards):
            image = Image.open(root / name).convert('RGB').crop(tuple(round(rect[key]) for key in ['x','y','right','bottom']))
            image.thumbnail((115, 330))
            x, y = col * 125, row * 375
            draw.text((x + 3, y + 8), f'{kind[:3]} {index} {mode[:3]}', fill='#eee4ff')
            sheet.paste(image, (x + (125 - image.width)//2, y + 28))
    sheet.save(root / f'foundation-soft-regression-sheet-{width}.jpg', quality=85)
print('Created four compact foundation and four unchanged-card regression sheets.')
