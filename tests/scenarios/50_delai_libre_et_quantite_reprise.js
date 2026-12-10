// Retour des médecins (10 déc. 2026) :
// 1) délai « à revoir » libre : un nombre + jours / semaines / mois, ou « Prochaine tournée » / « Prochaine mission » ;
// 2) une ordonnance reprise suit la nouvelle posologie (Amlor 1 cp le matin 90 j → 1 matin + 1 soir = 180),
//    et une quantité tapée à la main qui ne correspond plus à la posologie est signalée, avec un bouton pour la corriger.
const { chromium } = require('playwright');
const R = require('./_relais');
(async () => {
  const b = await chromium.launch(R.cr({}));
  const p = await R.appareil(b, 'tablette');
  await p.evaluate(() => localStorage.setItem('mission_active', JSON.stringify({ numero: 'Mission 9', debut: '2020-01-01', fin: '2099-01-01' })));
  await p.evaluate(() => { goScreen('consultation'); effacerConsultation(); });
  await p.waitForTimeout(300);

  // ── 1. Délai « à revoir » ──
  const delai = (nb, unite) => p.evaluate(([nb, unite]) => {
    const n = document.getElementById('c_arevoir_nb'), u = document.getElementById('c_arevoir_unite');
    u.value = unite; u.dispatchEvent(new Event('change'));
    n.value = nb; n.dispatchEvent(new Event('input'));
    return `${delaiSaisi() || '(vide)'} → ${document.getElementById('arevoirEcheance').textContent}${n.style.display === 'none' ? ' [nombre masqué]' : ''}`;
  }, [nb, unite]);
  await p.evaluate(() => { document.getElementById('c_date').value = '2027-01-31'; const c = document.getElementById('c_arevoir'); c.checked = true; c.dispatchEvent(new Event('change')); });
  console.log('Par défaut :', await p.evaluate(() => `${document.getElementById('c_arevoir_nb').value} ${document.getElementById('c_arevoir_unite').value}`));
  console.log('Unités proposées :', await p.evaluate(() => [...document.getElementById('c_arevoir_unite').options].map(o => o.value).join(' / ')));
  console.log('3 semaines :', await delai('3', 'semaines'));
  console.log('10 jours :', await delai('10', 'jours'));
  console.log('2 mois :', await delai('2', 'mois'));
  console.log('1 mois depuis le 31 janv. :', await delai('1', 'mois'));
  console.log('1 semaine (singulier) :', await delai('1', 'semaines'));
  console.log('Prochaine tournée :', await delai('', 'Prochaine tournée dans le village'));
  console.log('Nombre manquant :', await delai('', 'mois'));

  // Anciennes valeurs relues dans l'écran (consultation rouverte, brouillon)
  const relire = v => p.evaluate(v => { ecrireSuivi({ aRevoir: { delai: v } }); return `${document.getElementById('c_arevoir_nb').value} ${document.getElementById('c_arevoir_unite').value}`; }, v);
  console.log('Relu « 1 an » :', await relire('1 an'), '| « 2 semaines » :', await relire('2 semaines'), '| « Prochaine mission » :', await relire('Prochaine mission'));
  console.log('Échéance « 6 mois » depuis le 15/03/2027 :', await p.evaluate(() => echeanceARevoir('2027-03-15', '6 mois')));

  // Enregistrement : le délai manquant bloque, le délai saisi est enregistré en toutes lettres
  const MOL = await p.evaluate(async () => Object.entries(await calculerStock())
    .find(([m, l]) => stockDisponible(l) > 400 && uniteDe(m) !== 'plaquette' && FORMES_UNITAIRES.test(m.split(' — ').slice(-1)[0] || ''))[0]);
  await p.evaluate(async MOL => {
    effacerConsultation();
    document.getElementById('c_date').value = dateAujourdhui();
    document.getElementById('c_nom').value = 'DELAI'; document.getElementById('c_prenom').value = 'Test';
    COMBOS.c_lieu.setValue(REF.lieux[0]); COMBOS.c_med1.setValue((await getParam('medecins', REF.medecins))[0]);
    const c = document.getElementById('c_arevoir'); c.checked = true; c.dispatchEvent(new Event('change'));
    document.getElementById('c_arevoir_nb').value = '';
  }, MOL);
  await p.evaluate(() => confirmerAvantEnregistrement()); await p.waitForTimeout(500);
  console.log('Sans nombre, récapitulatif ouvert :', await p.evaluate(() => document.getElementById('confirmModal').style.display === 'flex'));
  await p.evaluate(() => { document.getElementById('c_arevoir_nb').value = '3'; const u = document.getElementById('c_arevoir_unite'); u.value = 'semaines'; majSuiviUI(); });
  await p.evaluate(async () => { await confirmerAvantEnregistrement(); }); await p.waitForTimeout(500);
  console.log('Récapitulatif :', await p.evaluate(() => (document.getElementById('confirmResume').textContent.match(/À revoir[^—]*—[^—]*/) || [''])[0].trim()));
  await p.evaluate(async () => { await enregistrerConsultation(); }); await p.waitForTimeout(900);
  const ar = await p.evaluate(async () => { const c = (await dbGetAll('consultations')).find(c => c.nom === 'DELAI'); const att = new Date(c.date + 'T12:00:00'); att.setDate(att.getDate() + 21); return { delai: c.aRevoir.delai, ok: c.aRevoir.echeance === dateLocaleISO(att) }; });
  console.log('Enregistré :', ar.delai, '| échéance à 21 jours :', ar.ok);
  await p.waitForTimeout(1600);

  // ── 2. Quantité d'une ordonnance reprise ──
  const ligne1 = () => p.evaluate(() => `qté ${document.getElementById('presc_qty_1').value} | ${document.getElementById('presc_pinfo_1').textContent.replace(/\s+/g, ' ').trim()}`);
  const poso = (champ, v) => p.evaluate(([champ, v]) => { const el = document.getElementById(`presc_${champ}_1`); el.value = v; el.dispatchEvent(new Event('input')); }, [champ, v]);
  await p.evaluate(MOL => {
    goScreen('consultation'); effacerConsultation();
    _dernierePrescription = { date: '2026-09-01', prescription: [{ molecule: MOL, quantite: 90, posologie: { matin: 1, jours: 90 } }] };
  }, MOL);
  await p.evaluate(() => reprendrePrescription()); await p.waitForTimeout(800);
  console.log('Après reprise :', await ligne1());
  await poso('ps', '1'); await p.waitForTimeout(200);
  console.log('1 matin + 1 soir :', await ligne1());
  await poso('pj', '30'); await p.waitForTimeout(200);
  console.log('Durée 30 jours :', await ligne1());

  // Quantité tapée à la main : elle est gardée, mais l'écart est signalé, avec un bouton pour corriger
  await p.evaluate(() => { const q = document.getElementById('presc_qty_1'); q.value = '50'; q.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(200);
  console.log('Quantité tapée 50 :', await ligne1());
  await poso('pj', '90'); await p.waitForTimeout(200);
  console.log('Puis durée 90 jours :', await ligne1());
  await p.click('#presc_pinfo_1 .qte-appliquer'); await p.waitForTimeout(200);
  console.log('Après « Mettre » :', await ligne1());
  await poso('ps', ''); await p.waitForTimeout(200);
  console.log('Retour à 1 le matin :', await ligne1());

  // Une ordonnance reprise dont la quantité ne correspond pas à sa posologie garde sa quantité, avec l'avertissement
  await p.evaluate(MOL => { _dernierePrescription = { date: '2026-09-01', prescription: [{ molecule: MOL, quantite: 100, posologie: { matin: 1, jours: 90 } }] }; }, MOL);
  await p.evaluate(() => reprendrePrescription()); await p.waitForTimeout(900);
  if (await p.isVisible('#dlg.ouvert')) { await p.click('#dlgOk'); await p.waitForTimeout(900); }
  console.log('Reprise 100 pour 90 j :', await ligne1());

  // Brouillon restauré : la quantité qui correspond à la posologie suit toujours
  await p.evaluate(MOL => { _dernierePrescription = { date: '2026-09-01', prescription: [{ molecule: MOL, quantite: 90, posologie: { matin: 1, jours: 90 } }] }; }, MOL);
  await p.evaluate(() => reprendrePrescription()); await p.waitForTimeout(900);
  if (await p.isVisible('#dlg.ouvert')) { await p.click('#dlgOk'); await p.waitForTimeout(900); }
  await p.evaluate(() => { document.getElementById('c_nom').value = 'BROUILLON'; autosaverConsultation(); }); await p.waitForTimeout(3500);
  await p.reload(); await p.waitForSelector('#dlg.ouvert', { timeout: 15000 }); await p.waitForTimeout(300);
  await p.click('#dlgOk'); await p.waitForFunction(() => document.getElementById('presc_qty_1')?.value !== '', null, { timeout: 10000 }); await p.waitForTimeout(800);
  await p.evaluate(() => goScreen('consultation')); await p.waitForTimeout(300);
  console.log('Brouillon restauré :', await ligne1());
  await poso('ps', '1'); await p.waitForTimeout(200);
  console.log('Brouillon, 1 matin + 1 soir :', await ligne1());
  await b.close();
})();
