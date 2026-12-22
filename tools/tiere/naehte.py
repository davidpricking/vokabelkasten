# Textur-Inseln im glb nach außen ausdehnen (Hintergrund weiß/schwarz -> Nachbarfarbe), gegen helle Nähte bei Mipmaps
import json,struct,sys,io,numpy as np
from PIL import Image, ImageFilter
src,out=sys.argv[1],sys.argv[2]
f=open(src,'rb').read(); n=struct.unpack('<I',f[12:16])[0]; j=json.loads(f[20:20+n]); b=bytearray(f[20+n+8:])
chunks=[]; 
for bi,bv in enumerate(j['bufferViews']): chunks.append(bytes(b[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]))
for im in j['images']:
  bv=im['bufferView']; I=Image.open(io.BytesIO(chunks[bv])).convert('RGB'); a=np.asarray(I).astype(np.int16)
  # gültig = Pixel, die von einem Dreieck abgedeckt werden: Maske aus UVs zeichnen
  mask=Image.new('L',I.size,0)
  from PIL import ImageDraw; d=ImageDraw.Draw(mask)
  for m in j['meshes']:
    for p in m['primitives']:
      mat=j['materials'][p['material']]; t=mat.get('pbrMetallicRoughness',{}).get('baseColorTexture')
      if not t or j['textures'][t['index']]['source']!=j['images'].index(im): continue
      ac=j['accessors'][p['attributes']['TEXCOORD_0']]; v=j['bufferViews'][ac['bufferView']]
      uv=np.frombuffer(chunks[ac['bufferView']],dtype=np.float32,count=ac['count']*2,offset=ac.get('byteOffset',0)).reshape(-1,2)
      ia=j['accessors'][p['indices']]; dt={5123:np.uint16,5125:np.uint32}[ia['componentType']]
      idx=np.frombuffer(chunks[ia['bufferView']],dtype=dt,count=ia['count'],offset=ia.get('byteOffset',0)).reshape(-1,3)
      W,H=I.size; P=np.c_[(uv[:,0]%1)*W,(uv[:,1]%1)*H]
      for t3 in idx: d.polygon([tuple(P[k]) for k in t3],fill=255)
  mask=mask.filter(ImageFilter.MaxFilter(3)); M=np.asarray(mask)>0
  cur=a.copy(); ok=M.copy()
  for it in range(40):
    if ok.all(): break
    acc=np.zeros_like(cur,dtype=np.int32); cnt=np.zeros(ok.shape,np.int32)
    for dy,dx in [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,1),(-1,1),(1,-1)]:
      s=np.roll(np.roll(cur,dy,0),dx,1); so=np.roll(np.roll(ok,dy,0),dx,1); acc+=s*so[...,None]; cnt+=so
    new=(~ok)&(cnt>0); cur[new]=(acc[new]/cnt[new][:,None]); ok|=new
  cur[~ok]=a[M].mean(0)
  bio=io.BytesIO(); Image.fromarray(cur.astype(np.uint8)).save(bio,'JPEG',quality=82); chunks[bv]=bio.getvalue(); im['mimeType']='image/jpeg'
  print('bild',I.size,'abgedeckt',round(M.mean(),2))
nb=bytearray(); 
for bi,c in enumerate(chunks):
  while len(nb)%4: nb+=b'\0'
  j['bufferViews'][bi]['byteOffset']=len(nb); j['bufferViews'][bi]['byteLength']=len(c); nb+=c
while len(nb)%4: nb+=b'\0'
j['buffers']=[{'byteLength':len(nb)}]
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
o=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(nb))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(nb),0x004E4942)+bytes(nb)
open(out,'wb').write(o); print(out,len(o))
