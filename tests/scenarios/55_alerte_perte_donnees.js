// Constat sur la tablette du dispensaire (20 déc. 2026) : tablette neuve, sans consultation, sauvegardée une fois,
// puis rouverte → fausse alerte « Les données semblent avoir disparu ». L'alerte ne se fonde plus que sur le
// compteur de consultations ; une vraie perte (base effacée) reste signalée, avec le nombre de consultations.
const { chromium } = require('playwright');
const R = require('./_relais');
const ouvrir = async p => { await p.reload(); await p.waitForTimeout(3500); return (await p.isVisible('#dlg.ouvert')) ? (await p.textContent('#dlgTitre')).trim() + ' — ' + (await p.textContent('#dlgMsg')).split('\n')[0] : 'aucune alerte'; };
(async () => {
  const b = await chromium.launch(R.cr({}));
  const p = await R.appareil(b, 'tablette');
  await p.evaluate(() => { navigator.canShare = () => true; navigator.share = async () => {}; });
  await R.auto(p, false);

  // 1. Tablette neuve : aucune consultation, une sauvegarde, réouverture
  await p.evaluate(() => exporterVersDrive()); await p.waitForTimeout(1200);
  console.log('Tablette neuve sauvegardée :', await p.evaluate(() => `${!!localStorage.getItem('dernierExport')} | compteur ${localStorage.getItem('nbConsultationsConnu') || 0}`));
  console.log('Réouverture :', await ouvrir(p));

  // 2. Deux consultations enregistrées, puis la base est effacée (manque de place, données du site effacées…)
  await R.auto(p);
  await p.evaluate(async () => { for (const nom of ['UN', 'DEUX']) await dbAdd('consultations', { date: dateAujourdhui(), nom, prenom: 'Test', createdAt: new Date().toISOString() }); });
  console.log('Compteur après 2 consultations :', await p.evaluate(() => localStorage.getItem('nbConsultationsConnu')));
  await R.auto(p, false);
  console.log('Réouverture avec les données :', await ouvrir(p));
  await p.evaluate(() => new Promise(r => { db.close(); const q = indexedDB.deleteDatabase('sabaideo'); q.onsuccess = q.onerror = q.onblocked = () => r(); }));
  console.log('Base effacée, réouverture :', await ouvrir(p));
  await b.close();
})();
