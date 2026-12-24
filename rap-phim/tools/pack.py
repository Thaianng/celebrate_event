# Đóng gói cho web: lưới -> .bin.gz, bản đồ sáng -> webp, ảnh vật liệu -> webp. python pack.py <thư mục npz+lm> <thư mục ảnh quét> <public>
import sys, json, gzip, numpy as np, os
from PIL import Image
I,TX,O=sys.argv[1:4]; what=sys.argv[4:] or ['luoi','sang','anh']; os.makedirs(O+'/tex',exist_ok=True)
if 'luoi' in what:
    head=[]; buf=b''
    for f in('room','seat'):
        d=np.load(f'{I}/{f}.npz')
        for o in np.unique(d['o']):
            if o==9: continue
            for m in np.unique(d['m'][d['o']==o]):
                T=d['tri'][(d['m']==m)&(d['o']==o)].ravel(); n=np.round(d['n'][T]*127).astype('i1'); q=[np.round(d['p'][T],5).astype('f4'),d['uv'][T].astype('f4'),np.round(np.clip(d['l'][T],0,1)*65535).astype('u2'),np.c_[n,np.round(d['t'][T]*127).clip(0,127).astype('i1')]]
                row=np.concatenate([a.view('u1').reshape(len(T),-1) for a in q],1); u,ix=np.unique(row,axis=0,return_inverse=True); ix=ix.ravel(); first=np.full(len(u),len(ix)); np.minimum.at(first,ix,np.arange(len(ix))); od=np.argsort(first); rk=np.empty_like(od); rk[od]=np.arange(len(od)); u=u[od]; ix=rk[ix].astype('u4')
                head.append(dict(f=f,o=int(o),m=int(m),nv=len(u),ni=len(ix),at=len(buf))); buf+=u[:,:12].tobytes()+u[:,12:20].tobytes()+u[:,20:24].tobytes()+u[:,24:28].tobytes()+ix.tobytes()
    h=json.dumps(head).encode(); h+=b' '*(-len(h)%4); open(O+'/rap.bin','wb').write(gzip.compress(np.uint32([len(h)]).tobytes()+h+buf,9)); print('lưới',os.path.getsize(O+'/rap.bin')//1024,'KB')
if 'sang' in what:
    sc={}; W=np.float32([.2126,.7152,.0722])
    for q in(0,1):
        a=np.fromfile(f'{I}/lm{q}.f32','f4'); S=int(round((len(a)/36)**.5)); a=a.reshape(4,S,S,3,3)
        for g in range(4):
            l=a[g]@W; s=float(np.percentile(l[l>0],99.85)) if (l>0).any() else 1; sc[f'{q}{g}']=round(s,5); e=np.sqrt(np.clip(l/s,0,1)); e=np.clip(e*255+np.random.default_rng(g).uniform(-.5,.5,e.shape),0,255).round().astype('u1')
            Image.fromarray(e).save(f'{O}/tex/s{q}{g}.webp',quality=90,method=4)
            k=8; c=a[g].sum(2).reshape(S//k,k,S//k,k,3).mean((1,3)); y=c@W; c=np.where(y[...,None]>s*1e-4,c/(y[...,None]+1e-9),1)/3.2; Image.fromarray((np.clip(c,0,1)*255).round().astype('u1')).save(f'{O}/tex/m{q}{g}.webp',quality=92)
    json.dump(sc,open(O+'/tex/thang.json','w')); os.system(f'cp {I}/den.json {O}/tex/den.json')
if 'anh' in what:
    for k,(n,S) in dict(wood=('smoked_walnut_veneer',2048),plaster=('plaster_grey_04',1024),carpet=('dirty_carpet',1024),velvet=('velour_velvet',2048),fabric=('poly_wool_herringbone',1024),leather=('brown_leather',1024),stage=('wooden_floor_01',2048)).items():
        im=lambda s:Image.open(f'{TX}/{n}_{s}.jpg'); r=lambda x:x.convert('RGB').resize((S,S),3); c=r(im('c')); c.save(f'{O}/tex/{k}_c.webp',quality=82)
        nn=np.asarray(r(im('n'))); ro=np.asarray(im('r').convert('L').resize((S,S),3)); Image.fromarray(np.dstack([nn[...,0],nn[...,1],ro])).save(f'{O}/tex/{k}_n.webp',quality=90)
        v=(np.asarray(c)/255.)**2.2; print(k,'màu TB',v.mean((0,1)).round(3),'nhám TB',round(ro.mean()/255,2))
os.system(f'du -sh {O}')
