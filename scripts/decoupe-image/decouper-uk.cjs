// Cours UK de Lucie : ne garder que « Le Royaume-Uni en bref » ; must / would like / should / portrait chinois → nouveau cours « S'exprimer ».
//   node decouper-uk.cjs [--ecrire]
const path = require("path");
const fs = require("fs");
const F = path.join(__dirname, "..", "..", "functions");
const r = m => require(require.resolve(m, { paths: [F] }));
const { initializeApp, applicationDefault } = r("firebase-admin/app");
const { getFirestore } = r("firebase-admin/firestore");
const { slugAnglais, todayISOAnglais } = require(path.join(F, "revisions-commun.js"));
const ECRIRE = process.argv.includes("--ecrire");
const SOURCE = "rK7et0Z1Pl0Jz0tRXKtj";
const GARDER = ["diverse", "British", "Welsh", "Irish", "Scottish", "famous", "common", "unique", "nation", "country / countries", "capital city", "king", "flag", "cross",
  "patron saint", "a fight", "celebrity / celebrities", "fish and chips", "language", "century", "to meet", "to celebrate", "to share", "a lot of"];

initializeApp({ credential: applicationDefault(), projectId: "leoluce-edu" });
const db = getFirestore();
(async () => {
  const ref = db.collection("coursAnglais").doc(SOURCE);
  const c = (await ref.get()).data();
  if (!c || c.grammaire.length !== 5 || c.grammaire[1].titre !== "Le Royaume-Uni en bref") throw new Error("cours inattendu");
  const manque = GARDER.filter(m => !c.vocabulaire.some(v => v.mot === m));
  if (manque.length) throw new Error("mots introuvables : " + manque.join(", "));
  const progs = await db.collection("progressionAnglais").where("coursId", "==", SOURCE).get();
  const parId = new Map(progs.docs.map(d => [d.id, d.data()]));
  const g = c.grammaire;
  const vocUK = c.vocabulaire.filter(v => GARDER.includes(v.mot));
  const vocE = c.vocabulaire.filter(v => !GARDER.includes(v.mot));
  const refE = db.collection("coursAnglais").doc();
  const coursE = { eleve: c.eleve, matiere: c.matiere, format: "fiche", chapitre: "", titre: "S'exprimer : règles, envies, conseils, portrait chinois", recap: "",
    rappels: c.rappels || [], exempleComplet: c.exempleComplet || null, grammaire: [g[0], g[2], g[3], g[4]], vocabulaire: vocE, dateAjout: new Date(new Date(c.dateAjout).getTime() + 1000).toISOString() };
  const deplacer = [];
  const ajout = (type, label) => {
    const p = type === "grammaire" ? "gram" : "vocab";
    const ancien = `${p}_${SOURCE}_${slugAnglais(label)}`;
    if (!parId.has(ancien)) throw new Error("suivi introuvable : " + ancien);
    deplacer.push([ancien, `${p}_${refE.id}_${slugAnglais(label)}`]);
  };
  [g[0], g[2], g[3], g[4]].forEach(x => ajout("grammaire", x.titre));
  vocE.forEach(v => ajout("vocabulaire", v.mot));
  console.log(`UK : ${g[1].titre} · ${vocUK.length} mots`);
  console.log(`S'exprimer : ${coursE.grammaire.map(x => x.titre).join(" | ")} · ${vocE.length} mots`);
  console.log(`${deplacer.length} fiches déplacées, dont travaillées : ${deplacer.filter(([a]) => parId.get(a).dernierVu).length}`);
  if (!ECRIRE) { console.log("(simulation : rien n'a été écrit)"); return; }
  const dossier = path.join(process.env.USERPROFILE, "Dropbox", "Claude", "sauvegardes-firestore", `leoluce-${todayISOAnglais()}`);
  fs.mkdirSync(dossier, { recursive: true });
  const fichier = path.join(dossier, `decoupe-uk-${Date.now()}.json`);
  fs.writeFileSync(fichier, JSON.stringify({ cours: c, progs: progs.docs.map(d => ({ id: d.id, ...d.data() })) }, null, 1));
  console.log("Sauvegarde :", fichier);
  const batch = db.batch();
  batch.update(ref, { titre: "The United Kingdom", grammaire: [g[1]], vocabulaire: vocUK, rappels: [], exempleComplet: null });
  batch.set(refE, coursE);
  for (const [ancien, nouveau] of deplacer) {
    batch.set(db.collection("progressionAnglais").doc(nouveau), { ...parId.get(ancien), coursId: refE.id });
    batch.delete(db.collection("progressionAnglais").doc(ancien));
  }
  await batch.commit();
  console.log(`Écrit : nouveau cours ${refE.id}.`);
})().catch(e => { console.error(e); process.exit(1); });
