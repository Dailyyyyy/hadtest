// The videos shown on the painting. An item with `file` (a video beside this page) plays from there, without the other site.
// MAIN starts by itself when a visitor stays at the painting.
export const MAIN = { no: 0, name: 'In Memory of Baruch Hadaya', note: '', file: 'videos/main.mp4', url: 'https://vimeo.com/1257559415', site: 'Vimeo' };

// The framed Hebrew story on the wall
export const STORY = { no: 0, name: 'Gam Ze Yaavor', note: '', file: 'videos/gam.mp4', url: 'https://vimeo.com/199532492', site: 'Vimeo', sound: 'sound/baruch-2001.mp3', page: 'https://hadayajewelry.com/pages/gam-ze-yaavor' };

// Baruch Hadaya's Smart Sayings: the public videos on the studio's Facebook page, in order (saying 1 first).
const PAGE = 'https://www.facebook.com/hadayaOneofakind/videos/';
const ids = [
  '1251528988222747', '1257387597636886', '1251537931555186', '1251535044888808', '1279634835412162',
  '1279675288741450', '1258407960868183', '1279682648740714', '1279610775414568', '1346957405346571',
  '1258409770868002', '1251635328212113', '1371082426267402', '1364735920235386', '1346973885344923',
  '1371075279601450', '1402141629828148', '1409104122465232', '1418801268162184', '1371088459600132',
  '1364751046900540', '1440858919289752', '1449503795091931', '1452095154832795', '1463668777008766',
  '1481621591880151', '1491950554180588', '1501065733269070', '1508441359198174', '1515753445133632',
  '1515760121799631', '1515764468465863', '1541429745899335', '1541433555898954', '1550270335015276',
  '1567829569926019', '1579115268797449', '1541444919231151', '1588955334480109', '1588970821145227',
  '1588972887811687', '1615635361812106', '1628996930475949', '1615646121811030', '1637098152999160',
  '1652367341472241', '1660088387366803', '1660094410699534', '1675140719194903', '1675154495860192',
];
const note = { 19: 'Purim special' };
export const SAYINGS = ids.map((id, i) => ({ no: i + 1, name: `Smart Saying ${i + 1}`, note: note[i + 1] || '', file: `videos/${String(i + 1).padStart(2, '0')}.mp4`, url: `${PAGE}${id}/`, site: 'Facebook' }));
SAYINGS.push({ no: 0, name: 'Bloopers', note: '', url: PAGE + '1349934481715530/', site: 'Facebook' });
