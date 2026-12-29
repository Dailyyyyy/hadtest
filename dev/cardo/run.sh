# all stretches, 4 at a time
cd "$(dirname "$0")"; O=../../web/walk; python3 pack.py $O --gen; python3 nav.py $O | cut -c1-40; (for z in ${1:-s1 s2 c1 c2 g e o1 o2 l1 l2 t}; do echo $z; done) | xargs -P 4 -n 1 python3 pack.py $O; echo packed
