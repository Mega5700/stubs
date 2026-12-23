/**
 * Stubs Sync: keeps your photos, notes and changes in a "Stubs" folder in your own Google Drive,
 * so Safari and the Home Screen app show the same thing.
 *
 * Google limits it to files it made itself. It can't see anything else in your Drive.
 * Only a copy of the app that holds your private code gets in. The first copy with photos makes the code.
 * For one hour after that, one other copy can pick the code up by itself. Then the door closes,
 * and only a fingerprint of the code is kept here.
 */

/** Run this once from the editor. It asks for permission, makes the folder, and lets one app register its code during the next day. */
function setup() {
  folder();
  PropertiesService.getScriptProperties().setProperty('OPEN_UNTIL', String(Date.now() + 864e5));
  console.log('Ready. Open the app in Safari, then from the Home Screen.');
}

/** If the code is ever lost, run this, then open the app where your photos are. The files stay. */
function forgetCode() {
  PropertiesService.getScriptProperties().deleteProperty('CODE');
  setup();
}

/** The page behind the one-time permission link. Once a copy of the app is connected it does nothing. */
function doGet() {
  if (!PropertiesService.getScriptProperties().getProperty('CODE')) setup();
  return HtmlService.createHtmlOutput('<p style="font:600 24px/1.4 system-ui;padding:24px">Done. You can close this and go back to Claude.</p>').setTitle('Stubs Sync').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  let out;
  try { out = handle(JSON.parse(e.postData.contents)); }
  catch (x) { console.error(x); out = { error: x.plain || 'Google Drive did not answer. Try again.' }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

const plain = text => Object.assign(new Error(text), { plain: text });
const SHOW = /^\d{4}-\d\d-\d\d[\w-]{0,8}$/, PIC = /^[0-9a-f]{40}$/;

function handle(q) {
  const props = PropertiesService.getScriptProperties();
  if (q.op === 'pair') return pair(props, String(q.me || ''));
  enter(props, q);
  if (q.op === 'start' || q.op === 'list') {
    const all = props.getProperties(), shows = {};
    for (const k in all) if (k.startsWith('show:')) shows[k.slice(5)] = Number(all[k].split(' ')[0]);
    return { shows };
  }
  if (q.op === 'show' && SHOW.test(q.show)) {
    const [rev, file] = (props.getProperty('show:' + q.show) || '').split(' ');
    return file ? { rev: Number(rev), record: JSON.parse(read(file).getContentText()) } : { rev: 0, record: null };
  }
  if (q.op === 'pic' && PIC.test(q.pic)) {
    const file = props.getProperty('pic:' + q.pic);
    if (!file) throw plain('One of your photos is missing from the Stubs folder in Drive.');
    return { data: 'data:image/jpeg;base64,' + Utilities.base64Encode(read(file).getContent()) };
  }
  if (q.op === 'has') return { missing: (q.pics || []).filter(p => PIC.test(p) && !props.getProperty('pic:' + p)) };
  if (q.op === 'addpic' && PIC.test(q.pic)) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(q.data || '');
    if (!m || q.data.length > 8e6) throw plain('That photo is too big or is not a photo.');
    return locked(() => {
      if (!props.getProperty('pic:' + q.pic)) {
        const name = `${SHOW.test(q.show) ? q.show : 'photo'} ${q.pic.slice(0, 6)}.jpg`;
        props.setProperty('pic:' + q.pic, Drive.Files.create({ name, parents: [folder()] }, Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg', name), { fields: 'id' }).id);
      }
      return { ok: true };
    });
  }
  if (q.op === 'save' && SHOW.test(q.show)) {
    const text = JSON.stringify(q.record), name = q.show + '.json';
    if (!q.record || text.length > 1e6) throw plain('That page is too long to save.');
    return locked(() => {
      const [was, file] = (props.getProperty('show:' + q.show) || '0').split(' '), rev = Number(was);
      // Someone saved in between: the app fetches that version, joins the two and tries again.
      if (rev !== Number(q.rev)) return { clash: true };
      const blob = Utilities.newBlob(text, 'application/json', name);
      const id = file ? (Drive.Files.update({}, file, blob), file) : Drive.Files.create({ name, parents: [folder()] }, blob, { fields: 'id' }).id;
      props.setProperty('show:' + q.show, `${rev + 1} ${id}`);
      return { rev: rev + 1 };
    });
  }
  throw plain('The app and the sync script do not match. Reload the app.');
}

/** Lets in only the app that holds the code. The first code is accepted once, during the day after setup. */
function enter(props, q) {
  if (!/^[\w-]{43}$/.test(q.code || '')) throw plain('This copy of the app is not connected.');
  const mark = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, q.code));
  if (props.getProperty('CODE') === mark) return;
  if (q.op !== 'start') throw plain('This copy of the app is not connected.');
  locked(() => {
    if (props.getProperty('CODE')) throw plain('Sync is already on in another copy of the app. Copy the code from there.');
    if (Date.now() > Number(props.getProperty('OPEN_UNTIL') || 0)) throw plain('Sync is closed to new codes. Run setup in the script first.');
    props.setProperty('CODE', mark);
    CacheService.getScriptCache().put('PAIR', q.code, 3600);
  });
}

/** Hands the code to one other copy of the app, once, in the hour after sync starts. Asking again from the same copy is fine, because a phone can lose the answer. */
function pair(props, me) {
  if (!props.getProperty('CODE')) return { open: Date.now() < Number(props.getProperty('OPEN_UNTIL') || 0) };
  if (!/^[\w-]{36}$/.test(me)) return { code: '' };
  return locked(() => {
    const cache = CacheService.getScriptCache(), code = cache.get('PAIR'), by = cache.get('PAIR_BY');
    if (!code || (by && by !== me)) return { code: '' };
    cache.put('PAIR_BY', me, 3600); return { code };
  });
}

function locked(f) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return f(); } finally { l.releaseLock(); } }

function folder() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('FOLDER');
  if (!id) props.setProperty('FOLDER', id = Drive.Files.create({ name: 'Stubs', mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' }).id);
  return id;
}

function read(file) {
  const r = UrlFetchApp.fetch(`https://www.googleapis.com/drive/v3/files/${file}?alt=media`, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Drive said ' + r.getResponseCode());
  return r;
}
