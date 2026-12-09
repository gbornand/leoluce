// Découpe le cours « Décrire une image » (Lucie) en 3 cours d'un même chapitre, en gardant la progression.
//   node decouper.cjs           simulation
//   node decouper.cjs --ecrire  sauvegarde puis écrit
const path = require("path");
const fs = require("fs");
const F = path.join(__dirname, "..", "..", "functions");
const r = m => require(require.resolve(m, { paths: [F] }));
const { initializeApp, applicationDefault } = r("firebase-admin/app");
const { getFirestore } = r("firebase-admin/firestore");
const { slugAnglais, todayISOAnglais } = require(path.join(F, "revisions-commun.js"));
const ECRIRE = process.argv.includes("--ecrire");
const SOURCE = "gFd9R7Gj41QrDR8FWoC5";
const CHAPITRE = "Décrire une image";
const VERBES_ACTION = ["to wear", "to hold", "to smile", "to look at", "to point at", "to sit", "to stand", "to walk", "to run", "to play", "to draw", "to sing", "to carry"];
const AVIS = ["happy", "sad", "surprised", "funny", "strange", "to seem"];

initializeApp({ credential: applicationDefault(), projectId: "leoluce-edu" });
const db = getFirestore();
(async () => {
  const ref = db.collection("coursAnglais").doc(SOURCE);
  const c = (await ref.get()).data();
  if (!c || c.grammaire.length !== 4) throw new Error("cours inattendu");
  const progs = await db.collection("progressionAnglais").where("coursId", "==", SOURCE).get();
  const parId = new Map(progs.docs.map(d => [d.id, d.data()]));
  const g = c.grammaire;
  const vocA = c.vocabulaire.filter(v => !VERBES_ACTION.includes(v.mot) && !AVIS.includes(v.mot));
  const vocB = c.vocabulaire.filter(v => VERBES_ACTION.includes(v.mot));
  const vocC = c.vocabulaire.filter(v => AVIS.includes(v.mot));
  const base = new Date(c.dateAjout).getTime();
  const refB = db.collection("coursAnglais").doc(), refC = db.collection("coursAnglais").doc();
  const coursB = { eleve: c.eleve, matiere: c.matiere, format: "fiche", chapitre: CHAPITRE, titre: "Dire ce qui se passe sur une image : BE + V-ing", recap: "", rappels: [], exempleComplet: null, grammaire: [g[2]], vocabulaire: vocB, dateAjout: new Date(base + 1000).toISOString() };
  const coursC = { eleve: c.eleve, matiere: c.matiere, format: "fiche", chapitre: CHAPITRE, titre: "Donner son avis sur une image", recap: "", rappels: [], exempleComplet: null, grammaire: [g[3]], vocabulaire: vocC, dateAjout: new Date(base + 2000).toISOString() };
  const deplacer = [];
  const ajout = (cible, type, label) => {
    const ancien = `${type === "grammaire" ? "gram" : "vocab"}_${SOURCE}_${slugAnglais(label)}`;
    const nouveau = `${type === "grammaire" ? "gram" : "vocab"}_${cible.id}_${slugAnglais(label)}`;
    if (!parId.has(ancien)) throw new Error("suivi introuvable : " + ancien);
    deplacer.push([ancien, nouveau, cible.id]);
  };
  ajout(refB, "grammaire", g[2].titre); vocB.forEach(v => ajout(refB, "vocabulaire", v.mot));
  ajout(refC, "grammaire", g[3].titre); vocC.forEach(v => ajout(refC, "vocabulaire", v.mot));
  console.log(`A « ${c.titre} » : ${g[0].titre} + ${g[1].titre} · ${vocA.length} mots`);
  console.log(`B « ${coursB.titre} » : ${vocB.length} mots · C « ${coursC.titre} » : ${vocC.length} mots`);
  console.log(`${deplacer.length} fiches de suivi déplacées (progression gardée), dont travaillées : ${deplacer.filter(([a]) => parId.get(a).dernierVu).length}`);
  if (!ECRIRE) { console.log("(simulation : rien n'a été écrit)"); return; }
  const dossier = path.join(process.env.USERPROFILE, "Dropbox", "Claude", "sauvegardes-firestore", `leoluce-${todayISOAnglais()}`);
  fs.mkdirSync(dossier, { recursive: true });
  const fichier = path.join(dossier, `decoupe-image-${Date.now()}.json`);
  fs.writeFileSync(fichier, JSON.stringify({ cours: c, progs: progs.docs.map(d => ({ id: d.id, ...d.data() })) }, null, 1));
  console.log("Sauvegarde :", fichier);
  const batch = db.batch();
  batch.update(ref, { titre: "Décrire une image : présenter et localiser", chapitre: CHAPITRE, grammaire: [g[0], g[1]], vocabulaire: vocA });
  batch.set(refB, coursB);
  batch.set(refC, coursC);
  for (const [ancien, nouveau, coursId] of deplacer) {
    batch.set(db.collection("progressionAnglais").doc(nouveau), { ...parId.get(ancien), coursId });
    batch.delete(db.collection("progressionAnglais").doc(ancien));
  }
  await batch.commit();
  console.log(`Écrit : cours B ${refB.id}, cours C ${refC.id}.`);
})().catch(e => { console.error(e); process.exit(1); });
