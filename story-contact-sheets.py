from pathlib import Path
from PIL import Image, ImageOps, ImageDraw

root=Path(__file__).parent / 'screenshots'
for width in [1440,1280,1024,920]:
    sheet=Image.new('RGB',(1200,700),'#17151e')
    draw=ImageDraw.Draw(sheet)
    for index in range(8):
        image=ImageOps.contain(Image.open(root / f'story-section-{width}-{index}.png').convert('RGB'),(290,315))
        x,y=(index%4)*300+5,(index//4)*350+25
        sheet.paste(image,(x,y));draw.text((x,y-20),f'{width}px section {index}',fill='white')
    sheet.save(root / f'story-section-sheet-{width}.jpg',quality=90)
    cards=[(kind,index) for kind,count in [('foundation',3),('contributor',3),('release',5)] for index in range(1,count+1)]
    sheet=Image.new('RGB',(1320,1000),'#17151e')
    draw=ImageDraw.Draw(sheet)
    for col,(kind,index) in enumerate(cards):
        image=ImageOps.contain(Image.open(root / f'story-card-{width}-{kind}-{index}.png').convert('RGB'),(210,450))
        x,y=(col%6)*220+5,(col//6)*500+25
        sheet.paste(image,(x,y));draw.text((x,y-20),f'{width}px {kind} {index}',fill='white')
    sheet.save(root / f'story-card-sheet-{width}.jpg',quality=90)
print('Created four section-view and four all-card contact sheets.')
