import pycolmap as pc, os, itertools, sys
os.chdir(sys.argv[1]); db='db.db'
if os.path.exists(db): os.remove(db)
o=pc.FeatureExtractionOptions(); o.max_image_size=1600; o.sift.max_num_features=5000; o.num_threads=4
r=pc.ImageReaderOptions(); r.camera_model='SIMPLE_RADIAL'
names=sorted(os.listdir('img')); 
for g in 'abcep':
    n=[x for x in names if x[0]==g]
    pc.extract_features(db,'img',image_names=n,camera_mode=pc.CameraMode.SINGLE,reader_options=r,extraction_options=o)
    print(g,len(n),flush=True)

P=set()
for g in 'abcep':
    n=[x for x in names if x[0]==g]
    for i,a in enumerate(n):
        for k in (1,2,3,4,6,8,12,18):
            if i+k<len(n): P.add((a,n[i+k]))
co=[x for g in 'abcep' for x in [y for y in names if y[0]==g][::(1 if g=='p' else 5)]]
P|={(a,b) for a,b in itertools.combinations(co,2)}
open('pairs.txt','w').write('\n'.join(' '.join(p) for p in sorted(P))); print('pairs',len(P),flush=True)
m=pc.FeatureMatchingOptions(); m.num_threads=4; m.use_gpu=False
pc.match_image_pairs(db,pc.ImportedPairingOptions(match_list_path='pairs.txt') if False else pc.ImportedPairingOptions({'match_list_path':'pairs.txt'}),matching_options=m) if hasattr(pc,'match_image_pairs') else print([x for x in dir(pc) if 'match' in x.lower()])
print('matched',flush=True)
os.makedirs('out',exist_ok=True); io=pc.IncrementalPipelineOptions(); io.num_threads=4
R=pc.incremental_mapping(db,'img','out',options=io)
for i,q in R.items(): print(i,q.summary())
