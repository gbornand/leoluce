// Enregistre le cahier d'anglais de Lucie (format « cahier ») sur le cours en attente du scan.
//   node ecrire.cjs            simulation (aucune écriture)
//   node ecrire.cjs --ecrire   sauvegarde puis écrit
const path = require("path");
const fs = require("fs");
const F = path.join(__dirname, "..", "..", "functions");
const r = m => require(require.resolve(m, { paths: [F] }));
const { initializeApp, applicationDefault } = r("firebase-admin/app");
const { getFirestore, FieldValue } = r("firebase-admin/firestore");
const { slugAnglais, todayISOAnglais } = require(path.join(F, "revisions-commun.js"));
const { lecons, SENS } = require("./contenu.js");
const ECRIRE = process.argv.includes("--ecrire");
const ELEVE = "BmPJ62Hhb0V572vQgzwzybbnU8s2";
const COURS = "zIFRxaJSPotV2ZbI6VvL";

const texte = l => l.replace(/^!/, "").replace(/\{[rb]:([^}]*)\}/g, "$1");
const vocabulaire = [];
const vus = new Set();
const manquants = [];
lecons.forEach(l => l.lignes.forEach(ligne => {
  if (ligne.startsWith("!")) return;
  for (const [, c, t] of ligne.matchAll(/\{([rb]):([^}]*)\}/g)) {
    const couleur = c === "b" ? "bleu" : "rouge";
    const cle = `${couleur}|${t.toLowerCase()}`;
    if (vus.has(cle)) continue;
    vus.add(cle);
    const sens = SENS[couleur][t];
    if (!sens) { manquants.push(`${couleur} : ${t}`); continue; }
    vocabulaire.push({ mot: t, traduction: sens[0], theme: l.titre, couleur, categorie: couleur === "rouge" ? "autre" : sens[1], exemple: texte(ligne) });
  }
}));
if (manquants.length) { console.error("Sens manquant pour :", manquants.join(", ")); process.exit(1); }

initializeApp({ credential: applicationDefault(), projectId: "leoluce-edu" });
const db = getFirestore();
(async () => {
  const ref = db.collection("coursAnglais").doc(COURS);
  const snap = await ref.get();
  if (!snap.exists || snap.data().eleve !== ELEVE || snap.data().matiere !== "anglais") throw new Error("cours inattendu");
  const progs = await db.collection("progressionAnglais").where("coursId", "==", COURS).get();
  console.log(`Cours actuel : « ${snap.data().titre} » statut=${snap.data().statut} · ${progs.size} fiches de suivi existantes`);
  console.log(`${lecons.length} leçons · ${vocabulaire.filter(v => v.couleur === "bleu").length} mots bleus · ${vocabulaire.filter(v => v.couleur === "rouge").length} tournures rouges`);
  if (!ECRIRE) { console.log("(simulation : rien n'a été écrit)"); return; }
  const dossier = path.join(process.env.USERPROFILE, "Dropbox", "Claude", "sauvegardes-firestore", `leoluce-${todayISOAnglais()}`);
  fs.mkdirSync(dossier, { recursive: true });
  const fichier = path.join(dossier, `cahier-anglais-${Date.now()}.json`);
  fs.writeFileSync(fichier, JSON.stringify({ cours: snap.data(), progs: progs.docs.map(d => ({ id: d.id, ...d.data() })) }, null, 1));
  console.log("Sauvegarde :", fichier);
  const anciens = new Map(progs.docs.map(d => [d.id, d.data()]));
  const batch = db.batch();
  batch.update(ref, {
    format: "cahier", titre: "Mon cahier d'anglais", chapitre: "", recap: "", lecons, vocabulaire, grammaire: [],
    statut: FieldValue.delete(), prepareLe: new Date().toISOString(),
  });
  const ids = new Set();
  for (const v of vocabulaire) {
    const id = `vocab_${COURS}_${v.couleur}_${slugAnglais(v.mot)}`;
    ids.add(id);
    const ancien = anciens.get(id);
    batch.set(db.collection("progressionAnglais").doc(id), {
      eleve: ELEVE, matiere: "anglais", coursId: COURS, type: "vocabulaire", label: v.mot, theme: v.theme, couleur: v.couleur, categorie: v.categorie,
      niveau: ancien?.niveau || 0, dernierResultat: ancien?.dernierResultat ?? null, prochaineDate: ancien?.prochaineDate || todayISOAnglais(), dernierVu: ancien?.dernierVu || null,
    });
  }
  for (const id of anciens.keys()) if (!ids.has(id)) batch.delete(db.collection("progressionAnglais").doc(id));
  await batch.commit();
  console.log(`Écrit : cours + ${ids.size} fiches de suivi.`);
})().catch(e => { console.error(e); process.exit(1); });
