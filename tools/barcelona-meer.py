# Nach paris-boden-mosaik.py: das Meer im Bodenbild über den Rand der Kartendaten hinaus fortsetzen, sonst endet es mit einer geraden Kante.
# python3 tools/barcelona-meer.py port   (die Küste läuft dabei schräg weiter, im Nordosten und im Südwesten)
import sys,os,numpy as np
from PIL import Image
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','welt','barcelona',f'boden-{sys.argv[1]}.webp');a=np.asarray(Image.open(F).convert('RGB')).astype(int).copy();n=len(a)
blau=(a[...,2]>a[...,0]+40);X1=np.where(blau.sum(0)>n*.1)[0].max()-3;Y1=np.where(blau.sum(1)>n*.1)[0].max()-3;B=np.median(a[blau],0).astype(int)
Y,X=np.mgrid[:n,:n];print('Rand der Daten',X1,Y1)
r=(X>X1)&(Y<=Y1);q=blau[np.clip(Y+(X-X1)*1.15,0,Y1).astype(int),X1-2];a[r&q]=B
x0=np.where(blau[Y1-2])[0].min();u=(Y>Y1)&(X+(Y-Y1)*.75>=x0);a[u]=B   # im Südwesten ab der Hafenkante alles Wasser
Image.fromarray(a.astype('u1')).save(F,'WEBP',quality=84,method=6);print(os.path.getsize(F)//1024,'KB')
