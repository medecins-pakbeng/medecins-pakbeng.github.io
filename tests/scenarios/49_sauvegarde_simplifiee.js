// Sauvegarde simplifiée (30 nov. 2026) : un seul geste « Sauvegarder » (accueil, Export & Import, Paramètres), le .json seul,
// libellé fixe quelle que soit l'ancienneté ; l'Excel est un rapport (ne compte pas comme sauvegarde) ; « Outils avancés » repliés ;
// pas de dossier de sauvegarde automatique sur la tablette, seulement sur PC.
const { chromium } = require('playwright');
const R = require('./_relais');
const attente = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(R.cr({}));

  // ── Tablette (menu de partage simulé, comme sur Android)
  const t = await R.appareil(b, 'tablette', true);
  await t.evaluate(() => {
    navigator.canShare = o => !!(o && o.files) && o.files.every(f => f.type !== 'application/json' && !/\.json$/i.test(f.name)); window.__partages = [];   // comme Chrome sur Android : pas de .json
    navigator.share = async o => { window.__partages.push(o.files.map(f => f.name.replace(/_\d{4}-\d{2}-\d{2}_\d{2}h\d{2}/, ''))); };
  });
  // Libellé de l'accueil selon l'ancienneté de la dernière sauvegarde
  const libelles = await t.evaluate(() => {
    const r = [];
    for (const j of [null, 0, 2, 5]) {
      if (j === null) localStorage.removeItem('dernierExport'); else localStorage.setItem('dernierExport', new Date(Date.now() - j * 86400000).toISOString());
      majRappelExport();
      r.push(`${j === null ? 'jamais' : j + ' j'} → ${document.querySelector('.export-reminder-btn').textContent} / ${document.getElementById('exportReminderSub').textContent}`);
    }
    return r;
  });
  libelles.forEach(l => console.log('Accueil', l));
  // Export & Import : trois blocs, outils avancés repliés, pas de choix de dossier sur la tablette
  await t.evaluate(() => goScreen('plus')); await attente(300);
  const ecran = await t.evaluate(() => {
    const plus = document.getElementById('screen-plus');
    const vis = el => !!el && el.checkVisibility();
    const btn = re => [...plus.querySelectorAll('button')].find(x => re.test(x.textContent));
    const av = document.getElementById('outilsAvances');
    return {
      blocs: [...plus.querySelectorAll('.section-label')].map(x => x.textContent.trim()).filter(x => /Sauvegarde|Relais|Rapports/.test(x)).join(' / '),
      sauvegarder: btn(/Sauvegarder$/)?.textContent.trim(), reprendre: vis(btn(/Reprendre les données/)), excel: vis(btn(/Exporter les statistiques \(Excel\)/)),
      avancesReplies: !av.open, restaurerVisible: vis(btn(/Restaurer \.json/)), restaurerDansAvances: av.contains(btn(/Restaurer \.json/)),
      enregistrerDansAvances: av.contains(btn(/Enregistrer la sauvegarde dans cet appareil/)), stockDansAvances: av.contains(btn(/Importer stock initial/)),
      choisirDossier: getComputedStyle(document.getElementById('btnChoisirDrive')).display,
      anciensLibelles: [...document.querySelectorAll('button')].filter(x => /Partager|Exporter vers Drive|Exporter maintenant|Télécharger \(\.xlsx\)|Sauvegarder base/.test(x.textContent)).length,
    };
  });
  console.log('Export & Import :', JSON.stringify(ecran));
  // « Sauvegarder » : le .json seul, par le menu de partage ; puis « à jour »
  await t.evaluate(() => localStorage.setItem('dernierExport', new Date(Date.now() - 3 * 86400000).toISOString()));
  await t.click('#btnDrive'); await attente(1500);
  console.log('Partage tablette :', JSON.stringify(await t.evaluate(() => window.__partages)), '|', await t.textContent('#exportReminderSub'));
  // L'Excel ne compte pas comme une sauvegarde
  const excel = await t.evaluate(async () => {
    localStorage.setItem('dernierExport', '2026-01-01T10:00:00.000Z'); majRappelExport();
    const avant = localStorage.getItem('dernierExport');
    await chargerXLSX();
    const dl = []; const orig = XLSX.writeFile; XLSX.writeFile = (wb, nom) => dl.push(nom);
    await exporterExcel(); XLSX.writeFile = orig;
    return { telecharge: dl.length === 1, rappelInchange: localStorage.getItem('dernierExport') === avant };
  });
  console.log('Excel :', JSON.stringify(excel));
  // Paramètres : le même bouton « Sauvegarder », plus de « Partager », pas de sauvegarde automatique
  await t.evaluate(() => goScreen('parametres')); await attente(300);
  const param = await t.evaluate(() => {
    const el = document.getElementById('etatProtection');
    return { sauvegarder: [...el.querySelectorAll('button')].filter(x => /Sauvegarder/.test(x.textContent)).map(x => x.getAttribute('onclick')).join(','),
      partager: /Partager/.test(el.textContent), auto: /Sauvegarde automatique/.test(el.textContent), aideDossier: getComputedStyle(document.getElementById('aideDossier')).display };
  });
  console.log('Paramètres tablette :', JSON.stringify(param));
  // Un dossier mémorisé est ignoré sur la tablette : la sauvegarde passe par le partage, pas d'écriture automatique
  const dossierTablette = await t.evaluate(async () => {
    window.__ecrits = []; window.__partages = [];
    _driveDirectoryHandle = { name: 'Dossier', getFileHandle: async nom => ({ createWritable: async () => ({ write: async () => window.__ecrits.push(nom), close: async () => {} }) }),
      queryPermission: async () => 'granted', requestPermission: async () => 'granted' };
    _dossierAutorise = true;
    const auto = await sauvegardeAuto(); await exporterVersDrive();
    _driveDirectoryHandle = null; _dossierAutorise = false;
    return { auto, ecrits: window.__ecrits.length, partages: window.__partages.length };
  });
  console.log('Dossier sur la tablette :', JSON.stringify(dossierTablette));
  // L'alerte de perte de données ouvre toujours le choix du fichier (champ hors du bloc replié)
  const choix = t.waitForEvent('filechooser', { timeout: 5000 }).then(() => true).catch(() => false);
  await t.evaluate(() => document.getElementById('importJSONFile').click());
  console.log('Choix du fichier « Restaurer » depuis une alerte :', await choix);

  // ── PC de la pharmacienne : choix d'un dossier possible ; « Sauvegarder » y écrit le .json seul
  const p = await R.appareil(b, 'pharmacie', true);
  await p.evaluate(() => goScreen('plus')); await attente(300);
  console.log('PC, bouton dossier :', await p.evaluate(() => getComputedStyle(document.getElementById('btnChoisirDrive')).display !== 'none'));
  const pc = await p.evaluate(async () => {
    window.__ecrits = [];
    _driveDirectoryHandle = { name: 'Drive Pakbeng', getFileHandle: async nom => ({ createWritable: async () => ({ write: async () => window.__ecrits.push(nom.replace(/_\d{4}-\d{2}-\d{2}_\d{2}h\d{2}/, '')), close: async () => {} }) }),
      queryPermission: async () => 'granted', requestPermission: async () => 'granted' };
    _dossierAutorise = true; majBoutonDrive();
    await exporterVersDrive();
    return { ecrits: window.__ecrits, info: document.getElementById('driveInfo').textContent.trim(), btn: document.getElementById('btnDrive').textContent.trim() };
  });
  console.log('PC, Sauvegarder :', JSON.stringify(pc));
  await p.evaluate(() => { _dossierAutorise = false; majRappelExport(); });
  console.log('PC, dossier en pause :', await p.textContent('.export-reminder-btn'), '|', await p.textContent('#exportReminderSub'));
  await b.close();
})().catch(e => { console.error('ECHEC', e); process.exit(1); });
