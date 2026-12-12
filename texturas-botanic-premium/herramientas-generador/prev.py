import sys; sys.path.insert(0,'.')
import importlib, gen
from PIL import Image
def sheet(items, cols, scale, path):
    rows=(len(items)+cols-1)//cols
    S=16*scale
    im=Image.new('RGBA',(cols*S,rows*S),(40,40,44,255))
    for i,img in enumerate(items):
        big=img.resize((S,S),Image.NEAREST)
        im.alpha_composite(big,((i%cols)*S,(i//cols)*S))
    im.save(path)
if __name__=='__main__':
    items=[]
    for f in (gen.martillo,gen.pala,gen.hacha,gen.azada):
        for t in (1,2,3): items.append(f(t).render())
    sheet(items,6,12,'tools.png')
