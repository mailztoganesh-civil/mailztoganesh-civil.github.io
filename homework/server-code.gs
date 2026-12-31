/**
 * Homework App server. Runs in your own Google account.
 * It saves your son's answer photos into your "Homework App" Drive folder
 * and gives the app its tasks and marks. Answer keys are never sent to the app.
 */
const FOLDER_ID = '1uD9XXV374LBTmngB8JL5Mcd-tBGb_62X';

function root_() { return DriveApp.getFolderById(FOLDER_ID); }
function sub_(name) {
  const it = root_().getFoldersByName(name);
  return it.hasNext() ? it.next() : root_().createFolder(name);
}
function accessCode_() {
  const it = root_().getFilesByName('config.json');
  if (!it.hasNext()) throw new Error('config.json missing');
  return String(JSON.parse(it.next().getBlob().getDataAsString()).code || '');
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function readAll_(folderName) {
  const out = [], it = sub_(folderName).getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (!/\.json$/i.test(f.getName())) continue;
    try { out.push(JSON.parse(f.getBlob().getDataAsString())); } catch (e) {}
  }
  return out;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!p.code || p.code !== accessCode_()) return json_({ ok: false, error: 'wrong_code' });
  const subs = {};
  const it = sub_('uploads').getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const m = f.getName().match(/^(T\d{2,4})_/);
    if (!m) continue;
    const t = f.getDateCreated().toISOString();
    const s = subs[m[1]] || (subs[m[1]] = { photos: 0, first: t, last: t });
    s.photos++;
    if (t < s.first) s.first = t;
    if (t > s.last) s.last = t;
  }
  return json_({ ok: true, tasks: readAll_('tasks'), results: readAll_('results'), submissions: subs });
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  if (!b.code || b.code !== accessCode_()) return json_({ ok: false, error: 'wrong_code' });
  if (!/^T\d{2,4}$/.test(b.taskId || '')) return json_({ ok: false, error: 'bad_task' });
  const bytes = Utilities.base64Decode(String(b.data || ''));
  if (bytes.length < 1000 || bytes.length > 8 * 1024 * 1024) return json_({ ok: false, error: 'bad_size' });
  const stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', "yyyy-MM-dd'_'HHmmss");
  const page = Math.max(1, Math.min(99, parseInt(b.page, 10) || 1));
  const name = b.taskId + '_' + stamp + '_p' + page + '.jpg';
  sub_('uploads').createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
  return json_({ ok: true, name: name });
}

/** Run this once from the editor to check everything is connected. */
function testSetup() {
  Logger.log('Folder: ' + root_().getName());
  Logger.log('Code set: ' + (accessCode_().length > 0));
  Logger.log('Tasks: ' + readAll_('tasks').length);
}
