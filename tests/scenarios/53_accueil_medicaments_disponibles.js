// Demande de la pharmacienne (20 déc. 2026) : sur l'accueil, à la place de « Alertes stock médicaments »,
// la liste des médicaments qui peuvent être prescrits (sans les indisponibles ni les périmés), avec le nom
// commercial à côté de la DCI et la quantité restante. Dessous : lien vers les périmés (page Stock filtrée,
// filtre corrigé pour les médicaments à plusieurs lots) et vers la proposition de commande.
const { chromium } = require('playwright');
const R = require('./_relais');
(async () => {
  const b = await chromium.launch(R.cr({}));
  const p = await R.appareil(b, 'tablette', true);
  await p.evaluate(() => goAccueil()); await p.waitForTimeout(1200);

  const verif = await p.evaluate(async () => {
    const moteur = await calculerStock(), liste = await getParam('molecules', REF.molecules);
    const attendus = liste.filter(m => lotsFEFO(moteur[m]).reduce((a, l) => a + l.restant, 0) > 0);
    const affiches = [...document.querySelectorAll('#dispoListe li[data-mol]')].map(li => li.dataset.mol);
    const perimeSeul = Object.entries(moteur).find(([m, lots]) => liste.includes(m) && Object.values(lots).some(l => l.statut === 'perime' && l.restant > 0) && !lotsFEFO(lots).length);
    const vide = liste.find(m => !moteur[m]);
    return {
      titre: document.querySelector('.dispo-titre').textContent.replace(/\s+/g, ' ').trim(),
      ancien: !!document.getElementById('alerteBanner'),
      replie: document.getElementById('dispoCorps').style.display === 'none',
      memeListe: JSON.stringify(affiches) === JSON.stringify([...attendus].sort((a, b) => a.localeCompare(b, 'fr'))),
      nb: `${affiches.length} affichés / ${attendus.length} attendus / ${liste.length} dans la liste`,
      perimeSeul: perimeSeul ? `périmé seulement absent : ${!affiches.includes(perimeSeul[0])}` : 'aucun médicament seulement périmé',
      vide: `sans stock absent : ${!affiches.includes(vide)}`,
    };
  });
  for (const [k, v] of Object.entries(verif)) console.log(`${k} :`, v);

  await p.click('.dispo-titre'); await p.waitForTimeout(200);
  console.log('Ouvert :', await p.evaluate(() => document.getElementById('dispoCorps').style.display !== 'none' && document.getElementById('dispoBanner').classList.contains('ouvert')));
  const ligne = mol => p.evaluate(mol => document.querySelector(`#dispoListe li[data-mol="${mol}"]`)?.textContent.replace(/\s+/g, ' ').trim() || 'absent', mol);
  console.log('Ligne Amlor :', await ligne('AMLODIPINE — 5 mg — cpr'));
  console.log('Ligne sirop :', await ligne('PARACETAMOL — 250 mg / 5 ml — susp buv'));
  const chercher = async t => { await p.fill('#dispoSearch', t); await p.dispatchEvent('#dispoSearch', 'input'); return p.evaluate(() => [...document.querySelectorAll('#dispoListe li[data-mol]')].map(li => li.dataset.mol.split(' — ').slice(0, 2).join(' ')).join(' | ') || document.getElementById('dispoListe').textContent); };
  console.log('Recherche « amlor » :', await chercher('amlor'));
  console.log('Recherche « augm » :', await chercher('augm'));
  console.log('Recherche « becotide » (sans accent) :', await chercher('becotide'));
  console.log('Recherche « zzz » :', await chercher('zzz'));
  await chercher('');

  // Une délivrance fait baisser la quantité affichée au retour sur l'accueil
  await p.evaluate(async () => {
    await dbAdd('consultations', { date: dateAujourdhui(), nom: 'DISPO', prenom: 'Test', lieu: REF.lieux[0], mission: getMissionActive()?.numero || '',
      prescription: [{ molecule: 'AMLODIPINE — 5 mg — cpr', quantite: 30, lots: [{ lot: 'Exp. 02/2028', datePeremption: '2028-02-29', quantite: 30 }] }], createdAt: new Date().toISOString() });
    goScreen('consultation'); goAccueil();
  });
  await p.waitForTimeout(1200);
  console.log('Après délivrance de 30 :', await ligne('AMLODIPINE — 5 mg — cpr'));

  // Liens d'alerte
  console.log('Liens :', await p.textContent('#dispoAlertes'));
  await p.click('.dispo-alertes a:not(.cmd)'); await p.waitForTimeout(1500);
  console.log('Lien périmés :', await p.evaluate(async () => {
    const vis = [...document.querySelectorAll('#stockBody tr.stock-mol-row')].filter(t => t.style.display !== 'none').map(t => t.dataset.mol);
    const al = (await alertesStockAccueil()).perimes;
    const plusieurs = vis.find(m => document.querySelector(`#stockBody tr.stock-mol-row[data-mol="${m}"] td.c-alerte`).textContent.includes('lots'));
    return `${document.querySelector('.screen.active').id} filtre ${document.getElementById('stockFiltreAlerte').value} | ${vis.length} affichés = ${al.length} annoncés : ${vis.length === al.length && al.every(m => vis.includes(m))} | médicament à plusieurs lots retrouvé : ${!!plusieurs}`;
  }));
  await p.evaluate(() => { document.getElementById('stockFiltreAlerte').value = 'bientot'; filtrerStock(); });
  console.log('Filtre « < 2 mois » :', await p.evaluate(async () => {
    const moteur = await calculerStock();
    const att = Object.entries(moteur).filter(([, lots]) => Object.values(lots).some(l => l.statut === 'bientot' && l.restant > 0)).map(([m]) => m);
    const vis = [...document.querySelectorAll('#stockBody tr.stock-mol-row')].filter(t => t.style.display !== 'none').map(t => t.dataset.mol);
    return `tous les lots proches de la péremption retrouvés : ${att.every(m => vis.includes(m))}`;
  }));
  await p.evaluate(() => goAccueil()); await p.waitForTimeout(800);
  await p.click('.dispo-alertes a.cmd'); await p.waitForTimeout(1500);
  console.log('Lien commande :', await p.evaluate(async () => `${document.querySelector('.screen.active').id} | ${_commandeData.length} à l'écran = ${(await alertesStockAccueil()).commander.length} annoncés`));
  await b.close();
})();
