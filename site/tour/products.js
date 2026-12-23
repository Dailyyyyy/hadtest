// What hangs in each showcase, linked to hadayajewelry.com.
// `at` is where the piece sits in the case picture: 0,0 is the top left, 1,1 the bottom right.
// A piece that hangs there in several sizes has a list of places. `store` names the store page when a piece shares another one's page.
// Prices and descriptions were read from the store on `asOf`; update them here when the store changes.
export const STORE = 'https://hadayajewelry.com/products/';
export const asOf = '22 December 2026';
export const SHOWCASES = {
  W1: {
    title: 'First showcase', groups: ['Rings', 'Bracelets', 'Necklaces'],
    items: [
      { id: 'classic-yeshiva-ring', group: 'Rings', name: 'Classic Yeshiva Ring', here: '5 mm, 7 mm and 9 mm wide', price: 169, photos: 4, at: [.345, .092], text: 'Unisex sterling silver (925) handmade hammered ring with Hebrew engraving.' },
      { id: 'double-spiral-ring', group: 'Rings', name: 'Double Spiral Ring', here: '3 mm, 5 mm and 7 mm wide', price: 169, photos: 4, at: [.52, .095], text: 'Sterling silver (925) handmade ring, Hebrew engraved.' },
      { id: 'triple-spiral-ring', group: 'Rings', name: 'Triple Spiral Ring', here: '3 mm wide', price: 271, photos: 4, at: [.649, .09], text: 'Sterling silver (925) handmade ring, Hebrew engraved.' },
      { id: 'thin-open-bracelet', group: 'Bracelets', name: 'Thin Open Bracelet', here: '3 mm wide', price: 271, photos: 3, at: [.208, .157], text: 'Sterling silver (925) handmade hammered bracelet with Hebrew engraving.' },
      { id: 'yeshiva-bracelet', group: 'Bracelets', name: 'Yeshiva Bracelet', here: '5 mm, 7 mm and 9 mm wide', price: 305, photos: 4, at: [.419, .155], text: 'Sterling silver (925) handmade hammered bracelet, Hebrew engraved.' },
      { id: 'spiral-bracelet', group: 'Bracelets', name: 'Spiral Bracelet', here: '', price: 407, photos: 3, at: [.584, .153], text: 'Sterling silver (925) handmade hammered bracelet with Hebrew engraving. Made to your wrist measurements.' },
      { id: 'closed-bracelet', group: 'Bracelets', name: 'Closed Bracelet', here: '', price: 373, photos: 3, at: [.738, .169], text: 'Sterling silver (925) handmade hammered bracelet with Hebrew engraving. Made to your wrist measurements.' },
      { id: 'heart', group: 'Necklaces', name: 'Domed Heart', storeName: 'Heart', here: 'Small, medium and large', price: 130, photos: 4, at: [[.609, .337], [.683, .482], [.636, .701]], text: 'Sterling silver (925) handmade hammered domed pendant with Hebrew engraving. Chain included.' },
      { id: 'flat-heart', group: 'Necklaces', name: 'Flat Heart', here: 'Medium and small', price: 130, photos: 4, at: [[.553, .414], [.512, .386]], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'bagel', group: 'Necklaces', name: 'Bagel', here: 'Small, medium and large', price: 130, photos: 4, at: [[.434, .41], [.356, .361], [.53, .747]], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'family-circles', group: 'Necklaces', name: 'Family Circles', here: '', price: 475, photos: 4, at: [.422, .623], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'baby-heart', group: 'Necklaces', name: 'Baby Heart', here: '', photos: 1, store: 'heart', note: 'The photo shows the Domed Heart in a larger size.', at: [.272, .572], text: 'The same heart as the Domed Heart, in a baby size.' },
      { id: 'domed-circle', group: 'Necklaces', name: 'Domed Circle', here: '', price: 130, photos: 4, at: [.174, .371], text: 'Sterling silver (925) handmade hammered domed pendant with Hebrew engraving. Chain included.' },
      { id: 'flat-circle', group: 'Necklaces', name: 'Flat Circle', here: 'Medium and large', price: 130, photos: 4, at: [[.277, .319], [.315, .766]], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'hadaya-hamsa', group: 'Necklaces', name: 'Hadaya Hamsa', here: 'One of its three sizes', price: 169, photos: 4, at: [.182, .741], text: 'Sterling silver (925) handmade hammered concave pendant with Hebrew engraving. Chain included.' },
      { id: 'flat-name-circle', group: 'Necklaces', name: 'Flat Name Circle', here: '', price: 95, photos: 1, at: [.155, .499], text: 'Sterling silver (925) handmade flat pendant with Hebrew engraving. Chain included.' },
    ],
  },
  W2: {
    title: 'Second showcase', groups: ['Rings', 'Necklaces'],
    unlisted: [[0.46, 0.148], [0.67, 0.165], [0.762, 0.29]], // a tap here opens nothing, rather than a neighbour
    items: [
      { id: 'extra-narrow-ring', group: 'Rings', name: 'Extra Narrow Ring', here: '', price: 153, photos: 4, at: [0.228, 0.281], text: 'Unisex sterling silver (925) handmade hammered ring with Hebrew engraving.' },
      { id: 'rolling-ring', group: 'Rings', name: 'Rolling Ring', here: '', price: 254, photos: 4, at: [[0.319, 0.271], [0.389, 0.153]], text: 'Unisex rolling sterling silver (925) handmade hammered ring with Hebrew engraving.' },
      { id: 'classic-yeshiva-ring', group: 'Rings', name: 'Classic Yeshiva Ring', here: 'A wavy one and a wide one', price: 169, photos: 4, at: [[0.284, 0.226], [0.387, 0.202]], text: 'Unisex sterling silver (925) handmade hammered ring with Hebrew engraving.' },
      { id: 'banks-ring', group: 'Rings', name: 'Banks Ring', here: 'Even and wavy', price: 169, photos: 4, at: [[0.474, 0.264], [0.637, 0.254]], text: 'Unisex sterling silver (925) handmade hammered ring with Hebrew engraving.' },
      { id: 'banks-rolling-ring', group: 'Rings', name: 'Banks Rolling Ring', here: 'Two widths', price: 339, photos: 4, at: [[0.562, 0.26], [0.632, 0.21]], text: 'Unisex rolling sterling silver (925) handmade hammered ring with Hebrew engraving.' },
      { id: 'pure-silver-ring', group: 'Rings', name: 'Pure Silver Ring', here: 'A wavy one set with a ruby, and a very wide wavy one', price: 373, photos: 4, at: [[0.571, 0.144], [0.736, 0.24]], text: 'Pure silver (999) handmade hammered ring with Hebrew engraving.' },
      { id: 'forever-israel-ring', group: 'Rings', name: 'Forever Israel Ring', here: '', price: 441, photos: 4, at: [0.733, 0.193], text: 'Sterling silver (925) handmade ring with a cut-out Jerusalem design and Hebrew engraving.' },
      { id: 'flat-hollow-drop', group: 'Necklaces', name: 'Flat Hollow Drop', here: '', price: 220, photos: 4, at: [0.168, 0.468], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'hollow-drop', group: 'Necklaces', name: 'Domed Hollow Drop', storeName: 'Hollow Drop', here: '', price: 220, photos: 3, at: [0.211, 0.558], text: 'Sterling silver (925) handmade hammered domed pendant with Hebrew engraving. Chain included.' },
      { id: 'heart-pieces', group: 'Necklaces', name: 'Heart Pieces', here: 'Two necklaces that join into one heart', price: 186, photos: 4, at: [[0.277, 0.673], [0.315, 0.698]], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'heart-in-a-circle', group: 'Necklaces', name: 'Heart In A Circle', here: '', price: 237, photos: 2, at: [0.363, 0.58], text: 'Sterling silver (925) handmade hammered heart in a circle necklace with Hebrew engraving. Chain included.' },
      { id: 'wide-triple-heart', group: 'Necklaces', name: 'Wide Triple Heart', here: '', price: 237, photos: 4, at: [0.43, 0.543], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'narrow-triple-heart', group: 'Necklaces', name: 'Narrow Triple Heart', here: '', price: 220, photos: 4, at: [0.49, 0.453], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'israel-map', group: 'Necklaces', name: 'Israel Map', here: 'Large', price: 186, photos: 4, at: [0.541, 0.478], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'flat-circle-in-a-ring', group: 'Necklaces', name: 'Flat Circle In A Ring', here: '', price: 203, photos: 3, at: [0.603, 0.518], text: 'Sterling silver (925) handmade hammered circle in a ring necklace with Hebrew engraving. Chain included.' },
      { id: 'double-hoop-necklace', group: 'Necklaces', name: 'Double Hoop', here: '', price: 237, photos: 3, at: [0.641, 0.518], text: 'Sterling silver (925) handmade hammered double hoop necklace with Hebrew engraving. Chain included.' },
      { id: 'name-bar', group: 'Necklaces', name: 'Name Bar', here: '', price: 153, photos: 4, at: [0.693, 0.468], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'heart-in-a-ring', group: 'Necklaces', name: 'Heart In A Ring', here: '', price: 237, photos: 2, at: [0.775, 0.548], text: 'Sterling silver (925) handmade hammered heart in a circle necklace with Hebrew engraving. Chain included.' },
      { id: 'mirror-heart', group: 'Necklaces', name: 'Mirror Heart', here: '', price: 186, photos: 4, at: [0.849, 0.563], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
    ],
  },
};
