"""Audit exported GLBs and assemble the Blender studio renders. Requires Pillow."""
from pathlib import Path
import json
import struct

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PROOFS = ROOT.parent / 'verification/models'
NAMES = [
    ('sekunar_pinisi','Sekunar pinisi'), ('perahu_wooden', 'Perahu kayu'),
    ('kampung_stilt_house', 'Rumah panggung'), ('kampung_house_alt','Rumah berjemuran'),
    ('tpi_market_stall', 'Lapak TPI'), ('pln_utility_pole', 'Tiang PLN'),
    ('ncicd_seawall_segment', 'Tanggul laut'), ('langgar_pavilion', 'Langgar'),
    ('pluit_pump_station', 'Rumah pompa'), ('archival_buoy', 'Pelampung arsip')
]
def font(name, size):
    try: return ImageFont.truetype(name,size)
    except OSError: return ImageFont.load_default()

def inspect(file):
    raw=file.read_bytes()
    magic,version,size=struct.unpack_from('<4sII',raw)
    assert magic==b'glTF' and version==2 and len(raw)==size
    data=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
    assert not data.get('images') and not any('uri' in b for b in data['buffers'])
    prim=[p for mesh in data['meshes'] for p in mesh['primitives']]
    totals=[]
    bounds=[]
    for p in prim:
        assert set(('NORMAL','POSITION','COLOR_0')).issubset(p['attributes'])
        assert p.get('mode',4)==4
        pos=data['accessors'][p['attributes']['POSITION']]
        bounds.append((pos['min'],pos['max']))
        totals.append(data['accessors'][p['indices']]['count']//3)
    assert abs(min(lo[1] for lo,hi in bounds))<1e-6
    n=sum(totals)
    assert 0<n<3500
    return n

def orientation_plate():
    folder=PROOFS/'orientation'
    if not folder.exists():
        return
    sheet=Image.new('RGB',(1600,940),'#ecede8')
    d=ImageDraw.Draw(sheet)
    d.text((36,24),'PASANG   /   Face orientation',font=font('DejaVuSerif.ttf',37),fill='#243638')
    d.text((38,78),'Reimported GLBs   •   Two oblique views per object   •   Blue = exterior   •   Red = interior',
           font=font('DejaVuSans.ttf',18),fill='#3b5757')
    counts={}
    for i,(key,title) in enumerate(NAMES):
        x=32+(i%5)*310;y=123+(i//5)*384
        d.text((x,y),title,font=font('DejaVuSerif.ttf',22),fill='#243638')
        for k in range(2):
            path=folder/(key+f'-{k+1}.png')
            img=Image.open(path).convert('RGBA')
            counts[path.name]=sum(1 for r,g,b,a in img.getdata() if a>=128 and r>1.5*b)
            record=img.resize((164,164),Image.Resampling.LANCZOS)
            sheet.paste(record,(x+65,y+28+k*164),record.getchannel('A'))
    sheet.save(PROOFS/'00-face-orientation.png',optimize=True)
    (folder/'red-pixel-counts.json').write_text(json.dumps(counts,indent=2)+'\n')
    assert sum(counts.values())==0,counts

def main():
    W,H=1950,1050
    sheet=Image.new('RGB',(W,H),'#f4f0e6');d=ImageDraw.Draw(sheet)
    serif=font('DejaVuSerif.ttf',49);heading=font('DejaVuSerif.ttf',23)
    mono=font('DejaVuSansMono.ttf',17);sub=font('DejaVuSans.ttf',18)
    ink='#243638';muted='#52625e';line='#b9b9a8'
    d.text((40,27),'PASANG   /   Muara Baru & Penjaringan',font=serif,fill=ink)
    d.text((42,96),'STUDI OBJEK   /   OBJECT STUDIES',font=mono,fill=muted)
    d.text((W-42,96),'MODULE 01     •     BLENDER 4.3',font=mono,fill=muted,anchor='ra')
    d.line((42,130,W-42,130),fill=ink,width=2)
    for i,(key,title) in enumerate(NAMES):
        count=inspect(ROOT/'assets/models'/(key+'.glb'))
        x=40+(i%5)*375;y=151+(i//5)*412
        img=Image.open(PROOFS/(key+'.png')).convert('RGB').resize((342,342),Image.Resampling.LANCZOS)
        sheet.paste(img,(x+12,y))
        d.text((x+12,y+352),title,font=heading,fill=ink)
        d.text((x+12,y+386),f'{count:,} tris',font=mono,fill=muted)
    d.line((42,981,W-42,981),fill=line,width=2)
    d.text((42,1000),'Bentuk rekaan untuk pameran.  /  Authored forms for exhibition. Dimensions are interpretive.',font=sub,fill=muted)
    sheet.save(PROOFS/'00-object-studies.png',optimize=True)
    orientation_plate()
if __name__=='__main__':main()
