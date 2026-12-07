// Migration des 2 cours d'anglais de Lucie au format « fiche ».
//   node migrer.cjs            simulation (aucune écriture), sauvegarde quand même
//   node migrer.cjs --ecrire   écrit
const path = require("path");
const fs = require("fs");
const F = "C:/Users/gborn/Desktop/leoluce-deploy/leoluce-deploy/functions";
const r = m => require(require.resolve(m, { paths: [F] }));
const { initializeApp, applicationDefault } = r("firebase-admin/app");
const { getFirestore } = r("firebase-admin/firestore");
const { slugAnglais, todayISOAnglais } = require(path.join(F, "revisions-commun.js"));
const CONTENU = require("./contenu.js");
const ECRIRE = process.argv.includes("--ecrire");
const ELEVE = "BmPJ62Hhb0V572vQgzwzybbnU8s2";

initializeApp({ credential: applicationDefault(), projectId: "leoluce-edu" });
const db = getFirestore();

(async () => {
  const ids = Object.keys(CONTENU);
  const cours = {}, progs = [];
  for (const id of ids) {
    const s = await db.collection("coursAnglais").doc(id).get();
    if (!s.exists || s.data().eleve !== ELEVE) throw new Error("cours inattendu " + id);
    cours[id] = s.data();
    const p = await db.collection("progressionAnglais").where("coursId", "==", id).get();
    p.docs.forEach(d => progs.push({ id: d.id, ...d.data() }));
  }
  const dossier = path.join(process.env.USERPROFILE, "Dropbox", "Claude", "sauvegardes-firestore", `leoluce-${todayISOAnglais()}`);
  fs.mkdirSync(dossier, { recursive: true });
  const fichier = path.join(dossier, `migration-fiches-anglais-${Date.now()}.json`);
  fs.writeFileSync(fichier, JSON.stringify({ cours, progs }, null, 1));
  console.log("Sauvegarde :", fichier, `(${progs.length} fiches de suivi)`);

  const parId = Object.fromEntries(progs.map(p => [p.id, p]));
  const gardes = new Set();
  const ecritures = [];
  const champsSuivi = p => ({ niveau: p.niveau || 0, dernierResultat: p.dernierResultat ?? null, prochaineDate: p.prochaineDate || todayISOAnglais(), dernierVu: p.dernierVu || null, ...(p.monteLe ? { monteLe: p.monteLe } : {}) });
  const neuf = { niveau: 0, dernierResultat: null, prochaineDate: todayISOAnglais(), dernierVu: null };

  for (const id of ids) {
    const c = CONTENU[id];
    console.log(`\n=== ${c.titre}`);
    for (const g of c.grammaire) {
      const nid = `gram_${id}_${slugAnglais(g.titre)}`;
      const sources = progs.filter(p => p.type === "grammaire" && g.fusion.includes(p.label));
      const manquants = g.fusion.filter(l => !sources.some(s => s.label === l));
      if (manquants.length) throw new Error(`fusion introuvable pour « ${g.titre} » : ${manquants.join(", ")}`);
      const best = sources.sort((a, b) => (b.niveau || 0) - (a.niveau || 0) || String(b.dernierVu || "").localeCompare(String(a.dernierVu || "")))[0];
      gardes.add(nid);
      ecritures.push(["set", nid, { eleve: ELEVE, matiere: "anglais", coursId: id, type: "grammaire", label: g.titre, ...(best ? champsSuivi(best) : neuf) }]);
      console.log(`  § ${g.titre}  ← ${sources.map(s => `${s.label} [n${s.niveau || 0}]`).join(" + ") || "nouvelle"}  ⇒ niveau ${best ? best.niveau || 0 : 0}`);
    }
    let repris = 0, nouveaux = 0;
    for (const [mot, , categorie] of c.vocabulaire) {
      const nid = `vocab_${id}_${slugAnglais(mot)}`;
      gardes.add(nid);
      const ancien = parId[nid];
      if (ancien) { repris++; ecritures.push(["update", nid, { categorie, theme: "" }]); }
      else { nouveaux++; ecritures.push(["set", nid, { eleve: ELEVE, matiere: "anglais", coursId: id, type: "vocabulaire", label: mot, theme: "", categorie, ...neuf }]); }
    }
    console.log(`  Vocabulaire : ${c.vocabulaire.length} mots (${repris} repris avec leur progression, ${nouveaux} nouveaux)`);
  }
  const aSupprimer = progs.filter(p => !gardes.has(p.id));
  const perdus = aSupprimer.filter(p => (p.niveau || 0) > 0 && p.type === "vocabulaire");
  console.log(`\nFiches de suivi supprimées : ${aSupprimer.length} (dont ${aSupprimer.filter(p => p.type === "grammaire").length} de grammaire, toutes fusionnées)`);
  console.log(`Mots retirés qui avaient un niveau > 0 : ${perdus.map(p => `${p.label} [n${p.niveau}]`).join(", ") || "aucun"}`);
  aSupprimer.forEach(p => ecritures.push(["delete", p.id]));

  const majCours = id => {
    const c = CONTENU[id];
    return {
      titre: c.titre, chapitre: c.chapitre, recap: c.recap, format: "fiche",
      grammaire: c.grammaire.map(({ titre, explication, exemples }) => ({ titre, explication, exemples })),
      vocabulaire: c.vocabulaire.map(([mot, traduction, categorie, exemple]) => ({ mot, traduction, categorie, exemple, theme: "" })),
      rappels: c.rappels, exempleComplet: c.exempleComplet, migreLe: new Date().toISOString(),
    };
  };
  if (!ECRIRE) { console.log("\n(simulation : rien n'a été écrit)"); return; }
  for (let i = 0; i < ecritures.length; i += 400) {
    const batch = db.batch();
    for (const [op, nid, data] of ecritures.slice(i, i + 400)) {
      const ref = db.collection("progressionAnglais").doc(nid);
      if (op === "set") batch.set(ref, data);
      else if (op === "update") batch.update(ref, data);
      else batch.delete(ref);
    }
    await batch.commit();
  }
  for (const id of ids) await db.collection("coursAnglais").doc(id).update(majCours(id));
  console.log(`\nÉcrit : ${ecritures.length} opérations sur les fiches de suivi + 2 cours.`);
})().catch(e => { console.error("ERREUR", e.message); process.exit(1); });
