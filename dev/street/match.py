import pycolmap as pc,os,sys
os.chdir(sys.argv[1]);db='db.db'
m=pc.FeatureMatchingOptions(); m.num_threads=4; m.use_gpu=False
pc.match_image_pairs(db,pairing_options=pc.ImportedPairingOptions({'match_list_path':'pairs.txt'}),matching_options=m) if hasattr(pc,'match_image_pairs') else print([x for x in dir(pc) if 'match' in x.lower()])
print('matched',flush=True)
os.makedirs('out',exist_ok=True); io=pc.IncrementalPipelineOptions(); io.num_threads=4
R=pc.incremental_mapping(db,'img','out',options=io)
for i,q in R.items(): print(i,q.summary())
