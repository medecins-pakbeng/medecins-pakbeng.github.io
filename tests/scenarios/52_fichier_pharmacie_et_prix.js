// Demandes de la pharmacienne (20 déc. 2026) :
// 1) le bouton « Exporter » de la page Stock exportait les consultations : il produit désormais un fichier stock
//    (.xlsx) à trois onglets — Stock (lots, prix France et Laos, valeurs), Commande, Fiche médicaments ;
//    l'export des statistiques (consultations) reste à part ;
// 2) l'import du stock initial lit des colonnes « PRIX FRANCE » et « PRIX LAOS » facultatives et met à jour la fiche.
const { chromium } = require('playwright');
const R = require('./_relais');
(async () => {
  const b = await chromium.launch(R.cr({}));
  const p = await R.appareil(b, 'pharmacie', true);

  // ── 1. Bouton de la page Stock ──
  await p.evaluate(() => goScreen('stock')); await p.waitForTimeout(800);
  const bouton = await p.evaluate(() => [...document.querySelectorAll('#screen-stock button, button')].find(x => /Exporter \(\.xlsx\)/.test(x.textContent) && x.closest('[id^="screen-stock"]'))?.getAttribute('onclick') || 'absent');
  console.log('Bouton de la page Stock :', bouton);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.evaluate(() => exporterFichierPharmacie())]);
  console.log('Fichier :', /^Pakbeng_pharmacie_stock_\d{4}-\d\d-\d\d_\d\dh\d\d\.xlsx$/.test(dl.suggestedFilename()));
  const buf = R.fs.readFileSync(await dl.path()).toString('base64');

  const res = await p.evaluate(async b64 => {
    const wb = XLSX.read(b64, { type: 'base64' });
    const lire = n => XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: '' });
    const st = lire('Stock'), cmd = lire('Commande'), fi = lire('Fiche médicaments');
    const amlor = st.filter(r => r['Molécule'] === 'AMLODIPINE — 5 mg — cpr');
    const moteur = await calculerStock();
    const perime = st.find(r => r['Statut'] === 'Périmé');
    const total = st[st.length - 1];
    let attFR = 0; st.slice(0, -1).forEach(r => { if (r['Statut'] !== 'Périmé' && r['Valeur France (€)'] !== '') attFR += r['Valeur France (€)']; });
    const ecran = (await (async () => { goScreen('commande'); await chargerCommande(); return _commandeData.map(d => d.molecule); })());
    return {
      onglets: wb.SheetNames.join(' / '),
      colonnes: Object.keys(st[0]).join(', '),
      amlor: amlor.map(r => `${r['Lot']} ${r['Quantité']} × ${r['Prix unitaire Laos (kips)']} = ${r['Valeur Laos (kips)']}`).join(' ; ') + ` | nom commercial : ${amlor[0]?.['Nom commercial']}`,
      quantitesOK: Object.entries(moteur).every(([m, lots]) => Object.values(lots).filter(l => l.restant !== 0).every(l => st.some(r => r['Molécule'] === m && r['Lot'] === l.lot && r['Quantité'] === l.restant))),
      sansStock: st.filter(r => r['Statut'] === 'Pas de stock').length > 0,
      perime: perime ? `${perime['Lot']} compté dans le total : false` : 'aucun lot périmé',
      total: `${total['Molécule']} | total France juste : ${Math.abs(total['Valeur France (€)'] - Math.round(attFR * 100) / 100) < 0.011}`,
      commande: `${cmd.length} lignes | même ordre que l'écran : ${JSON.stringify(cmd.map(r => r['Molécule'])) === JSON.stringify(ecran)} | colonnes : ${Object.keys(cmd[0]).slice(0, 3).join(', ')}`,
      fiche: `${fi.length} médicaments | ${Object.keys(fi[0]).join(', ')}`,
      ficheAmlor: (r => `${r['Unité']} ${r['Suivi']} min ${r['Stock minimal']} confort ${r['Stock confort']} Laos ${r['Prix unitaire Laos (kips)']}`)(fi.find(r => r['Molécule'] === 'AMLODIPINE — 5 mg — cpr')),
    };
  }, buf);
  for (const [k, v] of Object.entries(res)) console.log(`${k} :`, v);

  // L'export des statistiques reste celui des consultations
  console.log('Export des statistiques :', await p.evaluate(async () => (await genererWorkbook()).SheetNames.join(' / ')));

  // ── 2. Import du stock initial avec des prix ──
  const xlsx = await p.evaluate(async () => {
    await chargerXLSX();
    const lignes = [['DCI', 'NOM COMMERCIAL', 'DOSE', 'FORME', 'STOCK DEBUT DE MISSION', 'DATE DE PÉREMPTION', 'PRIX FRANCE', 'PRIX LAOS'],
      ['AMLODIPINE', 'Amlor', '5 mg', 'cpr', 500, new Date(2028, 5, 1), 0.07, '1 500 kips'],
      ['PARACETAMOL', 'Doliprane', '500 mg', 'cpr', 1000, new Date(2028, 1, 1), '0,25 €', ''],
      ['IBUPROFENE', '', '400 mg', 'cpr', 200, new Date(2027, 11, 1), '', '12.000'],
      ['MEDICAMENT NEUF', '', '10 mg', 'cpr', 50, new Date(2028, 5, 1), 1.234, '']];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(lignes, { cellDates: true }), 'Stock');
    return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  });
  R.fs.writeFileSync(R.chemin('stock_prix.xlsx'), Buffer.from(xlsx, 'base64'));
  const prix = () => p.evaluate(async () => (await Promise.all(['AMLODIPINE — 5 mg — cpr', 'PARACETAMOL — 500 mg — cpr', 'IBUPROFENE — 400 mg — cpr', 'MEDICAMENT NEUF — 10 mg — cpr']
    .map(async m => { const f = await dbGet('stock_config', m) || {}; return `${m.split(' — ')[0]} ${f.prixFR ?? '—'} € / ${f.prixLAK ?? '—'} kips`; }))).join(' ; '));
  console.log('Prix avant :', await prix());
  // Message de confirmation, puis annulation : rien ne change
  await R.auto(p, false);
  await (await p.$('#importStockFile')).setInputFiles(R.chemin('stock_prix.xlsx')); await p.waitForTimeout(1500);
  console.log('Confirmation :', (await p.textContent('#dlgMsg')).replace(/\s+/g, ' ').match(/\d+ prix[^.]*\./)?.[0] || 'pas de mention des prix');
  await p.click('#dlgAnnuler'); await p.waitForTimeout(400);
  console.log('Après annulation :', await prix());
  await R.auto(p);
  await (await p.$('#importStockFile')).setInputFiles(R.chemin('stock_prix.xlsx')); await p.waitForTimeout(2500);
  console.log('Import :', (await p.textContent('#toast')).trim().replace(/\s+/g, ' '));
  console.log('Prix après :', await prix());
  console.log('Fiche gardée :', await p.evaluate(async () => { const f = await dbGet('stock_config', 'AMLODIPINE — 5 mg — cpr'); return `${f.princeps} min ${f.stockMinimal} confort ${f.stockConfort} suivi ${f.suivi}`; }));
  await b.close();
})();
