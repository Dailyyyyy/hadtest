# Hadaya studio tour: ready to host and embed

A finished static website. There is nothing to build or install, and it needs no Claude account.

- `tour/`: the website (210 files, about 225 MB, mostly the videos). Upload the contents of this folder, with `index.html` at the top.
- `embed.html`: the piece for a page of the store: a picture with a button that opens the tour over the page.

## 1. Host `tour/`

Production is connected to Cloudflare Pages at https://hadaya-studio-tour-git.pages.dev/ (branch `claude/sleepy-cori-gl860p`, static output `site/tour`, no build command). Push the updated finished package to this branch to redeploy. The Shopify page at https://hadayajewelry.com/pages/studio-tour should use the matching embed; keep it out of navigation until the owner approves. The tour host uses a noindex header during this link-only review.

Any static web host over https will do. Agree the host and the address with the owner first.

- It cannot live in the Shopify theme or Shopify Files: the tour needs its folders of modules and data kept together at their relative paths. Host it separately and embed it.
- Cloudflare Pages fits: every file is under its 25 MiB limit. On Netlify's free plan the monthly traffic allowance is small for this much video.
- The host must not send `X-Frame-Options` or a `frame-ancestors` rule that shuts out the store's address.
- It should answer range requests (206) for `.mp4`. Safari wants them. Without them the tour downloads a whole video before playing it, so long ones start late. Check with:
  `curl -s -o /dev/null -D - -H "Range: bytes=0-99" https://ADDRESS/videos/01.mp4`
- `tour/_headers` sets caching on Cloudflare Pages and Netlify. Other hosts ignore it.

## 2. Embed it in the store

1. In `embed.html`, replace every `https://YOUR-TOUR-ADDRESS` with the real address, without a slash at the end.
2. Paste the whole file into a Custom HTML or Custom Liquid section of the store page. Try it in an unpublished copy of the theme first.

The tour loads only when the button is pressed. It opens full window on purpose: inside a scrolling page, dragging to look around would fight with scrolling the page. "Back to the shop" and the browser's Back button both close it.

For link previews, add to the head of `tour/index.html`:
`<meta property="og:image" content="https://ADDRESS/thumb.jpg">`

## 3. Check on the real page, on an iPhone and a computer

- The button opens the tour, and both ways back return to the same page.
- The front door stays shut until it is clicked, and shuts again behind the visitor.
- The painting by the Zoola plays the memorial video, and Smart Sayings plays from its list.
- The framed Gam Ze Yaavor story plays inside its frame, with no new tab.
- Hadaya's Book, in the rack by the mirror, opens and closes.
- A piece in the first showcase opens, and its link goes to the right product.

Tested so far: simulated phone and computer screens in a stand-in shop page, with short clips in place of the MP4 files. Not yet tested: a real host, the real store, or a real phone.

## Good to know

- The bloopers and the book's Passover story play through Facebook. Everything else plays from `tour/videos`.
- Hadaya's Book here is a copy of the one on the store's website. `python3 dev/book.py` in this repository refreshes it.
- `tour/` is made from `web/` by `dev/site.sh`. Make changes in `web/`, not here, or they will be lost at the next build.
