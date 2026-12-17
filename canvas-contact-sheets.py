"""Assemble every desktop card front from the existing Chrome suite evidence."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).parent / 'screenshots'
fluid = json.loads((root / 'qa-fluid-foundation.json').read_text())
readability = json.loads((root / 'qa-readability.json').read_text())
for run in fluid:
    if 'width' not in run:
        continue
    width = run['width']
    mode = 'normal' if run['motion'] == 'no-preference' else 'reduced'
    cards = []
    for kind in ['foundation','release']:
        for index, front in enumerate(run['checks']['fronts'][kind],1):
            cards.append((kind,index,front['card'],root / f'fluid-{kind}-{width}-{mode}-{index}.png'))
    other = next(r for r in readability if r['width'] == width and r['motion'] == run['motion'])
    for index, front in enumerate(other['checks']['contributorFronts'],1):
        cards.append(('contributor',index,front['card'],root / f'readability-contributor-{width}-{mode}-{index}.png'))
    sheet = Image.new('RGB',(1200,1500),'#25222c')
    draw = ImageDraw.Draw(sheet)
    for n,(kind,index,rect,path) in enumerate(cards):
        image = Image.open(path).convert('RGB').crop(tuple(round(rect[key]) for key in ['x','y','right','bottom']))
        image.thumbnail((280,450))
        x,y = (n % 4)*300,(n // 4)*500
        draw.text((x+12,y+12),f'{kind} {index} / {width} / {mode}',fill='#eee4ff')
        sheet.paste(image,(x+(300-image.width)//2,y+38))
    sheet.save(root / f'canvas-final-{width}-{mode}.png')
print('Created eight desktop contact sheets with all 11 fronts in each motion/width combination.')
