# Brings Hadaya's Book from the store's website into web/book, so that it opens inside the studio: python3 dev/book.py
# Run it again when the book on the website changes. Each change below must still fit its place, or the script stops.
import re, html, json, os, hashlib, urllib.request
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'book')
def get(u):
    with urllib.request.urlopen(urllib.request.Request('https:' + u if u.startswith('//') else u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r: return r.read()
def swap(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:90]); return s.replace(a, b)
def put(p, b):
    p = os.path.join(OUT, p); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(b)

page = get('https://hadayajewelry.com/pages/hadayas-book').decode()
d = html.unescape(re.search(r'<iframe id="hadaya-reader"[^>]*?srcdoc="([^"]*)"', page, re.S)[1])
files = json.loads(re.search(r'window\.readerAssets=(\{.*?\});</script>', d, re.S)[1])
# pictures are named by what they are, whatever the shop called them
kind = lambda b: '.jpg' if b[:2] == b'\xff\xd8' else '.webp' if b[8:12] == b'WEBP' else '.png' if b[1:4] == b'PNG' else None
local = {}
for name, url in files.items():
    b = get(url); root, ext = os.path.splitext(name); new = root + ('-' + hashlib.sha256(b).hexdigest()[:8] if 'eight-ball' in root else '') + (kind(b) or ext); put(new, b); # browsers keep pictures for a week, so a new ball needs a new name
    local[name] = new; d = d.replace(url, new)
js_url = re.search(r'src="(//[^"]*reader\.js[^"]*)"', d)[1]; js = get(js_url).decode(); d = swap(d, js_url, 'reader.js')
theme = set(re.findall(r"String\(theme\.id\) !== '(\d+)'", js)); assert len(theme) == 1, theme # the book asks for the shop's current theme
d = re.sub(r'window\.readerAssets=\{.*?\};', lambda m: 'window.readerAssets=' + json.dumps(local) + ';window.Shopify={theme:{role:"main",id:' + theme.pop() + '}};', d, flags=re.S)
d = swap(d, ' data-shop>', '>') if ' data-shop>' in d else d
d = swap(d, '</head>', '<style>#download{display:none}.episode-player video{width:100%;height:100%;display:block;background:#000}.card-tip{text-align:center;color:var(--muted)}</style>\n<script>if(parent!==window){document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest(`a[href="#ball"]`);if(!a)return;e.preventDefault();e.stopImmediatePropagation();parent.postMessage({book:"ball"},"*")},true);addEventListener("message",e=>{if(e.source===parent&&e.data&&e.data.book==="draw"&&window.bookDraw)parent.postMessage({book:"quote",...window.bookDraw()},"*")})}</script>\n</head>')
assert not re.search(r'(src|href)="//|url\("?//', d), 'a file is still on the website'
put('index.html', re.sub(r'\n{3,}', '\n\n', d).encode())

# The book on its own, not inside the shop's page: favourites and place are kept by the visitor's browser
js = swap(js, 'var P=parent,', 'var P=window,')
js = swap(js, 'c=window.bookShop,', 'c=null,')
js = swap(js, 'xe=e=>c?.assets[e]||e', 'xe=e=>window.readerAssets[e]||e')
js = swap(js, 'function ao(){return c?c.links:""}', 'function ao(){return window.bookShop.links}')
js = swap(js, '<a target="_top" href="${_e("/").href}">', '<a target="_blank" rel="noopener" href="https://hadayajewelry.com/">')
js = swap(js, 'parent.Shopify?.theme', 'window.Shopify?.theme'); js = swap(js, 'rel="noreferrer" target="_top"', 'rel="noreferrer" target="_blank"')
js = swap(js, 'c&&!h("#menu-open")', '!h("#menu-open")')
js = swap(js, '!c&&!L&&"serviceWorker"in navigator&&navigator.serviceWorker.register("./sw.js").catch(()=>{});', '')
js = swap(js, 'c?c.go(e):history.pushState(null,"","#"+e)', 'history.replaceState(null,"","#"+e)') # the browser's Back stays with the tour
# the Smart Sayings play from the tour's own videos
js = swap(js, '''Promise.resolve().then(()=>(lt(),rt)).then(({playEpisode:i})=>{s.isConnected&&i(s,o,t)});return}''',
  '''(()=>{let i=document.createElement("video"),u=()=>Promise.resolve().then(()=>(lt(),rt)).then(({playEpisode:m})=>{s.isConnected&&m(s,o,t)});if(!(e.number>0&&e.number<51&&!e.story)){u();return}i.controls=i.playsInline=!0;i.title=t;i.src="../videos/"+String(e.number).padStart(2,"0")+".mp4";i.onerror=u;s.replaceChildren(i);i.play().catch(()=>{})})();return}''')
# downloads and the share sheet are not available in the tour's frame
js = swap(js, 't.innerHTML=`<img alt="', 't.innerHTML=`<p class="card-tip">Press and hold the picture, or right-click it, to save it.</p><img alt="')
js = swap(js, '${L||navigator.share?', '${L?')
# inside the studio the 8 Ball is a real one: the tour is told when it is chosen, and asks here for its quotes
js = swap(js, 'window.bookShake=()=>', 'window.bookDraw=()=>{let e=et(q),t=Y(e)||[];q=[e.id,...q].slice(0,12);ne("history",q);return{he:e.he,en:e.en,source:[t[0]||"",t[1]||""]}};window.bookShake=()=>')
put('reader.js', js.encode())
print(len(files) + 2, 'files', sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs) // 1000, 'KB')
