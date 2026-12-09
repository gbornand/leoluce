// Enregistre le cahier d'une langue de Lucie (format « cahier »).
//   node ecrire.cjs [contenu.js] [matiere]            simulation (aucune écriture)
//   node ecrire.cjs [contenu.js] [matiere] --ecrire   sauvegarde puis écrit
// Par défaut : contenu.js / anglais. Le cahier existant (eleve + matiere + format cahier) est mis à jour,
// sinon un nouveau cours est créé. La progression des mots déjà présents est conservée.
const path = require("path");
const fs = require("fs");
const F = path.join(__dirname, "..", "..", "functions");
const r = m => require(require.resolve(m, { paths: [F] }));
const { initializeApp, applicationDefault } = r("firebase-admin/app");
const { getFirestore, FieldValue } = r("firebase-admin/firestore");
const { slugAnglais, todayISOAnglais } = require(path.join(F, "revisions-commun.js"));
const args = process.argv.slice(2).filter(a => !a.startsWith("--"));
const fichierContenu = path.resolve(__dirname, args[0] || "contenu.js");
const MATIERE = args[1] || "anglais";
const { lecons, SENS, legende = "" } = require(fichierContenu);
const ECRIRE = process.argv.includes("--ecrire");
const ELEVE = "BmPJ62Hhb0V572vQgzwzybbnU8s2";
const TITRE = MATIERE === "espagnol" ? "Mon cahier d'espagnol" : "Mon cahier d'anglais";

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
    vocabulaire.push({ mot: t, traduction: sens[0], theme: l.titre, couleur, categorie: couleur === "rouge" ? "autre" : (sens[1] || "autre"), exemple: texte(ligne) });
  }
}));
if (manquants.length) { console.error("Sens manquant pour :", manquants.join(" | ")); process.exit(1); }

initializeApp({ credential: applicationDefault(), projectId: "leoluce-edu" });
const db = getFirestore();
(async () => {
  const existants = await db.collection("coursAnglais").where("eleve", "==", ELEVE).get();
  const actuel = existants.docs.find(d => d.data().matiere === MATIERE && d.data().format === "cahier");
  const ref = actuel ? actuel.ref : db.collection("coursAnglais").doc();
  const progs = actuel ? await db.collection("progressionAnglais").where("coursId", "==", ref.id).get() : { docs: [], size: 0 };
  console.log(`${MATIERE} · ${actuel ? `cahier existant ${ref.id}` : `nouveau cahier ${ref.id}`} · ${progs.size} fiches de suivi existantes`);
  console.log(`${lecons.length} leçons · ${vocabulaire.filter(v => v.couleur === "bleu").length} mots bleus · ${vocabulaire.filter(v => v.couleur === "rouge").length} tournures rouges`);
  if (!ECRIRE) { console.log("(simulation : rien n'a été écrit)"); return; }
  if (actuel) {
    const dossier = path.join(process.env.USERPROFILE, "Dropbox", "Claude", "sauvegardes-firestore", `leoluce-${todayISOAnglais()}`);
    fs.mkdirSync(dossier, { recursive: true });
    const fichier = path.join(dossier, `cahier-${MATIERE}-${Date.now()}.json`);
    fs.writeFileSync(fichier, JSON.stringify({ cours: actuel.data(), progs: progs.docs.map(d => ({ id: d.id, ...d.data() })) }, null, 1));
    console.log("Sauvegarde :", fichier);
  }
  const anciens = new Map(progs.docs.map(d => [d.id, d.data()]));
  const batch = db.batch();
  const donnees = { eleve: ELEVE, matiere: MATIERE, format: "cahier", titre: TITRE, chapitre: "", recap: "", legende, lecons, vocabulaire, grammaire: [], prepareLe: new Date().toISOString() };
  if (actuel) batch.update(ref, { ...donnees, statut: FieldValue.delete() });
  else batch.set(ref, { ...donnees, dateAjout: new Date().toISOString() });
  const ids = new Set();
  for (const v of vocabulaire) {
    const id = `vocab_${ref.id}_${v.couleur}_${slugAnglais(v.mot)}`;
    if (ids.has(id)) continue;
    ids.add(id);
    const ancien = anciens.get(id);
    batch.set(db.collection("progressionAnglais").doc(id), {
      eleve: ELEVE, matiere: MATIERE, coursId: ref.id, type: "vocabulaire", label: v.mot, theme: v.theme, couleur: v.couleur, categorie: v.categorie,
      niveau: ancien?.niveau || 0, dernierResultat: ancien?.dernierResultat ?? null, prochaineDate: ancien?.prochaineDate || todayISOAnglais(), dernierVu: ancien?.dernierVu || null,
    });
  }
  for (const id of anciens.keys()) if (!ids.has(id)) batch.delete(db.collection("progressionAnglais").doc(id));
  await batch.commit();
  console.log(`Écrit : cours ${ref.id} + ${ids.size} fiches de suivi.`);
})().catch(e => { console.error(e); process.exit(1); });
