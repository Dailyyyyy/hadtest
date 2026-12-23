// What hangs in each showcase, linked to hadayajewelry.com.
// `at` is where the piece sits in the case picture: 0,0 is the top left, 1,1 the bottom right.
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
      { id: 'bagel', group: 'Necklaces', name: 'Bagel', here: 'Medium and small', price: 130, photos: 4, at: [.435, .411], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'flat-heart', group: 'Necklaces', name: 'Flat Heart', here: 'Medium and small', price: 130, photos: 4, at: [.551, .413], text: 'Sterling silver (925) handmade hammered flat pendant with Hebrew engraving. Chain included.' },
      { id: 'heart', group: 'Necklaces', name: 'Domed Heart', storeName: 'Heart', here: 'Medium and small', price: 130, photos: 4, at: [.609, .337], text: 'Sterling silver (925) handmade hammered domed pendant with Hebrew engraving. Chain included.' },
    ],
  },
};
