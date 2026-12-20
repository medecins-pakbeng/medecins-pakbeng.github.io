// Retours de la pharmacienne (20 déc. 2026) :
// 1) unités de délivrance à côté de la quantité (90 comprimés, 6 sachets…), contraceptifs en plaquettes,
//    dans la case Quantité, la ligne de calcul, le récapitulatif et la consigne au patient ;
// 2) « Prélevé sur : Exp. MM/AAAA » en gras sous la prescription et dans le récapitulatif ;
// 3) proposition de commande : groupes par urgence avec intertitre, ordre alphabétique dans chaque groupe.
const { chromium } = require('playwright');
const R = require('./_relais');
(async () => {
  const b = await chromium.launch(R.cr({}));
  const p = await R.appareil(b, 'tablette', true);

  // ── 1. Unités tirées de la forme ──
  const unites = await p.evaluate(() => [
    'AMLODIPINE — 5 mg — cpr', 'AMOXICILLINE — 500 mg — gélule', 'DIOSMECTITE — 3 g — sachet-dose', 'AMOXICILLINE — 250 mg / 5 ml — susp buv',
    'MICONAZOLE — 2 % — crème', 'TIMOLOL — 0,5 % — collyre', 'AZITHROMYCINE — collyre — dose', 'SALBUTAMOL — 100 µg / dose — spray inhal',
    'CHOLECALCIFEROL — 100 000 UI — amp buv', 'METRONIDAZOLE — 500 mg — ovule', 'CEFTRIAXONE — 1 g / 3,5 ml — injectable',
    'LEVONORGESTREL — 0,03 mg — cpr', 'DESOGESTREL — 75 µg — plaquette cpr',
  ].map(m => `${m.split(' — ')[0]} ${m.split(' — ').slice(-1)[0]} → ${uniteDelivrance(m, 1)} / ${uniteDelivrance(m, 2)} / ${uniteDelivrance(m, 2, true)}`).join(' ; '));
  console.log('Unités :', unites);

  // ── 2. Prescription : unité à côté de la quantité, calcul, « Prélevé sur » en gras ──
  await p.evaluate(() => { goScreen('consultation'); effacerConsultation(); });
  await p.waitForTimeout(300);
  const ligne = async (i, mol, poso, qte) => {
    await p.evaluate(async ([i, mol, poso, qte]) => {
      COMBOS['presc_mol_' + i].setValue(mol); await majLotsDisponibles(i);
      if (poso) ecrirePoso(i, poso);
      if (qte) { const q = document.getElementById('presc_qty_' + i); q.value = qte; q.dispatchEvent(new Event('input')); }
      else calculerQtePoso(i);
    }, [i, mol, poso, qte]);
  };
  await ligne(1, 'AMLODIPINE — 5 mg — cpr', { matin: 1, jours: 90 });
  await ligne(2, 'LEVONORGESTREL / ETHINYLESTRADIOL (Anna) — 0,15 / 0,03 — plaquette', null, '3');
  await ligne(3, 'PARACETAMOL — 500 mg — cpr', { matin: 1, jours: 1 });
  await p.waitForTimeout(700);
  const etat = i => p.evaluate(i => {
    const ap = document.querySelector(`#presc_apercu_${i} .preleve-sur`);
    return `${document.getElementById('presc_qty_' + i).value} ${document.getElementById('presc_unite_' + i).textContent} | ${document.getElementById('presc_pinfo_' + i).textContent.trim() || '—'}`
      + ` | ${ap ? ap.textContent : 'pas de « Prélevé sur »'} | gras : ${ap ? +getComputedStyle(ap).fontWeight >= 700 : false}`;
  }, i);
  console.log('Ligne Amlor :', await etat(1));
  console.log('Ligne contraceptif :', await etat(2));
  console.log('Ligne 1 comprimé :', await etat(3));
  console.log('Pendant la frappe :', await p.evaluate(() => { const c = COMBOS.presc_mol_4; c.inputEl.value = 'amo'; c.inputEl.dispatchEvent(new Event('input')); majUniteQte(4); return `unité « ${document.getElementById('presc_unite_4').textContent} »`; }));
  console.log('Option de lot :', await p.evaluate(() => [...document.getElementById('presc_lot_1').options].slice(1, 2).map(o => o.textContent).join('')));

  // ── 3. Récapitulatif et consigne ──
  await p.evaluate(async () => {
    document.getElementById('c_date').value = dateAujourdhui();
    document.getElementById('c_nom').value = 'UNITE'; document.getElementById('c_prenom').value = 'Test';
    COMBOS.c_lieu.setValue(REF.lieux[0]); COMBOS.c_med1.setValue((await getParam('medecins', REF.medecins))[0]);
    await confirmerAvantEnregistrement();
  });
  await p.waitForTimeout(700);
  const recap = await p.evaluate(() => {
    const t = document.getElementById('confirmResume'); const s = t.querySelector('.preleve-sur');
    return { amlor: (t.textContent.match(/AMLODIPINE — 5 mg — cpr ×\d+ [a-zéè.]+/) || [''])[0], plaq: (t.textContent.match(/\(Anna\)[^×]*×\d+ [a-zéè.]+/) || [''])[0],
      preleve: s ? s.textContent.trim() : '', gras: s ? +getComputedStyle(s).fontWeight >= 700 : false };
  });
  console.log('Récapitulatif :', recap.amlor, '|', recap.plaq, '|', recap.preleve, '| gras :', recap.gras);
  await p.evaluate(() => { document.getElementById('confirmModal').style.display = 'none'; afficherConsignePatient(); });
  await p.waitForTimeout(400);
  console.log('Consigne :', await p.evaluate(() => [...document.querySelectorAll('#consigneContenu .consigne-ligne')].map(l => (l.textContent.match(/📦 \d+ \S+/) || ['—'])[0]).join(' | ')));

  // ── 4. Proposition de commande ──
  await p.evaluate(() => goScreen('commande')); await p.waitForTimeout(1200);
  const cmd = await p.evaluate(() => {
    const groupes = []; let g = null;
    document.querySelectorAll('#commandeBody tr').forEach(tr => {
      if (tr.classList.contains('cmd-groupe')) { g = { titre: tr.textContent.trim(), mols: [] }; groupes.push(g); }
      else if (g) g.mols.push(tr.getAttribute('data-mol'));
    });
    const alpha = l => l.every((m, k) => !k || l[k - 1].localeCompare(m, 'fr') <= 0);
    return { titres: groupes.map(x => x.titre).join(' / '), alpha: groupes.every(x => alpha(x.mols)), donnees: alpha(_commandeData.filter(d => d.urgence === 'normale').map(d => d.molecule)) };
  });
  console.log('Commande : groupes', cmd.titres, '| alphabétique dans chaque groupe :', cmd.alpha, '| export dans le même ordre :', cmd.donnees);
  await p.evaluate(() => { document.getElementById('commandeSearch').value = 'sal'; filtrerCommande(); });
  console.log('Commande filtrée :', await p.evaluate(() => [...document.querySelectorAll('#commandeBody tr')].map(tr => tr.classList.contains('cmd-groupe') ? `[${tr.textContent.trim()}]` : tr.getAttribute('data-mol').split(' — ')[0]).join(' ')));
  await b.close();
})();
