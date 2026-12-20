// Tuto vidéo n° 1 — « Le lundi matin : reprendre le fichier de la pharmacienne »
// Usage (dans outils/tutos) : node tuto1-lundi.js  (ESSAI=1 pour quelques captures seulement)
const fs = require('fs'), path = require('path');
const { demarrer, E, OX, OY, Z } = require('./commun');

(async () => {
  const t = await demarrer('lundi');
  const { pg, app, cadreApp, attendre, photo, legende, carton, cadre, defiler, toucher } = t;

  // Préparation (non filmée) : le fichier « de la pharmacienne » est fabriqué par la démo elle-même
  await cadreApp().evaluate(() => { window.__f = []; telechargerBlob = (bl, n) => window.__f.push({ bl, n }); });
  // Comme sur une tablette Android : menu de partage disponible (ligne d'information sous « Sauvegarder »)
  await cadreApp().evaluate(() => { navigator.canShare = () => true; majBoutonDrive(); });
  cadreApp().evaluate(() => fichierPharmacieDemo()).catch(() => {});
  await attendre(1500);
  const fic = await cadreApp().evaluate(async () => { const x = window.__f.pop(); return { n: x.n, t: await x.bl.text() }; });
  await app.getByRole('button', { name: 'Compris' }).click();
  const cheminFichier = path.join(__dirname, 'tmp', fic.n.replace('_DEMO', ''));
  fs.writeFileSync(cheminFichier, fic.t);
  await attendre(600);

  await carton(`<div class="petit">🎓 Tuto · Le lundi matin</div>
    <div class="grand">Reprendre le fichier de la pharmacienne</div>
    <div class="sous">Le week-end, la pharmacienne met à jour<br>le stock. Le lundi matin, on récupère<br>son travail sur la tablette.</div>`);
  await t.tourner();
  await attendre(5500); await photo('carton');
  await carton(''); await attendre(500);

  // Accueil
  await legende('Sur la tablette, depuis l\'<b>accueil</b>,<br>touchez <b>« Stock · Stats · Config · Export »</b>.');
  await attendre(2800); await photo('accueil');
  await toucher(app.getByRole('button', { name: /Stock · Stats · Config/ }));

  // Descendre jusqu'au bloc « Relais avec la pharmacienne »
  await legende('Descendez jusqu\'au bloc<br><b>« Relais avec la pharmacienne »</b>.');
  await attendre(1500);
  const btnReprendre = app.getByRole('button', { name: /Reprendre les données d'une sauvegarde/ });
  const outilsAvances = app.locator('#outilsAvances');
  await defiler(btnReprendre, 'center');
  await attendre(1300);
  await cadre(btnReprendre);
  await legende('Touchez le bouton vert<br><b>« 🔁 Reprendre les données d\'une sauvegarde »</b>.');
  await attendre(3500); await photo('reprendre');
  await cadre(outilsAvances, 'cadre2');
  await legende('<span class="attention">⚠ Pas les « Outils avancés » :</span><br>« Restaurer .json » ne sert que pour une tablette vide.');
  await attendre(4200); await photo('restaurer');
  await cadre(null); await cadre(null, 'cadre2');
  await legende('Touchez le <b>bouton vert</b>.');
  await attendre(1200);
  const choix = pg.waitForEvent('filechooser');
  await toucher(btnReprendre, { defiler: false });
  const fc = await choix;

  // Choix du fichier (sélecteur Android, non filmable ici : carton explicatif)
  await carton(`<div class="petit">📁 La liste des fichiers s'ouvre</div>
    <div class="sous" style="margin-top:26px">Allez dans le <b>Drive partagé</b><br>et choisissez le fichier le <b>plus récent</b> :</div>
    <div class="fichier">Pakbeng_pharmacie_…</div>
    <div class="sous" style="font-size:23px;opacity:.85;margin-top:10px">(et non un fichier « Pakbeng_tablette_… »)</div>`);
  await attendre(6000); await photo('fichier');
  await fc.setFiles(cheminFichier);
  await attendre(900);
  await carton(''); await attendre(600);

  // Fenêtre de confirmation : la première ligne (provenance et date) est encadrée
  const r = await cadreApp().evaluate(() => {
    const el = document.getElementById('dlgMsg'), tn = el.firstChild, s = tn.textContent;
    const rg = document.createRange(); rg.setStart(tn, s.indexOf('Sauvegarde de')); rg.setEnd(tn, s.indexOf('\n'));
    const b = rg.getBoundingClientRect(), d = el.getBoundingClientRect();
    return { x: d.x, y: b.y, width: d.width, height: b.height };
  });
  await pg.evaluate(r => cadre('cadre1', r, true), { x: (OX + r.x * E) * Z, y: (OY + r.y * E) * Z, width: r.width * E * Z, height: r.height * E * Z });
  await legende('Vérifiez la première ligne :<br>le fichier vient de l\'<b>appareil de la pharmacienne</b>,<br>avec une date <b>récente</b>.');
  await attendre(5000); await photo('confirmation');
  await cadre(null);
  await legende('Touchez <b>« Remplacer »</b>.<br>Une copie de sécurité de la tablette est faite d\'abord, automatiquement.');
  await attendre(3500);
  await toucher(app.getByRole('button', { name: 'Remplacer' }), { defiler: false });
  await legende('✅ C\'est fait : le message<br><b>« Données reprises »</b> s\'affiche en bas.');
  await attendre(1200); await photo('reprise'); await attendre(2600);

  // Vérification dans le stock
  await legende('Pour vérifier, ouvrez le <b>stock</b> : les livraisons<br>saisies par la pharmacienne y figurent.');
  await attendre(2000);
  await toucher(app.getByRole('button', { name: /Stock · Stats · Config/ }));
  await toucher(app.locator('.nav-card-label', { hasText: 'Stock médicaments' }));
  await legende('Exemple : elle a reçu <b>300 gélules d\'amoxicilline 500 mg</b>.<br>Tapez le début du nom…');
  const recherche = app.locator('#stockSearch');
  await toucher(recherche, { avant: 500, apres: 200 });
  await recherche.pressSequentially('amoxi', { delay: 180 });
  await attendre(1200);
  await legende('… puis touchez la carte pour voir les lots :<br>le nouveau lot de <b>300</b> est bien là.');
  await toucher(app.locator('#stockBody tr.stock-mol-row', { hasText: 'AMOXICILLINE — 500 mg — gélule' }).first().locator('td').first());
  await attendre(900);
  await cadre(app.locator('tr', { hasText: 'Exp. 06/2028' }).filter({ visible: true }).first());
  await attendre(4500); await photo('lots');
  await cadre(null);

  await carton(`<div class="petit">À retenir</div>
    <div class="liste">🔁 <b>Reprendre</b> les données<br>&nbsp;&nbsp;&nbsp;&nbsp;(pas « Restaurer »)<br>
    📁 le fichier <b>Pakbeng_pharmacie_…</b><br>&nbsp;&nbsp;&nbsp;&nbsp;le plus récent<br>
    🔍 vérifier la provenance, puis « Remplacer »</div>
    <div class="sous" style="margin-top:40px;font-size:24px">Mauvais fichier ? Au même endroit :<br><b>« ↩ Annuler la dernière reprise »</b></div>`);
  await attendre(7500); await photo('fin');
  fs.rmSync(cheminFichier, { force: true });
  await t.finir();
})();
