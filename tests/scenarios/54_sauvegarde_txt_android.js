// Constat sur la tablette du dispensaire (20 déc. 2026) : Chrome sur Android refuse de partager un .json,
// le menu de partage ne s'ouvrait pas et la sauvegarde était seulement téléchargée (« Vous êtes à jour » trompeur).
// Désormais : partage en .txt (même contenu), « Reprendre » et « Restaurer » acceptent les .txt,
// et si le partage est impossible sur la tablette, un message dit que la sauvegarde n'est PAS dans le Drive.
const { chromium } = require('playwright');
const R = require('./_relais');
const commeChromeAndroid = p => p.evaluate(() => {
  navigator.canShare = o => !!(o && o.files) && o.files.every(f => f.type !== 'application/json' && !/\.json$/i.test(f.name));
  window.__partage = null;
  navigator.share = async o => { const f = o.files[0]; window.__partage = { nom: f.name, type: f.type, texte: await f.text(), cles: Object.keys(o).join(',') }; };
  majBoutonDrive();
});
(async () => {
  const b = await chromium.launch(R.cr({}));

  // ── 1. Tablette : partage en .txt ──
  const tab = await R.appareil(b, 'tablette', true);
  await commeChromeAndroid(tab);
  console.log('Info sous « Sauvegarder » :', await tab.textContent('#driveInfo'));
  await tab.evaluate(() => exporterVersDrive()); await tab.waitForTimeout(1500);
  const part = await tab.evaluate(async () => {
    const p = window.__partage, d = JSON.parse(p.texte), ref = JSON.parse(await (await genererBlobJSON()).text());
    return { nom: p.nom.replace(/\d{4}-\d\d-\d\d_\d\dh\d\d/, 'DATE'), type: p.type, memeContenu: d.consultations.length === ref.consultations.length && d.appName === ref.appName,
      provenance: d.provenance?.role, aJour: document.getElementById('kpiExportLabel')?.textContent || localStorage.getItem('dernierExport')?.slice(0, 10) === dateAujourdhui() };
  });
  console.log('Contenu du partage :', await tab.evaluate(() => window.__partage.cles), '(pas de titre : Drive garderait le titre comme nom de fichier)');
  console.log('Fichier partagé :', part.nom, '|', part.type, '| même contenu :', part.memeContenu, '| provenance :', part.provenance, '| sauvegarde notée :', !!part.aJour);
  const texte = await tab.evaluate(() => window.__partage.texte);
  R.fs.writeFileSync(R.chemin('Pakbeng_tablette_vendredi.txt'), texte);
  console.log('Fichiers proposés à « Reprendre » :', await tab.getAttribute('#repriseJSONFile', 'accept'), '| à « Restaurer » :', await tab.getAttribute('#importJSONFile', 'accept'));

  // ── 2. La pharmacienne reprend le .txt de la tablette ──
  const ph = await R.appareil(b, 'pharmacie');
  const r = await R.presenter(ph, 'Pakbeng_tablette_vendredi.txt');
  console.log('Reprise du .txt (pharmacienne) :', r.titre, '|', /tablette/i.test(r.msg) ? 'provenance tablette annoncée' : r.msg.slice(0, 80));
  await R.reprendre(ph, 'Pakbeng_tablette_vendredi.txt');
  console.log('Après reprise :', await ph.evaluate(async () => `${(await dbGetAll('consultations')).length} consultations`), '| tablette :', await tab.evaluate(async () => `${(await dbGetAll('consultations')).length} consultations`));

  // ── 3. Restaurer un .txt sur un appareil vide ──
  const vide = await R.appareil(b, 'autre');
  await (await vide.$('#importJSONFile')).setInputFiles(R.chemin('Pakbeng_tablette_vendredi.txt')); await vide.waitForTimeout(3000);
  console.log('Restauration du .txt :', await vide.evaluate(async () => `${(await dbGetAll('consultations')).length} consultations`));

  // ── 4. Tablette sans partage possible : message clair, pas de faux « tout va bien » ──
  const t2 = await R.appareil(b, 'tablette');
  await t2.evaluate(() => { navigator.canShare = undefined; majBoutonDrive(); });
  console.log('Info sans partage (tablette) :', await t2.textContent('#driveInfo'));
  await R.auto(t2, false);
  const [dl] = await Promise.all([t2.waitForEvent('download', { timeout: 15000 }), t2.evaluate(() => { exporterVersDrive(); })]);
  await t2.waitForSelector('#dlg.ouvert', { timeout: 10000 });
  console.log('Message :', (await t2.textContent('#dlgTitre')).trim(), '|', /PAS dans le Drive/.test(await t2.textContent('#dlgMsg')), '| fichier téléchargé :', /^Pakbeng_tablette_.*\.json$/.test(dl.suggestedFilename()));
  await t2.click('#dlgOk');

  // ── 5. PC sans dossier ni partage : téléchargement .json comme avant, sans message ──
  const pc = await R.appareil(b, 'pharmacie');
  await pc.evaluate(() => { navigator.canShare = undefined; majBoutonDrive(); });
  await R.auto(pc, false);
  const [dl2] = await Promise.all([pc.waitForEvent('download', { timeout: 15000 }), pc.evaluate(() => { exporterVersDrive(); })]);
  await pc.waitForTimeout(800);
  console.log('PC :', /^Pakbeng_pharmacie_.*\.json$/.test(dl2.suggestedFilename()), '| fenêtre ouverte :', await pc.isVisible('#dlg.ouvert'), '| info :', await pc.textContent('#driveInfo'));
  await b.close();
})();
