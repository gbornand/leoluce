// ============================================================
// English Time — outil d'anglais quotidien pour Lucie (Firebase modular SDK v10, pas de build step)
// ============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail, updatePassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, setDoc, updateDoc, getDocs, query, where, addDoc, deleteDoc, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getFunctions, httpsCallable
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// Branche un événement sans planter si l'élément manque (page en cache plus ancienne que le script).
function sur(id, evenement, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(evenement, fn);
}

const firebaseConfig = {
  apiKey: "AIzaSyBpKc6h0mjkTff5KJBD0_A4IBePsR4cU3w",
  authDomain: "leoluce-edu.firebaseapp.com",
  projectId: "leoluce-edu",
  storageBucket: "leoluce-edu.firebasestorage.app",
  messagingSenderId: "334537788019",
  appId: "1:334537788019:web:f53426f0c480bfd771f806"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app, "europe-west1");

const NIVEAUX_JOURS = [0, 1, 3, 7, 14, 30];

function todayISO() { return new Date().toISOString().slice(0, 10); }

// ------------------------------------------------------------
// AUTH
// ------------------------------------------------------------
sur("btn-toggle-password", "click", () => {
  const input = document.getElementById("login-password");
  const btn = document.getElementById("btn-toggle-password");
  const showing = input.type === "text";
  input.type = showing ? "password" : "text";
  btn.textContent = showing ? "👁" : "🙈";
  btn.title = showing ? "Afficher le mot de passe" : "Masquer le mot de passe";
});

sur("login-form", "submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const errorEl = document.getElementById("login-error");
  errorEl.hidden = true;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    const messages = {
      "auth/invalid-credential": "Email ou mot de passe incorrect.",
      "auth/wrong-password": "Email ou mot de passe incorrect.",
      "auth/user-not-found": "Aucun compte avec cet email.",
      "auth/invalid-email": "Cette adresse email n'est pas valide (vérifie les espaces ou majuscules).",
      "auth/too-many-requests": "Trop d'essais : attends quelques minutes, ou utilise « Mot de passe oublié ? ».",
      "auth/network-request-failed": "Pas de connexion internet, réessaie.",
      "auth/user-disabled": "Ce compte est désactivé.",
    };
    errorEl.textContent = messages[err?.code] || `Connexion impossible (${err?.code || "erreur inconnue"}).`;
    errorEl.hidden = false;
  }
});

sur("btn-forgot-password", "click", async () => {
  const email = document.getElementById("login-email").value.trim();
  const errorEl = document.getElementById("login-error");
  const okEl = document.getElementById("login-reset-ok");
  errorEl.hidden = true;
  okEl.hidden = true;
  if (!email) {
    errorEl.textContent = "Entre d'abord ton email ci-dessus.";
    errorEl.hidden = false;
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    okEl.textContent = "Email envoyé ! Regarde ta boîte mail pour choisir un nouveau mot de passe.";
    okEl.hidden = false;
  } catch (err) {
    if (err?.code === "auth/too-many-requests") {
      errorEl.textContent = "Trop de demandes pour ce compte : Google bloque les envois pendant un moment. Réessaie dans une heure.";
      errorEl.hidden = false;
    } else if (err?.code === "auth/invalid-email") {
      errorEl.textContent = "Cette adresse email n'est pas valide.";
      errorEl.hidden = false;
    } else {
      okEl.textContent = "Si ce compte existe, un email vient d'être envoyé.";
      okEl.hidden = false;
    }
  }
});

sur("btn-logout", "click", () => signOut(auth));

// Changer son mot de passe une fois connecté (sans passer par un email).
sur("btn-mdp", "click", () => {
  const corps = ouvrirLibre(`<div class="game-head hdr-controle"><div class="modal-kicker">🔑 Mon compte</div><h3>Changer mon mot de passe</h3></div>
    <div class="game-body">
      <label class="fig-label">Nouveau mot de passe (6 caractères minimum)
        <div class="password-field"><input type="password" id="mdp-nouveau" autocomplete="new-password"><button type="button" class="btn-toggle-password" data-cible="mdp-nouveau">👁</button></div></label>
      <label class="fig-label">Confirme-le
        <div class="password-field"><input type="password" id="mdp-confirme" autocomplete="new-password"><button type="button" class="btn-toggle-password" data-cible="mdp-confirme">👁</button></div></label>
      <button class="btn-primary btn-block" id="mdp-valider">Enregistrer</button>
      <p class="muted" id="mdp-statut"></p>
    </div>`);
  corps.querySelectorAll("[data-cible]").forEach(b => b.addEventListener("click", () => {
    const input = corps.querySelector(`#${b.dataset.cible}`);
    input.type = input.type === "password" ? "text" : "password";
  }));
  corps.querySelector("#mdp-valider").addEventListener("click", async () => {
    const nouveau = corps.querySelector("#mdp-nouveau").value;
    const statut = corps.querySelector("#mdp-statut");
    if (nouveau.length < 6) { statut.textContent = "6 caractères minimum."; return; }
    if (nouveau !== corps.querySelector("#mdp-confirme").value) { statut.textContent = "Les deux mots de passe ne sont pas identiques."; return; }
    try {
      await updatePassword(auth.currentUser, nouveau);
      statut.textContent = "✅ Mot de passe changé ! Utilise-le maintenant sur tous tes appareils.";
    } catch (err) {
      console.error(err);
      statut.textContent = err?.code === "auth/requires-recent-login"
        ? "Par sécurité, déconnecte-toi puis reconnecte-toi, et recommence tout de suite."
        : "❌ Impossible de changer le mot de passe pour l'instant.";
    }
  });
});

// ------------------------------------------------------------
// ÉLÈVES & MATIÈRES
// ------------------------------------------------------------
const MATIERES_UI = {
  anglais: { nom: "Anglais", emoji: "🔤", savoir: "🔤 Vocabulaire", regle: "📐 Grammaire", savoirCourt: "mots", regleCourt: "règles" },
  espagnol: { nom: "Espagnol", emoji: "💃", savoir: "💃 Vocabulario", regle: "📐 Gramática", savoirCourt: "mots", regleCourt: "règles" },
  francais: { nom: "Français", emoji: "📚", savoir: "✏️ Mots à savoir", regle: "📐 Règles", savoirCourt: "mots", regleCourt: "règles" },
  tables: { nom: "Tables", emoji: "✖️", savoir: "✖️ Calculs", regle: "📐 Astuces", savoirCourt: "calculs", regleCourt: "astuces" },
  musique: { nom: "Musique", emoji: "🎼" },
  japonais: { nom: "Japonais", emoji: "🎌" },
  fractions: { nom: "Fractions", emoji: "🍕" },
  verbes: { nom: "Verbes irréguliers", emoji: "💬" },
  poesie: { nom: "Poésie", emoji: "🎭" },
  dictee: { nom: "Dictée", emoji: "🎧", savoir: "🎧 Mots de la dictée", regle: "📐 Règles", savoirCourt: "mots", regleCourt: "règles" },
  maths: { nom: "Maths", emoji: "x²", savoir: "📏 À connaître par cœur", regle: "🧮 Méthodes", savoirCourt: "à savoir", regleCourt: "méthodes" },
  physique: { nom: "Physique", emoji: "⚛️", savoir: "⚛️ À connaître", regle: "🔬 Méthodes", savoirCourt: "à savoir", regleCourt: "méthodes" },
  svt: { nom: "SVT", emoji: "🌿", savoir: "🌿 Notions & définitions", regle: "🔬 À comprendre", savoirCourt: "notions", regleCourt: "à comprendre" },
  histoire: { nom: "Histoire-géo", emoji: "🌍", savoir: "📅 Repères & définitions", regle: "🏛️ À comprendre", savoirCourt: "repères", regleCourt: "à comprendre" },
};

let profil = null;
// Compte parent utilisé par un enfant sur l'ordi de la maison : ses réponses sont enregistrées comme les siennes.
let modeEleve = false;
let eleveCourant = null;
let matiereCourante = null;

function eleveInfo() { return profil?.eleves.find(e => e.uid === eleveCourant); }
function ui() { return MATIERES_UI[matiereCourante] || MATIERES_UI.anglais; }
function lireLocal(cle) { try { return localStorage.getItem(cle); } catch { return null; } }
function ecrireLocal(cle, val) { try { localStorage.setItem(cle, val); } catch {} }

function choisirContexte(eleve, matiere) {
  eleveCourant = eleve;
  const info = eleveInfo();
  matiereCourante = info.matieres.includes(matiere) ? matiere : (lireLocal(`matiere-${eleve}`) && info.matieres.includes(lireLocal(`matiere-${eleve}`)) ? lireLocal(`matiere-${eleve}`) : info.matieres[0]);
  ecrireLocal("eleve-courant", eleve);
  ecrireLocal(`matiere-${eleve}`, matiereCourante);
  notionsById = {};
  coursById = {};
  renderContexte();
  appliquerMatiere();
  loadToday();
  loadNotions();
  if (!document.getElementById("tab-chansons").hidden) loadChansons();
  if (!document.getElementById("tab-controles").hidden) loadControles();
}

function renderContexte() {
  const bar = document.getElementById("contexte-bar");
  const enfants = profil.role === "parent"
    ? `<div class="ctx-enfants">${profil.eleves.map(e => `<button class="ctx-enfant${e.uid === eleveCourant ? " active" : ""}" data-eleve="${esc(e.uid)}">${esc(e.prenom)}</button>`).join("")}</div>`
    : "";
  const prenom = esc(eleveInfo().prenom);
  const apercu = profil.role !== "parent" ? ""
    : modeEleve
      ? `<div class="ctx-apercu ctx-eleve">✏️ C'est <b>${prenom}</b> qui travaille : ses réponses comptent. <button class="ctx-bascule" data-bascule="parent">↩️ Mode parent</button></div>`
      : `<div class="ctx-apercu">👁️ Aperçu de l'écran de ${prenom} (rien n'est enregistré). <button class="ctx-bascule ctx-bascule-go" data-bascule="eleve">▶️ Faire travailler ${prenom}</button></div>`;
  // Barre de matières à défilement : gardée pour le parent (navigation rapide pendant la supervision),
  // retirée pour l'élève depuis que l'accueil (volets + cartes) joue ce rôle.
  const matieres = profil.role === "parent"
    ? `<div class="ctx-matieres">${eleveInfo().matieres.filter(m => MATIERES_UI[m]).map(m => `<button class="ctx-matiere${m === matiereCourante ? " active" : ""}" data-matiere="${m}">${MATIERES_UI[m].emoji} ${MATIERES_UI[m].nom}</button>`).join("")}</div>`
    : "";
  bar.innerHTML = `${enfants}${apercu}${matieres}`;
  bar.querySelectorAll("[data-eleve]").forEach(b => b.addEventListener("click", () => choisirContexte(b.dataset.eleve, null)));
  bar.querySelectorAll("[data-matiere]").forEach(b => b.addEventListener("click", () => choisirContexte(eleveCourant, b.dataset.matiere)));
  bar.querySelectorAll("[data-bascule]").forEach(b => b.addEventListener("click", () => basculerModeEleve(b.dataset.bascule === "eleve")));
}

function basculerModeEleve(actif) {
  modeEleve = actif;
  ecrireLocal("mode-eleve", actif ? "1" : "");
  const eleve = eleveCourant, matiere = matiereCourante;
  reinitialiserEcran();
  choisirContexte(eleve, matiere);
  const cible = document.querySelector(`.tab-btn[data-tab="${estParent() ? "dashboard" : "accueil"}"]`);
  if (!cible.hidden) cible.click();
  window.scrollTo(0, 0);
}

function estParent() { return profil?.role === "parent" && !modeEleve; }

// À chaque changement de compte : rien de la session précédente ne doit rester affiché.
function reinitialiserEcran() {
  document.getElementById("modal-libre").hidden = true;
  document.getElementById("modal-notion").hidden = true;
  clearInterval(jeuTimer);
  ["dashboard-contenu", "dictee-contenu", "tables-contenu", "musique-contenu", "japonais-contenu", "fractions-contenu", "verbes-contenu", "poesie-contenu", "cahier-contenu", "jeuxfr-contenu", "controles-contenu", "notions-list", "songs-list", "vocab-questions", "gram-questions", "ce-questions", "figure-du-jour", "contexte-bar"]
    .forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ""; });
  document.getElementById("today-score").hidden = true;
  document.getElementById("today-content").hidden = true;
  document.getElementById("streak").hidden = true;
  document.querySelectorAll(".tab-panel").forEach(p => { p.hidden = p.id !== "tab-accueil"; });
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === "accueil"));
  document.querySelector('.tab-btn[data-tab="dashboard"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="dictee"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="tables"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="musique"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="japonais"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="fractions"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="verbes"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="poesie"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="cahier"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="jeuxfr"]').hidden = true;
  document.querySelector('.tab-btn[data-tab="controles"]').hidden = true;
  document.getElementById("dst-bandeau").hidden = true;
  dicteeChoisie = null;
  notionsById = {};
  coursById = {};
  figuresById = {};
}

function appliquerMatiere() {
  const parent = estParent();
  document.querySelector('.tab-btn[data-tab="dashboard"]').hidden = !parent;
  document.getElementById("fab-import").hidden = parent;
  const dictee = matiereCourante === "dictee";
  const tables = matiereCourante === "tables";
  const musique = matiereCourante === "musique";
  const japonais = matiereCourante === "japonais";
  const fractions = matiereCourante === "fractions";
  const verbes = matiereCourante === "verbes";
  const poesie = matiereCourante === "poesie";
  const special = dictee || tables || musique || japonais || fractions || verbes || poesie;
  document.querySelector('.tab-btn[data-tab="today"]').hidden = special;
  document.querySelector('.tab-btn[data-tab="entrainer"]').hidden = special;
  document.getElementById("btn-autre-seance").style.display = parent ? "none" : "";
  document.querySelector('.tab-btn[data-tab="notions"]').hidden = special;
  document.querySelector('.tab-btn[data-tab="vocab"]').hidden = special;
  document.querySelector('.tab-btn[data-tab="cahier"]').hidden = !(LANGUES_UI.includes(matiereCourante) && eleveInfo()?.niveau === "college");
  document.querySelector('.tab-btn[data-tab="vocab"]').textContent = LANGUES_UI.includes(matiereCourante) ? "🔤 Tout mon vocabulaire" : `${ui().emoji} Tout à savoir`;
  document.querySelector('.tab-btn[data-tab="add"]').hidden = tables || musique || japonais || fractions || verbes || poesie;
  document.querySelector('.tab-btn[data-tab="dictee"]').hidden = !dictee;
  document.querySelector('.tab-btn[data-tab="tables"]').hidden = !tables;
  document.querySelector('.tab-btn[data-tab="musique"]').hidden = !musique;
  document.querySelector('.tab-btn[data-tab="japonais"]').hidden = !japonais;
  document.querySelector('.tab-btn[data-tab="fractions"]').hidden = !fractions;
  document.querySelector('.tab-btn[data-tab="verbes"]').hidden = !verbes;
  document.querySelector('.tab-btn[data-tab="poesie"]').hidden = !poesie;
  document.querySelector('.tab-btn[data-tab="jeuxfr"]').hidden = matiereCourante !== "francais";
  document.querySelector('.tab-btn[data-tab="controles"]').hidden = eleveInfo()?.niveau === "ce2";
  document.querySelector('.tab-btn[data-tab="add"]').textContent = dictee ? "+ Une dictée" : "+ Un cours";
  const titreAjout = document.querySelector("#tab-add h2");
  if (titreAjout) titreAjout.textContent = dictee ? "Ajoute ta nouvelle liste de mots" : "Ajoute un cours";
  document.querySelector('.tab-btn[data-tab="notions"]').textContent = parent ? "📚 Cours" : "📚 Mes cours";
  const actif = document.querySelector(".tab-btn.active");
  if (!actif || actif.hidden || (parent && actif.dataset.tab === "accueil") || (special && !["add", "dashboard", "controles"].includes(actif.dataset.tab))) {
    document.querySelector(`.tab-btn[data-tab="${dictee ? "dictee" : tables ? "tables" : musique ? "musique" : japonais ? "japonais" : fractions ? "fractions" : verbes ? "verbes" : poesie ? "poesie" : parent ? "dashboard" : "accueil"}"]`).click();
  }
  const anglais = matiereCourante === "anglais";
  const tabChansons = document.querySelector('.tab-btn[data-tab="chansons"]');
  tabChansons.hidden = !anglais;
  if (!anglais && !document.getElementById("tab-chansons").hidden) document.querySelector(`.tab-btn[data-tab="${parent ? "dashboard" : "today"}"]`).click();
  document.getElementById("btn-pron").hidden = !anglais;
  document.getElementById("btn-dictee").hidden = !["anglais", "espagnol", "francais"].includes(matiereCourante);
  document.getElementById("recap-parent").hidden = !estParent();
  document.getElementById("titre-bloc-savoir").textContent = ui().savoir;
  document.getElementById("titre-bloc-regle").textContent = ui().regle;
  document.getElementById("add-matiere-badge").textContent = dictee
    ? "🎧 Nouvelle dictée : elle devient la dictée de la semaine, l'ancienne passe dans les archives"
    : `📥 Ce cours sera rangé dans : ${ui().emoji} ${MATIERES_UI[matiereCourante].nom} — vérifie l'onglet en haut si ce n'est pas ça`;
  majEnteteMatiere();
}

onAuthStateChanged(auth, async (user) => {
  document.getElementById("screen-login").hidden = !!user;
  document.getElementById("screen-app").hidden = !user;
  reinitialiserEcran();
  if (!user) { profil = null; eleveCourant = null; matiereCourante = null; modeEleve = false; return; }
  try {
    const initialiserRevisions = httpsCallable(functions, "initialiserRevisions", { timeout: 300000 });
    profil = await initialiserRevisions({}).then(r => r.data);
    profil.eleves.forEach(e => { if (e.niveau === "ce2" && !e.matieres.includes("poesie")) e.matieres.push("poesie"); });
  } catch (err) {
    console.error(err);
    document.getElementById("today-loading").textContent = "Ce compte n'a pas accès aux révisions.";
    return;
  }
  const memo = lireLocal("eleve-courant");
  modeEleve = profil.role === "parent" && lireLocal("mode-eleve") === "1";
  choisirContexte(profil.eleves.some(e => e.uid === memo) ? memo : profil.eleves[0].uid, null);
  const ongletDepart = document.querySelector(`.tab-btn[data-tab="${estParent() ? "dashboard" : "accueil"}"]`);
  if (!ongletDepart.hidden) ongletDepart.click();
  motDuJour();
});

// ------------------------------------------------------------
// TABS
// ------------------------------------------------------------
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".tab-panel").forEach(p => p.hidden = true);
    document.getElementById(`tab-${btn.dataset.tab}`).hidden = false;
    if (btn.dataset.tab === "notions") loadNotions();
    if (btn.dataset.tab === "vocab") loadVocab();
    if (btn.dataset.tab === "cahier") loadCahier();
    if (btn.dataset.tab === "dictee") loadDictee();
    if (btn.dataset.tab === "tables") loadTables();
    if (btn.dataset.tab === "musique") loadMusique();
    if (btn.dataset.tab === "japonais") loadJaponais();
    if (btn.dataset.tab === "fractions") loadFractions();
    if (btn.dataset.tab === "verbes") loadVerbes();
    if (btn.dataset.tab === "poesie") loadPoesie();
    if (btn.dataset.tab === "jeuxfr") loadJeuxFrancais();
    if (btn.dataset.tab === "controles") loadControles();
    if (btn.dataset.tab === "dashboard") loadDashboard();
    if (btn.dataset.tab === "chansons") loadChansons();
    if (btn.dataset.tab === "entrainer" && !Object.keys(notionsById).length) loadNotions();
    if (btn.dataset.tab === "today" && document.getElementById("today-content").hidden) loadToday();
    if (btn.dataset.tab === "accueil") renderAccueil();
    majEnteteMatiere();
  });
});

// Montre/cache la rangée des sections de la matière + le bouton de la matière actuelle
// selon qu'on est sur un écran "maison" (accueil/tableau de bord) ou dans une matière.
function majEnteteMatiere() {
  const tabActif = document.querySelector(".tab-btn.active")?.dataset.tab;
  const surAccueil = tabActif === "accueil" || tabActif === "dashboard";
  document.getElementById("tabs-matiere").hidden = surAccueil;
  const btnM = document.getElementById("btn-matiere-actuelle");
  btnM.hidden = surAccueil;
  if (!surAccueil) btnM.textContent = `${ui().emoji} ${MATIERES_UI[matiereCourante]?.nom || ""} ▾`;
}

// Bouton "matière actuelle" dans la barre du haut : ouvre le même choix que le badge photo,
// mais avec toutes les matières (y compris Tables), pour changer sans repasser par l'accueil.
sur("btn-matiere-actuelle", "click", () => {
  const options = eleveInfo().matieres.filter(m => MATIERES_UI[m]);
  const corps = ouvrirLibre(`<div class="game-head hdr-tapprendre"><div class="modal-kicker">Changer de matière</div><h3>Laquelle ?</h3></div>
    <div class="game-body"><div class="tb-choix tb-choix-matiere">${options.map(m => `<button data-m="${m}">${MATIERES_UI[m].emoji}<br>${MATIERES_UI[m].nom}</button>`).join("")}</div></div>`);
  corps.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => {
    document.getElementById("modal-libre-close").click();
    choisirContexte(eleveCourant, b.dataset.m);
  }));
});

// Badge flottant "Ajouter un cours" : propose la matière avant d'ouvrir l'écran d'import.
sur("fab-import", "click", () => {
  const options = eleveInfo().matieres.filter(m => m !== "tables" && MATIERES_UI[m]);
  const corps = ouvrirLibre(`<div class="game-head hdr-tapprendre"><div class="modal-kicker">📸 Ajouter un cours</div><h3>Pour quelle matière ?</h3></div>
    <div class="game-body"><div class="tb-choix tb-choix-matiere">${options.map(m => `<button data-m="${m}">${MATIERES_UI[m].emoji}<br>${MATIERES_UI[m].nom}</button>`).join("")}</div></div>`);
  corps.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => {
    document.getElementById("modal-libre-close").click();
    choisirContexte(eleveCourant, b.dataset.m);
    document.querySelector('.tab-btn[data-tab="add"]').click();
  }));
});

// Barre du haut : se cache en scrollant vers le bas, revient dès qu'on remonte un peu.
(() => {
  let dernierY = window.scrollY;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    if (Math.abs(y - dernierY) < 6) return;
    const descend = y > dernierY && y > 80;
    document.querySelector(".topbar").classList.toggle("topbar-cachee", descend);
    document.getElementById("tabs-matiere").classList.toggle("tabs-matiere-cachee", descend);
    document.getElementById("contexte-bar").classList.toggle("ctx-remontee", descend);
    dernierY = y;
  }, { passive: true });
})();

// Clavier mobile qui recouvre le bouton Valider/OK : quand le clavier s'ouvre (le viewport visuel
// rétrécit), on fait remonter le champ actif pour que son bouton reste atteignable, sans toucher
// au code de chaque jeu.
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    const actif = document.activeElement;
    if (actif && (actif.tagName === "INPUT" || actif.tagName === "TEXTAREA")) {
      setTimeout(() => actif.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    }
  });
}

// ------------------------------------------------------------
// ACCUEIL — volets + matières, objectif du jour, séries
// ------------------------------------------------------------
const VOLETS = [
  { id: "calcul", nom: "Calcul", couleur: "#5b6ee8", matieres: ["tables", "fractions"], aVenir: [
      { nom: "Calcul mental", emoji: "⚡", theme: "calc" },
    ] },
  { id: "langues", nom: "Langues étrangères & Musique", couleur: "#1fa2a0", matieres: ["anglais", "espagnol", "verbes", "musique", "japonais"], aVenir: [] },
];
const MATIERES_A_PART = ["francais", "dictee", "poesie", "maths", "histoire", "svt", "physique"];
const CIBLE_MATIERE = { dictee: "dictee", tables: "tables", musique: "musique", japonais: "japonais", fractions: "fractions", verbes: "verbes", poesie: "poesie" };
const COULEURS_MATIERE = {
  anglais: ["#4D96FF", "#2e9d6a", "rgba(77,150,255,.4)"],
  espagnol: ["#FF6B9D", "#f06a3c", "rgba(255,107,157,.4)"],
  francais: ["#6BCB77", "#1fa2a0", "rgba(107,203,119,.4)"],
  dictee: ["#6BCB77", "#1fa2a0", "rgba(107,203,119,.4)"],
  poesie: ["#C77DFF", "#FF6B9D", "rgba(199,125,255,.4)"],
  tables: ["#5b6ee8", "#a152d6", "rgba(91,110,232,.4)"],
  musique: ["#1a1a2e", "#a152d6", "rgba(26,26,46,.5)"],
  japonais: ["#E63946", "#f06a3c", "rgba(230,57,70,.4)"],
  fractions: ["#f06a3c", "#ffb347", "rgba(240,106,60,.4)"],
  verbes: ["#4D96FF", "#a152d6", "rgba(77,150,255,.4)"],
  maths: ["#f06a3c", "#e5484d", "rgba(240,106,60,.4)"],
  histoire: ["#1fa2a0", "#4D96FF", "rgba(31,162,160,.4)"],
  svt: ["#6BCB77", "#2e9d6a", "rgba(107,203,119,.4)"],
  physique: ["#C77DFF", "#5b6ee8", "rgba(199,125,255,.4)"],
};

// Cartes masquées par l'élève (préférence locale, par enfant) : elle peut retirer ce qui ne
// l'intéresse pas et le remettre plus tard via le bouton ⚙️, sans toucher à ce que voit sa sœur.
function clesMasquees() { try { return new Set(JSON.parse(localStorage.getItem(`masque-${eleveCourant}`) || "[]")); } catch { return new Set(); } }
function sauverMasquees(set) { ecrireLocal(`masque-${eleveCourant}`, JSON.stringify([...set])); }

function toutesLesCartes() {
  const mesMatieres = new Set(eleveInfo().matieres);
  const items = [];
  VOLETS.forEach(v => {
    v.matieres.filter(m => mesMatieres.has(m) && MATIERES_UI[m]).forEach(m => items.push({ cle: m, nom: MATIERES_UI[m].nom, emoji: MATIERES_UI[m].emoji }));
    v.aVenir.forEach(a => items.push({ cle: a.theme, nom: a.nom, emoji: a.emoji }));
  });
  MATIERES_A_PART.filter(m => mesMatieres.has(m) && MATIERES_UI[m]).forEach(m => items.push({ cle: m, nom: MATIERES_UI[m].nom, emoji: MATIERES_UI[m].emoji }));
  return items;
}

// Série des sœurs : calculée côté serveur (chacune ne peut pas lire les réponses de l'autre),
// mise en cache pour la session pour ne pas rappeler la fonction à chaque re-rendu de l'accueil.
let serieFamilleCache = null;
async function obtenirSerieFamille() {
  if (serieFamilleCache !== null) return serieFamilleCache;
  try {
    const majSerieFamille = httpsCallable(functions, "majSerieFamille", { timeout: 30000 });
    const r = await majSerieFamille({});
    serieFamilleCache = r.data.jours;
  } catch (err) {
    console.error("Série famille", err);
    return null;
  }
  return serieFamilleCache;
}

function renderAccueil() {
  if (estParent()) return;
  const el = document.getElementById("accueil-contenu");
  const info = eleveInfo();
  const mesMatieres = new Set(info.matieres);
  const masquees = clesMasquees();
  const retirer = cle => `<span class="acc-retirer" data-retirer="${cle}" title="Retirer de l'accueil">✕</span>`;
  const carteMatiere = m => {
    const [c1, c2, ombre] = COULEURS_MATIERE[m] || ["#5b6ee8", "#1fa2a0", "rgba(91,110,232,.35)"];
    return `<button class="acc-carte" style="--carte-c1:${c1};--carte-c2:${c2};--carte-ombre:${ombre}" data-matiere="${m}">${retirer(m)}<span class="acc-emoji">${MATIERES_UI[m].emoji}</span><span class="acc-nom">${MATIERES_UI[m].nom}</span></button>`;
  };
  const voletsHtml = VOLETS.map(v => {
    const presentes = v.matieres.filter(m => mesMatieres.has(m) && MATIERES_UI[m] && !masquees.has(m));
    const aVenir = v.aVenir.filter(a => !masquees.has(a.theme));
    if (!presentes.length && !aVenir.length) return "";
    return `<div class="acc-volet-cartes">
        ${presentes.map(carteMatiere).join("")}
        ${aVenir.map(a => `<div class="acc-carte acc-bientot acc-theme-${a.theme}" data-bientot="${a.theme}">${retirer(a.theme)}${a.theme === "musique" ? `<span class="acc-note-deco n1">🎵</span><span class="acc-note-deco n2">🎶</span><span class="acc-note-deco n3">🎵</span>` : ""}<span class="acc-emoji">${a.emoji}</span><span class="acc-nom">${a.nom}</span><span class="acc-tag">Bientôt</span></div>`).join("")}
      </div>`;
  }).join("");
  const apartHtml = MATIERES_A_PART.filter(m => mesMatieres.has(m) && MATIERES_UI[m] && !masquees.has(m)).map(carteMatiere).join("");
  el.innerHTML = `
    <div class="acc-entete"><div class="acc-salut">Salut ${esc(info.prenom)} 👋</div><button class="acc-perso-btn" id="btn-perso-accueil" title="Personnaliser l'accueil">⚙️</button></div>
    <div class="acc-objectif">🎯 Objectif du jour : prends 10 minutes, choisis une matière ci-dessous.</div>
    <div class="acc-series">
      <div class="acc-serie-item"><span class="acc-flame">🔥</span> <b>${serieCourante}</b> jour${serieCourante > 1 ? "s" : ""} d'affilée</div>
      <div class="acc-serie-item acc-serie-soeurs">👭 Série des sœurs — <span id="acc-sf-val">…</span></div>
    </div>
    ${voletsHtml}
    ${apartHtml ? `<div class="acc-volet-cartes">${apartHtml}</div>` : ""}`;
  obtenirSerieFamille().then(j => {
    const span = document.getElementById("acc-sf-val");
    if (!span) return;
    span.textContent = j === null ? "indisponible" : `${j} jour${j > 1 ? "s" : ""}`;
  });
  el.querySelectorAll("[data-matiere]").forEach(b => b.addEventListener("click", (e) => {
    if (e.target.closest(".acc-retirer")) { e.stopPropagation(); masquerCarte(b.dataset.matiere); return; }
    const m = b.dataset.matiere;
    choisirContexte(eleveCourant, m);
    document.querySelector(`.tab-btn[data-tab="${CIBLE_MATIERE[m] || "today"}"]`).click();
  }));
  el.querySelectorAll("[data-bientot]").forEach(div => div.querySelector(".acc-retirer").addEventListener("click", () => masquerCarte(div.dataset.bientot)));
  el.querySelector("#btn-perso-accueil").addEventListener("click", ouvrirPersoAccueil);
  majBadgesRattrapage(el);
}

// Cours à rattraper (absence) : pastille bleue sur la carte de la matière concernée.
async function majBadgesRattrapage(el) {
  const eleve = eleveCourant;
  let snap;
  try {
    snap = await getDocs(query(collection(db, "coursAnglais"), where("eleve", "==", eleve)));
  } catch (err) { console.error("Cours à rattraper", err); return; }
  if (eleve !== eleveCourant) return;
  const parMatiere = {};
  snap.forEach(d => { const c = d.data(); if (c.rattrapage) { const m = c.matiere || "anglais"; parMatiere[m] = (parMatiere[m] || 0) + 1; } });
  Object.entries(parMatiere).forEach(([m, n]) => {
    const carte = el.querySelector(`.acc-carte[data-matiere="${m}"]`);
    if (!carte || carte.querySelector(".acc-rattrapage")) return;
    carte.insertAdjacentHTML("beforeend", `<span class="acc-rattrapage">📘 ${n} cours à rattraper</span>`);
  });
}

function masquerCarte(cle) {
  const c = clesMasquees();
  c.add(cle);
  sauverMasquees(c);
  renderAccueil();
}

function ouvrirPersoAccueil() {
  const cles = clesMasquees();
  const items = toutesLesCartes();
  const corps = ouvrirLibre(`<div class="game-head hdr-tapprendre"><div class="modal-kicker">⚙️ Personnaliser</div><h3>Qu'est-ce qui apparaît sur ton accueil ?</h3></div>
    <div class="game-body"><div class="acc-perso-liste">${items.map(it => `<label class="acc-perso-item"><input type="checkbox" data-cle="${esc(it.cle)}" ${cles.has(it.cle) ? "" : "checked"}><span>${it.emoji} ${it.nom}</span></label>`).join("")}</div></div>`);
  corps.querySelectorAll("[data-cle]").forEach(cb => cb.addEventListener("change", () => {
    const c = clesMasquees();
    if (cb.checked) c.delete(cb.dataset.cle); else c.add(cb.dataset.cle);
    sauverMasquees(c);
    renderAccueil();
  }));
}

// ------------------------------------------------------------
// AUJOURD'HUI — exercices du jour
// ------------------------------------------------------------
let notionsById = {};
let coursById = {};
let score = { bonnes: 0, total: 0 };

function idSeanceDuJour() { return `${eleveCourant}_${matiereCourante}_${todayISO()}`; }

async function genererSeance(regenerer) {
  const genererExercicesDuJour = httpsCallable(functions, "genererExercicesDuJour", { timeout: 180000 });
  return genererExercicesDuJour({ eleve: eleveCourant, matiere: matiereCourante, regenerer }).then(r => r.data);
}

// Une seule génération à la fois par séance (élève + matière + jour), même si l'écran se recharge plusieurs fois.
const generationsEnCours = {};
function genererSeanceUnique(contexte) {
  if (!generationsEnCours[contexte]) {
    generationsEnCours[contexte] = genererSeance(false).finally(() => { delete generationsEnCours[contexte]; });
  }
  return generationsEnCours[contexte];
}

async function loadToday() {
  if (matiereCourante === "dictee" || matiereCourante === "tables" || matiereCourante === "poesie") return;
  afficherBandeauControle();
  document.getElementById("today-loading").hidden = false;
  document.getElementById("today-loading").textContent = "Chargement de la séance du jour…";
  document.getElementById("today-empty").hidden = true;
  document.getElementById("today-content").hidden = true;
  const contexte = idSeanceDuJour();

  try {
    let data;
    try {
      const snap = await getDoc(doc(db, "exercicesAnglais", contexte));
      if (snap.exists()) data = snap.data();
    } catch {}
    if (!data) data = await genererSeanceUnique(contexte);
    if (contexte !== idSeanceDuJour()) return;
    renderToday(data);
  } catch (err) {
    if (contexte !== idSeanceDuJour()) return;
    document.getElementById("today-loading").hidden = true;
    document.getElementById("today-empty").hidden = false;
    document.getElementById("today-empty").textContent =
      err?.message?.includes("Aucune notion")
        ? `Pas encore de cours de ${ui().nom.toLowerCase()} — va dans + Un cours pour ajouter le premier 📸`
        : "Oups, impossible de charger la séance du jour. Réessaie un peu plus tard.";
  }
}

function renderToday(data) {
  document.getElementById("today-loading").hidden = true;
  document.getElementById("today-content").hidden = false;
  document.getElementById("today-score").hidden = true;
  score = { bonnes: 0, total: 0, repondues: 0, erreurs: [] };
  document.getElementById("today-date").textContent = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  document.getElementById("block-comprehension").hidden = false;
  document.getElementById("block-vocabulaire").hidden = !(data.vocabulaire || []).length;
  document.getElementById("block-grammaire").hidden = !(data.grammaire || []).length;
  if (data.terminee && data.resultat) {
    ["block-comprehension", "block-vocabulaire", "block-grammaire"].forEach(id => { document.getElementById(id).hidden = true; });
    afficherBilan(data.resultat);
    return;
  }

  const ceBlock = document.getElementById("block-comprehension");
  const ce = data.comprehensionEcrite;
  if (ce?.texte) {
    ceBlock.hidden = false;
    const mode = ce.mode || "ecoute";
    const ecoute = mode === "ecoute";
    texteEcoute = ce.texte;
    langueEcoute = langueMatiere(matiereCourante);
    const icone = { ecoute: "🎧", lecture: "📖", probleme: "🧩" }[mode] || "📖";
    document.getElementById("ce-titre").textContent = `${icone} ${ce.titre || (ecoute ? "Écoute & compréhension" : "Lecture")}`;
    document.getElementById("ce-consigne").textContent = ecoute
      ? "Écoute d'abord, réponds aux questions. Lis le texte seulement si tu bloques."
      : mode === "probleme" ? "Lis bien l'énoncé, puis réponds." : "Lis le texte, puis réponds aux questions.";
    document.getElementById("ce-texte").innerHTML = matiereCourante === "anglais" ? motsCliquables(texteEcoute) : esc(texteEcoute);
    document.getElementById("ce-texte").hidden = ecoute;
    document.getElementById("btn-show-text").hidden = !ecoute;
    document.querySelector(".audio-player").hidden = !(ecoute || matiereCourante === "francais");
    renderTodayList("ce-questions", ce.questions || [], false);
  } else {
    ceBlock.hidden = true;
  }
  renderTodayList("vocab-questions", data.vocabulaire || [], true);
  renderTodayList("gram-questions", data.grammaire || [], true);
  afficherFigureDuJour();
}

// ÉCOUTE : synthèse vocale du navigateur, voix anglaise (gratuit, hors ligne selon l'appareil).
let texteEcoute = "";
let langueEcoute = "en";
let vitesseEcoute = 0.95;

const CODES_LANGUE = { fr: "fr-FR", en: "en-GB", es: "es-ES" };
function langueMatiere(m) { return m === "anglais" ? "en" : m === "espagnol" ? "es" : "fr"; }

function voixPour(langue) {
  const voix = speechSynthesis.getVoices();
  const code = CODES_LANGUE[langue] || "fr-FR";
  return voix.find(v => v.lang === code && /google|natural|online/i.test(v.name))
    || voix.find(v => v.lang === code)
    || voix.find(v => v.lang.toLowerCase().startsWith(langue));
}

function voixAnglaise() { return voixPour("en"); }

function majBoutonEcoute(enCours) {
  document.getElementById("btn-play").textContent = enCours ? "❚❚" : "▶";
  document.getElementById("audio-title").textContent = enCours ? "Lecture en cours…" : "Écouter le texte";
}

sur("btn-play", "click", () => {
  if (!("speechSynthesis" in window)) {
    document.getElementById("audio-title").textContent = "Lecture audio non disponible sur cet appareil";
    return;
  }
  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
    majBoutonEcoute(false);
    return;
  }
  const u = new SpeechSynthesisUtterance(texteEcoute);
  const v = voixPour(langueEcoute);
  if (v) u.voice = v;
  u.lang = v?.lang || CODES_LANGUE[langueEcoute] || "fr-FR";
  u.rate = vitesseEcoute;
  u.onend = () => majBoutonEcoute(false);
  u.onerror = () => majBoutonEcoute(false);
  speechSynthesis.speak(u);
  majBoutonEcoute(true);
});

document.querySelectorAll(".speed-btn").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".speed-btn").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  vitesseEcoute = Number(b.dataset.rate);
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); majBoutonEcoute(false); }
}));

sur("btn-show-text", "click", (e) => {
  document.getElementById("ce-texte").hidden = false;
  e.currentTarget.hidden = true;
});

if ("speechSynthesis" in window) speechSynthesis.getVoices();

function renderTodayList(containerId, items, suiviNotion) {
  const el = document.getElementById(containerId);
  el.innerHTML = "";
  items.forEach((item) => {
    score.total += 1;
    el.appendChild(renderExercise(item, {
      onRevoir: suiviNotion && item.notionId ? () => openNotionModal(item.notionId) : null,
      onAnswered: (correct, donnee, attendu) => {
        score.repondues += 1;
        if (correct) score.bonnes += 1;
        const trace = { question: item.phrase || item.question || "", reponse: donnee, attendu };
        if (suiviNotion && item.notionId) enregistrerReponse(item.notionId, correct, { source: "seance", ...trace });
        else journaliser({ correct, source: suiviNotion ? "seance" : "comprehension", ...trace });
        if (!correct) score.erreurs.push({ question: item.question || "", phrase: item.phrase || "", notionId: suiviNotion ? item.notionId || null : null });
        if (score.repondues === score.total) finSeance();
      },
    }));
  });
}

async function finSeance() {
  const resultat = { score: score.bonnes, total: score.total, erreurs: score.erreurs, finieLe: new Date().toISOString() };
  afficherBilan(resultat);
  if (estParent()) return;
  try {
    await addDoc(collection(db, "seancesAnglais"), { type: "jour", eleve: eleveCourant, matiere: matiereCourante, date: todayISO(), ...resultat });
    await updateDoc(doc(db, "exercicesAnglais", idSeanceDuJour()), { terminee: true, resultat });
  } catch (err) {
    console.error("Enregistrement séance", err);
  }
}

function afficherBilan(resultat) {
  const s = document.getElementById("today-score");
  const pct = resultat.total ? resultat.score / resultat.total : 0;
  const message = pct === 1 ? "🏆 Sans faute, bravo !" : pct >= 0.7 ? "🎉 Très bien joué !" : pct >= 0.5 ? "👍 Pas mal, on continue !" : "💪 Courage, ça va venir !";
  const aRevoir = resultat.erreurs.filter(e => e.notionId);
  s.hidden = false;
  s.className = "bilan";
  s.innerHTML = `
    <div class="bilan-head">
      <div class="bilan-score">${resultat.score}<span>/${resultat.total}</span></div>
      <div><div class="bilan-msg">${message}</div><div class="bilan-sub">Séance enregistrée.${resultat.erreurs.length ? " Les notions ratées reviendront en priorité." : ""}</div></div>
    </div>
    ${aRevoir.length ? `<div class="exemples-title">À retravailler</div>
      <div class="bilan-erreurs">${aRevoir.map(e => {
        const n = notionsById[e.notionId];
        return `<button class="bilan-erreur" data-revoir="${esc(e.notionId)}"><span>${esc(n?.label || e.phrase || e.question)}</span><span class="bilan-go">💡 Revoir et s'entraîner</span></button>`;
      }).join("")}</div>` : ""}
    <div class="bilan-actions"${estParent() ? " style=\"display:none\"" : ""}>
      <button class="btn-primary" id="btn-nouvelle-seance">🔁 Nouvelle séance${resultat.erreurs.length ? " (on reprend tes erreurs)" : ""}</button>
    </div>`;
  s.querySelectorAll("[data-revoir]").forEach(b => b.addEventListener("click", () => openNotionModal(b.dataset.revoir)));
  s.querySelector("#btn-nouvelle-seance").addEventListener("click", nouvelleSeance);
  s.scrollIntoView({ behavior: "smooth", block: "center" });
}

sur("btn-autre-seance", "click", async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  btn.textContent = "Préparation… ✍️";
  try {
    renderToday(await genererSeance(true));
  } catch (err) {
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.textContent = "🔁 Autre séance";
  }
});

async function nouvelleSeance() {
  const btn = document.getElementById("btn-nouvelle-seance");
  btn.disabled = true;
  btn.textContent = "La prof IA prépare une nouvelle séance… ✍️";
  try {
    renderToday(await genererSeance(true));
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    console.error(err);
    btn.disabled = false;
    btn.textContent = "❌ Échec, réessayer";
  }
}

function normaliser(s) {
  return String(s || "").toLowerCase().replace(/[’`]/g, "'")
    .replace(/(\d)[.,](\d)/g, "$1§$2")
    .replace(/(\d)\s+(?=\d)/g, "$1")
    .replace(/\bste\b/g, "sainte").replace(/\bst\b/g, "saint")
    .replace(/[.,!?;:"]/g, "")
    .replace(/§/g, ".")
    .replace(/\s+/g, " ").trim();
}

// Rend un exercice (qcm | trou | ordre) et appelle onAnswered(correct) une seule fois.
function renderExercise(ex, { onAnswered, onRevoir } = {}) {
  const type = ex.type || "qcm";
  const card = document.createElement("div");
  card.className = "question-card";

  const label = document.createElement("div");
  label.className = "question-label";
  const badge = { qcm: "Choix", trou: "À compléter", ordre: "Dans l'ordre" }[type] || "Choix";
  label.innerHTML = `<span><span class="exo-type exo-type-${type}">${badge}</span> </span>`;
  label.firstChild.appendChild(document.createTextNode(ex.question || ""));
  if (onRevoir) {
    const btnRevoir = document.createElement("button");
    btnRevoir.className = "btn-revoir";
    btnRevoir.textContent = "💡 Revoir";
    btnRevoir.addEventListener("click", onRevoir);
    label.appendChild(btnRevoir);
  }
  card.appendChild(label);

  let done = false;
  const finish = (correct, bonneReponseTexte, donnee) => {
    if (done) return;
    done = true;
    card.classList.add(correct ? "is-correct" : "is-incorrect");
    const expl = document.createElement("div");
    expl.className = "exo-explication";
    const solution = !correct && bonneReponseTexte ? `Réponse : « ${bonneReponseTexte} ». ` : "";
    expl.textContent = `${correct ? "✅ Bravo ! " : "💡 "}${solution}${ex.explication || ""}`;
    card.appendChild(expl);
    if (!estParent()) {
      const rapport = document.createElement("button");
      rapport.className = "btn-signaler";
      rapport.textContent = "🚩 Signaler un problème";
      rapport.addEventListener("click", () => {
        rapport.disabled = true;
        rapport.textContent = "✅ Signalé, merci !";
        signalerProbleme({ type, question: ex.question, attendu: bonneReponseTexte, donne: donnee, correct });
      });
      card.appendChild(rapport);
    }
    onAnswered?.(correct, donnee, bonneReponseTexte || (ex.choix || [])[ex.bonneReponse] || "");
  };

  if (type === "trou") {
    if (ex.phrase) {
      const p = document.createElement("div");
      p.className = "exo-phrase";
      p.textContent = ex.phrase;
      card.appendChild(p);
    }
    const row = document.createElement("div");
    row.className = "exo-input-row";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "exo-input";
    input.placeholder = "Ta réponse…";
    input.autocapitalize = "off";
    input.autocomplete = "off";
    input.spellcheck = false;
    const ok = document.createElement("button");
    ok.className = "btn-primary btn-small";
    ok.textContent = "Valider";
    const valider = () => {
      if (!input.value.trim()) return;
      const attendues = (ex.reponses || []).map(normaliser);
      const correct = attendues.includes(normaliser(input.value));
      input.disabled = true; ok.disabled = true;
      input.classList.add(correct ? "correct" : "incorrect");
      finish(correct, (ex.reponses || [])[0], input.value.trim());
    };
    ok.addEventListener("click", valider);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") valider(); });
    row.append(input, ok);
    card.appendChild(row);
  } else if (type === "ordre") {
    const parEtapes = String(ex.reponse || "").includes("|");
    const cible = document.createElement("div");
    cible.className = "ordre-cible";
    const reserve = document.createElement("div");
    reserve.className = "ordre-reserve";
    const choisis = [];
    const majCible = () => {
      cible.textContent = choisis.length ? choisis.map(c => c.mot).join(parEtapes ? " → " : " ") : "Clique sur les éléments dans le bon ordre…";
      cible.classList.toggle("vide", !choisis.length);
    };
    (ex.mots || []).forEach((mot) => {
      const chip = document.createElement("button");
      chip.className = "mot-chip";
      chip.textContent = mot;
      chip.addEventListener("click", () => {
        if (done || chip.disabled) return;
        chip.disabled = true;
        choisis.push({ mot, chip });
        majCible();
      });
      reserve.appendChild(chip);
    });
    const actions = document.createElement("div");
    actions.className = "exo-input-row";
    const effacer = document.createElement("button");
    effacer.className = "btn-ghost-small";
    effacer.textContent = "↺ Recommencer";
    effacer.addEventListener("click", () => {
      if (done) return;
      choisis.splice(0).forEach(c => { c.chip.disabled = false; });
      majCible();
    });
    const ok = document.createElement("button");
    ok.className = "btn-primary btn-small";
    ok.textContent = "Valider";
    ok.addEventListener("click", () => {
      if (!choisis.length) return;
      const etapes = parEtapes ? etapesAttendues(ex.reponse, ex.mots) : null;
      const correct = parEtapes
        ? JSON.stringify(choisis.map(c => normaliser(c.mot))) === JSON.stringify(etapes.map(normaliser))
        : normaliser(choisis.map(c => c.mot).join(" ")) === normaliser(ex.reponse);
      ok.disabled = true; effacer.disabled = true;
      cible.classList.add(correct ? "correct" : "incorrect");
      finish(correct, parEtapes ? etapes.join(" → ") : ex.reponse, choisis.map(c => c.mot).join(parEtapes ? " → " : " "));
    });
    majCible();
    actions.append(effacer, ok);
    card.append(cible, reserve, actions);
  } else {
    const list = document.createElement("div");
    list.className = "choix-list";
    (ex.choix || []).forEach((choix, idx) => {
      const b = document.createElement("button");
      b.className = "choix-btn";
      b.textContent = choix;
      b.addEventListener("click", () => {
        const correct = idx === ex.bonneReponse;
        list.querySelectorAll(".choix-btn").forEach((x, xi) => {
          x.disabled = true;
          if (xi === ex.bonneReponse) x.classList.add("correct");
          else if (xi === idx) x.classList.add("incorrect");
        });
        finish(correct, null, choix);
      });
      list.appendChild(b);
    });
    card.appendChild(list);
  }
  return card;
}

// Signalement d'un problème sur une question par l'élève — écriture seule, traité plus tard côté script.
function signalerProbleme({ type, question, attendu, donne, correct }) {
  if (estParent()) return;
  addDoc(collection(db, "signalementsRevisions"), {
    at: new Date().toISOString(), date: todayISO(), eleve: eleveCourant, matiere: matiereCourante, statut: "nouveau",
    type: type || "", question: String(question || "").slice(0, 300), attendu: String(attendu || "").slice(0, 300),
    donne: String(donne ?? "").slice(0, 200), correct: !!correct,
  }).catch(err => console.error("Signalement", err));
}

// Journal de toutes les réponses (historique) — écriture seule, jamais modifiée.
function journaliser({ notionId = null, correct, source, question = "", reponse = "", attendu = "" }) {
  if (estParent()) return;
  addDoc(collection(db, "reponsesAnglais"), {
    at: new Date().toISOString(), date: todayISO(), eleve: eleveCourant, matiere: matiereCourante, notionId, correct: !!correct, source,
    question: String(question).slice(0, 300), reponse: String(reponse ?? "").slice(0, 200),
    ...(attendu ? { attendu: String(attendu).slice(0, 200) } : {}),
  }).catch(err => console.error("Journal réponse", err));
}

async function enregistrerReponse(notionId, correct, { pas = 1, source = "seance", question = "", reponse = "", attendu = "", journal = true } = {}) {
  if (estParent()) return;
  if (journal) journaliser({ notionId, correct, source, question, reponse, attendu });
  try {
    const ref = doc(db, "progressionAnglais", notionId);
    const snap = await getDoc(ref);
    if (!snap.exists()) { console.warn("Notion introuvable pour la réponse", notionId); return; }
    const data = snap.data();
    // Une seule montée de niveau par jour : répéter un mot 5 fois dans la journée ne le rend pas « su ».
    let niveau = data.niveau || 0;
    const monte = correct && pas > 0 && data.monteLe !== todayISO();
    niveau = correct ? Math.min(niveau + (monte ? pas : 0), 5) : Math.max(niveau - 1, 0);
    const d = new Date();
    d.setDate(d.getDate() + NIVEAUX_JOURS[niveau]);
    await updateDoc(ref, {
      niveau, dernierResultat: correct,
      prochaineDate: d.toISOString().slice(0, 10),
      dernierVu: todayISO(),
      ...(monte ? { monteLe: todayISO() } : {}),
    });
  } catch (err) {
    console.error("Erreur enregistrement réponse", err);
  }
}

// ------------------------------------------------------------
// AJOUTER UN COURS
// ------------------------------------------------------------
let photosEnAttente = [];

sur("photo-input", "change", async (e) => {
  photosEnAttente = [];
  document.getElementById("photo-preview").innerHTML = "";
  for (const file of e.target.files) {
    if (file.type === "application/pdf") {
      photosEnAttente.push({ mimeType: "application/pdf", data: await fileToBase64(file) });
      const tag = document.createElement("div");
      tag.className = "pdf-tag";
      tag.textContent = `📄 ${file.name}`;
      document.getElementById("photo-preview").appendChild(tag);
      continue;
    }
    const resized = await resizeImage(file, 1600, 0.85);
    photosEnAttente.push(resized);
    const img = document.createElement("img");
    img.src = `data:${resized.mimeType};base64,${resized.data}`;
    document.getElementById("photo-preview").appendChild(img);
  }
  majBoutonsEnvoi();
});

function majBoutonsEnvoi() {
  for (const id of ["btn-envoyer-cours", "btn-envoyer-attente"]) document.getElementById(id).disabled = photosEnAttente.length === 0;
}

function viderImport() {
  photosEnAttente = [];
  document.getElementById("photo-preview").innerHTML = "";
  document.getElementById("photo-input").value = "";
}

// « Je peux attendre » : le cours et ses pages sont gardés, le cours est préparé plus tard (sans IA payante).
sur("btn-envoyer-attente", "click", async () => {
  const statusEl = document.getElementById("add-status");
  document.getElementById("btn-envoyer-cours").disabled = true;
  document.getElementById("btn-envoyer-attente").disabled = true;
  statusEl.hidden = false;
  statusEl.textContent = "Je range ton cours… 📦";
  const dictee = matiereCourante === "dictee";
  try {
    const pages = await pagesDepuisSources(photosEnAttente);
    if (!pages.length) throw new Error("Aucune page lisible");
    const dateCourte = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    const ref = await addDoc(collection(db, "coursAnglais"), {
      eleve: eleveCourant, matiere: matiereCourante, statut: "attente",
      titre: `${dictee ? "Dictée" : "Cours"} du ${dateCourte}`,
      recap: "", vocabulaire: [], grammaire: [], dateAjout: new Date().toISOString(),
    });
    await enregistrerPagesCours(ref.id, pages);
    statusEl.textContent = `🕓 C'est noté ! ${dictee ? "Ta dictée" : "Ton cours"} (${pages.length} page${pages.length > 1 ? "s" : ""}) est en préparation : tu ${dictee ? "la" : "le"} retrouveras bientôt dans ${MATIERES_UI[matiereCourante].emoji} ${MATIERES_UI[matiereCourante].nom}.`;
    viderImport();
    loadNotions();
  } catch (err) {
    console.error(err);
    statusEl.textContent = "❌ Oups, je n'ai pas réussi à garder ce cours. Réessaie.";
  } finally {
    majBoutonsEnvoi();
  }
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function resizeImage(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => { img.src = reader.result; };
    reader.onerror = reject;
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      resolve({ mimeType: "image/jpeg", data: dataUrl.split(",")[1] });
    };
    img.onerror = reject;
    reader.readAsDataURL(file);
  });
}

sur("btn-envoyer-cours", "click", async () => {
  const statusEl = document.getElementById("add-status");
  document.getElementById("btn-envoyer-cours").disabled = true;
  document.getElementById("btn-envoyer-attente").disabled = true;
  statusEl.hidden = false;
  statusEl.textContent = "La prof IA regarde ton cours… 🧐";
  try {
    const extraireCoursAnglais = httpsCallable(functions, "extraireCoursAnglais", { timeout: 900000 });
    const result = await extraireCoursAnglais({ images: photosEnAttente, eleve: eleveCourant, matiere: matiereCourante }).then(r => r.data);
    if (matiereCourante === "dictee") dicteeChoisie = null;
    statusEl.textContent = matiereCourante === "dictee"
      ? `✅ Nouvelle dictée « ${result.titre} » : ${(result.vocabulaire || []).length} mots, dont ${(result.vocabulaire || []).filter(v => v.prioritaire).length} surlignés. Va dans 🎧 Ma dictée !`
      : `✅ Cours ajouté dans ${MATIERES_UI[matiereCourante].emoji} ${MATIERES_UI[matiereCourante].nom} : ${result.titre} (${(result.vocabulaire || []).length} ${ui().savoirCourt}, ${(result.grammaire || []).length} ${ui().regleCourt}).`;
    const sources = photosEnAttente;
    viderImport();
    loadNotions();
    loadToday();
    const pagesCours = pagesDepuisSources(sources).catch(err => { console.error("Lecture des pages", err); return []; });
    pagesCours.then(pages => enregistrerPagesCours(result.coursId, pages)).catch(err => console.error("Sauvegarde des pages", err));
  } catch (err) {
    statusEl.textContent = "❌ Oups, la prof IA n'a pas réussi à lire ce cours. Réessaie avec une photo plus nette.";
    console.error(err);
  } finally {
    majBoutonsEnvoi();
  }
});

// ------------------------------------------------------------
// MES NOTIONS
// ------------------------------------------------------------
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Réponses par jour sur 14 jours : une barre par jour (hauteur = nb de réponses), détail au survol.
function graphiqueActivite(reponses) {
  if (!reponses.length) return "";
  const jours = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    jours.push(d.toISOString().slice(0, 10));
  }
  const parJour = Object.fromEntries(jours.map(j => [j, { total: 0, bonnes: 0 }]));
  reponses.forEach(r => { if (parJour[r.date]) { parJour[r.date].total += 1; if (r.correct) parJour[r.date].bonnes += 1; } });
  const max = Math.max(1, ...jours.map(j => parJour[j].total));
  const total14 = jours.reduce((s, j) => s + parJour[j].total, 0);
  const bonnes14 = jours.reduce((s, j) => s + parJour[j].bonnes, 0);
  return `<div class="activite">
    <div class="activite-head"><span class="activite-title">Activité (14 jours)</span>
      <span class="activite-sub">${total14} réponses · ${total14 ? Math.round(bonnes14 / total14 * 100) : 0}% de réussite</span></div>
    <div class="activite-bars" role="img" aria-label="Nombre de réponses par jour sur 14 jours">${jours.map(j => {
      const { total, bonnes } = parJour[j];
      const label = new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" });
      const tip = total ? `${label} : ${total} réponse${total > 1 ? "s" : ""}, ${Math.round(bonnes / total * 100)}% de réussite` : `${label} : aucune réponse`;
      const dj = new Date(j + "T12:00:00");
      const estAuj = j === todayISO();
      const lettre = ["D", "L", "M", "M", "J", "V", "S"][dj.getDay()];
      return `<div class="activite-col${estAuj ? " auj" : ""}" title="${esc(tip)}"><div class="activite-bar${total ? "" : " vide"}" style="height:${total ? Math.max(6, total / max * 100) : 2}%"></div><div class="activite-day">${estAuj ? "auj." : `${lettre}<br>${dj.getDate()}`}</div></div>`;
    }).join("")}</div>
  </div>`;
}

function marqueDerniere(n) {
  if (n.dernierResultat === true) return `<span class="last-mark ok" title="Réussie la dernière fois">✓</span>`;
  if (n.dernierResultat === false) return `<span class="last-mark ko" title="Ratée la dernière fois">✗</span>`;
  return "";
}

function statutNiveau(niveau) {
  if (niveau >= 4) return { cls: "lvl-ok", label: "Maîtrisée" };
  if (niveau >= 2) return { cls: "lvl-mid", label: "En progrès" };
  return { cls: "lvl-low", label: "À travailler" };
}

function barreNiveau(niveau) {
  return `<div class="lvl-bar">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= niveau ? "on" : ""}"></span>`).join("")}</div>`;
}

async function loadNotions() {
  if (matiereCourante === "dictee") return loadDictee();
  if (matiereCourante === "tables") return loadTables();
  if (matiereCourante === "poesie") return;
  setTimeout(afficherBandeauControle, 1500);
  const el = document.getElementById("notions-list");
  const [progSnap, coursSnap, seancesSnap, reponsesSnap] = await Promise.all([
    getDocs(query(collection(db, "progressionAnglais"), where("eleve", "==", eleveCourant))),
    getDocs(query(collection(db, "coursAnglais"), where("eleve", "==", eleveCourant))),
    getDocs(query(collection(db, "seancesAnglais"), where("eleve", "==", eleveCourant))),
    getDocs(query(collection(db, "reponsesAnglais"), where("eleve", "==", eleveCourant))),
  ]);
  const dansMatiere = x => (x.matiere || "anglais") === matiereCourante;
  const toutesReponses = reponsesSnap.docs.map(d => d.data());
  const toutesSeances = seancesSnap.docs.map(d => d.data());
  const reponses = toutesReponses.filter(dansMatiere);
  const seances = toutesSeances.filter(dansMatiere).sort((a, b) => (b.finieLe || "").localeCompare(a.finieLe || ""));
  const serieMatiere = serieDe(reponses);
  coursById = {};
  coursSnap.forEach(d => { if (dansMatiere(d.data())) coursById[d.id] = d.data(); });
  notionsById = {};
  progSnap.forEach(d => { if (dansMatiere(d.data())) notionsById[d.id] = { id: d.id, ...d.data() }; });
  const rows = Object.values(notionsById).sort((a, b) => (a.niveau || 0) - (b.niveau || 0) || a.label.localeCompare(b.label));
  const motivation = calculerMotivation({ reponses: toutesReponses, seances: toutesSeances, rows: Object.values(notionsById) });

  const enPreparation = Object.values(coursById).filter(c => c.statut === "attente").length;
  if (!rows.length) {
    el.innerHTML = `${enPreparation
      ? `<div class="panel-info">⏳ ${enPreparation} cours en préparation — tu le retrouveras ici bientôt.</div>`
      : `<div class="panel-info">Pas encore de cours de ${esc(ui().nom.toLowerCase())} — ajoute-en un pour commencer 📸</div>`}${htmlBadges(motivation)}`;
    await ajouterSectionFigures(el);
    return;
  }

  const maitrisees = rows.filter(n => (n.niveau || 0) >= 4).length;
  const progres = rows.filter(n => (n.niveau || 0) >= 2 && (n.niveau || 0) < 4).length;
  const pct = pctDe(rows);
  const travaillees = rows.filter(n => n.dernierVu).length;
  const ratees = rows.filter(n => n.dernierResultat === false).length;
  const derniere = seances.find(s => !s.type || s.type === "jour");

  el.innerHTML = `
    ${Object.values(coursById).some(c => c.format === "cahier") ? `<button class="ca-acces" id="ca-acces"><span class="ca-acces-emoji">📓</span><span><b>Mon cahier ${matiereCourante === "espagnol" ? "d'espagnol" : "d'anglais"}</b><br><span class="ca-acces-sous">Les cours de ta prof, avec les mots en couleurs, à apprendre par cœur</span></span><span class="ca-acces-fleche">›</span></button>` : ""}
    <h3 class="section-title">📚 Mes cours <span>${Object.values(coursById).filter(c => c.format !== "cahier").length}</span></h3>
    <div class="chapitres">${chapitresDe().map(htmlChapitre).join("")}</div>
    <h3 class="section-title">📈 Ma progression</h3>
    <div class="notions-summary">
      <div class="ring" style="--pct:${pct}"><span>${pct}%</span></div>
      <div>
        <div class="summary-title">Ta progression</div>
        <div class="summary-stats">
          <span class="pill lvl-ok">${maitrisees} maîtrisée${maitrisees > 1 ? "s" : ""}</span>
          <span class="pill lvl-mid">${progres} en progrès</span>
          <span class="pill lvl-low">${rows.length - maitrisees - progres} à travailler</span>
        </div>
      </div>
    </div>
    <div class="stats-row">
      <div class="stat"><div class="stat-val">${seances.length}</div><div class="stat-lbl">séance${seances.length > 1 ? "s" : ""} faite${seances.length > 1 ? "s" : ""}</div></div>
      <div class="stat"><div class="stat-val">${travaillees}<span>/${rows.length}</span></div><div class="stat-lbl">notions déjà travaillées</div></div>
      <div class="stat"><div class="stat-val">${derniere ? `${derniere.score}<span>/${derniere.total}</span>` : "—"}</div><div class="stat-lbl">dernière séance</div></div>
      <div class="stat stat-alert"><div class="stat-val">${ratees}</div><div class="stat-lbl">à reprendre (✗)</div></div>
      <div class="stat"><div class="stat-val">🔥 ${serieMatiere.serie}</div><div class="stat-lbl">jour${serieMatiere.serie > 1 ? "s" : ""} d'affilée en ${esc(ui().nom.toLowerCase())}</div></div>
    </div>
    ${graphiqueActivite(reponses)}
    ${htmlBadges(motivation)}`;

  el.querySelectorAll("[data-fiche]").forEach(b => b.addEventListener("click", () => ouvrirFiche(b.dataset.fiche)));
  el.querySelectorAll("[data-quiz-chap]").forEach(b => b.addEventListener("click", () => lancerControle(b.dataset.quizChap.split(","), b.dataset.titre)));
  el.querySelectorAll("[data-vocab-chap]").forEach(b => b.addEventListener("click", () => allerVocab(b.dataset.vocabChap)));
  el.querySelectorAll("[data-suppr-cours]").forEach(b => b.addEventListener("click", () => supprimerCours(b.dataset.supprCours, b)));
  await ajouterSectionFigures(el);
}

// ------------------------------------------------------------
// MES COURS : 1 cours = 1 fiche structurée, les cours d'un même chapitre regroupés
// ------------------------------------------------------------
const LANGUES_UI = ["anglais", "espagnol"];
const CATS_VOCAB = [["verbe", "Verbes"], ["adjectif", "Adjectifs"], ["nom", "Noms"], ["autre", "Autres mots"]];

function chapitreDe(c) { return String(c?.chapitre || "").trim(); }
function notionsDuCours(id) { return Object.values(notionsById).filter(n => n.coursId === id); }
function pctDe(notions) { return notions.length ? Math.round(notions.reduce((s, n) => s + (n.niveau || 0), 0) / (notions.length * 5) * 100) : 0; }
function infoMot(n) { return coursById[n.coursId]?.vocabulaire?.find(x => x.mot === n.label) || null; }
function categorieMot(n) { return n.categorie || infoMot(n)?.categorie || ""; }
function couleurMot(n) { return n.couleur || infoMot(n)?.couleur || ""; }
function ordreRevision(a, b) { return (b.dernierResultat === false) - (a.dernierResultat === false) || (a.niveau || 0) - (b.niveau || 0); }

function chapitresDe() {
  const map = new Map();
  Object.entries(coursById).forEach(([id, c]) => {
    if (c.format === "cahier") return;
    const cle = chapitreDe(c) || `__${id}`;
    if (!map.has(cle)) map.set(cle, { titre: chapitreDe(c), cours: [] });
    map.get(cle).cours.push([id, c]);
  });
  const recent = g => g.cours.reduce((m, [, c]) => ((c.dateAjout || "") > m ? c.dateAjout : m), "");
  const groupes = [...map.values()];
  groupes.forEach(g => g.cours.sort((a, b) => (a[1].dateAjout || "").localeCompare(b[1].dateAjout || "")));
  const aRattraper = g => g.cours.some(([, c]) => c.rattrapage) ? 1 : 0;
  return groupes.sort((a, b) => aRattraper(b) - aRattraper(a) || recent(b).localeCompare(recent(a)));
}

function htmlCarteCours([id, c]) {
  if (c.statut === "attente") {
    return `<div class="cours-carte cours-carte-attente"><span class="cours-carte-titre">${esc(c.titre || "Cours")}</span>
      <span class="pill pill-attente">⏳ en préparation</span>
      <button class="btn-ghost-small" data-suppr-cours="${esc(id)}">🗑️</button></div>`;
  }
  const ns = notionsDuCours(id);
  const nbSec = (c.grammaire || []).length;
  const nbMots = ns.filter(n => n.type === "vocabulaire").length;
  const p = pctDe(ns);
  const ratees = ns.filter(n => n.dernierResultat === false).length;
  return `<button class="cours-carte${c.rattrapage ? " cours-rattrapage" : ""}" data-fiche="${esc(id)}">
    <span class="cours-carte-titre">${esc(c.titre || "Cours")}</span>
    <span class="cours-carte-meta">${nbSec} partie${nbSec > 1 ? "s" : ""}${nbMots ? ` · ${nbMots} ${esc(ui().savoirCourt)}` : ""}${ratees ? ` · <span class="ko-txt">${ratees} à reprendre</span>` : ""}${c.rattrapage ? ` <span class="pill pill-rattrapage">📘 À rattraper</span>` : ""}</span>
    <span class="cours-carte-bas"><span class="acc-bar"><span style="width:${p}%"></span></span><span class="acc-pct">${p}%</span><span class="cours-carte-go">Ouvrir ›</span></span>
  </button>`;
}

function htmlChapitre(g) {
  const cartes = g.cours.map(htmlCarteCours).join("");
  if (!g.titre) return `<div class="chapitre chapitre-seul">${cartes}</div>`;
  const ids = g.cours.filter(([, c]) => c.statut !== "attente").map(([id]) => id);
  const ns = ids.flatMap(notionsDuCours);
  return `<div class="chapitre">
    <div class="chapitre-head"><span class="chapitre-titre">📂 ${esc(g.titre)}</span><span class="chapitre-meta">${g.cours.length} cours · ${pctDe(ns)} % su</span></div>
    ${cartes}
    ${ids.length ? `<div class="chapitre-actions">
      <button class="btn-primary btn-small" data-quiz-chap="${esc(ids.join(","))}" data-titre="${esc(g.titre)}">📝 Quiz ${ids.length > 1 ? "du chapitre" : "du cours"}</button>
      ${ns.some(n => n.type === "vocabulaire") ? `<button class="btn-ghost-small" data-vocab-chap="${esc(ids.join(","))}">${esc(libelleVocab())} du chapitre</button>` : ""}
    </div>` : ""}
  </div>`;
}

// Texte d'explication : paragraphes séparés par une ligne vide, lignes commençant par • ou - = liste.
function fmtTexte(t) {
  return String(t || "").split(/\n\s*\n/).map(bloc => {
    let html = "", liste = [];
    const vider = () => { if (liste.length) { html += `<ul>${liste.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`; liste = []; } };
    bloc.split("\n").map(l => l.trim()).filter(Boolean).forEach(l => {
      if (/^[•\-–]\s/.test(l)) liste.push(l.replace(/^[•\-–]\s*/, ""));
      else { vider(); html += `<p>${esc(l)}</p>`; }
    });
    vider();
    return html;
  }).join("");
}

function groupesVocab(mots) {
  if (mots.some(categorieMot)) {
    return CATS_VOCAB.map(([k, l]) => [l, mots.filter(n => (categorieMot(n) || "autre") === k)]).filter(([, m]) => m.length);
  }
  return themesVocab(mots);
}

function chipMot(n) {
  const st = statutNiveau(n.niveau || 0);
  return `<button class="vocab-chip ${st.cls}" data-id="${esc(n.id)}"><span class="vocab-mot">${esc(n.label)} ${marqueDerniere(n)}</span><span class="vocab-trad">${esc(tradDe(n))}</span></button>`;
}

function libelleVocab() {
  return LANGUES_UI.includes(matiereCourante) ? "🔤 Vocabulaire" : ui().savoir;
}

function boutonsRevisionVocab(prefixe) {
  return matiereCourante === "francais"
    ? `<button class="btn-primary btn-small" data-${prefixe}="dictee">🎧 Dictée</button>`
    : `<button class="btn-primary btn-small" data-${prefixe}="flash">🃏 Flashcards</button><button class="btn-speed btn-small" data-${prefixe}="vitesse">⚡ Jeu de vitesse</button><button class="btn-ghost-small" data-${prefixe}="ecrire">✍️ Écrire</button>`;
}

function lancerRevisionVocab(mode, titre, mots) {
  const paquet = [...mots].sort(ordreRevision);
  if (!paquet.length) return;
  if (mode === "dictee") return lancerDictee(new Set(paquet.map(n => n.id)));
  if (mode === "flash") return lancerFlashcards([titre, paquet]);
  if (mode === "ecrire") return lancerEcriture([titre, paquet]);
  const tout = Object.values(notionsById).filter(n => n.type === "vocabulaire");
  return lancerJeuVitesse([titre, paquet], tout);
}

function ouvrirFiche(coursId, sectionVisee = "") {
  const c = coursById[coursId];
  if (!c) return;
  const ns = notionsDuCours(coursId);
  const vocab = ns.filter(n => n.type === "vocabulaire");
  const sections = (c.grammaire || []).map(g => ({ g, n: ns.find(n => n.type === "grammaire" && n.label === g.titre) }));
  const titresSections = new Set(sections.map(({ g }) => g.titre));
  const parSection = !LANGUES_UI.includes(c.matiere || "anglais") && c.format === "fiche";
  const themeMot = n => n.theme || infoMot(n)?.theme || "";
  const sectionDuMot = n => (parSection && titresSections.has(themeMot(n))) ? themeMot(n) : null;
  const vocabLibre = vocab.filter(n => !sectionDuMot(n));
  const recapRiche = /<(p|table|div)[ >]/i.test(c.recap || "");
  const rappels = (c.rappels || []).map(r => ({ ...r, ou: Object.entries(coursById).find(([id, x]) => id !== coursId && (x.grammaire || []).some(g => g.titre === r.titre)) }));
  const exemple = c.exempleComplet?.texte ? c.exempleComplet : null;
  const p = pctDe(ns);
  const corps = ouvrirLibre(`<div class="game-head hdr-gram"><div class="modal-kicker">${chapitreDe(c) ? `📂 ${esc(chapitreDe(c))}` : "📖 Fiche de cours"}</div><h3>${esc(c.titre || "Cours")}</h3>
      <div class="fiche-pct"><span class="acc-bar"><span style="width:${p}%"></span></span><span>${p} % su</span></div></div>
    <div class="game-body fiche">
      ${c.rattrapage ? `<div class="rattrapage-box">📘 <b>Cours à rattraper</b>${c.absenceLe ? ` — tu étais absente le ${esc(dateCourteFr(c.absenceLe))}` : ""}. Recopie-le dans ton cahier, puis fais le quiz en bas de la fiche.</div>` : ""}
      ${c.lien ? `<div class="lien-video-box">📺 <a href="${esc(c.lien)}" target="_blank" rel="noopener">${esc(c.lien)}</a></div>` : ""}
      ${sections.length > 1 ? `<nav class="fiche-sommaire">${sections.map(({ g }, i) => `<button data-aller="fs-${i}">${i + 1}. ${esc(g.titre)}</button>`).join("")}${exemple ? `<button data-aller="fs-ex">✨ Exemple complet</button>` : ""}${vocabLibre.length ? `<button data-aller="fs-vocab">${esc(libelleVocab())}</button>` : ""}<button data-aller="fs-quiz">📝 Quiz</button></nav>` : ""}
      ${c.recap && !recapRiche ? `<div class="fiche-bref"><div class="fiche-bref-titre">En bref</div>${fmtTexte(c.recap)}</div>` : ""}
      ${sections.map(({ g, n }, i) => {
        const st = statutNiveau(n?.niveau || 0);
        const lies = vocab.filter(v => sectionDuMot(v) === g.titre);
        return `<section class="fiche-sec" id="fs-${i}" data-titre-sec="${esc(g.titre)}">
          <div class="fiche-sec-head"><span class="fiche-num">${i + 1}</span><h4>${esc(g.titre)}</h4>${n ? `<span class="pill ${st.cls}">${st.label}</span>${marqueDerniere(n)}` : ""}</div>
          ${g.categorie && g.categorie !== "Texte" ? `<div class="fiche-cat">${esc(g.categorie)}</div>` : ""}
          <div class="fiche-texte">${fmtTexte(g.explication)}</div>
          ${(g.exemples || []).length ? `<div class="fiche-exemples">${g.exemples.map(ex => `<div class="exemple-card">${esc(ex)}</div>`).join("")}</div>` : ""}
          ${lies.length ? `<div class="exemples-title">À savoir</div><div class="vocab-grid">${lies.map(chipMot).join("")}</div>` : ""}
          ${n ? `<button class="btn-ghost-small fiche-entrainer" data-id="${esc(n.id)}">🎯 M'entraîner sur cette partie</button>` : ""}
        </section>`;
      }).join("")}
      ${rappels.length ? `<section class="fiche-rappels"><div class="exemples-title">🔁 Déjà vu dans un autre cours</div>${rappels.map(r => `<div class="rappel-item"><b>${esc(r.titre)}</b>${r.resume ? ` — ${esc(r.resume)}` : ""}${r.ou ? `<br><button class="btn-link" data-fiche-autre="${esc(r.ou[0])}" data-vers="${esc(r.titre)}">👉 Revoir dans « ${esc(r.ou[1].titre)} »</button>` : ""}</div>`).join("")}</section>` : ""}
      ${exemple ? `<section class="fiche-sec fiche-exemple" id="fs-ex"><div class="fiche-sec-head"><span class="fiche-num">✨</span><h4>${esc(exemple.titre || "Exemple complet")}</h4></div><div class="fiche-texte">${fmtTexte(exemple.texte)}</div></section>` : ""}
      ${vocabLibre.length ? `<section class="fiche-sec" id="fs-vocab"><div class="fiche-sec-head"><span class="fiche-num">🔤</span><h4>${esc(libelleVocab().replace(/^\S+\s/, ""))} du cours</h4><span class="acc-count">${vocabLibre.length}</span></div>
          ${groupesVocab(vocabLibre).map(([t, mots]) => `<div class="exemples-title">${esc(t)} <span class="muted">${mots.length}</span></div><div class="vocab-grid">${mots.map(chipMot).join("")}</div>`).join("")}
        </section>` : ""}
      ${recapRiche ? `<details class="fiche-complet"><summary>📖 Le cours complet (ancienne mise en page)</summary>${c.recap}</details>` : ""}
      <section class="fiche-quiz" id="fs-quiz">
        ${vocab.length ? `<div class="fiche-quiz-bloc"><div class="fiche-quiz-titre">Réviser le vocabulaire de ce cours <span class="muted">${vocab.length} · les ratés d'abord</span></div><div class="theme-actions">${boutonsRevisionVocab("rev")}</div></div>` : ""}
        <button class="btn-primary btn-block" data-quiz>📝 Quiz du cours</button>
        <p class="muted">Des questions sur toute la fiche, comme en classe. Ce que tu rates revient dans tes séances.</p>
      </section>
      <div class="fiche-pied">${c.rattrapage ? `<button class="btn-ghost-small btn-rattrape" data-rattrape="${esc(coursId)}">✅ C'est rattrapé</button>` : ""}<button class="btn-ghost-small" data-suppr-cours="${esc(coursId)}">🗑️ Supprimer ce cours</button></div>
    </div>`);
  corps.querySelectorAll("[data-id]").forEach(b => b.addEventListener("click", () => openNotionModal(b.dataset.id)));
  corps.querySelectorAll("[data-aller]").forEach(b => b.addEventListener("click", () => corps.querySelector(`#${b.dataset.aller}`)?.scrollIntoView({ behavior: "smooth", block: "start" })));
  corps.querySelectorAll("[data-fiche-autre]").forEach(b => b.addEventListener("click", () => ouvrirFiche(b.dataset.ficheAutre, b.dataset.vers)));
  corps.querySelectorAll("[data-rev]").forEach(b => b.addEventListener("click", () => lancerRevisionVocab(b.dataset.rev, c.titre || "Cours", vocab)));
  corps.querySelector("[data-quiz]").addEventListener("click", () => lancerControle([coursId]));
  corps.querySelectorAll("[data-suppr-cours]").forEach(b => b.addEventListener("click", () => supprimerCours(b.dataset.supprCours, b)));
  corps.querySelectorAll("[data-rattrape]").forEach(b => b.addEventListener("click", () => marquerRattrape(b.dataset.rattrape, b)));
  const cible = sectionVisee && [...corps.querySelectorAll("[data-titre-sec]")].find(s => s.dataset.titreSec === sectionVisee);
  if (cible) setTimeout(() => { cible.scrollIntoView({ block: "start" }); cible.classList.add("fiche-sec-visee"); }, 50);
}

// ------------------------------------------------------------
// TOUT MON VOCABULAIRE : tous les cours, filtres cours / catégorie, ratés d'abord
// ------------------------------------------------------------
let vocabFiltre = { cours: "", cat: "", coul: "" };
let vocabCache = { sens: false, mot: false };

function ligneVocab(n) {
  const st = statutNiveau(n.niveau || 0);
  const c = couleurMot(n);
  return `<div class="ca-recap-ligne vo-ligne" data-id="${esc(n.id)}"><span class="vo-pt ${st.cls}" title="${esc(st.label)}"></span><span class="ca-terme ${c === "bleu" ? "ca-bleu" : c === "rouge" ? "ca-rouge" : "vo-neutre"}">${esc(n.label)}</span><span class="ca-sens">${esc(tradDe(n))}</span>${n.dernierResultat === false ? `<span class="vo-rate">raté</span>` : ""}</div>`;
}

async function chargerCoursNotions() {
  const [progSnap, coursSnap] = await Promise.all([
    getDocs(query(collection(db, "progressionAnglais"), where("eleve", "==", eleveCourant))),
    getDocs(query(collection(db, "coursAnglais"), where("eleve", "==", eleveCourant))),
  ]);
  const dansMatiere = x => (x.matiere || "anglais") === matiereCourante;
  coursById = {};
  coursSnap.forEach(d => { if (dansMatiere(d.data())) coursById[d.id] = d.data(); });
  notionsById = {};
  progSnap.forEach(d => { if (dansMatiere(d.data())) notionsById[d.id] = { id: d.id, ...d.data() }; });
}

function allerVocab(coursIds = "") {
  vocabFiltre = { cours: coursIds, cat: "", coul: "" };
  document.querySelector('.tab-btn[data-tab="vocab"]')?.click();
}

async function loadVocab() {
  const el = document.getElementById("vocab-list");
  if (!el) return;
  await chargerCoursNotions();
  const toutBrut = Object.values(notionsById).filter(n => n.type === "vocabulaire" && coursById[n.coursId]);
  const horsCahier = new Set(toutBrut.filter(n => coursById[n.coursId].format !== "cahier").map(n => n.label.toLowerCase()));
  // Les mots du cahier déjà présents dans un cours n'apparaissent qu'une fois, sauf quand on filtre par couleur ou sur le cahier.
  const tout = toutBrut.filter(n => vocabFiltre.coul || vocabFiltre.cours || coursById[n.coursId].format !== "cahier" || !horsCahier.has(n.label.toLowerCase()));
  if (!tout.length) {
    el.innerHTML = `<div class="panel-info">Pas encore de vocabulaire en ${esc(ui().nom.toLowerCase())} — ajoute un cours pour commencer 📸</div>`;
    return;
  }
  if (vocabFiltre.cours && !vocabFiltre.cours.split(",").some(id => coursById[id])) vocabFiltre.cours = "";
  const options = chapitresDe().map(g => {
    const cours = g.cours.filter(([, c]) => c.statut !== "attente");
    const opts = cours.map(([id, c]) => `<option value="${esc(id)}">${esc(c.titre || "Cours")}</option>`).join("");
    return g.titre && cours.length > 1
      ? `<optgroup label="📂 ${esc(g.titre)}"><option value="${esc(cours.map(([id]) => id).join(","))}">Tout le chapitre</option>${opts}</optgroup>`
      : opts;
  }).join("");
  const dansCours = vocabFiltre.cours ? new Set(vocabFiltre.cours.split(",")) : null;
  const cahierId = Object.keys(coursById).find(id => coursById[id].format === "cahier");
  const avecCouleurs = tout.some(couleurMot);
  if (!avecCouleurs) vocabFiltre.coul = "";
  const parCours = tout.filter(n => (!dansCours || dansCours.has(n.coursId)) && (!vocabFiltre.coul || couleurMot(n) === vocabFiltre.coul));
  const avecCats = parCours.some(categorieMot);
  const cats = CATS_VOCAB.filter(([k]) => parCours.some(n => (categorieMot(n) || "autre") === k));
  if (!avecCats || !cats.some(([k]) => k === vocabFiltre.cat)) vocabFiltre.cat = "";
  const filtres = parCours.filter(n => !vocabFiltre.cat || (categorieMot(n) || "autre") === vocabFiltre.cat);
  const rates = filtres.filter(n => n.dernierResultat === false).length;
  el.innerHTML = `
    <h3 class="section-title">${esc(LANGUES_UI.includes(matiereCourante) ? "🔤 Tout mon vocabulaire" : `${ui().savoir} — tout`)} <span>${tout.length}</span></h3>
    <div class="vocab-filtres">
      <select id="vf-cours" aria-label="Cours"><option value="">Tous mes cours</option>${cahierId ? `<option value="${esc(cahierId)}">📓 Mon cahier ${matiereCourante === "espagnol" ? "d'espagnol" : "d'anglais"}</option>` : ""}${options}</select>
      ${avecCouleurs ? `<div class="vf-cats">${[["", "Toutes couleurs"], ["bleu", "🔵 Mots en bleu"], ["rouge", "🔴 Mots en rouge"]].map(([k, l]) => `<button class="vf-cat${vocabFiltre.coul === k ? " actif" : ""}" data-coul="${k}">${l}</button>`).join("")}</div>` : ""}
      ${avecCats ? `<div class="vf-cats">${[["", "Tous"], ...cats].map(([k, l]) => `<button class="vf-cat${vocabFiltre.cat === k ? " actif" : ""}" data-cat="${k}">${l}</button>`).join("")}</div>` : ""}
    </div>
    <div class="vocab-resume"><b>${filtres.length}</b> mot${filtres.length > 1 ? "s" : ""} · ${pctDe(filtres)} % su${rates ? ` · <span class="ko-txt">${rates} raté${rates > 1 ? "s" : ""}, repris en premier</span>` : ""}</div>
    <div class="theme-actions">${boutonsRevisionVocab("vrev")}</div>
    <div class="ca-masquers"><label class="ca-masquer"><input type="checkbox" id="vo-cache-sens"${vocabCache.sens ? " checked" : ""}> Cacher le sens</label><label class="ca-masquer"><input type="checkbox" id="vo-cache-mot"${vocabCache.mot ? " checked" : ""}> Cacher le mot</label></div>
    <div class="astuce">Coche une case pour te tester, puis touche un trou pour vérifier. Sinon, touche un mot pour ouvrir sa fiche.</div>
    <div class="ca-recap-liste vo-liste${vocabCache.sens ? " ca-sens-caches" : ""}${vocabCache.mot ? " ca-mots-caches" : ""}">${groupesVocab(filtres).map(([t, mots]) => `<div class="exemples-title">${esc(t)} <span class="muted">${mots.length}</span></div>${[...mots].sort(ordreRevision).map(ligneVocab).join("")}`).join("")}</div>`;
  const sel = el.querySelector("#vf-cours");
  sel.value = vocabFiltre.cours;
  sel.addEventListener("change", () => { vocabFiltre = { cours: sel.value, cat: "", coul: vocabFiltre.coul }; loadVocab(); });
  el.querySelectorAll("[data-coul]").forEach(b => b.addEventListener("click", () => { vocabFiltre.coul = b.dataset.coul; vocabFiltre.cat = ""; loadVocab(); }));
  el.querySelectorAll("[data-cat]").forEach(b => b.addEventListener("click", () => { vocabFiltre.cat = b.dataset.cat; loadVocab(); }));
  const liste = el.querySelector(".vo-liste");
  el.querySelector("#vo-cache-sens").addEventListener("change", e => { vocabCache.sens = e.target.checked; liste.classList.toggle("ca-sens-caches", vocabCache.sens); });
  el.querySelector("#vo-cache-mot").addEventListener("change", e => { vocabCache.mot = e.target.checked; liste.classList.toggle("ca-mots-caches", vocabCache.mot); });
  liste.querySelectorAll("[data-id]").forEach(ligne => ligne.addEventListener("click", e => {
    const cible = e.target.closest(".ca-terme, .ca-sens");
    const cache = cible && ((cible.classList.contains("ca-sens") && vocabCache.sens) || (cible.classList.contains("ca-terme") && vocabCache.mot));
    if (cache && !cible.classList.contains("ca-revele")) { cible.classList.add("ca-revele"); return; }
    if (!vocabCache.sens && !vocabCache.mot) openNotionModal(ligne.dataset.id);
  }));
  const titre = sel.value ? sel.options[sel.selectedIndex].text : "Tout mon vocabulaire";
  el.querySelectorAll("[data-vrev]").forEach(b => b.addEventListener("click", () => lancerRevisionVocab(b.dataset.vrev, titre, filtres)));
}

function dateCourteFr(iso) {
  return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

async function marquerRattrape(coursId, btn) {
  if (!btn.dataset.confirme) { btn.dataset.confirme = "1"; btn.textContent = "❓ Tu l'as bien rattrapé ?"; return; }
  btn.disabled = true;
  try {
    await updateDoc(doc(db, "coursAnglais", coursId), { rattrapage: false, rattrapeLe: new Date().toISOString() });
    loadNotions();
  } catch (err) {
    console.error("Marquer rattrapé", err);
    btn.disabled = false;
    btn.textContent = "❌ Échec, réessaie";
  }
}

async function supprimerCours(coursId, btn) {
  if (!btn.dataset.confirme) { btn.dataset.confirme = "1"; btn.textContent = "❓ Confirmer la suppression ?"; return; }
  btn.disabled = true;
  const notions = Object.values(notionsById).filter(n => n.coursId === coursId);
  let echecs = 0;
  try {
    for (const n of notions) {
      try { await deleteDoc(doc(db, "progressionAnglais", n.id)); } catch (err) { console.error("Échec suppression notion", n.id, n, err); echecs++; }
    }
    for (const col of ["pagesCours", "figuresRevisions"]) {
      const snap = await getDocs(query(collection(db, col), where("eleve", "==", eleveCourant), where("coursId", "==", coursId)));
      for (const d of snap.docs) {
        try { col === "figuresRevisions" ? await supprimerFigure(d.id) : await deleteDoc(d.ref); } catch (err) { console.error("Échec suppression", col, d.id, err); echecs++; }
      }
    }
    await deleteDoc(doc(db, "coursAnglais", coursId));
    document.getElementById("modal-libre").hidden = true;
    loadNotions();
  } catch (err) {
    const uidConnecte = auth.currentUser?.uid || "aucun";
    console.error(err, { coursId, coursEleve: coursById[coursId]?.eleve, eleveCourant, uidConnecte });
    btn.textContent = `❌ ${err.code || err.message} — connecté=${uidConnecte} — cours.eleve=${coursById[coursId]?.eleve}`;
    btn.disabled = false;
  }
}

function tradDe(n) {
  return coursById[n.coursId]?.vocabulaire?.find(x => x.mot === n.label)?.traduction || "";
}

function dateCoursDe(n) { return coursById[n.coursId]?.dateAjout || ""; }

function themesVocab(vocab) {
  const map = new Map();
  vocab.forEach(n => {
    const t = n.theme || coursById[n.coursId]?.vocabulaire?.find(x => x.mot === n.label)?.theme || "Divers";
    if (!map.has(t)) map.set(t, []);
    map.get(t).push(n);
  });
  // Les thèmes du cours le plus récemment ajouté passent en premier (plus facile à retrouver
  // juste après un import), puis à nombre de mots égal pour les thèmes plus anciens.
  const dateTheme = mots => mots.reduce((max, n) => {
    const d = coursById[n.coursId]?.dateAjout || "";
    return d > max ? d : max;
  }, "");
  return [...map.entries()].sort((a, b) => dateTheme(b[1]).localeCompare(dateTheme(a[1])) || b[1].length - a[1].length);
}

function melanger(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function ouvrirLibre(html) {
  document.getElementById("modal-libre-corps").innerHTML = html;
  document.getElementById("modal-libre").hidden = false;
  return document.getElementById("modal-libre-corps");
}

let jeuTimer = null;
sur("modal-libre-close", "click", () => {
  document.getElementById("modal-libre").hidden = true;
  clearInterval(jeuTimer);
  clearInterval(tablesMinuteur);
  clearTimeout(tablesMinuteur);
  clearTimeout(dicteeMinuteur);
  arreterPoesie();
  if (!document.getElementById("tab-tables").hidden) loadTables();
  if (!document.getElementById("tab-poesie").hidden) loadPoesie();
  if (!document.getElementById("tab-vocab").hidden) loadVocab();
  loadNotions();
});

// FLASHCARDS : les mots les moins maîtrisés d'abord, 20 max par série.
function lancerFlashcards([theme, mots]) {
  const paquet = [...mots].sort(ordreRevision).slice(0, 20);
  let i = 0, sus = 0;
  const corps = ouvrirLibre("");
  const afficher = () => {
    if (i >= paquet.length) {
      corps.innerHTML = `<div class="game-head hdr-vocab"><div class="modal-kicker">🃏 Flashcards · ${esc(theme)}</div><h3>Série terminée !</h3></div>
        <div class="game-body"><div class="today-score">🎉 ${sus}/${paquet.length} mots sus</div>
        <button class="btn-primary btn-block" id="fc-encore">🔁 Nouvelle série</button></div>`;
      corps.querySelector("#fc-encore").addEventListener("click", () => lancerFlashcards([theme, mots]));
      return;
    }
    const n = paquet[i];
    const v = coursById[n.coursId]?.vocabulaire?.find(x => x.mot === n.label);
    corps.innerHTML = `<div class="game-head hdr-vocab"><div class="modal-kicker">🃏 Flashcards · ${esc(theme)}</div><h3>${i + 1} / ${paquet.length}</h3></div>
      <div class="game-body">
        <div class="flashcard" id="fc-card">
          <div class="fc-face fc-front"><div class="fc-mot">${esc(n.label)}</div><div class="fc-hint">Tu connais ? Clique pour retourner</div></div>
          <div class="fc-face fc-back"><div class="fc-trad">${esc(v?.traduction || "")}</div>${v?.exemple ? `<div class="fc-ex">${esc(v.exemple)}</div>` : ""}</div>
        </div>
        <div class="fc-actions" id="fc-actions" hidden>
          <button class="fc-btn fc-non">🔁 À revoir</button>
          <button class="fc-btn fc-oui">✅ Je savais</button>
        </div>
      </div>`;
    const card = corps.querySelector("#fc-card");
    card.addEventListener("click", () => { card.classList.add("flipped"); corps.querySelector("#fc-actions").hidden = false; });
    corps.querySelector(".fc-oui").addEventListener("click", () => { sus += 1; enregistrerReponse(n.id, true, { source: "flashcards", question: n.label }); i += 1; afficher(); });
    corps.querySelector(".fc-non").addEventListener("click", () => { enregistrerReponse(n.id, false, { source: "flashcards", question: n.label }); i += 1; afficher(); });
  };
  afficher();
}

// Comparaison tolérante (accents, majuscules, ponctuation ¿¡) pour les jeux où il faut écrire la réponse.
function normaliserEcrit(s) {
  return String(s || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[¿¡!?.,;:"']/g, "").replace(/\s+/g, " ").trim();
}

// Accepte les variantes d'un "mot" (ex: "violeta / morado / lila", "la goma (de borrar)", "septiembre (setiembre)").
function variantesMot(mot) {
  const base = String(mot || "").trim();
  const variantes = new Set();
  const ajouter = s => { const t = s.trim(); if (t) variantes.add(t); };
  base.split("/").forEach(ajouter);
  base.replace(/\s*\([^)]*\)/g, "").split("/").forEach(ajouter);
  const paren = base.match(/\(([^)]*)\)/);
  if (paren) paren[1].split("/").forEach(ajouter);
  return [...variantes];
}

// ÉCRITURE : on lit la traduction, il faut taper le mot — teste vraiment l'orthographe (contrairement aux flashcards).
function lancerEcriture([theme, mots]) {
  const paquet = [...mots].sort(ordreRevision).slice(0, 20);
  let i = 0, sus = 0;
  const corps = ouvrirLibre("");
  const afficher = () => {
    if (i >= paquet.length) {
      corps.innerHTML = `<div class="game-head hdr-vocab"><div class="modal-kicker">✍️ Écrire · ${esc(theme)}</div><h3>Série terminée !</h3></div>
        <div class="game-body"><div class="today-score">🎉 ${sus}/${paquet.length} mots bien écrits</div>
        <button class="btn-primary btn-block" id="ec-encore">🔁 Nouvelle série</button></div>`;
      corps.querySelector("#ec-encore").addEventListener("click", () => lancerEcriture([theme, mots]));
      return;
    }
    const n = paquet[i];
    corps.innerHTML = `<div class="game-head hdr-vocab"><div class="modal-kicker">✍️ Écrire · ${esc(theme)}</div><h3>${i + 1} / ${paquet.length}</h3></div>
      <div class="game-body">
        <div class="fc-trad" style="text-align:center;margin-bottom:12px">${esc(tradDe(n))}</div>
        <div class="ap-ecrire"><input type="text" class="exo-input" id="ec-saisie" placeholder="..." autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn-primary btn-small" id="ec-ok">OK</button></div>
        <div id="ec-resultat"></div>
      </div>`;
    const input = corps.querySelector("#ec-saisie");
    const valider = () => {
      if (input.disabled || !input.value.trim()) return;
      const candidats = variantesMot(n.label).map(normaliserEcrit);
      const ok = candidats.includes(normaliserEcrit(input.value));
      input.disabled = true;
      corps.querySelector("#ec-ok").disabled = true;
      input.classList.add(ok ? "correct" : "incorrect");
      if (ok) sus += 1;
      enregistrerReponse(n.id, ok, { source: "ecriture", question: tradDe(n), reponse: input.value.trim(), attendu: n.label });
      corps.querySelector("#ec-resultat").innerHTML = `${ok ? "" : `<div class="pr-verdict ko">Réponse : ${esc(n.label)}</div>`}<button class="btn-primary btn-block" id="ec-suivant">Suivant →</button>`;
      corps.querySelector("#ec-suivant").addEventListener("click", () => { i += 1; afficher(); });
    };
    corps.querySelector("#ec-ok").addEventListener("click", valider);
    input.addEventListener("keydown", e => { if (e.key === "Enter") valider(); });
    input.focus();
  };
  afficher();
}

// CONJUGAISON ESPAGNOLE À L'ÉCRIT — verbes du cours, formes tirées telles quelles de la leçon.
const VERBES_ESPAGNOL = {
  "Le verbe llamarse (s'appeler)": { inf: "llamarse (s'appeler)", formas: ["me llamo", "te llamas", "se llama", "nos llamamos", "os llamáis", "se llaman"] },
  "Le verbe ser (être) et ses emplois": { inf: "ser (être)", formas: ["soy", "eres", "es", "somos", "sois", "son"] },
  "Le verbe tener (avoir) et l'âge": { inf: "tener (avoir)", formas: ["tengo", "tienes", "tiene", "tenemos", "tenéis", "tienen"] },
  "Conjuguer HABLAR au présent": { inf: "hablar (parler)", formas: ["hablo", "hablas", "habla", "hablamos", "habláis", "hablan"] },
};
const PERSONAS_ESPAGNOL = ["yo", "tú", "él / ella", "nosotros / nosotras", "vosotros / vosotras", "ellos / ellas"];

function jeuConjuguerEspagnol(notionId, verbe) {
  const ordre = melanger([0, 1, 2, 3, 4, 5]);
  let i = 0, bonnes = 0;
  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">✍️ Conjuguer · ${esc(verbe.inf)}</div><h3 id="cj-compteur"></h3></div><div class="game-body"></div>`);
  const afficher = () => {
    if (i >= ordre.length) {
      corps.querySelector(".game-body").innerHTML = `<div class="today-score">✍️ ${esc(verbe.inf)} : ${bonnes}/${ordre.length}</div>
        <button class="btn-primary btn-block" id="cj-encore">🔁 Encore</button>
        <button class="btn-ghost-small" id="cj-fermer">Fermer</button>`;
      corps.querySelector("#cj-encore").addEventListener("click", () => jeuConjuguerEspagnol(notionId, verbe));
      corps.querySelector("#cj-fermer").addEventListener("click", () => document.getElementById("modal-libre-close").click());
      return;
    }
    const p = ordre[i];
    corps.querySelector("#cj-compteur").textContent = `${i + 1} / ${ordre.length}`;
    corps.querySelector(".game-body").innerHTML = `<div class="tj-question">${esc(verbe.inf)} — <b>${esc(PERSONAS_ESPAGNOL[p])}</b></div>
      <div class="ap-ecrire tj-ecrire"><input type="text" class="exo-input" id="cj-saisie" placeholder="..." autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn-primary btn-small" id="cj-ok">OK</button></div>
      <div id="cj-resultat"></div>`;
    const input = corps.querySelector("#cj-saisie");
    const valider = () => {
      if (input.disabled || !input.value.trim()) return;
      const ok = normaliserEcrit(input.value) === normaliserEcrit(verbe.formas[p]);
      input.disabled = true;
      corps.querySelector("#cj-ok").disabled = true;
      input.classList.add(ok ? "correct" : "incorrect");
      if (ok) bonnes += 1;
      enregistrerReponse(notionId, ok, { source: "conjuguer", question: `${verbe.inf} – ${PERSONAS_ESPAGNOL[p]}`, reponse: input.value.trim(), attendu: verbe.formas[p] });
      corps.querySelector("#cj-resultat").innerHTML = `${ok ? "" : `<div class="pr-verdict ko">Réponse : ${esc(verbe.formas[p])}</div>`}<button class="btn-primary btn-block" id="cj-suivant">Suivant →</button>`;
      corps.querySelector("#cj-suivant").addEventListener("click", () => { i += 1; afficher(); });
    };
    corps.querySelector("#cj-ok").addEventListener("click", valider);
    input.addEventListener("keydown", e => { if (e.key === "Enter") valider(); });
    input.focus();
  };
  afficher();
}

// JEU DE VITESSE : 60 s, mot français → choisir le bon mot anglais parmi 4.
function lancerJeuVitesse([theme, mots], toutVocab) {
  const pool = mots.length >= 4 ? mots : toutVocab;
  let score = 0, erreurs = 0, restant = 60, courant = null;
  const corps = ouvrirLibre(`<div class="game-head hdr-speed"><div class="modal-kicker">⚡ Jeu de vitesse · ${esc(theme)}</div>
    <h3><span id="sp-score">0</span> points</h3><div class="sp-timer"><span id="sp-bar"></span></div></div>
    <div class="game-body"><div class="sp-question" id="sp-q"></div><div class="sp-choix" id="sp-choix"></div></div>`);
  const fin = () => {
    clearInterval(jeuTimer);
    const cle = `record-vitesse-${eleveCourant}-${matiereCourante}-${theme}`;
    let record = 0;
    try { record = Number(localStorage.getItem(cle) || 0); if (score > record) localStorage.setItem(cle, String(score)); } catch {}
    if (!estParent()) addDoc(collection(db, "seancesAnglais"), {
      type: "vitesse", eleve: eleveCourant, matiere: matiereCourante, theme, date: todayISO(), score, total: score + erreurs, erreursNb: erreurs, finieLe: new Date().toISOString(),
    }).catch(err => console.error("Enregistrement jeu", err));
    corps.querySelector(".game-body").innerHTML = `<div class="today-score">⏱️ Temps écoulé ! ${score} bonne${score > 1 ? "s" : ""} réponse${score > 1 ? "s" : ""}, ${erreurs} erreur${erreurs > 1 ? "s" : ""}</div>
      <p class="sp-record">${score > record ? "🏆 Nouveau record !" : `Record : ${record}`}</p>
      <button class="btn-primary btn-block" id="sp-rejouer">🔁 Rejouer</button>`;
    corps.querySelector("#sp-rejouer").addEventListener("click", () => lancerJeuVitesse([theme, mots], toutVocab));
  };
  const suivante = () => {
    courant = pool[Math.floor(Math.random() * pool.length)];
    const leurres = melanger(pool.filter(n => n.label !== courant.label)).slice(0, 3);
    corps.querySelector("#sp-q").textContent = tradDe(courant);
    const zone = corps.querySelector("#sp-choix");
    zone.innerHTML = "";
    let repondu = false;
    melanger([courant, ...leurres]).forEach(n => {
      const b = document.createElement("button");
      b.className = "choix-btn";
      b.textContent = n.label;
      b.addEventListener("click", () => {
        if (restant <= 0 || repondu) return;
        repondu = true;
        const ok = n.label === courant.label;
        const trace = { source: "vitesse", question: tradDe(courant), reponse: n.label, attendu: courant.label };
        if (ok) { score += 1; journaliser({ notionId: courant.id, correct: true, ...trace }); }
        else { erreurs += 1; enregistrerReponse(courant.id, false, trace); }
        b.classList.add(ok ? "correct" : "incorrect");
        if (!ok) zone.querySelectorAll(".choix-btn").forEach(autre => { if (autre.textContent === courant.label) autre.classList.add("correct"); });
        corps.querySelector("#sp-score").textContent = score;
        setTimeout(suivante, ok ? 900 : 1800);
      });
      zone.appendChild(b);
    });
  };
  clearInterval(jeuTimer);
  jeuTimer = setInterval(() => {
    restant -= 1;
    corps.querySelector("#sp-bar").style.width = `${(restant / 60) * 100}%`;
    if (restant <= 0) fin();
  }, 1000);
  suivante();
}

// ------------------------------------------------------------
// CHANSONS
// ------------------------------------------------------------
function youtubeIdDe(url) {
  const m = String(url || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}

async function loadChansons() {
  const el = document.getElementById("songs-list");
  const snap = await getDocs(query(collection(db, "chansonsAnglais"), where("eleve", "==", eleveCourant)));
  const chansons = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.dateAjout || "").localeCompare(a.dateAjout || ""));
  if (!chansons.length) {
    el.innerHTML = `<div class="panel-info">Pas encore de chanson — ajoute ta préférée ci-dessus 🎶</div>`;
    return;
  }
  el.innerHTML = chansons.map((c, i) => `<button class="song-card" data-song="${i}">
    ${c.youtubeId ? `<img src="https://i.ytimg.com/vi/${esc(c.youtubeId)}/mqdefault.jpg" alt="">` : `<div class="song-noimg">🎵</div>`}
    <div class="song-info"><div class="song-titre">${esc(c.titre)}</div><div class="song-artiste">${esc(c.artiste)}</div></div>
  </button>`).join("");
  el.querySelectorAll("[data-song]").forEach(b => b.addEventListener("click", () => ouvrirChanson(chansons[b.dataset.song])));
}

// Rend un texte avec chaque mot cliquable (traduction au clic) et les expressions annotées surlignées.
function motsCliquables(texte, expressions = []) {
  const bas = texte.toLowerCase();
  const zones = expressions.map(e => { const i = bas.indexOf(String(e).toLowerCase()); return i >= 0 ? [i, i + String(e).length] : null; }).filter(Boolean);
  const dansZone = (a, b) => zones.some(([z0, z1]) => a >= z0 && b <= z1);
  let html = "";
  let pos = 0;
  for (const m of texte.matchAll(/[A-Za-z][A-Za-z'’-]*/g)) {
    html += esc(texte.slice(pos, m.index));
    const fin = m.index + m[0].length;
    html += `<span class="mot${dansZone(m.index, fin) ? " mot-expr" : ""}" data-mot="${esc(m[0])}">${esc(m[0])}</span>`;
    pos = fin;
  }
  return html + esc(texte.slice(pos));
}

const popMot = document.createElement("div");
popMot.className = "pop-mot";
popMot.hidden = true;
document.body.appendChild(popMot);

document.addEventListener("click", async (e) => {
  const cible = e.target.closest(".mot");
  if (!cible) { if (!e.target.closest(".pop-mot")) popMot.hidden = true; return; }
  const mot = cible.dataset.mot;
  const contexte = (cible.closest(".paroles-ligne, .ce-texte")?.textContent || "").slice(0, 200);
  const r = cible.getBoundingClientRect();
  popMot.style.left = `${Math.min(window.innerWidth - 250, Math.max(8, r.left + window.scrollX))}px`;
  popMot.style.top = `${r.bottom + window.scrollY + 6}px`;
  popMot.innerHTML = `<div class="pop-titre">${esc(mot)}</div><div class="pop-load">…</div>`;
  popMot.hidden = false;
  try {
    const traduireMotAnglais = httpsCallable(functions, "traduireMotAnglais", { timeout: 60000 });
    const t = await traduireMotAnglais({ mot, contexte }).then(res => res.data);
    if (popMot.querySelector(".pop-titre")?.textContent !== mot) return;
    popMot.innerHTML = `<div class="pop-titre">${esc(mot)} <span class="pop-nature">${esc(t.nature)}</span></div>
      <div class="pop-trad">${esc(t.traduction)}</div>
      ${t.base && t.base.toLowerCase() !== mot.toLowerCase() ? `<div class="pop-base">forme de base : <strong>${esc(t.base)}</strong></div>` : ""}
      ${t.note ? `<div class="pop-note">${esc(t.note)}</div>` : ""}`;
  } catch (err) {
    console.error(err);
    popMot.innerHTML = `<div class="pop-titre">${esc(mot)}</div><div class="pop-note">Traduction indisponible pour l'instant.</div>`;
  }
});

function htmlParoles(c) {
  if (!c.paroles) return "";
  const parLigne = {};
  (c.annotations || []).forEach(a => { if (!parLigne[a.ligne]) parLigne[a.ligne] = []; parLigne[a.ligne].push(a); });
  return `<div class="exemples-title">Paroles &amp; explications <span class="astuce">· clique sur un mot pour sa traduction</span></div>
    <div class="paroles">${c.paroles.split("\n").map((ligne, i) => {
      const notes = parLigne[i] || [];
      return `<div class="paroles-row${ligne.trim() ? "" : " blank"}">
        <div class="paroles-ligne">${motsCliquables(ligne, notes.map(n => n.expression)) || "&nbsp;"}</div>
        <div class="paroles-notes">${notes.map(n => `<div class="note"><span class="note-expr">${esc(n.expression)}</span> = ${esc(n.sens)}${n.explication ? `<div class="note-expl">${esc(n.explication)}</div>` : ""}</div>`).join("")}</div>
      </div>`;
    }).join("")}</div>`;
}

function ouvrirChanson(c) {
  const corps = ouvrirLibre(`<div class="game-head hdr-song"><div class="modal-kicker">🎵 ${esc(c.artiste)}</div><h3>${esc(c.titre)}</h3></div>
    <div class="game-body">
      ${c.youtubeId ? `<div class="video-wrap"><iframe src="https://www.youtube-nocookie.com/embed/${esc(c.youtubeId)}" title="${esc(c.titre)}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>` : `<div class="panel-info">Pas encore de vidéo : ajoute un lien YouTube ci-dessous ✏️</div>`}
      ${c.resume ? `<div class="regle-box"><div class="regle-title">De quoi ça parle ?</div>${esc(c.resume)}${c.contexte ? `<p class="song-contexte">${esc(c.contexte)}</p>` : ""}</div>` : ""}
      ${htmlParoles(c)}
      ${!c.paroles && (c.expressions || []).length ? `<div class="exemples-title">Expressions à retenir</div>
        ${c.expressions.map(x => `<div class="expr-card"><div class="expr-en">${esc(x.expression)}</div><div class="expr-fr">${esc(x.sens)}</div>${x.explication ? `<div class="expr-expl">${esc(x.explication)}</div>` : ""}</div>`).join("")}` : ""}
      ${(c.questions || []).length ? `<div class="exemples-title">As-tu bien compris ?</div><div id="song-questions"></div>` : ""}
      <details class="song-edit">
        <summary>✏️ ${c.paroles ? "Modifier" : "Ajouter"} la vidéo ou les paroles</summary>
        <input type="url" id="edit-song-url" placeholder="Lien YouTube" value="${c.youtubeId ? `https://youtu.be/${esc(c.youtubeId)}` : ""}">
        <textarea id="edit-song-paroles" rows="8" placeholder="Colle ici les paroles depuis un site de paroles, une ligne par vers">${esc(c.paroles || "")}</textarea>
        <button class="btn-primary btn-small" id="btn-save-song">Enregistrer</button>
        <p class="muted" id="edit-song-status" hidden></p>
      </details>
    </div>`);
  const zone = corps.querySelector("#song-questions");
  (c.questions || []).forEach(q => zone?.appendChild(renderExercise(q, {
    onAnswered: (correct, donnee, attendu) => journaliser({ correct, source: "chanson", question: q.question, reponse: donnee, attendu }),
  })));

  corps.querySelector("#btn-save-song").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const status = corps.querySelector("#edit-song-status");
    const url = corps.querySelector("#edit-song-url").value.trim();
    const youtubeId = youtubeIdDe(url);
    status.hidden = false;
    if (url && !youtubeId) { status.textContent = "Ce lien YouTube n'est pas reconnu."; return; }
    const paroles = corps.querySelector("#edit-song-paroles").value;
    const parolesChangees = paroles.trim() !== (c.paroles || "").trim();
    btn.disabled = true;
    status.textContent = parolesChangees ? "La prof IA annote les paroles… 🎧" : "Enregistrement…";
    try {
      const ficheChansonAnglais = httpsCallable(functions, "ficheChansonAnglais", { timeout: 180000 });
      await ficheChansonAnglais({ id: c.id, eleve: eleveCourant, youtubeId, ...(parolesChangees ? { paroles } : {}) });
      const snap = await getDoc(doc(db, "chansonsAnglais", c.id));
      ouvrirChanson({ id: c.id, ...snap.data() });
      loadChansons();
    } catch (err) {
      console.error(err);
      status.textContent = "❌ Échec de l'enregistrement. Réessaie.";
      btn.disabled = false;
    }
  });
}

sur("btn-add-song", "click", async () => {
  const titre = document.getElementById("song-titre").value.trim();
  const artiste = document.getElementById("song-artiste").value.trim();
  const url = document.getElementById("song-url").value.trim();
  const status = document.getElementById("song-status");
  const youtubeId = youtubeIdDe(url);
  status.hidden = false;
  if (!titre) { status.textContent = "Indique au moins le titre."; return; }
  if (url && !youtubeId) { status.textContent = "Ce lien YouTube n'est pas reconnu."; return; }
  const btn = document.getElementById("btn-add-song");
  btn.disabled = true;
  status.textContent = "La prof IA prépare la fiche de la chanson… 🎧";
  try {
    const ficheChansonAnglais = httpsCallable(functions, "ficheChansonAnglais", { timeout: 180000 });
    await ficheChansonAnglais({ eleve: eleveCourant, titre, artiste, youtubeId, paroles: document.getElementById("song-paroles").value });
    status.textContent = "✅ Chanson ajoutée !";
    ["song-titre", "song-artiste", "song-url", "song-paroles"].forEach(id => { document.getElementById(id).value = ""; });
    loadChansons();
  } catch (err) {
    console.error(err);
    status.textContent = err?.code === "functions/not-found"
      ? "🤔 La prof IA ne connaît pas assez cette chanson pour faire une fiche fiable."
      : "❌ Impossible de créer la fiche. Réessaie dans un instant.";
  } finally {
    btn.disabled = false;
  }
});

let modalNotionId = null;

async function openNotionModal(notionId) {
  let notion = notionsById[notionId];
  if (!notion) {
    const snap = await getDoc(doc(db, "progressionAnglais", notionId));
    if (!snap.exists()) return;
    notion = { id: notionId, ...snap.data() };
  }
  let cours = coursById[notion.coursId];
  if (!cours) {
    const coursSnap = await getDoc(doc(db, "coursAnglais", notion.coursId));
    cours = coursSnap.exists() ? coursSnap.data() : null;
  }

  const st = statutNiveau(notion.niveau || 0);
  const isVocab = notion.type === "vocabulaire";
  const header = document.getElementById("modal-header");
  header.className = `modal-header ${isVocab ? "hdr-vocab" : "hdr-gram"}`;
  header.innerHTML = `
    <div class="modal-kicker">${isVocab ? "🔤 Vocabulaire" : "📐 Grammaire"}${cours?.titre ? ` · ${esc(cours.titre)}` : ""}</div>
    <h3>${esc(notion.label)}</h3>
    <div class="modal-level"><span class="pill ${st.cls}">${st.label}</span>${barreNiveau(notion.niveau || 0)}</div>`;

  const corps = document.getElementById("modal-corps");
  if (isVocab) {
    const v = cours?.vocabulaire?.find(x => x.mot === notion.label);
    corps.innerHTML = v
      ? `<div class="regle-box"><div class="vocab-big">${esc(v.mot)}</div><div class="vocab-big-trad">${esc(v.traduction)}</div></div>
         ${v.exemple ? `<div class="exemples-title">Exemple</div><div class="exemple-card">${esc(v.exemple)}</div>` : ""}`
      : `<div class="regle-box">${esc(notion.label)}</div>`;
  } else {
    const g = cours?.grammaire?.find(x => x.titre === notion.label);
    corps.innerHTML = g
      ? `<div class="regle-box"><div class="regle-title">La règle</div>${esc(g.explication)}</div>
         ${(g.exemples || []).length ? `<div class="exemples-title">Exemples</div>${g.exemples.map(ex => `<div class="exemple-card">${esc(ex)}</div>`).join("")}` : ""}`
      : `<div class="regle-box">${esc(notion.label)}</div>`;
  }
  const verbeEspagnol = matiereCourante === "espagnol" ? VERBES_ESPAGNOL[notion.label] : null;
  if (verbeEspagnol) corps.insertAdjacentHTML("beforeend", `<button class="btn-primary btn-block" id="btn-conjuguer-espagnol">✍️ Conjuguer à l'écrit</button>`);
  modalNotionId = notionId;
  corps.insertAdjacentHTML("beforeend", `<div id="notion-historique"></div>`);
  afficherHistoriqueNotion(notionId);
  document.getElementById("modal-exos").innerHTML = "";
  const btn = document.getElementById("btn-entrainer");
  btn.hidden = false;
  btn.disabled = false;
  if (verbeEspagnol) document.getElementById("btn-conjuguer-espagnol").addEventListener("click", () => {
    document.getElementById("modal-notion").hidden = true;
    modalNotionId = null;
    jeuConjuguerEspagnol(notionId, verbeEspagnol);
  });
  document.getElementById("modal-notion").hidden = false;
}

const SOURCES_LIBELLES = { seance: "Séance", entrainement: "Entraînement", flashcards: "Flashcards", vitesse: "Jeu de vitesse", comprehension: "Écoute" };

async function afficherHistoriqueNotion(notionId) {
  const zone = document.getElementById("notion-historique");
  try {
    const snap = await getDocs(query(collection(db, "reponsesAnglais"), where("eleve", "==", eleveCourant), where("notionId", "==", notionId)));
    if (notionId !== modalNotionId || !zone.isConnected) return;
    const lignes = snap.docs.map(d => d.data()).sort((a, b) => b.at.localeCompare(a.at));
    if (!lignes.length) {
      zone.innerHTML = `<div class="exemples-title">Historique</div><p class="muted histo-vide">Pas encore travaillée.</p>`;
      return;
    }
    const ok = lignes.filter(l => l.correct).length;
    zone.innerHTML = `<div class="exemples-title">Historique · ${ok}/${lignes.length} réussies</div>
      <div class="histo-points">${[...lignes].reverse().slice(-20).map(l => `<span class="histo-point ${l.correct ? "ok" : "ko"}" title="${esc(new Date(l.at).toLocaleDateString("fr-FR"))} · ${esc(SOURCES_LIBELLES[l.source] || l.source)}"></span>`).join("")}</div>
      <div class="histo-liste">${lignes.slice(0, 6).map(l => `<div class="histo-ligne">
        <span class="last-mark ${l.correct ? "ok" : "ko"}">${l.correct ? "✓" : "✗"}</span>
        <span class="histo-date">${esc(new Date(l.at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))}</span>
        <span class="histo-src">${esc(SOURCES_LIBELLES[l.source] || l.source)}</span>
        ${l.reponse ? `<span class="histo-rep">« ${esc(l.reponse)} »</span>` : ""}
      </div>`).join("")}</div>`;
  } catch (err) {
    console.error("Historique notion", err);
  }
}

sur("btn-entrainer", "click", async () => {
  const btn = document.getElementById("btn-entrainer");
  const zone = document.getElementById("modal-exos");
  const notionId = modalNotionId;
  btn.disabled = true;
  zone.innerHTML = `<div class="loading-exos">✍️ La prof IA prépare tes exercices…</div>`;
  try {
    const exercicesNotionAnglais = httpsCallable(functions, "exercicesNotionAnglais", { timeout: 120000 });
    const { exercices } = await exercicesNotionAnglais({ notionId, eleve: eleveCourant }).then(r => r.data);
    if (notionId !== modalNotionId) return;
    btn.hidden = true;
    zone.innerHTML = `<div class="exemples-title">Entraînement</div>`;
    let bonnes = 0, repondues = 0;
    exercices.forEach((ex) => {
      zone.appendChild(renderExercise(ex, {
        onAnswered: (correct, donnee, attendu) => {
          repondues += 1;
          if (correct) bonnes += 1;
          journaliser({ notionId, correct, source: "entrainement", question: ex.phrase || ex.question || "", reponse: donnee, attendu });
          if (repondues < exercices.length) return;
          const parfait = bonnes === exercices.length;
          const reussi = bonnes >= Math.ceil(exercices.length * 0.75);
          enregistrerReponse(notionId, reussi, { pas: parfait ? 2 : 1, source: "entrainement", journal: false }).then(loadNotions);
          const fin = document.createElement("div");
          fin.className = `today-score ${reussi ? "" : "score-low"}`;
          fin.textContent = parfait
            ? `🏆 ${bonnes}/${exercices.length} — parfait ! La notion avance de 2 crans.`
            : reussi
              ? `🎉 ${bonnes}/${exercices.length} — bien joué, la notion progresse !`
              : `${bonnes}/${exercices.length} — on la reverra bientôt, courage 💪`;
          const encore = document.createElement("button");
          encore.className = "btn-ghost-small";
          encore.textContent = "🔁 Encore une série";
          encore.addEventListener("click", () => { btn.hidden = false; btn.click(); });
          zone.append(fin, encore);
        },
      }));
    });
  } catch (err) {
    console.error(err);
    zone.innerHTML = `<p class="muted">Oups, impossible de générer les exercices. Réessaie dans un instant.</p>`;
    btn.disabled = false;
  }
});

sur("modal-close", "click", () => {
  document.getElementById("modal-notion").hidden = true;
  modalNotionId = null;
});


// ------------------------------------------------------------
// MOTIVATION : série de jours + badges
// ------------------------------------------------------------
function calculerMotivation({ reponses, seances, rows }) {
  const jours = new Set(reponses.map(r => r.date));
  let serie = 0;
  const d = new Date();
  if (!jours.has(todayISO())) d.setDate(d.getDate() - 1);
  while (jours.has(d.toISOString().slice(0, 10))) { serie += 1; d.setDate(d.getDate() - 1); }
  const maitrisees = rows.filter(n => (n.niveau || 0) >= 4).length;
  const seancesJour = seances.filter(s => !s.type || s.type === "jour");
  const meilleurJeu = Math.max(0, ...seances.filter(s => s.type === "vitesse").map(s => s.score || 0));
  const sources = new Set(reponses.map(r => r.source));
  const badges = [
    { id: "premiere", emoji: "🌱", nom: "Première séance", ok: seancesJour.length >= 1 },
    { id: "sansfaute", emoji: "🏆", nom: "Sans-faute", ok: seancesJour.some(s => s.total && s.score === s.total) },
    { id: "serie3", emoji: "🔥", nom: "3 jours d'affilée", ok: serie >= 3 },
    { id: "serie7", emoji: "⚡", nom: "7 jours d'affilée", ok: serie >= 7 },
    { id: "serie30", emoji: "👑", nom: "30 jours d'affilée", ok: serie >= 30 },
    { id: "m10", emoji: "⭐", nom: "10 notions maîtrisées", ok: maitrisees >= 10 },
    { id: "m50", emoji: "🌟", nom: "50 notions maîtrisées", ok: maitrisees >= 50 },
    { id: "m100", emoji: "💫", nom: "100 notions maîtrisées", ok: maitrisees >= 100 },
    { id: "r100", emoji: "💯", nom: "100 réponses", ok: reponses.length >= 100 },
    { id: "r500", emoji: "🚀", nom: "500 réponses", ok: reponses.length >= 500 },
    { id: "vitesse15", emoji: "🏎️", nom: "15 au jeu de vitesse", ok: meilleurJeu >= 15 },
    { id: "voix", emoji: "🎤", nom: "Première prononciation", ok: sources.has("prononciation") },
    { id: "dictee", emoji: "✍️", nom: "Première dictée", ok: sources.has("dictee") },
    { id: "controle", emoji: "📝", nom: "Premier contrôle blanc", ok: sources.has("controle") },
    { id: "chanson", emoji: "🎵", nom: "Première chanson", ok: sources.has("chanson") },
  ];
  majSerie(serie, jours.has(todayISO()));
  annoncerNouveauxBadges(badges.filter(b => b.ok).map(b => b.id), badges);
  return { serie, badges };
}

let serieCourante = 0, faitAujourdhuiCourant = false;
function majSerie(serie, faitAujourdhui) {
  serieCourante = serie;
  faitAujourdhuiCourant = faitAujourdhui;
  const el = document.getElementById("streak");
  el.hidden = serie === 0;
  el.className = `streak${faitAujourdhui ? "" : " streak-attente"}`;
  el.textContent = `🔥 ${serie}`;
  el.title = faitAujourdhui ? `${serie} jour(s) d'affilée` : `${serie} jour(s) d'affilée — fais ta séance aujourd'hui pour continuer !`;
  if (!document.getElementById("tab-accueil").hidden) renderAccueil();
}

function annoncerNouveauxBadges(obtenus, badges) {
  let vus = null;
  try { vus = JSON.parse(localStorage.getItem(`badges-vus-${eleveCourant}`) || "null"); } catch {}
  try { localStorage.setItem(`badges-vus-${eleveCourant}`, JSON.stringify(obtenus)); } catch {}
  if (!vus) return;
  obtenus.filter(id => !vus.includes(id)).forEach((id, i) => {
    const b = badges.find(x => x.id === id);
    setTimeout(() => toast(`${b.emoji} Nouveau badge : ${b.nom} !`), i * 1800);
  });
}

function toast(texte) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = texte;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("toast-out"), 3200);
  setTimeout(() => t.remove(), 3800);
}

// ------------------------------------------------------------
// MOT DU JOUR : bulle d'encouragement à la connexion, une fois par jour et par enfant
// ------------------------------------------------------------
function auHasard(liste) { return liste[Math.floor(Math.random() * liste.length)]; }
function ecartJours(isoA, isoB) { return Math.round((Date.parse(isoB + "T12:00:00") - Date.parse(isoA + "T12:00:00")) / 86400000); }
function nomMatiereMsg(e) {
  const nom = e.matiere ? (MATIERES_UI[e.matiere]?.nom || e.libelle) : e.libelle;
  return nom === "SVT" ? nom : nom.toLowerCase();
}
function deMat(m) { return /^[aeiouyhéè]/i.test(m) ? `d'${m}` : `de ${m}`; }

async function motDuJour() {
  if (estParent()) return;
  const eleve = eleveCourant;
  const auj = todayISO();
  let motMaman = null;
  try {
    const snap = await getDoc(doc(db, "echeancesRevisions", eleve));
    motMaman = snap.exists() ? snap.data().motParent || null : null;
  } catch (err) { console.error("Mot de maman", err); }
  if (eleve !== eleveCourant || estParent()) return;
  if (motMaman?.texte && lireLocal(`mot-maman-${eleve}`) !== motMaman.le) {
    ecrireLocal(`mot-maman-${eleve}`, motMaman.le);
    afficherBulleMot({ emoji: "💌", texte: motMaman.texte, signature: "Maman", duree: 15000 });
    return;
  }
  if (lireLocal(`mot-jour-${eleve}`) === auj) return;
  let reponses = [], echeances = [];
  try {
    const [repSnap, liste] = await Promise.all([
      getDocs(query(collection(db, "reponsesAnglais"), where("eleve", "==", eleve))),
      echeancesDe(eleve),
    ]);
    reponses = repSnap.docs.map(d => d.data());
    echeances = liste;
  } catch (err) { console.error("Mot du jour", err); }
  if (eleve !== eleveCourant || estParent()) return;

  const jours = new Set(reponses.map(r => r.date).filter(Boolean));
  const faitAuj = jours.has(auj);
  let serie = 0;
  const d = new Date();
  if (!faitAuj) d.setDate(d.getDate() - 1);
  while (jours.has(d.toISOString().slice(0, 10))) { serie += 1; d.setDate(d.getDate() - 1); }
  if (serie !== serieCourante) majSerie(serie, faitAuj);
  const dernier = [...jours].sort().pop();
  const pause = dernier ? ecartJours(dernier, auj) : 0;

  const msg = choisirMotDuJour({ eleve, auj, serie, faitAuj, pause, echeances });
  if (!msg) return;
  ecrireLocal(`mot-jour-${eleve}`, auj);
  if (msg.cleVue) ecrireLocal(msg.cleVue, "1");
  afficherBulleMot(msg);
}

function choisirMotDuJour({ eleve, auj, serie, faitAuj, pause, echeances }) {
  const allerA = m => m && MATIERES_UI[m] ? { label: `${MATIERES_UI[m].emoji} On y va`, matiere: m } : null;

  const aVenir = echeances.filter(e => e.debut > auj && ecartJours(auj, e.debut) <= 3).sort((a, b) => a.debut.localeCompare(b.debut))[0];
  if (aVenir) {
    const n = ecartJours(auj, aVenir.debut), m = nomMatiereMsg(aVenir);
    const quand = n === 1 ? "demain" : `dans ${n} jours`;
    return { emoji: "💪", action: allerA(aVenir.matiere), texte: auHasard([
      `Contrôle ${deMat(m)} ${quand} : on révise un peu ?`,
      `${quand[0].toUpperCase() + quand.slice(1)}, c'est ${m} ! 10 minutes maintenant, et tu seras prête.`,
      `On attaque les révisions ${deMat(m)} ? Tu vas assurer !`,
    ]) };
  }

  const fini = echeances.filter(e => e.fin < auj && ecartJours(e.fin, auj) <= 3 && lireLocal(`mot-ctrl-${eleve}-${e.debut}-${e.matiere || e.libelle}`) !== "1")
    .sort((a, b) => b.fin.localeCompare(a.fin))[0];
  if (fini) {
    const m = nomMatiereMsg(fini);
    return { emoji: "🍀", cleVue: `mot-ctrl-${eleve}-${fini.debut}-${fini.matiere || fini.libelle}`, texte: auHasard([
      `J'espère que ton contrôle ${deMat(m)} s'est bien passé !`,
      `Alors, ce contrôle ${deMat(m)} ? Quoi qu'il arrive, tu as bien travaillé.`,
      `Contrôle ${deMat(m)} derrière toi : bravo pour tes révisions !`,
    ]) };
  }

  const enCours = echeances.find(e => e.debut <= auj && e.fin >= auj);
  if (enCours) {
    const m = nomMatiereMsg(enCours);
    return { emoji: "✨", action: allerA(enCours.matiere), texte: auHasard([
      `C'est la semaine du contrôle ${deMat(m)} : courage, tu es prête !`,
      `Semaine du contrôle ${deMat(m)} ! Un petit tour de révision pour être au top ?`,
    ]) };
  }

  if (pause >= 3) return { emoji: "🌈", texte: auHasard([
    "Contente de te revoir ! On reprend en douceur ?",
    "Te revoilà ! Une petite séance pour se remettre dans le bain ?",
  ]) };

  const PALIERS = { 3: "3 jours de suite, la flamme est allumée !", 7: "Une semaine entière de suite, c'est énorme !", 14: "14 jours de suite, quelle régularité !", 30: "30 jours de suite ! Tu es une championne 👑", 50: "50 jours de suite, incroyable !", 100: "100 jours de suite !!! Légendaire 🏆" };
  if (faitAuj && PALIERS[serie]) return { emoji: "🎉", texte: `Bravo ! ${PALIERS[serie]}` };
  if (serie >= 2 && faitAuj) return { emoji: "🔥", texte: auHasard([
    `Bravo, ${serie} jours de suite ! Ne lâche rien.`,
    `${serie} jours d'affilée, tu assures !`,
  ]) };
  if (serie >= 2) return { emoji: "🔥", texte: auHasard([
    `${serie} jours de suite ! Une petite séance aujourd'hui pour garder ta flamme ?`,
    `Ta série de ${serie} jours t'attend : 10 minutes et c'est gagné !`,
  ]) };

  const jour = new Date().getDay();
  if (jour === 3) return { emoji: "☀️", texte: "C'est mercredi ! Un petit quart d'heure et le reste de la journée est à toi." };
  if (jour === 5) return { emoji: "🎈", texte: "Vendredi ! Une dernière petite séance avant le week-end ?" };
  if (jour === 0 || jour === 6) return { emoji: "🌻", texte: "Bon week-end ! Même 5 minutes, ça compte." };
  return { emoji: "👋", texte: auHasard([
    "Contente de te voir ! On choisit une matière ?",
    "Prête pour 10 minutes de révision ? C'est parti !",
    "Petit à petit, tu progresses : continue comme ça !",
  ]) };
}

function afficherBulleMot({ emoji, texte, action, signature, duree }) {
  document.querySelector(".mot-jour")?.remove();
  const b = document.createElement("div");
  b.className = `mot-jour${signature ? " mot-jour-maman" : ""}`;
  b.setAttribute("role", "status");
  b.innerHTML = `<span class="mot-jour-emoji">${emoji}</span><span class="mot-jour-texte">${esc(texte)}${signature ? `<span class="mot-jour-signe">${esc(signature)} 💕</span>` : ""}</span>${action ? `<button class="mot-jour-btn">${esc(action.label)}</button>` : ""}`;
  document.body.appendChild(b);
  let parti = false;
  const fermer = () => {
    if (parti) return;
    parti = true;
    ["scroll", "wheel", "touchmove"].forEach(ev => window.removeEventListener(ev, fermer, true));
    b.classList.add("mot-jour-out");
    setTimeout(() => b.remove(), 450);
  };
  setTimeout(() => {
    if (parti) return;
    ["scroll", "wheel", "touchmove"].forEach(ev => window.addEventListener(ev, fermer, { capture: true, passive: true }));
  }, 600);
  setTimeout(fermer, duree || (action ? 9000 : 6500));
  b.addEventListener("click", (e) => {
    if (action && e.target.closest(".mot-jour-btn")) {
      choisirContexte(eleveCourant, action.matiere);
      document.querySelector(`.tab-btn[data-tab="${CIBLE_MATIERE[action.matiere] || "today"}"]`)?.click();
    }
    fermer();
  });
}

function htmlBadges({ serie, badges }) {
  const n = badges.filter(b => b.ok).length;
  return `<h3 class="section-title">🏅 Badges <span>${n}/${badges.length}</span>${serie ? ` <span class="serie-pill">🔥 ${serie} jour${serie > 1 ? "s" : ""} d'affilée</span>` : ""}</h3>
    <div class="badges">${badges.map(b => `<div class="badge${b.ok ? " ok" : ""}" title="${esc(b.nom)}"><span class="badge-emoji">${b.ok ? b.emoji : "🔒"}</span><span class="badge-nom">${esc(b.nom)}</span></div>`).join("")}</div>`;
}

// ------------------------------------------------------------
// S'ENTRAÎNER : phrases d'exemple des cours (prononciation, dictée)
// ------------------------------------------------------------
function phrasesEntrainement(n = 8, idsFiltre = null) {
  const pool = [];
  Object.values(notionsById).forEach(no => {
    if (idsFiltre && !idsFiltre.has(no.id)) return;
    const cours = coursById[no.coursId];
    if (!cours) return;
    const ex = no.type === "vocabulaire"
      ? [cours.vocabulaire?.find(x => x.mot === no.label)?.exemple]
      : (cours.grammaire?.find(x => x.titre === no.label)?.exemples || []);
    ex.filter(Boolean).forEach(texte => {
      const nb = texte.split(/\s+/).length;
      if (nb >= 3 && nb <= 16) pool.push({ notionId: no.id, texte, niveau: no.niveau || 0, rate: no.dernierResultat === false ? 1 : 0 });
    });
  });
  const tries = melanger(pool).sort((a, b) => (b.rate - a.rate) || (a.niveau - b.niveau)).slice(0, n * 3);
  return melanger(tries).slice(0, n);
}

function motsDe(s) { return normaliser(s).split(" ").filter(Boolean); }

// Découpe le texte attendu d'un exercice "ordre par étapes" en retrouvant chaque étape
// connue (ex.mots) dans ex.reponse, plutôt que de couper bêtement sur "|" : une étape
// peut elle-même contenir un "|" (ex. "768 | événement"), ce qui rendrait un simple split ambigu.
function etapesAttendues(reponse, mots) {
  const texte = String(reponse || "");
  const valides = (mots || []).filter(Boolean);
  if (valides.length) {
    const echap = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const trouves = texte.match(new RegExp(valides.map(echap).join("|"), "g")) || [];
    if (trouves.length === valides.length) return trouves;
  }
  return texte.split("|").map((s) => s.trim());
}

function comparerMots(attendu, donne) {
  const restant = motsDe(donne);
  const resultat = motsDe(attendu).map(m => {
    const i = restant.indexOf(m);
    if (i >= 0) { restant.splice(i, 1); return { m, ok: true }; }
    return { m, ok: false };
  });
  return { resultat, taux: resultat.length ? resultat.filter(x => x.ok).length / resultat.length : 0 };
}

function dire(texte, rate = 0.95, langue = langueMatiere(matiereCourante)) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  const v = voixPour(langue);
  if (v) u.voice = v;
  u.lang = v?.lang || CODES_LANGUE[langue] || "fr-FR";
  u.rate = rate;
  speechSynthesis.speak(u);
}

function finEntrainement(corps, titre, bonnes, total, relancer) {
  corps.querySelector(".game-body").innerHTML = `<div class="today-score${bonnes / total >= 0.7 ? "" : " score-low"}">${titre} : ${bonnes}/${total}</div>
    <button class="btn-primary btn-block" id="tr-encore">🔁 Encore une série</button>`;
  corps.querySelector("#tr-encore").addEventListener("click", relancer);
  loadNotions();
}

// PRONONCIATION
sur("btn-pron", "click", lancerPrononciation);

function lancerPrononciation() {
  const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  const corps = ouvrirLibre(`<div class="game-head hdr-pron"><div class="modal-kicker">🎤 Prononciation</div><h3 id="pr-compteur"></h3></div><div class="game-body"></div>`);
  if (!Reco) {
    corps.querySelector(".game-body").innerHTML = `<div class="panel-info">La reconnaissance vocale n'est pas disponible sur ce navigateur. Utilise Chrome (ordinateur ou Android) ou Safari sur un iPhone récent.</div>`;
    return;
  }
  const phrases = phrasesEntrainement(8);
  if (!phrases.length) { corps.querySelector(".game-body").innerHTML = `<div class="panel-info">Ajoute d'abord un cours 📸</div>`; return; }
  let i = 0, bonnes = 0;
  const afficher = () => {
    if (i >= phrases.length) return finEntrainement(corps, "🎤 Phrases bien prononcées", bonnes, phrases.length, lancerPrononciation);
    const p = phrases[i];
    corps.querySelector("#pr-compteur").textContent = `${i + 1} / ${phrases.length}`;
    corps.querySelector(".game-body").innerHTML = `
      <div class="pr-phrase">${motsCliquables(p.texte)}</div>
      <div class="pr-actions">
        <button class="btn-ghost-small" id="pr-ecouter">🔊 Écouter le modèle</button>
        <button class="pr-micro" id="pr-micro">🎤</button>
      </div>
      <div class="pr-etat muted" id="pr-etat">Appuie sur le micro et lis la phrase à voix haute.</div>
      <div id="pr-resultat"></div>`;
    corps.querySelector("#pr-ecouter").addEventListener("click", () => dire(p.texte));
    let essais = 0;
    corps.querySelector("#pr-micro").addEventListener("click", (e) => {
      const micro = e.currentTarget;
      const reco = new Reco();
      reco.lang = "en-GB";
      reco.interimResults = false;
      reco.maxAlternatives = 3;
      micro.classList.add("ecoute");
      corps.querySelector("#pr-etat").textContent = "Je t'écoute…";
      reco.onresult = (ev) => {
        const alternatives = [...ev.results[0]].map(a => a.transcript);
        const meilleur = alternatives.map(t => ({ t, ...comparerMots(p.texte, t) })).sort((a, b) => b.taux - a.taux)[0];
        essais += 1;
        const ok = meilleur.taux >= 0.8;
        const fini = ok || essais >= 3;
        corps.querySelector("#pr-etat").textContent = "";
        corps.querySelector("#pr-resultat").innerHTML = `
          <div class="pr-mots">${meilleur.resultat.map(x => `<span class="${x.ok ? "pm-ok" : "pm-ko"}">${esc(x.m)}</span>`).join(" ")}</div>
          <div class="pr-entendu">J'ai entendu : « ${esc(meilleur.t)} »</div>
          <div class="pr-verdict ${ok ? "ok" : "ko"}">${ok ? "✅ Bien prononcé !" : fini ? "On passe à la suite, cette phrase reviendra." : "🔁 Pas tout à fait : écoute le modèle et réessaie (mots en rouge)."}</div>
          ${fini ? `<button class="btn-primary btn-block" id="pr-suivant">Phrase suivante →</button>` : ""}`;
        if (fini) {
          enregistrerReponse(p.notionId, ok, { source: "prononciation", question: p.texte, reponse: meilleur.t });
          if (ok) bonnes += 1;
          corps.querySelector("#pr-suivant").addEventListener("click", () => { i += 1; afficher(); });
        }
      };
      reco.onerror = (ev) => {
        corps.querySelector("#pr-etat").textContent = ev.error === "not-allowed"
          ? "Autorise l'accès au micro dans le navigateur, puis réessaie."
          : "Je n'ai rien entendu, réessaie.";
      };
      reco.onend = () => { micro.classList.remove("ecoute"); };
      reco.start();
    });
  };
  afficher();
}

// DICTÉE
sur("btn-dictee", "click", () => lancerDictee());

function lancerDictee(idsFiltre = null) {
  const phrases = phrasesEntrainement(6, idsFiltre);
  const corps = ouvrirLibre(`<div class="game-head hdr-dictee"><div class="modal-kicker">✍️ Dictée</div><h3 id="di-compteur"></h3></div><div class="game-body"></div>`);
  if (!phrases.length) { corps.querySelector(".game-body").innerHTML = `<div class="panel-info">Ajoute d'abord un cours 📸</div>`; return; }
  let i = 0, bonnes = 0;
  const afficher = () => {
    if (i >= phrases.length) return finEntrainement(corps, "✍️ Phrases sans faute", bonnes, phrases.length, () => lancerDictee(idsFiltre));
    const p = phrases[i];
    corps.querySelector("#di-compteur").textContent = `${i + 1} / ${phrases.length}`;
    corps.querySelector(".game-body").innerHTML = `
      <div class="pr-actions">
        <button class="pr-micro di-play" id="di-play">🔊</button>
        <button class="btn-ghost-small" id="di-lent">🐢 Plus lentement</button>
      </div>
      <textarea id="di-saisie" class="di-saisie" rows="2" placeholder="Écris ce que tu entends…" autocapitalize="off" spellcheck="false"></textarea>
      <button class="btn-primary btn-block" id="di-valider">Valider</button>
      <div id="di-resultat"></div>`;
    corps.querySelector("#di-play").addEventListener("click", () => dire(p.texte));
    corps.querySelector("#di-lent").addEventListener("click", () => dire(p.texte, 0.65));
    setTimeout(() => dire(p.texte), 300);
    corps.querySelector("#di-valider").addEventListener("click", (e) => {
      const saisie = corps.querySelector("#di-saisie").value.trim();
      if (!saisie) return;
      const { resultat, taux } = comparerMots(p.texte, saisie);
      const ok = taux === 1 && motsDe(saisie).length === motsDe(p.texte).length;
      if (ok) bonnes += 1;
      enregistrerReponse(p.notionId, ok, { source: "dictee", question: p.texte, reponse: saisie });
      e.currentTarget.remove();
      corps.querySelector("#di-saisie").disabled = true;
      corps.querySelector("#di-resultat").innerHTML = `
        <div class="pr-verdict ${ok ? "ok" : "ko"}">${ok ? "✅ Parfait !" : `${Math.round(taux * 100)} % des mots justes`}</div>
        <div class="di-correction"><span class="muted">La phrase :</span> ${resultat.map(x => `<span class="${x.ok ? "pm-ok" : "pm-ko"}">${esc(x.m)}</span>`).join(" ")}</div>
        <button class="btn-primary btn-block" id="di-suivant">Phrase suivante →</button>`;
      corps.querySelector("#di-suivant").addEventListener("click", () => { i += 1; afficher(); });
    });
  };
  afficher();
}

// CONTRÔLE BLANC
sur("btn-controle", "click", async () => {
  if (!Object.keys(coursById).length) await loadNotions();
  const cours = Object.entries(coursById).filter(([, c]) => c.statut !== "attente").sort((a, b) => (b[1].dateAjout || "").localeCompare(a[1].dateAjout || ""));
  const chapitres = chapitresDe().filter(g => g.titre && g.cours.filter(([, c]) => c.statut !== "attente").length > 1);
  const corps = ouvrirLibre(`<div class="game-head hdr-controle"><div class="modal-kicker">📝 Contrôle blanc</div><h3>Quel cours réviser ?</h3></div>
    <div class="game-body">${chapitres.map(g => {
      const ids = g.cours.filter(([, c]) => c.statut !== "attente").map(([id]) => id);
      return `<button class="cours-choix" data-chap="${esc(ids.join(","))}" data-titre="${esc(g.titre)}"><span>📂 Tout le chapitre « ${esc(g.titre)} »</span><span class="muted">${ids.length} cours</span></button>`;
    }).join("")}${cours.length ? cours.map(([id, c]) => `<button class="cours-choix" data-cours="${esc(id)}"><span>${esc(c.titre)}</span><span class="muted">${(c.vocabulaire || []).length} ${ui().savoirCourt} · ${(c.grammaire || []).length} ${ui().regleCourt}</span></button>`).join("") : `<div class="panel-info">Ajoute d'abord un cours 📸</div>`}</div>`);
  corps.querySelectorAll("[data-cours]").forEach(b => b.addEventListener("click", () => lancerControle(b.dataset.cours)));
  corps.querySelectorAll("[data-chap]").forEach(b => b.addEventListener("click", () => lancerControle(b.dataset.chap.split(","), b.dataset.titre)));
});

async function lancerControle(cible, titreForce = "") {
  const ids = Array.isArray(cible) ? cible : [cible];
  const coursId = ids[0];
  const chapitre = ids.length > 1;
  const corps = ouvrirLibre(`<div class="game-head hdr-controle"><div class="modal-kicker">📝 ${chapitre ? "Quiz du chapitre" : "Quiz du cours"}</div><h3>${esc(titreForce || coursById[coursId]?.titre || "")}</h3></div>
    <div class="game-body"><div class="loading-exos">✍️ La prof IA prépare ton contrôle… (environ une minute)</div></div>`);
  try {
    const controleCoursAnglais = httpsCallable(functions, "controleCoursAnglais", { timeout: 240000 });
    const { exercices } = await controleCoursAnglais({ coursId, coursIds: ids, eleve: eleveCourant }).then(r => r.data);
    const body = corps.querySelector(".game-body");
    body.innerHTML = `<p class="muted">${exercices.length} questions, comme en classe. Les explications s'affichent après chaque réponse.</p>`;
    let repondues = 0, bonnes = 0;
    const erreurs = [];
    exercices.forEach((ex, idx) => {
      const titre = document.createElement("div");
      titre.className = "exemples-title";
      titre.textContent = `Question ${idx + 1}`;
      body.appendChild(titre);
      body.appendChild(renderExercise(ex, {
        onAnswered: (correct, donnee, attendu) => {
          repondues += 1;
          if (correct) bonnes += 1; else if (ex.notionId) erreurs.push(ex.notionId);
          if (ex.notionId) enregistrerReponse(ex.notionId, correct, { source: "controle", question: ex.phrase || ex.question || "", reponse: donnee, attendu });
          else journaliser({ correct, source: "controle", question: ex.question || "", reponse: donnee, attendu });
          if (repondues < exercices.length) return;
          const note = Math.round(bonnes / exercices.length * 20 * 2) / 2;
          const fin = document.createElement("div");
          fin.className = "bilan";
          fin.innerHTML = `<div class="bilan-head"><div class="bilan-score">${String(note).replace(".", ",")}<span>/20</span></div>
            <div><div class="bilan-msg">${note >= 16 ? "🏆 Prête pour le contrôle !" : note >= 12 ? "👍 Bien, encore un petit effort" : "💪 À retravailler avant le contrôle"}</div>
            <div class="bilan-sub">${bonnes} bonnes réponses sur ${exercices.length}</div></div></div>
            ${erreurs.length ? `<div class="exemples-title">À revoir</div><div class="bilan-erreurs">${[...new Set(erreurs)].map(id => `<button class="bilan-erreur" data-revoir="${esc(id)}"><span>${esc(notionsById[id]?.label || id)}</span><span class="bilan-go">💡 Revoir</span></button>`).join("")}</div>` : ""}
            <div class="bilan-actions"><button class="btn-primary" id="ct-refaire">🔁 Un autre quiz sur ce ${chapitre ? "chapitre" : "cours"}</button></div>`;
          body.appendChild(fin);
          fin.querySelectorAll("[data-revoir]").forEach(b => b.addEventListener("click", () => openNotionModal(b.dataset.revoir)));
          fin.querySelector("#ct-refaire").addEventListener("click", () => lancerControle(ids, titreForce));
          fin.scrollIntoView({ behavior: "smooth", block: "center" });
          loadNotions();
        },
      }));
    });
  } catch (err) {
    console.error(err);
    corps.querySelector(".game-body").innerHTML = `<div class="panel-info">❌ Impossible de préparer le contrôle. Réessaie dans un instant.</div>`;
  }
}

// ------------------------------------------------------------
// DICTÉE — la dernière liste importée = dictée de la semaine, les précédentes en archives
// ------------------------------------------------------------
let dicteeChoisie = null;
let dicteeEtat = null;
let dicteeMinuteur = null;

const ARTICLE_DEBUT = /^(l['’]|le |la |les |un |une |des |du |de |d['’])/i;
function sansArticle(m) { return String(m).replace(ARTICLE_DEBUT, "").trim(); }
function bonneEcriture(attendu, saisie) {
  const s = normaliser(saisie);
  return s === normaliser(attendu) || s === normaliser(sansArticle(attendu));
}
// Diff lettre à lettre entre ce que l'enfant a écrit et le mot correct, pour montrer la vraie faute
// (et pas un rappel générique des pièges habituels). Compare contre la forme la plus proche
// (avec ou sans article) pour ne pas afficher l'article entier comme "manquant" à tort.
function htmlDiffEcriture(mot, saisie) {
  const propre = String(saisie || "").trim();
  if (!propre) return "";
  const cibleAvecArticle = normaliser(mot).length - normaliser(propre).length;
  const cibleSansArticle = normaliser(sansArticle(mot)).length - normaliser(propre).length;
  const cible = Math.abs(cibleSansArticle) < Math.abs(cibleAvecArticle) ? sansArticle(mot) : mot;
  const a = propre, b = cible;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i][j] = a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  }
  let i = a.length, j = b.length;
  const ops = [];
  while (i > 0 && j > 0) {
    if (a[i - 1].toLowerCase() === b[j - 1].toLowerCase()) { ops.push({ t: a[i - 1] === b[j - 1] ? "eg" : "maj", c: b[j - 1] }); i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) { ops.push({ t: "en-trop", c: a[i - 1] }); i--; }
    else { ops.push({ t: "manque", c: b[j - 1] }); j--; }
  }
  while (i > 0) ops.push({ t: "en-trop", c: a[--i] });
  while (j > 0) ops.push({ t: "manque", c: b[--j] });
  ops.reverse();
  const correct = ops.filter(o => o.t !== "en-trop").map(o => o.t === "eg" ? esc(o.c) : `<b class="piege">${esc(o.c)}</b>`).join("");
  const ecrit = ops.filter(o => o.t !== "manque").map(o => o.t === "eg" ? esc(o.c) : `<b class="piege">${esc(o.c)}</b>`).join("");
  return `<div class="dic-diff-ligne"><span class="dic-diff-label">Tu as écrit</span> ${ecrit || "<i>(rien)</i>"}</div>
    <div class="dic-diff-ligne"><span class="dic-diff-label">Il fallait écrire</span> ${correct}</div>`;
}
function estArticle(m, s, i) {
  return i === 0 && m.syllabes.length > 1 && (/['’]$/.test(s) || m.mot.startsWith(s + " "));
}

function htmlSyllabes(m) {
  if (!m.syllabes) return `<span class="syl syl-0">${esc(m.mot)}</span>`;
  let k = 0;
  return m.syllabes.map((s, i) => estArticle(m, s, i)
    ? `<span class="syl syl-art">${esc(s)}</span>${/['’]$/.test(s) ? "" : " "}`
    : `<span class="syl syl-${k++ % 2}">${esc(s)}</span>`).join("");
}

function htmlPieges(m) {
  if (!m.pieges) return esc(m.mot);
  return esc(m.pieges).replace(/\[([^\]]+)\]/g, `<b class="piege">$1</b>`);
}

function dateCourte(iso) {
  return iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
}

async function loadDictee() {
  const el = document.getElementById("dictee-contenu");
  const eleve = eleveCourant;
  const encore = () => eleve === eleveCourant && matiereCourante === "dictee";
  let coursSnap, progSnap, repSnap;
  try {
    [coursSnap, progSnap, repSnap] = await Promise.all([
      getDocs(query(collection(db, "coursAnglais"), where("eleve", "==", eleve))),
      getDocs(query(collection(db, "progressionAnglais"), where("eleve", "==", eleve))),
      getDocs(query(collection(db, "reponsesAnglais"), where("eleve", "==", eleve))),
    ]);
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger la dictée. Recharge la page.</div>`;
    return;
  }
  if (!encore()) return;
  const dicteesEnAttente = coursSnap.docs.filter(d => d.data().matiere === "dictee" && d.data().statut === "attente").length;
  const dictees = coursSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => c.matiere === "dictee" && c.statut !== "attente")
    .sort((a, b) => (b.dateAjout || "").localeCompare(a.dateAjout || ""));
  notionsById = {};
  progSnap.forEach(d => { const x = d.data(); if (x.matiere === "dictee") notionsById[d.id] = { id: d.id, ...x }; });
  coursById = Object.fromEntries(dictees.map(c => [c.id, c]));
  if (!dictees.length) {
    el.innerHTML = dicteesEnAttente
      ? `<div class="panel-info">⏳ Ta dictée est en préparation — tu la retrouveras ici bientôt.</div>`
      : `<div class="panel-info">Pas encore de dictée — va dans <strong>+ Une dictée</strong> et prends ta liste de mots en photo 📸</div>`;
    return;
  }
  const cours = dictees.find(c => c.id === dicteeChoisie) || dictees[0];
  if (!cours.prepa) {
    el.innerHTML = `<div class="panel-info">✨ Je prépare tes mots (syllabes, pièges, jeux)… environ 30 secondes.</div>`;
    try {
      const preparerDictee = httpsCallable(functions, "preparerDictee", { timeout: 180000 });
      cours.prepa = (await preparerDictee({ eleve, coursId: cours.id })).data.prepa || {};
    } catch (err) {
      console.error(err);
      cours.prepa = {};
    }
    if (!encore()) return;
  }
  const motDe = (c, v, index) => {
    const p = c.prepa?.[v.mot] || {};
    const n = Object.values(notionsById).find(x => x.coursId === c.id && x.label === v.mot);
    return {
      index, mot: v.mot, sens: p.sens || v.traduction || "", syllabes: p.syllabes || null, pieges: p.pieges || null,
      erreurs: p.erreurs || [], phrase: p.phrase || "", prioritaire: !!v.prioritaire,
      notionId: n?.id || null, niveau: n?.niveau || 0, dernierResultat: n?.dernierResultat ?? null,
    };
  };
  const tous = (cours.vocabulaire || []).map((v, index) => motDe(cours, v, index));
  const nbFluo = tous.filter(m => m.prioritaire).length;
  const fluoSeul = nbFluo > 0 && cours.listeComplete !== true;
  const archive = cours.id !== dictees[0].id;
  // Mots ratés au moins une fois dans une dictée plus ancienne et pas encore sus : ils reviennent cette semaine.
  const dejaRates = new Set(repSnap.docs.map(d => d.data()).filter(r => r.matiere === "dictee" && r.correct === false && r.notionId).map(r => r.notionId));
  const vusIci = new Set(tous.map(m => normaliser(m.mot)));
  const repris = archive ? [] : dictees.filter(c => c.id !== cours.id && (c.dateAjout || "") < (cours.dateAjout || "")).flatMap(c =>
    (c.vocabulaire || []).map((v, index) => ({ ...motDe(c, v, index), reprise: true, origine: c.titre }))
      .filter(m => m.notionId && dejaRates.has(m.notionId) && m.niveau < 3 && !vusIci.has(normaliser(m.mot)) && vusIci.add(normaliser(m.mot))));
  // `mots` = uniquement la liste de la semaine : les reprises des dictées précédentes ont leur
  // propre zone de jeux plus bas (dicteeEtat.repris), pour ne pas rogner le temps sur les mots du jour.
  const mots = fluoSeul ? tous.filter(m => m.prioritaire) : tous;
  dicteeEtat = { cours, tous, mots, repris };
  const sus = mots.filter(m => m.niveau >= 3).length;
  const archives = dictees.filter(c => c.id !== cours.id);
  const boutonsJeux = (prefixeData) => `<div class="dic-jeux">
      <button class="dic-jeu dj-apprendre" data-${prefixeData}="apprendre"><span class="tc-emoji">📖</span><span class="tc-title">Apprendre mes mots</span><span class="tc-sub">Syllabes, pièges, puis j'écris</span></button>
      <button class="dic-jeu dj-ecoute" data-${prefixeData}="ecoute"><span class="tc-emoji">🎧</span><span class="tc-title">J'écoute, j'écris</span><span class="tc-sub">Le mot est lu, je l'écris</span></button>
      <button class="dic-jeu dj-bonmot" data-${prefixeData}="bonmot"><span class="tc-emoji">🔍</span><span class="tc-title">Le bon mot</span><span class="tc-sub">Trouve la bonne écriture</span></button>
      <button class="dic-jeu dj-lettres" data-${prefixeData}="lettres"><span class="tc-emoji">🧩</span><span class="tc-title">Mot en morceaux</span><span class="tc-sub">Remets les morceaux dans l'ordre</span></button>
      <button class="dic-jeu dj-flash" data-${prefixeData}="flash"><span class="tc-emoji">⚡</span><span class="tc-title">Mot flash</span><span class="tc-sub">Je regarde, il disparaît, je l'écris</span></button>
      <button class="dic-jeu dj-phrases" data-${prefixeData}="phrases"><span class="tc-emoji">✍️</span><span class="tc-title">Petites phrases</span><span class="tc-sub">Comme le jour de la dictée</span></button>
    </div>`;

  el.innerHTML = `${dicteesEnAttente ? `<div class="panel-info">⏳ Une nouvelle dictée est en préparation. En attendant, tu travailles celle-ci.</div>` : ""}
    <div class="dic-hero${archive ? " dic-hero-archive" : ""}">
      <div class="dic-kicker">${archive ? "📦 Ancienne dictée" : "📝 Dictée de la semaine"}</div>
      <h2>${esc(cours.titre)}</h2>
      <div class="dic-sub">${esc(dateCourte(cours.dateAjout))} · ${mots.length} mot${mots.length > 1 ? "s" : ""} à apprendre${fluoSeul ? " (les mots surlignés)" : ""}</div>
      <div class="dic-jauge"><span style="width:${mots.length ? Math.round(sus / mots.length * 100) : 0}%"></span></div>
      <div class="dic-jauge-txt">${sus} / ${mots.length} mots bien sus</div>
      ${nbFluo ? `<div class="dic-toggle">
        <button data-liste="fluo" class="${fluoSeul ? "on" : ""}">⭐ Mots surlignés (${nbFluo})</button>
        <button data-liste="tout" class="${fluoSeul ? "" : "on"}">📋 Toute la liste (${tous.length})</button></div>`
        : `<div class="dic-astuce">Aucun mot surligné repéré : touche ⭐ à côté d'un mot pour le marquer.</div>`}
      ${archive ? `<button class="dic-retour" id="dic-retour">← Revenir à la dictée de la semaine</button>` : ""}
    </div>
    ${boutonsJeux("jeu")}
    <h3 class="section-title">📋 Mes mots <span>${tous.length}</span></h3>
    <div class="dic-mots">${tous.map(m => {
      const hors = fluoSeul && !m.prioritaire;
      const st = statutNiveau(m.niveau);
      return `<div class="dic-mot${hors ? " hors" : ""}">
        <button class="dic-mot-main" data-voir="${m.index}"><span class="dic-mot-syl">${htmlSyllabes(m)}</span>${m.sens ? `<span class="dic-mot-sens">${esc(m.sens)}</span>` : ""}</button>
        ${hors ? "" : `<span class="pill ${st.cls}">${m.niveau >= 3 ? "Su" : m.dernierResultat === null ? "Nouveau" : "En cours"}</span>`}
        <button class="dic-icone" data-dire="${m.index}" title="Écouter">🔊</button>
        <button class="dic-icone dic-star${m.prioritaire ? " on" : ""}" data-star="${m.index}" title="${m.prioritaire ? "Retirer des mots surlignés" : "Marquer comme surligné"}">⭐</button>
      </div>`;
    }).join("")}</div>
    <div id="dic-erreur" class="dic-astuce" hidden></div>
    ${repris.length ? `<h3 class="section-title">🔁 Réviser mes erreurs <span>${repris.length}</span></h3>
      <p class="muted dic-repris-info">Des mots qui t'ont piégée avant, dans d'autres dictées : ils restent ici jusqu'à ce que tu les saches, séparément des mots de la semaine.</p>
      ${boutonsJeux("jeu-erreurs")}
      <div class="dic-mots">${repris.map((m, k) => `<div class="dic-mot dic-mot-repris">
        <button class="dic-mot-main" data-voir-repris="${k}"><span class="dic-mot-syl">${htmlSyllabes(m)}</span><span class="dic-mot-sens">${esc(m.origine)}</span></button>
        <span class="pill ${statutNiveau(m.niveau).cls}">À revoir</span>
        <button class="dic-icone" data-dire-repris="${k}" title="Écouter">🔊</button>
      </div>`).join("")}</div>` : ""}
    ${archives.length ? `<h3 class="section-title">📦 Dictées précédentes <span>${archives.length}</span></h3>
      ${archives.map(c => `<details class="dic-archive"><summary><b>${esc(c.titre)}</b> <span class="muted">· ${esc(dateCourte(c.dateAjout))} · ${(c.vocabulaire || []).length} mots</span></summary>
        <div class="dic-archive-mots">${(c.vocabulaire || []).map(v => `<span class="${v.prioritaire ? "fluo" : ""}">${esc(v.mot)}</span>`).join("")}</div>
        <button class="btn-ghost-small" data-retravailler="${esc(c.id)}">🔁 Retravailler cette dictée</button></details>`).join("")}` : ""}`;

  el.querySelectorAll("[data-jeu]").forEach(b => b.addEventListener("click", () => lancerJeuDictee(b.dataset.jeu)));
  el.querySelectorAll("[data-jeu-erreurs]").forEach(b => b.addEventListener("click", () => lancerJeuDictee(b.dataset.jeuErreurs, repris)));
  el.querySelectorAll("[data-voir]").forEach(b => b.addEventListener("click", () => {
    const m = tous[Number(b.dataset.voir)];
    const liste = ordreApprentissage();
    const i = liste.indexOf(m);
    apprendreMots(i >= 0 ? liste : [m], Math.max(i, 0));
  }));
  el.querySelectorAll("[data-voir-repris]").forEach(b => b.addEventListener("click", () => apprendreMots(ordreApprentissage(repris), Math.max(0, ordreApprentissage(repris).indexOf(repris[Number(b.dataset.voirRepris)])))));
  el.querySelectorAll("[data-dire-repris]").forEach(b => b.addEventListener("click", () => dire(repris[Number(b.dataset.direRepris)].mot, 0.8, "fr")));
  el.querySelectorAll("[data-dire]").forEach(b => b.addEventListener("click", () => dire(tous[Number(b.dataset.dire)].mot, 0.8, "fr")));
  el.querySelectorAll("[data-star]").forEach(b => b.addEventListener("click", () => basculerFluo(tous[Number(b.dataset.star)], b)));
  el.querySelectorAll("[data-liste]").forEach(b => b.addEventListener("click", () => choisirListe(b.dataset.liste === "tout")));
  el.querySelectorAll("[data-retravailler]").forEach(b => b.addEventListener("click", () => { dicteeChoisie = b.dataset.retravailler; loadDictee(); window.scrollTo({ top: 0, behavior: "smooth" }); }));
  el.querySelector("#dic-retour")?.addEventListener("click", () => { dicteeChoisie = null; loadDictee(); });
}

function erreurDictee(err) {
  console.error(err);
  const el = document.getElementById("dic-erreur");
  if (el) { el.hidden = false; el.textContent = `❌ Modification non enregistrée (${err.code || err.message}). Réessaie.`; }
}

async function basculerFluo(m, btn) {
  const { cours } = dicteeEtat;
  btn.disabled = true;
  const vocabulaire = (cours.vocabulaire || []).map((v, i) => {
    if (i !== m.index) return v;
    const copie = { ...v };
    if (m.prioritaire) delete copie.prioritaire; else copie.prioritaire = true;
    return copie;
  });
  try {
    await updateDoc(doc(db, "coursAnglais", cours.id), { vocabulaire });
    if (m.notionId) await updateDoc(doc(db, "progressionAnglais", m.notionId), { prioritaire: !m.prioritaire });
    loadDictee();
  } catch (err) {
    btn.disabled = false;
    erreurDictee(err);
  }
}

async function choisirListe(complete) {
  try {
    await updateDoc(doc(db, "coursAnglais", dicteeEtat.cours.id), { listeComplete: complete });
    loadDictee();
  } catch (err) {
    erreurDictee(err);
  }
}

// Mots les moins sus d'abord (ratés la dernière fois en tête), mélangés à niveau égal.
function serieDictee(filtre = () => true, n = 10, source = dicteeEtat.mots) {
  const rang = m => (m.dernierResultat === false ? -1 : m.niveau);
  return melanger(source.filter(filtre)).sort((a, b) => rang(a) - rang(b)).slice(0, n);
}

function noterMot(m, correct, { pas = 1, source, question = "", reponse = "" }) {
  if (m.notionId) enregistrerReponse(m.notionId, correct, { pas, source, question: question || m.mot, reponse });
}

// Ordre des cartes : ratés la dernière fois, puis les moins sus ; les mots déjà sus seulement s'il ne reste qu'eux.
function ordreApprentissage(liste = dicteeEtat.mots) {
  const rang = m => (m.dernierResultat === false ? -1 : m.niveau);
  const aSavoir = liste.filter(m => m.niveau < 3);
  return [...(aSavoir.length ? aSavoir : liste)].sort((a, b) => rang(a) - rang(b));
}

// `source` : mots de la semaine par défaut, ou la liste des reprises (mots à réviser), pour que
// les deux restent des temps de jeu séparés plutôt que mélangés dans la même série.
function lancerJeuDictee(jeu, source = dicteeEtat.mots) {
  if (!source.length) return;
  if (jeu === "apprendre") return apprendreMots(ordreApprentissage(source), 0);
  if (jeu === "ecoute") return jeuEcrire("ecoute", source);
  if (jeu === "flash") return jeuEcrire("flash", source);
  if (jeu === "bonmot") return jeuBonMot(source);
  if (jeu === "lettres") return jeuMorceaux(source);
  if (jeu === "phrases") return jeuPhrases(source);
}

function finJeuDictee(corps, titre, bonnes, total, relancer, rates = []) {
  corps.querySelector(".game-body").innerHTML = `<div class="today-score${total && bonnes / total < 0.7 ? " score-low" : ""}">${titre} : ${bonnes}/${total}</div>
    ${rates.length ? `<div class="exemples-title">Mots à revoir</div>
      <div class="dic-a-revoir">${rates.map(m => `<span>${htmlPieges(m)}</span>`).join("")}</div>
      <button class="btn-primary btn-block" id="dj-revoir-cartes">📖 Les revoir en cartes</button>` : ""}
    <button class="btn-${rates.length ? "ghost-small dj-autre" : "primary btn-block"}" id="dj-encore">🔁 Encore une série</button>
    <button class="btn-ghost-small dj-autre" id="dj-autre">🎮 Choisir un autre jeu</button>`;
  corps.querySelector("#dj-encore").addEventListener("click", relancer);
  corps.querySelector("#dj-revoir-cartes")?.addEventListener("click", () => apprendreMots(rates, 0));
  corps.querySelector("#dj-autre").addEventListener("click", () => document.getElementById("modal-libre-close").click());
}

// APPRENDRE : syllabes en couleurs → pièges en rouge → mot normal → carte blanche → je l'écris (facultatif).
const ETAPES_APPRENDRE = [
  "Lis les syllabes une par une. Touche la carte pour continuer.",
  "Les pièges sont en rouge : regarde-les bien.",
  "Voici le mot. Prends-le en photo dans ta tête 📸",
  "Carte blanche : arrives-tu à voir le mot dans ta tête ?",
  "À toi ! Écris le mot… ou passe au suivant si tu es fatiguée.",
];

function apprendreMots(liste, depart = 0) {
  let i = depart, etape = 0;
  const corps = ouvrirLibre(`<div class="game-head hdr-apprendre"><div class="modal-kicker">📖 Apprendre mes mots</div><h3 id="ap-compteur"></h3></div><div class="game-body"></div>`);
  const afficher = () => {
    if (i >= liste.length) {
      corps.querySelector(".game-body").innerHTML = `<div class="today-score">🎉 Tu as vu tes ${liste.length} mot${liste.length > 1 ? "s" : ""} !</div>
        <button class="btn-primary btn-block" id="ap-encore">🔁 Recommencer</button>
        <button class="btn-ghost-small dj-autre" id="dj-autre">🎮 Choisir un autre jeu</button>`;
      corps.querySelector("#ap-encore").addEventListener("click", () => { i = 0; etape = 0; afficher(); });
      corps.querySelector("#dj-autre").addEventListener("click", () => document.getElementById("modal-libre-close").click());
      return;
    }
    const m = liste[i];
    corps.querySelector("#ap-compteur").textContent = `Mot ${i + 1} / ${liste.length}`;
    const contenu = [
      `<div class="ap-mot">${htmlSyllabes(m)}</div>`,
      `<div class="ap-mot">${htmlPieges(m)}</div>`,
      `<div class="ap-mot ap-normal">${esc(m.mot)}</div>`,
      `<div class="ap-mot ap-blanc">&nbsp;</div>`,
      `<div class="ap-ecrire"><input type="text" class="exo-input" id="ap-saisie" placeholder="Écris le mot…" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="btn-primary btn-small" id="ap-valider">Valider</button></div><div id="ap-resultat"></div>`,
    ][etape];
    corps.querySelector(".game-body").innerHTML = `
      <div class="ap-points">${ETAPES_APPRENDRE.map((_, k) => `<span class="${k <= etape ? "on" : ""}"></span>`).join("")}</div>
      <${etape < 4 ? "button" : "div"} class="ap-carte ap-etape-${etape}" id="ap-carte">${contenu}</${etape < 4 ? "button" : "div"}>
      <div class="ap-legende">${ETAPES_APPRENDRE[etape]}</div>
      ${etape < 3 && m.sens ? `<div class="ap-sens">💡 ${esc(m.sens)}</div>` : ""}
      <div class="ap-nav">
        <button class="btn-ghost-small" id="ap-prec" ${i === 0 && etape === 0 ? "disabled" : ""}>← Retour</button>
        <button class="pr-micro di-play ap-son" id="ap-son" title="Écouter">🔊</button>
        <button class="btn-ghost-small" id="ap-suivant" ${etape === 4 ? "disabled" : ""}>Mot suivant →</button>
      </div>`;
    if (etape === 0) dire(m.mot, 0.8, "fr");
    corps.querySelector("#ap-son").addEventListener("click", () => dire(m.mot, 0.8, "fr"));
    corps.querySelector("#ap-suivant").addEventListener("click", () => { i += 1; etape = 0; afficher(); });
    corps.querySelector("#ap-prec").addEventListener("click", () => {
      if (etape > 0) etape -= 1; else if (i > 0) { i -= 1; etape = 0; }
      afficher();
    });
    if (etape < 4) {
      corps.querySelector("#ap-carte").addEventListener("click", () => { etape += 1; afficher(); });
      return;
    }
    const input = corps.querySelector("#ap-saisie");
    input.focus();
    const valider = () => {
      if (!input.value.trim() || input.disabled) return;
      const ok = bonneEcriture(m.mot, input.value);
      input.disabled = true;
      corps.querySelector("#ap-valider").disabled = true;
      input.classList.add(ok ? "correct" : "incorrect");
      noterMot(m, ok, { source: "dictee-apprendre", reponse: input.value.trim() });
      corps.querySelector("#ap-resultat").innerHTML = `<div class="pr-verdict ${ok ? "ok" : "ko"}">${ok ? "✅ Bravo, c'est juste !" : "💡 Regarde ta faute :"}</div>
        ${ok ? "" : `<div class="dic-diff">${htmlDiffEcriture(m.mot, input.value)}</div>`}
        <div class="ap-mot ap-petit">${htmlPieges(m)}</div>`;
      corps.querySelector("#ap-suivant").disabled = false;
    };
    corps.querySelector("#ap-valider").addEventListener("click", valider);
    input.addEventListener("keydown", e => { if (e.key === "Enter") valider(); });
  };
  afficher();
}

// J'ÉCOUTE J'ÉCRIS / MOT FLASH : même saisie, seule la présentation du mot change.
function jeuEcrire(mode, source = dicteeEtat.mots) {
  const serie = serieDictee(() => true, 10, source);
  const flash = mode === "flash";
  const titre = flash ? "⚡ Mot flash" : "🎧 J'écoute, j'écris";
  const corps = ouvrirLibre(`<div class="game-head ${flash ? "hdr-flash" : "hdr-dictee"}"><div class="modal-kicker">${titre}</div><h3 id="dj-compteur"></h3></div><div class="game-body"></div>`);
  let i = 0, bonnes = 0, revu = false;
  const nbMots = serie.length, rates = [];
  const raterMot = m => { if (!rates.includes(m)) { rates.push(m); serie.push(m); } };
  const premierEssai = m => !rates.includes(m);
  const afficher = () => {
    clearTimeout(dicteeMinuteur);
    if (i >= serie.length) return finJeuDictee(corps, titre, bonnes, nbMots, () => jeuEcrire(mode, source), rates);
    const m = serie[i];
    revu = false;
    corps.querySelector("#dj-compteur").textContent = premierEssai(m) || i < nbMots ? `${Math.min(i + 1, nbMots)} / ${nbMots}` : "🔁 Deuxième essai";
    corps.querySelector(".game-body").innerHTML = `
      ${flash ? `<div class="flash-zone" id="flash-zone"><div class="ap-mot">${htmlSyllabes(m)}</div><div class="flash-barre"><span></span></div></div>`
        : `<div class="pr-actions"><button class="pr-micro di-play" id="dj-play">🔊</button><button class="btn-ghost-small" id="dj-lent">🐢 Plus lentement</button></div>`}
      <div class="ap-ecrire" id="dj-ecrire" ${flash ? "hidden" : ""}><input type="text" class="exo-input" id="dj-saisie" placeholder="Écris le mot…" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="btn-primary btn-small" id="dj-valider">Valider</button></div>
      ${flash ? `<button class="btn-ghost-small" id="dj-revoir" hidden>👀 Revoir le mot (une fois)</button>` : ""}
      <div id="dj-resultat"></div>`;
    const input = corps.querySelector("#dj-saisie");
    const cacher = () => {
      const zone = corps.querySelector("#flash-zone");
      if (!zone) return;
      zone.classList.add("cache");
      corps.querySelector("#dj-ecrire").hidden = false;
      const rv = corps.querySelector("#dj-revoir");
      if (rv) rv.hidden = revu;
      input.focus();
    };
    if (flash) {
      dicteeMinuteur = setTimeout(cacher, 3000);
      corps.querySelector("#dj-revoir").addEventListener("click", (e) => {
        revu = true;
        e.currentTarget.hidden = true;
        const zone = corps.querySelector("#flash-zone");
        zone.classList.remove("cache");
        zone.querySelector(".flash-barre").innerHTML = "<span></span>";
        dicteeMinuteur = setTimeout(cacher, 3000);
      });
    } else {
      corps.querySelector("#dj-play").addEventListener("click", () => dire(m.mot, 0.85, "fr"));
      corps.querySelector("#dj-lent").addEventListener("click", () => dire(m.mot, 0.6, "fr"));
      setTimeout(() => dire(m.mot, 0.85, "fr"), 300);
      input.focus();
    }
    const valider = () => {
      if (!input.value.trim() || input.disabled) return;
      clearTimeout(dicteeMinuteur);
      const ok = bonneEcriture(m.mot, input.value);
      if (ok && premierEssai(m)) bonnes += 1;
      if (!ok && i < nbMots) raterMot(m);
      input.disabled = true;
      corps.querySelector("#dj-valider").disabled = true;
      corps.querySelector("#dj-revoir")?.remove();
      input.classList.add(ok ? "correct" : "incorrect");
      noterMot(m, ok, { source: `dictee-${mode}`, reponse: input.value.trim() });
      corps.querySelector("#dj-resultat").innerHTML = `<div class="pr-verdict ${ok ? "ok" : "ko"}">${ok ? "✅ Bravo !" : "💡 Regarde ta faute :"}</div>
        ${ok ? "" : `<div class="dic-diff">${htmlDiffEcriture(m.mot, input.value)}</div>`}
        <div class="ap-mot ap-petit">${htmlPieges(m)}</div>
        <button class="btn-primary btn-block" id="dj-suivant">Mot suivant →</button>`;
      corps.querySelector("#dj-suivant").addEventListener("click", () => { i += 1; afficher(); });
    };
    corps.querySelector("#dj-valider").addEventListener("click", valider);
    input.addEventListener("keydown", e => { if (e.key === "Enter") valider(); });
  };
  afficher();
}

// LE BON MOT : 3 écritures, une seule juste.
function jeuBonMot(source = dicteeEtat.mots) {
  const serie = serieDictee(m => m.erreurs.length > 0, 10, source);
  const titre = "🔍 Le bon mot";
  const corps = ouvrirLibre(`<div class="game-head hdr-bonmot"><div class="modal-kicker">${titre}</div><h3 id="dj-compteur"></h3></div><div class="game-body"></div>`);
  if (!serie.length) { corps.querySelector(".game-body").innerHTML = `<div class="panel-info">Ce jeu n'est pas encore prêt pour cette dictée.</div>`; return; }
  let i = 0, bonnes = 0;
  const nbMots = serie.length, rates = [];
  const raterMot = m => { if (!rates.includes(m)) { rates.push(m); serie.push(m); } };
  const premierEssai = m => !rates.includes(m);
  const afficher = () => {
    if (i >= serie.length) return finJeuDictee(corps, titre, bonnes, nbMots, () => jeuBonMot(source), rates);
    const m = serie[i];
    const choix = melanger([m.mot, ...m.erreurs]);
    corps.querySelector("#dj-compteur").textContent = premierEssai(m) || i < nbMots ? `${Math.min(i + 1, nbMots)} / ${nbMots}` : "🔁 Deuxième essai";
    corps.querySelector(".game-body").innerHTML = `
      <div class="pr-actions"><button class="pr-micro di-play" id="dj-play">🔊</button></div>
      <p class="ap-legende">Quel mot est bien écrit ?</p>
      <div class="bonmot-choix">${choix.map((c, k) => `<button class="choix-btn bonmot-btn" data-k="${k}">${esc(c)}</button>`).join("")}</div>
      <div id="dj-resultat"></div>`;
    corps.querySelector("#dj-play").addEventListener("click", () => dire(m.mot, 0.85, "fr"));
    setTimeout(() => dire(m.mot, 0.85, "fr"), 300);
    corps.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
      const ok = choix[Number(b.dataset.k)] === m.mot;
      if (ok && premierEssai(m)) bonnes += 1;
      if (!ok && i < nbMots) raterMot(m);
      corps.querySelectorAll("[data-k]").forEach(x => {
        x.disabled = true;
        if (choix[Number(x.dataset.k)] === m.mot) x.classList.add("correct");
        else if (x === b) x.classList.add("incorrect");
      });
      noterMot(m, ok, { pas: 0, source: "dictee-bonmot", reponse: b.textContent });
      corps.querySelector("#dj-resultat").innerHTML = `<div class="pr-verdict ${ok ? "ok" : "ko"}">${ok ? "✅ Bien vu !" : "💡 Regarde bien les pièges :"}</div>
        <div class="ap-mot ap-petit">${htmlPieges(m)}</div>
        <button class="btn-primary btn-block" id="dj-suivant">Mot suivant →</button>`;
      corps.querySelector("#dj-suivant").addEventListener("click", () => { i += 1; afficher(); });
    }));
  };
  afficher();
}

// MOT EN MORCEAUX : syllabes mélangées (ou lettres pour un mot d'une syllabe).
function morceauxDe(m) {
  const syl = m.syllabes || [];
  const debut = syl.length > 1 && estArticle(m, syl[0], 0) ? syl[0] : "";
  const corpsSyl = debut ? syl.slice(1) : syl;
  const base = sansArticle(m.mot);
  const morceaux = corpsSyl.length >= 2 ? corpsSyl : [...base];
  return { debut, morceaux, cible: corpsSyl.length >= 2 ? corpsSyl.join("") : base };
}

function jeuMorceaux(source = dicteeEtat.mots) {
  const serie = serieDictee(() => true, 10, source);
  const titre = "🧩 Mot en morceaux";
  const corps = ouvrirLibre(`<div class="game-head hdr-lettres"><div class="modal-kicker">${titre}</div><h3 id="dj-compteur"></h3></div><div class="game-body"></div>`);
  let i = 0, bonnes = 0;
  const nbMots = serie.length, rates = [];
  const raterMot = m => { if (!rates.includes(m)) { rates.push(m); serie.push(m); } };
  const premierEssai = m => !rates.includes(m);
  const afficher = () => {
    if (i >= serie.length) return finJeuDictee(corps, titre, bonnes, nbMots, () => jeuMorceaux(source), rates);
    const m = serie[i];
    const { debut, morceaux, cible } = morceauxDe(m);
    let tirage = melanger(morceaux);
    for (let essai = 0; essai < 5 && tirage.join("") === morceaux.join("") && morceaux.length > 1; essai++) tirage = melanger(morceaux);
    const choisis = [];
    corps.querySelector("#dj-compteur").textContent = premierEssai(m) || i < nbMots ? `${Math.min(i + 1, nbMots)} / ${nbMots}` : "🔁 Deuxième essai";
    corps.querySelector(".game-body").innerHTML = `
      <div class="pr-actions"><button class="pr-micro di-play" id="dj-play">🔊</button></div>
      <div class="ordre-cible morceaux-cible" id="mc-cible"></div>
      <div class="ordre-reserve morceaux-reserve">${tirage.map((t, k) => `<button class="mot-chip morceau" data-k="${k}">${esc(t)}</button>`).join("")}</div>
      <div class="exo-input-row"><button class="btn-ghost-small" id="mc-effacer">↺ Recommencer</button><button class="btn-primary btn-small" id="mc-valider">Valider</button></div>
      <div id="dj-resultat"></div>`;
    const cibleEl = corps.querySelector("#mc-cible");
    const majCible = () => { cibleEl.innerHTML = `${debut ? `<span class="syl syl-art">${esc(debut)}</span> ` : ""}${choisis.length ? choisis.map(c => `<b>${esc(c.t)}</b>`).join("") : `<span class="muted">Touche les morceaux dans l'ordre…</span>`}`; };
    majCible();
    corps.querySelector("#dj-play").addEventListener("click", () => dire(m.mot, 0.8, "fr"));
    setTimeout(() => dire(m.mot, 0.8, "fr"), 300);
    let fini = false;
    corps.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
      if (fini || b.disabled) return;
      b.disabled = true;
      choisis.push({ t: tirage[Number(b.dataset.k)], b });
      majCible();
    }));
    corps.querySelector("#mc-effacer").addEventListener("click", () => {
      if (fini) return;
      choisis.splice(0).forEach(c => { c.b.disabled = false; });
      majCible();
    });
    corps.querySelector("#mc-valider").addEventListener("click", () => {
      if (fini || choisis.length < morceaux.length) return;
      fini = true;
      const ok = choisis.map(c => c.t).join("") === cible;
      if (ok && premierEssai(m)) bonnes += 1;
      if (!ok && i < nbMots) raterMot(m);
      cibleEl.classList.add(ok ? "correct" : "incorrect");
      noterMot(m, ok, { pas: 0, source: "dictee-morceaux", reponse: choisis.map(c => c.t).join("") });
      corps.querySelector("#dj-resultat").innerHTML = `<div class="pr-verdict ${ok ? "ok" : "ko"}">${ok ? "✅ Bravo !" : "💡 Dans l'ordre, ça donne :"}</div>
        <div class="ap-mot ap-petit">${htmlSyllabes(m)}</div>
        <button class="btn-primary btn-block" id="dj-suivant">Mot suivant →</button>`;
      corps.querySelector("#dj-suivant").addEventListener("click", () => { i += 1; afficher(); });
    });
  };
  afficher();
}

// PETITES PHRASES : une phrase courte par mot, comme le jour de la dictée.
function jeuPhrases(source = dicteeEtat.mots) {
  const serie = serieDictee(m => m.phrase, 5, source);
  const titre = "✍️ Petites phrases";
  const corps = ouvrirLibre(`<div class="game-head hdr-phrases"><div class="modal-kicker">${titre}</div><h3 id="dj-compteur"></h3></div><div class="game-body"></div>`);
  if (!serie.length) { corps.querySelector(".game-body").innerHTML = `<div class="panel-info">Ce jeu n'est pas encore prêt pour cette dictée.</div>`; return; }
  let i = 0, bonnes = 0;
  const nbMots = serie.length, rates = [];
  const raterMot = m => { if (!rates.includes(m)) { rates.push(m); serie.push(m); } };
  const premierEssai = m => !rates.includes(m);
  const afficher = () => {
    if (i >= serie.length) return finJeuDictee(corps, titre, bonnes, nbMots, () => jeuPhrases(source), rates);
    const m = serie[i];
    corps.querySelector("#dj-compteur").textContent = premierEssai(m) || i < nbMots ? `${Math.min(i + 1, nbMots)} / ${nbMots}` : "🔁 Deuxième essai";
    corps.querySelector(".game-body").innerHTML = `
      <div class="pr-actions"><button class="pr-micro di-play" id="dj-play">🔊</button><button class="btn-ghost-small" id="dj-lent">🐢 Plus lentement</button></div>
      <textarea id="dj-saisie" class="di-saisie" rows="2" placeholder="Écris la phrase…" autocapitalize="off" spellcheck="false"></textarea>
      <button class="btn-primary btn-block" id="dj-valider">Valider</button>
      <div id="dj-resultat"></div>`;
    corps.querySelector("#dj-play").addEventListener("click", () => dire(m.phrase, 0.8, "fr"));
    corps.querySelector("#dj-lent").addEventListener("click", () => dire(m.phrase, 0.55, "fr"));
    setTimeout(() => dire(m.phrase, 0.8, "fr"), 300);
    corps.querySelector("#dj-valider").addEventListener("click", (e) => {
      const saisie = corps.querySelector("#dj-saisie").value.trim();
      if (!saisie) return;
      const { resultat, taux } = comparerMots(m.phrase, saisie);
      const ecrits = motsDe(saisie);
      const motOk = ` ${normaliser(saisie)} `.includes(normaliser(sansArticle(m.mot)));
      const ok = taux === 1 && ecrits.length === motsDe(m.phrase).length;
      if (ok && premierEssai(m)) bonnes += 1;
      if (!ok && i < nbMots) raterMot(m);
      noterMot(m, motOk, { source: "dictee-phrase", question: m.phrase, reponse: saisie });
      e.currentTarget.remove();
      corps.querySelector("#dj-saisie").disabled = true;
      corps.querySelector("#dj-resultat").innerHTML = `
        <div class="pr-verdict ${ok ? "ok" : "ko"}">${ok ? "✅ Phrase parfaite !" : motOk ? "👍 Le mot de la liste est juste !" : "💡 Regarde les mots en rouge :"}</div>
        <div class="di-correction">${resultat.map(x => `<span class="${x.ok ? "pm-ok" : "pm-ko"}">${esc(x.m)}</span>`).join(" ")}</div>
        <button class="btn-primary btn-block" id="dj-suivant">Phrase suivante →</button>`;
      corps.querySelector("#dj-suivant").addEventListener("click", () => { i += 1; afficher(); });
    });
  };
  afficher();
}

// ------------------------------------------------------------
// TABLES DE MULTIPLICATION (maths) — un document par élève : tables de la semaine + suivi de chaque calcul
// ------------------------------------------------------------
let tablesEtat = null;
let tablesMinuteur = null;
const TABLES_DEFAUT = { ce2: [5, 6], college: [2, 3, 4, 5, 6, 7, 8, 9] };

function cleFait(f) { return `${f.t}x${f.n}`; }
function infoFait(f) { return tablesEtat?.faits?.[cleFait(f)] || null; }
function delaiRapide() { return eleveInfo()?.niveau === "ce2" ? 8000 : 5000; }
function faitsDeTable(t) { return Array.from({ length: 10 }, (_, k) => ({ t, n: k + 1 })); }
function faitsActifs() { return tablesEtat.actives.flatMap(faitsDeTable); }
function estSu(f) { return (infoFait(f)?.niveau || 0) >= 3; }
function enonce(f) { return f.inverse ? `${f.n} × ${f.t}` : `${f.t} × ${f.n}`; }
function listeTables(ts) { return ts.length > 1 ? `${ts.slice(0, -1).join(", ")} et ${ts[ts.length - 1]}` : String(ts[0] ?? ""); }

function astuceFait(f) {
  const { t, n } = f, r = t * n;
  if (n === 1) return `N'importe quel nombre × 1 reste le même : ${r}.`;
  if (n === 10) return `× 10 : on écrit un 0 à droite → ${r}.`;
  if (n === 2) return `× 2, c'est le double : ${t} + ${t} = ${r}.`;
  if (t === 9 && n <= 10) return `Table de 9 : ${n} × 9 = ${n} × 10 − ${n} = ${n * 10} − ${n} = ${r}.`;
  if (t === 5) return `Table de 5 : le résultat finit toujours par 0 ou par 5. ${n} × 5 = moitié de ${n} × 10 = ${r}.`;
  if (n === 5) return `× 5 = la moitié de × 10 : ${t * 10} ÷ 2 = ${r}.`;
  if (n > 5) return `${t} × 5 = ${t * 5}, puis + ${t} × ${n - 5} = ${t * (n - 5)} → ${r}.`;
  return `${t} × ${n - 1} = ${t * (n - 1)}, + ${t} → ${r}.`;
}

// Ratés la dernière fois, puis jamais vus, puis à revoir aujourd'hui, puis les moins sus.
function serieTables(n = 12, pool = faitsActifs()) {
  const auj = todayISO();
  const rang = f => {
    const x = infoFait(f);
    if (!x) return 1;
    if (x.dernierResultat === false) return 0;
    if ((x.prochaineDate || "") <= auj) return 2 + x.niveau / 10;
    return 3 + x.niveau;
  };
  return melanger(pool).sort((a, b) => rang(a) - rang(b)).slice(0, n)
    .map(f => ({ ...f, inverse: eleveInfo()?.niveau === "ce2" ? Math.random() < 0.25 : Math.random() < 0.5 }));
}

async function enregistrerTables(champs) {
  try {
    await setDoc(doc(db, "tablesRevisions", eleveCourant), { eleve: eleveCourant, ...champs }, { merge: true });
    return true;
  } catch (err) {
    console.error("Tables", err);
    toast(`⚠️ Non enregistré (${err.code || err.message})`);
    return false;
  }
}

// rapideCompte = false : on ne monte pas de niveau (jeu de reconnaissance ou mode apprentissage).
function noterFait(f, correct, { ms = Infinity, donne = "", rapideCompte = true } = {}) {
  if (estParent()) return;
  const cle = cleFait(f);
  const x = { niveau: 0, vus: 0, rates: 0, ...(tablesEtat.faits[cle] || {}) };
  const monte = correct && rapideCompte && ms <= delaiRapide() && x.monteLe !== todayISO();
  x.niveau = correct ? Math.min(x.niveau + (monte ? 1 : 0), 5) : Math.max(x.niveau - 1, 0);
  if (monte) x.monteLe = todayISO();
  x.vus += 1;
  if (!correct) x.rates += 1;
  x.dernierResultat = correct;
  const d = new Date();
  d.setDate(d.getDate() + (correct ? NIVEAUX_JOURS[x.niveau] : 0));
  x.prochaineDate = d.toISOString().slice(0, 10);
  tablesEtat.faits[cle] = x;
  journaliser({ correct, source: "tables", question: enonce(f), reponse: donne });
  enregistrerTables({ faits: { [cle]: x } });
}

async function loadTables() {
  const el = document.getElementById("tables-contenu");
  const eleve = eleveCourant;
  let data = null;
  try {
    const snap = await getDoc(doc(db, "tablesRevisions", eleve));
    if (snap.exists()) data = snap.data();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger les tables. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || matiereCourante !== "tables") return;
  tablesEtat = {
    actives: (data?.actives?.length ? data.actives : TABLES_DEFAUT[eleveInfo()?.niveau] || TABLES_DEFAUT.college).slice().sort((a, b) => a - b),
    faits: data?.faits || {},
    record: data?.record || 0,
    recordChute: data?.recordChute || 0,
  };
  const faits = faitsActifs();
  const sus = faits.filter(estSu).length;
  const cellule = f => {
    const x = infoFait(f);
    const cls = !x ? "tb-neuf" : x.niveau >= 3 ? "tb-su" : x.dernierResultat === false ? "tb-rate" : "tb-encours";
    return `<span class="tb-case ${cls}" title="${f.t} × ${f.n} = ${f.t * f.n}${x ? ` · vu ${x.vus} fois, raté ${x.rates} fois` : " · pas encore vu"}">${f.t}×${f.n}</span>`;
  };
  const autres = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(t => !tablesEtat.actives.includes(t) && faitsDeTable(t).some(infoFait));
  el.innerHTML = `
    <div class="tb-hero">
      <div class="dic-kicker">✖️ Tables de multiplication</div>
      <h2>${tablesEtat.actives.length === 1 ? "Table" : "Tables"} de la semaine : ${listeTables(tablesEtat.actives)}</h2>
      <div class="dic-jauge"><span style="width:${faits.length ? Math.round(sus / faits.length * 100) : 0}%"></span></div>
      <div class="dic-jauge-txt">${sus} / ${faits.length} calculs bien sus${tablesEtat.record ? ` · 🏆 record du défi : ${tablesEtat.record}` : ""}</div>
      <div class="tb-choix-titre">Choisir les tables :</div>
      <div class="tb-choix">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(t => `<button data-table="${t}" class="${tablesEtat.actives.includes(t) ? "on" : ""}">${t}</button>`).join("")}</div>
    </div>
    <div class="dic-jeux">
      <button class="dic-jeu tj-apprendre" data-tjeu="apprendre"><span class="tc-emoji">📖</span><span class="tc-title">Apprendre une table</span><span class="tc-sub">Je la lis, puis je joue à cache-cache</span></button>
      <button class="dic-jeu tj-entrainement" data-tjeu="entrainement"><span class="tc-emoji">🎯</span><span class="tc-title">Entraînement</span><span class="tc-sub">Mes erreurs reviennent en premier</span></button>
      <button class="dic-jeu tj-qcm" data-tjeu="qcm"><span class="tc-emoji">🔍</span><span class="tc-title">Le bon résultat</span><span class="tc-sub">Trouve la bonne réponse</span></button>
      <button class="dic-jeu tj-defi" data-tjeu="defi"><span class="tc-emoji">⏱️</span><span class="tc-title">Défi 1 minute</span><span class="tc-sub">${tablesEtat.record ? `Bats ton record : ${tablesEtat.record}` : "Le plus de calculs possible"}</span></button>
      <button class="dic-jeu tj-chute" data-tjeu="chute"><span class="tc-emoji">🪂</span><span class="tc-title">Calcul qui tombe</span><span class="tc-sub">${tablesEtat.recordChute ? `Bats ton record : ${tablesEtat.recordChute}` : "Réponds avant qu'il touche le bas !"}</span></button>
    </div>
    <h3 class="section-title">🗺️ Ma carte des tables</h3>
    <div class="tb-legende"><span class="tb-case tb-su">su</span><span class="tb-case tb-encours">en cours</span><span class="tb-case tb-rate">raté</span><span class="tb-case tb-neuf">pas vu</span></div>
    ${tablesEtat.actives.map(t => `<div class="tb-ligne"><div class="tb-ligne-titre">Table de ${t}</div><div class="tb-cases">${faitsDeTable(t).map(cellule).join("")}</div></div>`).join("")}
    ${autres.length ? `<details class="dic-archive"><summary><b>Autres tables déjà travaillées</b></summary>
      ${autres.map(t => `<div class="tb-ligne"><div class="tb-ligne-titre">Table de ${t}</div><div class="tb-cases">${faitsDeTable(t).map(cellule).join("")}</div></div>`).join("")}</details>` : ""}`;
  el.querySelectorAll("[data-table]").forEach(b => b.addEventListener("click", () => basculerTable(Number(b.dataset.table))));
  el.querySelectorAll("[data-tjeu]").forEach(b => b.addEventListener("click", () => {
    const jeu = b.dataset.tjeu;
    if (jeu === "apprendre") choisirTableAApprendre();
    if (jeu === "entrainement") jeuTablesEcrire();
    if (jeu === "qcm") jeuTablesQcm();
    if (jeu === "defi") jeuTablesDefi();
    if (jeu === "chute") jeuTablesChute();
  }));
}

async function basculerTable(t) {
  const actives = tablesEtat.actives.includes(t) ? tablesEtat.actives.filter(x => x !== t) : [...tablesEtat.actives, t];
  if (!actives.length) return toast("Garde au moins une table 🙂");
  if (await enregistrerTables({ actives: actives.sort((a, b) => a - b) })) loadTables();
}

function fermerJeuTables() {
  clearTimeout(tablesMinuteur);
  clearInterval(tablesMinuteur);
  document.getElementById("modal-libre-close").click();
}

function finJeuTables(corps, titre, bonnes, total, relancer, rates = []) {
  clearInterval(tablesMinuteur);
  corps.querySelector(".game-body").innerHTML = `<div class="today-score${total && bonnes / total < 0.7 ? " score-low" : ""}">${titre} : ${bonnes}/${total}</div>
    ${rates.length ? `<div class="exemples-title">À revoir</div><div class="dic-a-revoir">${rates.map(f => `<span>${f.t} × ${f.n} = ${f.t * f.n}</span>`).join("")}</div>` : ""}
    <button class="btn-primary btn-block" id="tj-encore">🔁 Encore une série</button>
    <button class="btn-ghost-small dj-autre" id="tj-autre">🎮 Choisir un autre jeu</button>`;
  corps.querySelector("#tj-encore").addEventListener("click", relancer);
  corps.querySelector("#tj-autre").addEventListener("click", fermerJeuTables);
}

// Champ de réponse numérique (clavier chiffres sur téléphone) + bouton OK.
// longueurAttendue (nb de chiffres de la bonne réponse) : dès que l'enfant a tapé autant de
// chiffres, on valide tout seul — plus besoin d'atteindre le bouton OK (souvent caché par le clavier).
function champNombre(corps, onValider, longueurAttendue = null) {
  const input = corps.querySelector("#tj-saisie");
  const valider = () => {
    const v = input.value.trim().replace(/\s/g, "");
    if (!v || input.disabled) return;
    onValider(v);
  };
  corps.querySelector("#tj-ok").addEventListener("click", valider);
  input.addEventListener("keydown", e => { if (e.key === "Enter") valider(); });
  if (longueurAttendue) input.addEventListener("input", () => {
    if (input.value.replace(/\s/g, "").length >= longueurAttendue) valider();
  });
  input.focus();
  return input;
}

const HTML_SAISIE = `<div class="ap-ecrire tj-ecrire"><input type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" class="exo-input" id="tj-saisie" placeholder="?" autocomplete="off"><button class="btn-primary btn-small" id="tj-ok">OK</button></div>`;

// APPRENDRE : choix de la table, lecture, puis cache-cache en 3 manches (3, 6 puis 10 résultats cachés).
function choisirTableAApprendre() {
  const corps = ouvrirLibre(`<div class="game-head hdr-tapprendre"><div class="modal-kicker">📖 Apprendre une table</div><h3>Quelle table ?</h3></div>
    <div class="game-body"><div class="tb-choix tb-choix-grand">${tablesEtat.actives.map(t => `<button data-t="${t}">${t}</button>`).join("")}</div></div>`);
  corps.querySelectorAll("[data-t]").forEach(b => b.addEventListener("click", () => apprendreTable(Number(b.dataset.t))));
}

function apprendreTable(t, manche = 0) {
  const faits = faitsDeTable(t);
  const nbCaches = [0, 3, 6, 10][manche];
  const caches = new Set(melanger(faits.map(f => f.n)).slice(0, nbCaches));
  const titres = ["Je lis la table", "Cache-cache : 3 résultats cachés", "Cache-cache : 6 résultats cachés", "Toute la table de tête !"];
  const corps = ouvrirLibre(`<div class="game-head hdr-tapprendre"><div class="modal-kicker">📖 Table de ${t}</div><h3>${titres[manche]}</h3></div>
    <div class="game-body">
      <div class="ap-points">${titres.map((_, k) => `<span class="${k <= manche ? "on" : ""}"></span>`).join("")}</div>
      <div class="tb-table">${faits.map(f => `<div class="tb-table-ligne"><span class="tb-calc">${t} × ${f.n} =</span>${caches.has(f.n)
        ? `<input type="text" inputmode="numeric" pattern="[0-9]*" class="tb-trou" data-n="${f.n}" autocomplete="off">`
        : `<span class="tb-res">${t * f.n}</span>`}</div>`).join("")}</div>
      ${manche === 0 ? `<p class="ap-legende">${astuceTable(t)}</p>
        <div class="pr-actions"><button class="pr-micro di-play" id="tb-lire" title="Écouter la table">🔊</button></div>` : ""}
      <div id="tb-resultat"></div>
      <button class="btn-primary btn-block" id="tb-action">${manche === 0 ? "Je la connais, on joue à cache-cache →" : "Vérifier"}</button>
    </div>`);
  corps.querySelector("#tb-lire")?.addEventListener("click", () => dire(faits.map(f => `${t} fois ${f.n}, ${t * f.n}`).join(". "), 0.8, "fr"));
  corps.querySelector(".tb-trou")?.focus();
  corps.querySelectorAll(".tb-trou").forEach((inp, k, tous) => inp.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); (tous[k + 1] || corps.querySelector("#tb-action")).focus(); }
  }));
  const bouton = corps.querySelector("#tb-action");
  let verifie = false, parfait = false;
  bouton.addEventListener("click", () => {
    if (manche === 0) return apprendreTable(t, 1);
    if (verifie) {
      if (!parfait) return apprendreTable(t, manche);
      return manche < 3 ? apprendreTable(t, manche + 1) : fermerJeuTables();
    }
    let bonnes = 0;
    corps.querySelectorAll(".tb-trou").forEach(inp => {
      const f = { t, n: Number(inp.dataset.n) };
      const ok = Number(inp.value.trim()) === t * f.n;
      if (ok) bonnes += 1;
      inp.disabled = true;
      inp.classList.add(ok ? "correct" : "incorrect");
      if (!ok) inp.insertAdjacentHTML("afterend", `<span class="tb-corr">${t * f.n}</span>`);
      noterFait(f, ok, { donne: inp.value.trim(), rapideCompte: false });
    });
    verifie = true;
    parfait = bonnes === caches.size;
    corps.querySelector("#tb-resultat").innerHTML = `<div class="pr-verdict ${parfait ? "ok" : "ko"}">${parfait ? "✅ Parfait !" : `${bonnes} / ${caches.size} — regarde les corrections en vert`}</div>`;
    bouton.textContent = parfait ? (manche < 3 ? "Manche suivante →" : "🎉 Terminé !") : "🔁 Recommencer cette manche";
  });
}

function astuceTable(t) {
  return {
    1: "× 1 : le nombre ne change pas.",
    2: "Table de 2 : ce sont les doubles, et les résultats sont tous pairs.",
    3: "Table de 3 : on avance de 3 en 3.",
    4: "Table de 4 : c'est le double de la table de 2.",
    5: "Table de 5 : les résultats finissent par 0 ou 5, comme les minutes sur une horloge.",
    6: "Table de 6 : c'est le double de la table de 3. Et 6 × un nombre pair finit par ce même nombre (6 × 4 = 24).",
    7: "Table de 7 : la plus dure ! Retiens 7 × 7 = 49 et 7 × 8 = 56 (5, 6, 7, 8).",
    8: "Table de 8 : c'est le double de la table de 4.",
    9: "Table de 9 : les dizaines montent, les unités descendent (09, 18, 27, 36…) et les deux chiffres font 9.",
    10: "Table de 10 : on ajoute un 0.",
  }[t] || "";
}

// ENTRAÎNEMENT : saisie, rapidité mesurée, raté = 2e essai en fin de série + astuce.
function jeuTablesEcrire() {
  const serie = serieTables(eleveInfo()?.niveau === "ce2" ? 10 : 15);
  const titre = "🎯 Entraînement";
  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">${titre}</div><h3 id="tj-compteur"></h3></div><div class="game-body"></div>`);
  const nbFaits = serie.length, rates = [];
  let i = 0, bonnes = 0;
  const afficher = () => {
    if (i >= serie.length) return finJeuTables(corps, titre, bonnes, nbFaits, jeuTablesEcrire, rates);
    const f = serie[i];
    const deuxieme = i >= nbFaits;
    corps.querySelector("#tj-compteur").textContent = deuxieme ? "🔁 Deuxième essai" : `${i + 1} / ${nbFaits}`;
    corps.querySelector(".game-body").innerHTML = `<div class="tj-question">${enonce(f)} = ?</div>${HTML_SAISIE}<div id="tj-resultat"></div>`;
    const debut = Date.now();
    const input = champNombre(corps, v => {
      const ms = Date.now() - debut;
      const ok = Number(v) === f.t * f.n;
      input.disabled = true;
      corps.querySelector("#tj-ok").disabled = true;
      input.classList.add(ok ? "correct" : "incorrect");
      noterFait(f, ok, { ms, donne: v });
      if (ok && !deuxieme) bonnes += 1;
      if (!ok && !deuxieme) { rates.push(f); serie.push({ ...f, inverse: !f.inverse }); }
      if (ok) {
        corps.querySelector("#tj-resultat").innerHTML = `<div class="pr-verdict ok">✅ ${ms > delaiRapide() ? "Juste ! Encore un peu plus vite la prochaine fois 🐢" : "Bravo !"}</div>`;
        tablesMinuteur = setTimeout(() => { i += 1; afficher(); }, ms > delaiRapide() ? 1400 : 700);
        return;
      }
      corps.querySelector("#tj-resultat").innerHTML = `<div class="pr-verdict ko">💡 ${f.t} × ${f.n} = ${f.t * f.n}</div>
        <div class="tj-astuce">${astuceFait(f)}</div>
        <button class="btn-primary btn-block" id="tj-suivant">Suivant →</button>`;
      corps.querySelector("#tj-suivant").addEventListener("click", () => { i += 1; afficher(); });
      corps.querySelector("#tj-suivant").focus();
    }, String(f.t * f.n).length);
  };
  afficher();
}

// LE BON RÉSULTAT : 3 choix (des pièges voisins), sans faire monter le niveau.
function choixVoisins(f) {
  const r = f.t * f.n;
  const voisins = [f.t * (f.n + 1), f.t * (f.n - 1), (f.t + 1) * f.n, (f.t - 1) * f.n, r + 1, r - 1, r + 10]
    .filter(x => x > 0 && x !== r);
  return melanger([r, ...melanger([...new Set(voisins)]).slice(0, 2)]);
}

function jeuTablesQcm() {
  const serie = serieTables(10);
  const titre = "🔍 Le bon résultat";
  const corps = ouvrirLibre(`<div class="game-head hdr-tqcm"><div class="modal-kicker">${titre}</div><h3 id="tj-compteur"></h3></div><div class="game-body"></div>`);
  const nbFaits = serie.length, rates = [];
  let i = 0, bonnes = 0;
  const afficher = () => {
    if (i >= serie.length) return finJeuTables(corps, titre, bonnes, nbFaits, jeuTablesQcm, rates);
    const f = serie[i];
    const deuxieme = i >= nbFaits;
    const choix = choixVoisins(f);
    corps.querySelector("#tj-compteur").textContent = deuxieme ? "🔁 Deuxième essai" : `${i + 1} / ${nbFaits}`;
    corps.querySelector(".game-body").innerHTML = `<div class="tj-question">${enonce(f)} = ?</div>
      <div class="bonmot-choix tj-choix">${choix.map((c, k) => `<button class="choix-btn bonmot-btn" data-k="${k}">${c}</button>`).join("")}</div>
      <div id="tj-resultat"></div>`;
    corps.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
      const ok = choix[Number(b.dataset.k)] === f.t * f.n;
      corps.querySelectorAll("[data-k]").forEach(x => {
        x.disabled = true;
        if (choix[Number(x.dataset.k)] === f.t * f.n) x.classList.add("correct");
        else if (x === b) x.classList.add("incorrect");
      });
      noterFait(f, ok, { donne: b.textContent, rapideCompte: false });
      if (ok && !deuxieme) bonnes += 1;
      if (!ok && !deuxieme) { rates.push(f); serie.push(f); }
      corps.querySelector("#tj-resultat").innerHTML = `${ok ? `<div class="pr-verdict ok">✅ Bien vu !</div>` : `<div class="pr-verdict ko">💡 ${f.t} × ${f.n} = ${f.t * f.n}</div><div class="tj-astuce">${astuceFait(f)}</div>`}
        <button class="btn-primary btn-block" id="tj-suivant">Suivant →</button>`;
      corps.querySelector("#tj-suivant").addEventListener("click", () => { i += 1; afficher(); });
    }));
  };
  afficher();
}

// DÉFI 1 MINUTE : le plus de bonnes réponses possible ; record gardé.
function jeuTablesDefi() {
  const titre = "⏱️ Défi 1 minute";
  let choisies = [...tablesEtat.actives];
  const corps = ouvrirLibre(`<div class="game-head hdr-tdefi"><div class="modal-kicker">${titre}</div><h3 id="tj-compteur">Prête ?</h3></div>
    <div class="game-body"><p class="ap-legende">60 secondes pour réussir le plus de calculs possible.${tablesEtat.record ? ` Ton record : ${tablesEtat.record}.` : ""}</p>
    <div class="tb-choix-titre">Tables à travailler :</div>
    <div class="tb-choix tb-choix-clair" id="tj-choix-tables">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(t => `<button data-table="${t}" class="${choisies.includes(t) ? "on" : ""}">${t}</button>`).join("")}</div>
    <button class="btn-primary btn-block" id="tj-go">C'est parti !</button></div>`);
  corps.querySelector("#tj-choix-tables").addEventListener("click", (e) => {
    const b = e.target.closest("[data-table]");
    if (!b) return;
    const t = Number(b.dataset.table);
    choisies = choisies.includes(t) ? choisies.filter(x => x !== t) : [...choisies, t];
    b.classList.toggle("on");
  });
  corps.querySelector("#tj-go").addEventListener("click", () => {
    if (!choisies.length) return;
    let bonnes = 0, total = 0, reste = 60;
    const rates = [];
    const fin = Date.now() + 60000;
    const pool = choisies.flatMap(faitsDeTable);
    const terminer = () => {
      clearInterval(tablesMinuteur);
      const nouveau = bonnes > tablesEtat.record;
      if (nouveau && !estParent()) { tablesEtat.record = bonnes; enregistrerTables({ record: bonnes }); }
      finJeuTables(corps, nouveau && bonnes ? "🏆 Nouveau record" : titre, bonnes, total, jeuTablesDefi, rates);
    };
    tablesMinuteur = setInterval(() => {
      if (document.getElementById("modal-libre").hidden) return clearInterval(tablesMinuteur);
      reste = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      const c = corps.querySelector("#tj-compteur");
      if (c) c.textContent = `⏱️ ${reste} s · ${bonnes} ✅`;
      if (reste <= 0) terminer();
    }, 250);
    const question = () => {
      if (Date.now() >= fin || document.getElementById("modal-libre").hidden) return;
      const f = { ...pool[Math.floor(Math.random() * pool.length)], inverse: Math.random() < 0.5 };
      corps.querySelector(".game-body").innerHTML = `<div class="tj-question">${enonce(f)} = ?</div>${HTML_SAISIE}<div id="tj-resultat"></div>`;
      const debut = Date.now();
      const input = champNombre(corps, v => {
        const ok = Number(v) === f.t * f.n;
        total += 1;
        if (ok) bonnes += 1; else if (!rates.some(x => x.t === f.t && x.n === f.n)) rates.push(f);
        noterFait(f, ok, { ms: Date.now() - debut, donne: v });
        if (ok) return question();
        input.disabled = true;
        input.classList.add("incorrect");
        setTimeout(question, 400);
      }, String(f.t * f.n).length);
    };
    question();
  });
}

// CALCUL QUI TOMBE : le calcul descend vers la ligne, il faut répondre avant qu'il la touche.
// Une bonne réponse accélère un peu la chute suivante ; raté = la réponse correcte s'affiche puis on enchaîne.
function jeuTablesChute() {
  const titre = "🪂 Ça tombe !";
  let choisies = [...tablesEtat.actives];
  const corps = ouvrirLibre(`<div class="game-head hdr-tchute"><div class="modal-kicker">${titre}</div><h3 id="tj-compteur">Prête ?</h3></div>
    <div class="game-body"><p class="ap-legende">60 secondes : réponds avant que le calcul touche le bas !</p>
    <div class="tb-choix-titre">Tables à travailler :</div>
    <div class="tb-choix tb-choix-clair" id="tj-choix-tables">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(t => `<button data-table="${t}" class="${choisies.includes(t) ? "on" : ""}">${t}</button>`).join("")}</div>
    <button class="btn-primary btn-block" id="tj-go">C'est parti !</button></div>`);
  corps.querySelector("#tj-choix-tables").addEventListener("click", (e) => {
    const b = e.target.closest("[data-table]");
    if (!b) return;
    const t = Number(b.dataset.table);
    choisies = choisies.includes(t) ? choisies.filter(x => x !== t) : [...choisies, t];
    b.classList.toggle("on");
  });
  corps.querySelector("#tj-go").addEventListener("click", () => {
    if (!choisies.length) return;
    let bonnes = 0, total = 0, fallMs = 6000, arrete = false;
    const rates = [];
    const fin = Date.now() + 60000;
    const terminer = () => {
      arrete = true;
      clearInterval(tablesMinuteur);
      const nouveau = bonnes > (tablesEtat.recordChute || 0);
      if (nouveau && !estParent()) { tablesEtat.recordChute = bonnes; enregistrerTables({ recordChute: bonnes }); }
      finJeuTables(corps, nouveau && bonnes ? "🏆 Nouveau record" : titre, bonnes, total, jeuTablesChute, rates);
    };
    tablesMinuteur = setInterval(() => {
      if (arrete || document.getElementById("modal-libre").hidden) return clearInterval(tablesMinuteur);
      const reste = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      const c = corps.querySelector("#tj-compteur");
      if (c) c.textContent = `⏱️ ${reste} s · ${bonnes} ✅`;
      if (reste <= 0) terminer();
    }, 250);
    const question = () => {
      if (arrete || Date.now() >= fin || document.getElementById("modal-libre").hidden) return;
      const f = serieTables(1, choisies.flatMap(faitsDeTable))[0];
      let reglee = false;
      const gouttes = Array.from({ length: 10 }, () => `<span class="chute-goutte" style="left:${Math.round(Math.random() * 94)}%;animation-duration:${1800 + Math.random() * 1400}ms;animation-delay:-${Math.round(Math.random() * 2000)}ms">💧</span>`).join("");
      corps.querySelector(".game-body").innerHTML = `
        <div class="chute-zone">${gouttes}
          <div class="chute-item" id="chute-item" style="animation-duration:${fallMs}ms">${enonce(f)} = ?</div>
        </div>${HTML_SAISIE}<div id="tj-resultat"></div>`;
      const item = corps.querySelector("#chute-item");
      const debut = Date.now();
      item.addEventListener("animationend", () => {
        if (reglee || arrete) return;
        reglee = true;
        total += 1;
        if (!rates.some(x => x.t === f.t && x.n === f.n)) rates.push(f);
        noterFait(f, false, { ms: fallMs, donne: "" });
        item.classList.add("ko");
        corps.querySelector("#tj-saisie").disabled = true;
        corps.querySelector("#tj-ok").disabled = true;
        setTimeout(question, 500);
      });
      champNombre(corps, v => {
        if (reglee || arrete) return;
        reglee = true;
        const ms = Date.now() - debut;
        const ok = Number(v) === f.t * f.n;
        total += 1;
        if (ok) { bonnes += 1; fallMs = Math.max(2500, fallMs - 120); }
        else if (!rates.some(x => x.t === f.t && x.n === f.n)) rates.push(f);
        noterFait(f, ok, { ms, donne: v });
        corps.querySelector("#tj-saisie").disabled = true;
        corps.querySelector("#tj-ok").disabled = true;
        corps.querySelector("#tj-saisie").classList.add(ok ? "correct" : "incorrect");
        item.classList.add(ok ? "ok" : "ko");
        setTimeout(question, ok ? 350 : 500);
      }, String(f.t * f.n).length);
    };
    question();
  });
}

// ------------------------------------------------------------
// MUSIQUE — lecture de notes sur la portée (clé de sol / fa), son synthétisé
// ------------------------------------------------------------
const NOTE_MIDI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freqNote(lettre, octave) {
  const midi = (octave + 1) * 12 + NOTE_MIDI[lettre];
  return 440 * Math.pow(2, (midi - 69) / 12);
}
// pos : position sur la portée, 0 = 1ère ligne du bas, +1 par ligne/interligne (ledger lines en dehors de 0-8).
// Amplitude large (jusqu'à 3 lignes supplémentaires de chaque côté) pour suivre une vraie partition.
const PORTEE_SOL = [
  { pos: -6, solfege: "Fa", lettre: "F", octave: 3 }, { pos: -5, solfege: "Sol", lettre: "G", octave: 3 },
  { pos: -4, solfege: "La", lettre: "A", octave: 3 }, { pos: -3, solfege: "Si", lettre: "B", octave: 3 },
  { pos: -2, solfege: "Do", lettre: "C", octave: 4 }, { pos: -1, solfege: "Ré", lettre: "D", octave: 4 },
  { pos: 0, solfege: "Mi", lettre: "E", octave: 4 }, { pos: 1, solfege: "Fa", lettre: "F", octave: 4 },
  { pos: 2, solfege: "Sol", lettre: "G", octave: 4 }, { pos: 3, solfege: "La", lettre: "A", octave: 4 },
  { pos: 4, solfege: "Si", lettre: "B", octave: 4 }, { pos: 5, solfege: "Do", lettre: "C", octave: 5 },
  { pos: 6, solfege: "Ré", lettre: "D", octave: 5 }, { pos: 7, solfege: "Mi", lettre: "E", octave: 5 },
  { pos: 8, solfege: "Fa", lettre: "F", octave: 5 }, { pos: 9, solfege: "Sol", lettre: "G", octave: 5 },
  { pos: 10, solfege: "La", lettre: "A", octave: 5 }, { pos: 11, solfege: "Si", lettre: "B", octave: 5 },
  { pos: 12, solfege: "Do", lettre: "C", octave: 6 }, { pos: 13, solfege: "Ré", lettre: "D", octave: 6 },
];
const PORTEE_FA = [
  { pos: -6, solfege: "La", lettre: "A", octave: 1 }, { pos: -5, solfege: "Si", lettre: "B", octave: 1 },
  { pos: -4, solfege: "Do", lettre: "C", octave: 2 }, { pos: -3, solfege: "Ré", lettre: "D", octave: 2 },
  { pos: -2, solfege: "Mi", lettre: "E", octave: 2 }, { pos: -1, solfege: "Fa", lettre: "F", octave: 2 },
  { pos: 0, solfege: "Sol", lettre: "G", octave: 2 }, { pos: 1, solfege: "La", lettre: "A", octave: 2 },
  { pos: 2, solfege: "Si", lettre: "B", octave: 2 }, { pos: 3, solfege: "Do", lettre: "C", octave: 3 },
  { pos: 4, solfege: "Ré", lettre: "D", octave: 3 }, { pos: 5, solfege: "Mi", lettre: "E", octave: 3 },
  { pos: 6, solfege: "Fa", lettre: "F", octave: 3 }, { pos: 7, solfege: "Sol", lettre: "G", octave: 3 },
  { pos: 8, solfege: "La", lettre: "A", octave: 3 }, { pos: 9, solfege: "Si", lettre: "B", octave: 3 },
  { pos: 10, solfege: "Do", lettre: "C", octave: 4 }, { pos: 11, solfege: "Ré", lettre: "D", octave: 4 },
  { pos: 12, solfege: "Mi", lettre: "E", octave: 4 }, { pos: 13, solfege: "Fa", lettre: "F", octave: 4 },
];

// Ledger lines : positions paires (= sur une ligne) en dehors de 0-8, jusqu'à la position donnée.
function lignesSupplementaires(pos) {
  const lignes = [];
  if (pos < 0) for (let p = -2; p >= pos; p -= 2) lignes.push(p);
  else if (pos > 8) for (let p = 10; p <= pos; p += 2) lignes.push(p);
  return lignes;
}

// Niveaux = ambitus (toutes les notes Do à Si sont dispo dès le niveau 1, seule la plage de
// positions sur la portée s'élargit) : du plus proche du centre de la portée au plus large.
const AMPLITUDE_NIVEAUX = [[0, 4], [-1, 5], [-2, 6], [-4, 9], [-6, 13]];
let musiqueEtat = { clef: "les-deux", niveau: 1, vitesse: 1, record: 0, mode: "niveau", notesPerso: [] };
let contexteAudio = null;
function jouerNote(lettre, octave, duree = 0.6) {
  try {
    contexteAudio = contexteAudio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = contexteAudio.createOscillator();
    const gain = contexteAudio.createGain();
    osc.type = "sine";
    osc.frequency.value = freqNote(lettre, octave);
    gain.gain.setValueAtTime(0.001, contexteAudio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, contexteAudio.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, contexteAudio.currentTime + duree);
    osc.connect(gain); gain.connect(contexteAudio.destination);
    osc.start(); osc.stop(contexteAudio.currentTime + duree);
  } catch (err) { console.error("Audio", err); }
}

async function enregistrerMusique(champs) {
  try {
    await setDoc(doc(db, "musiqueRevisions", eleveCourant), { eleve: eleveCourant, ...champs }, { merge: true });
    return true;
  } catch (err) {
    console.error("Musique", err);
    toast(`⚠️ Non enregistré (${err.code || err.message})`);
    return false;
  }
}

function toutesNotesClef(clef) {
  const liste = [];
  if (clef === "sol" || clef === "les-deux") PORTEE_SOL.forEach(n => liste.push({ ...n, clef: "sol", id: `sol-${n.pos}` }));
  if (clef === "fa" || clef === "les-deux") PORTEE_FA.forEach(n => liste.push({ ...n, clef: "fa", id: `fa-${n.pos}` }));
  return liste;
}

async function loadMusique() {
  const el = document.getElementById("musique-contenu");
  const eleve = eleveCourant;
  let data = null;
  try {
    const snap = await getDoc(doc(db, "musiqueRevisions", eleve));
    if (snap.exists()) data = snap.data();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger la musique. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || matiereCourante !== "musique") return;
  musiqueEtat = {
    clef: data?.clef || "les-deux", niveau: data?.niveau || 1, vitesse: data?.vitesse || 1, record: data?.record || 0,
    mode: data?.mode || "niveau", notesPerso: data?.notesPerso || [],
  };
  const modePerso = musiqueEtat.mode === "perso";
  const nbPerso = musiqueEtat.notesPerso.length;
  el.innerHTML = `
    <div class="tb-hero">
      <div class="dic-kicker">🎼 Musique</div>
      <h2>Lecture de notes</h2>
      <div class="dic-jauge-txt">${musiqueEtat.record ? `🏆 Record : ${musiqueEtat.record}` : "Pas encore de record"}</div>
    </div>
    <div class="dic-jeux">
      <button class="dic-jeu dj-musique-config"><span class="tc-emoji">⚙️</span><span class="tc-title">Choisir le niveau</span><span class="tc-sub">Clé, ambitus, vitesse</span></button>
      <button class="dic-jeu dj-musique-jouer"><span class="tc-emoji">🎵</span><span class="tc-title">Jouer</span><span class="tc-sub">${modePerso ? `${nbPerso} note${nbPerso > 1 ? "s" : ""} choisies` : `Niveau ${musiqueEtat.niveau}`}</span></button>
    </div>`;
  el.querySelector(".dj-musique-config").addEventListener("click", ouvrirConfigMusique);
  el.querySelector(".dj-musique-jouer").addEventListener("click", jeuMusique);
}

function ouvrirConfigMusique() {
  let modeChoisi = musiqueEtat.mode || "niveau";
  let clefChoisie = musiqueEtat.clef;
  let niveauChoisi = musiqueEtat.niveau;
  let vitesseChoisie = musiqueEtat.vitesse;
  const notesPerso = new Set(musiqueEtat.notesPerso || []);
  const corps = ouvrirLibre("");

  const dessiner = () => {
    corps.innerHTML = `<div class="game-head hdr-tapprendre"><div class="modal-kicker">🎼 Configuration</div><h3>Choisis comment t'entraîner</h3></div>
      <div class="game-body">
        <div class="mus-mode-grille">
          <button data-mode="niveau" class="mus-choix-btn ${modeChoisi === "niveau" ? "on" : ""}">🎚️ Par niveau</button>
          <button data-mode="perso" class="mus-choix-btn ${modeChoisi === "perso" ? "on" : ""}">🎯 Choisir mes notes</button>
        </div>
        ${modeChoisi === "niveau" ? `
          <div class="tb-choix-titre">Clé</div>
          <div class="mus-clefs-grille" id="mus-clefs">
            <button data-clef="sol" class="mus-choix-btn ${clefChoisie === "sol" ? "on" : ""}"><span class="mus-clef-symb">𝄞</span>Sol</button>
            <button data-clef="fa" class="mus-choix-btn ${clefChoisie === "fa" ? "on" : ""}"><span class="mus-clef-symb">𝄢</span>Fa</button>
            <button data-clef="les-deux" class="mus-choix-btn ${clefChoisie === "les-deux" ? "on" : ""}"><span class="mus-clef-symb">𝄞𝄢</span>Les deux</button>
          </div>
          <div class="tb-choix-titre">Niveau (toutes les notes, l'ambitus s'élargit)</div>
          <div class="mus-niveaux-grille" id="mus-niveaux">
            ${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="mus-choix-btn ${niveauChoisi === n ? "on" : ""}">${n}</button>`).join("")}
          </div>` : `
          <div class="tb-choix-titre" id="mus-select-compteur">Clique sur les notes à travailler (${notesPerso.size} choisie${notesPerso.size > 1 ? "s" : ""})</div>
          <div class="mus-select-actions">
            <button class="btn-ghost-small" id="mus-tout">Tout cocher</button>
            <button class="btn-ghost-small" id="mus-aucun">Tout décocher</button>
          </div>
          ${["sol", "fa"].map(c => `
            <div class="mus-portee-select">
              <div class="mus-cle">${c === "sol" ? "𝄞" : "𝄢"}</div>
              <div class="mus-select-scroll">
                <div class="mus-select-piste">
                  ${[0, 1, 2, 3, 4].map(i => `<div class="mus-ligne" style="bottom:${MUS_BASE_Y + i * 12}px"></div>`).join("")}
                  ${(c === "sol" ? PORTEE_SOL : PORTEE_FA).map((n, idx) => `${ledgerLinesHtml(n.pos, idx * 36 + 11, 30)}<button class="mus-note-select${notesPerso.has(`${c}-${n.pos}`) ? " on" : ""}" data-noteclef="${c}" data-pos="${n.pos}" data-lettre="${n.lettre}" data-octave="${n.octave}" style="left:${idx * 36}px;bottom:${MUS_BASE_Y + n.pos * 6}px"></button>`).join("")}
                </div>
              </div>
            </div>`).join("")}
        `}
        <div class="tb-choix-titre">Vitesse de départ</div>
        <div class="mus-vitesses-grille" id="mus-vitesses">
          ${["🐢 Zen", "🐇 Dynamique", "🚀 Rapide"].map((l, k) => `<button data-v="${k + 1}" class="mus-choix-btn ${vitesseChoisie === k + 1 ? "on" : ""}">${l}</button>`).join("")}
        </div>
        <button class="btn-primary btn-block" id="mus-valider">Enregistrer</button>
      </div>`;

    corps.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => { modeChoisi = b.dataset.mode; dessiner(); }));
    corps.querySelectorAll("[data-clef]").forEach(b => b.addEventListener("click", () => {
      clefChoisie = b.dataset.clef;
      corps.querySelectorAll("[data-clef]").forEach(x => x.classList.toggle("on", x === b));
    }));
    corps.querySelectorAll("[data-n]").forEach(b => b.addEventListener("click", () => {
      niveauChoisi = Number(b.dataset.n);
      corps.querySelectorAll("[data-n]").forEach(x => x.classList.toggle("on", x === b));
    }));
    corps.querySelectorAll("[data-v]").forEach(b => b.addEventListener("click", () => {
      vitesseChoisie = Number(b.dataset.v);
      corps.querySelectorAll("[data-v]").forEach(x => x.classList.toggle("on", Number(x.dataset.v) === vitesseChoisie));
    }));
    corps.querySelectorAll(".mus-note-select").forEach(b => b.addEventListener("click", () => {
      const id = `${b.dataset.noteclef}-${b.dataset.pos}`;
      if (notesPerso.has(id)) notesPerso.delete(id); else notesPerso.add(id);
      b.classList.toggle("on");
      jouerNote(b.dataset.lettre, Number(b.dataset.octave), 0.25);
      const compteur = corps.querySelector("#mus-select-compteur");
      if (compteur) compteur.textContent = `Clique sur les notes à travailler (${notesPerso.size} choisie${notesPerso.size > 1 ? "s" : ""})`;
    }));
    corps.querySelector("#mus-tout")?.addEventListener("click", () => { toutesNotesClef("les-deux").forEach(n => notesPerso.add(n.id)); dessiner(); });
    corps.querySelector("#mus-aucun")?.addEventListener("click", () => { notesPerso.clear(); dessiner(); });

    corps.querySelector("#mus-valider").addEventListener("click", async () => {
      const champs = { mode: modeChoisi, clef: clefChoisie, niveau: niveauChoisi, vitesse: vitesseChoisie, notesPerso: [...notesPerso] };
      if (await enregistrerMusique(champs)) {
        document.getElementById("modal-libre-close").click();
        loadMusique();
      }
    });
  };
  dessiner();
}

// JOUER : plusieurs notes visibles à la fois sur la portée (comme une vraie partition qui défile),
// la note active est surlignée tout à gauche ; on voit les suivantes pendant qu'on déchiffre.
// Défilement CONTINU (boucle d'animation, pas des à-coups) : ça ralentit à l'approche de la note
// active et s'immobilise pile dessus si on bloque ; ça accélère tant qu'on répond vite.
const MUS_ESPACEMENT = 72;
const MUS_ZONE_RALENTI = 140;
const MUS_BASE_Y = 66; // marge sous la 1ère ligne, pour que les notes sous la portée (jusqu'à 3 ledger lines) ne soient pas rognées
function ledgerLinesHtml(pos, centreX, largeur) {
  return lignesSupplementaires(pos).map(p => `<div class="mus-ligne-sup" style="left:${centreX - largeur / 2}px;width:${largeur}px;bottom:${MUS_BASE_Y + p * 6}px"></div>`).join("");
}
function jeuMusique() {
  const modePerso = musiqueEtat.mode === "perso";
  const [ampliMin, ampliMax] = AMPLITUDE_NIVEAUX[(musiqueEtat.niveau || 1) - 1];
  const pool = modePerso
    ? toutesNotesClef("les-deux").filter(n => (musiqueEtat.notesPerso || []).includes(n.id))
    : toutesNotesClef(musiqueEtat.clef).filter(n => n.pos >= ampliMin && n.pos <= ampliMax);
  if (pool.length < 2) return ouvrirConfigMusique();
  const clefsPresentes = new Set(pool.map(n => n.clef));
  const clefs = modePerso ? ["sol", "fa"].filter(c => clefsPresentes.has(c)) : (musiqueEtat.clef === "les-deux" ? ["sol", "fa"] : [musiqueEtat.clef]);
  const vitesseBase = { 1: 35, 2: 60, 3: 95 }[musiqueEtat.vitesse] || 35;
  const vitesseMax = vitesseBase * 2.5;
  const noms = ["Do", "Ré", "Mi", "Fa", "Sol", "La", "Si"];
  let score = 0, arrete = false, reglee = false, index = 0;
  let position = 0, vitesseActuelle = vitesseBase, depuisArret = 0;
  let sequence = [];
  const piocher = () => pool[Math.floor(Math.random() * pool.length)];

  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">🎼 Musique</div><h3 id="mus-score">Score : 0</h3></div>
    <div class="game-body">
      <div id="mus-portees">${clefs.map(c => `
        <div class="mus-portee-vue">
          <div class="mus-cle">${c === "sol" ? "𝄞" : "𝄢"}</div>
          <div class="mus-fenetre">
            <div class="mus-surlignage"></div>
            ${[0, 1, 2, 3, 4].map(i => `<div class="mus-ligne" style="bottom:${MUS_BASE_Y + i * 12}px"></div>`).join("")}
            <div class="mus-piste" id="mus-piste-${c}"></div>
          </div>
        </div>`).join("")}</div>
      <div class="mus-reponses">${noms.map(n => `<button class="mus-rep-btn" data-rep="${n}">${n}</button>`).join("")}</div>
      <button class="btn-ghost-small" id="mus-terminer" style="margin-top:10px">🏁 Terminer</button>
    </div>`);

  const ajouterAuDom = (depuis) => {
    for (let i = depuis; i < sequence.length; i++) {
      const n = sequence[i];
      const piste = corps.querySelector(`#mus-piste-${n.clef}`);
      piste.insertAdjacentHTML("beforeend", ledgerLinesHtml(n.pos, i * MUS_ESPACEMENT + 7, 26));
      const el = document.createElement("div");
      el.className = "mus-note-fixe";
      el.dataset.i = i;
      el.style.left = `${i * MUS_ESPACEMENT}px`;
      el.style.bottom = `${MUS_BASE_Y + n.pos * 6 + 1}px`;
      piste.appendChild(el);
    }
  };
  const completerSequence = () => {
    const avant = sequence.length;
    while (sequence.length < index + 14) sequence.push(piocher());
    ajouterAuDom(avant);
  };
  completerSequence();

  let dernierTemps = performance.now();
  const animer = (t) => {
    if (arrete || document.getElementById("modal-libre").hidden) { arrete = true; return; }
    const dt = Math.min(50, t - dernierTemps);
    dernierTemps = t;
    const cible = index * MUS_ESPACEMENT;
    const distance = cible - position;
    if (distance > 0.5) {
      const facteur = Math.max(0, Math.min(1, distance / MUS_ZONE_RALENTI));
      position = Math.min(cible, position + vitesseActuelle * facteur * (dt / 1000));
      depuisArret = 0;
    } else {
      position = cible;
      depuisArret += dt;
    }
    clefs.forEach(c => { corps.querySelector(`#mus-piste-${c}`).style.transform = `translateX(-${position}px)`; });
    requestAnimationFrame(animer);
  };
  requestAnimationFrame(animer);

  const repondre = (nom) => {
    if (reglee || arrete) return;
    reglee = true;
    const actuelle = sequence[index];
    const ok = nom === actuelle.solfege;
    const noteEl = corps.querySelector(`#mus-piste-${actuelle.clef} .mus-note-fixe[data-i="${index}"]`);
    noteEl?.classList.add(ok ? "ok" : "ko");
    jouerNote(actuelle.lettre, actuelle.octave);
    if (ok) {
      score += 1;
      corps.querySelector("#mus-score").textContent = `Score : ${score}`;
      if (depuisArret < 1500) vitesseActuelle = Math.min(vitesseMax, vitesseActuelle * 1.08);
    } else {
      vitesseActuelle = vitesseBase;
    }
    journaliser({ correct: ok, source: "musique", question: `${actuelle.clef}-${actuelle.pos}`, reponse: nom });
    setTimeout(() => {
      index += 1;
      completerSequence();
      reglee = false;
    }, ok ? 400 : 900);
  };
  corps.querySelectorAll("[data-rep]").forEach(b => b.addEventListener("click", () => repondre(b.dataset.rep)));
  corps.querySelector("#mus-terminer").addEventListener("click", () => {
    arrete = true;
    const nouveau = score > musiqueEtat.record;
    if (nouveau && !estParent()) { musiqueEtat.record = score; enregistrerMusique({ record: score }); }
    corps.querySelector(".game-body").innerHTML = `<div class="today-score">${nouveau && score ? "🏆 Nouveau record" : "Score"} : ${score}</div>
      <button class="btn-primary btn-block" id="mus-encore">🔁 Rejouer</button>`;
    corps.querySelector("#mus-encore").addEventListener("click", jeuMusique);
  });
}

// ------------------------------------------------------------
// FRACTIONS — un seul niveau de maîtrise (0-5), questions mélangées selon la classe :
// CE2 = lire/comparer (camembert), collège = simplifier/additionner (même dénominateur).
// ------------------------------------------------------------
function pgcd(a, b) { return b === 0 ? a : pgcd(b, a % b); }
function genFractionBase(denMax) {
  const den = 2 + Math.floor(Math.random() * (denMax - 1));
  const num = 1 + Math.floor(Math.random() * (den - 1));
  return { num, den };
}
// Traits de séparation entre les parts (fines tranches blanches) pour qu'on puisse les compter
// à l'œil, plutôt qu'un simple dégradé plein/vide difficile à repérer sur le nombre total de parts.
function pieSvgFraction(num, den) {
  const slice = 360 / den;
  const gap = Math.min(3, slice / 4);
  const stops = [];
  let pos = 0;
  for (let i = 0; i < den; i++) {
    const couleur = i < num ? "#f06a3c" : "#fbe0c2";
    stops.push(`${couleur} ${pos}deg ${pos + slice - gap}deg`, `#fff ${pos + slice - gap}deg ${pos + slice}deg`);
    pos += slice;
  }
  return `<div style="width:120px;height:120px;border-radius:50%;margin:0 auto 12px;background:conic-gradient(${stops.join(",")});border:3px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.15)"></div>`;
}
function questionFractionLecture(denMax) {
  const f = genFractionBase(denMax);
  const texte = `${f.num}/${f.den}`;
  const distracteurs = new Set();
  let essais = 0;
  while (distracteurs.size < 2 && essais < 30) {
    essais += 1;
    const varieNum = Math.random() < 0.5;
    const d = varieNum
      ? { num: Math.min(f.den - 1, Math.max(1, f.num + (Math.random() < 0.5 ? 1 : -1))), den: f.den }
      : { num: f.num, den: Math.max(f.num + 1, f.den + (Math.random() < 0.5 ? 1 : -1)) };
    const cle = `${d.num}/${d.den}`;
    if (cle !== texte) distracteurs.add(cle);
  }
  const choix = melanger([texte, ...distracteurs]);
  return { visuel: pieSvgFraction(f.num, f.den), enonce: "Quelle fraction est coloriée ?", type: "qcm", choix, bonneReponse: choix.indexOf(texte) };
}
function questionFractionComparer(denMax) {
  const den = 2 + Math.floor(Math.random() * (denMax - 1));
  let n1 = 1 + Math.floor(Math.random() * (den - 1));
  let n2 = 1 + Math.floor(Math.random() * (den - 1));
  while (n2 === n1) n2 = 1 + Math.floor(Math.random() * (den - 1));
  const plusGrand = `${Math.max(n1, n2)}/${den}`;
  const choix = melanger([`${n1}/${den}`, `${n2}/${den}`]);
  return { enonce: `Quelle est la plus grande fraction : ${n1}/${den} ou ${n2}/${den} ?`, type: "qcm", choix, bonneReponse: choix.indexOf(plusGrand) };
}
function questionFractionSimplifier(denMax) {
  let f;
  do { f = genFractionBase(denMax); } while (pgcd(f.num, f.den) === 1);
  const g = pgcd(f.num, f.den);
  return { enonce: `Simplifie : ${f.num}/${f.den}`, type: "texte", bonneTexte: `${f.num / g}/${f.den / g}` };
}
function questionFractionCalculer(denMax) {
  const den = 2 + Math.floor(Math.random() * (denMax - 1));
  const n1 = 1 + Math.floor(Math.random() * (den - 1));
  const n2 = 1 + Math.floor(Math.random() * (den - 1));
  const somme = n1 + n2;
  const g = pgcd(somme, den);
  const texte = g > 1 ? `${somme / g}/${den / g}` : `${somme}/${den}`;
  return { enonce: `Calcule et simplifie si possible : ${n1}/${den} + ${n2}/${den}`, type: "texte", bonneTexte: texte };
}

let fractionsEtat = { niveau: 0, vus: 0, rates: 0 };
async function enregistrerFractions(champs) {
  try {
    await setDoc(doc(db, "fractionsRevisions", eleveCourant), { eleve: eleveCourant, ...champs }, { merge: true });
    return true;
  } catch (err) {
    console.error("Fractions", err);
    toast(`⚠️ Non enregistré (${err.code || err.message})`);
    return false;
  }
}

async function loadFractions() {
  const el = document.getElementById("fractions-contenu");
  const eleve = eleveCourant;
  let data = null;
  try {
    const snap = await getDoc(doc(db, "fractionsRevisions", eleve));
    if (snap.exists()) data = snap.data();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger les fractions. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || matiereCourante !== "fractions") return;
  fractionsEtat = { niveau: data?.niveau || 0, vus: data?.vus || 0, rates: data?.rates || 0 };
  const pct = Math.round(fractionsEtat.niveau / 5 * 100);
  el.innerHTML = `
    <div class="tb-hero">
      <div class="dic-kicker">🍕 Fractions</div>
      <h2>Ma maîtrise</h2>
      <div class="dic-jauge"><span style="width:${pct}%"></span></div>
      <div class="dic-jauge-txt">Niveau ${fractionsEtat.niveau}/5 · ${fractionsEtat.vus} question${fractionsEtat.vus > 1 ? "s" : ""} faites</div>
    </div>
    <div class="dic-jeux">
      <button class="dic-jeu dj-fraction"><span class="tc-emoji">🍕</span><span class="tc-title">Entraînement</span><span class="tc-sub">Lire, comparer, simplifier, calculer</span></button>
    </div>`;
  el.querySelector(".dj-fraction").addEventListener("click", jeuFractionsEntrainement);
}

function noterFraction(correct) {
  if (estParent()) return;
  fractionsEtat.niveau = correct ? Math.min(fractionsEtat.niveau + 1, 5) : Math.max(fractionsEtat.niveau - 1, 0);
  fractionsEtat.vus += 1;
  if (!correct) fractionsEtat.rates += 1;
  journaliser({ correct, source: "fractions", question: "fractions" });
  enregistrerFractions({ niveau: fractionsEtat.niveau, vus: fractionsEtat.vus, rates: fractionsEtat.rates });
}

function jeuFractionsEntrainement() {
  const niveauEleve = eleveInfo()?.niveau === "ce2" ? "ce2" : "college";
  const denMax = niveauEleve === "ce2" ? 6 : 12;
  const titre = "🍕 Fractions";
  const total = 8;
  let i = 0, bonnes = 0;
  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">${titre}</div><h3 id="fr-compteur"></h3></div><div class="game-body"></div>`);
  const generer = () => niveauEleve === "ce2"
    ? (Math.random() < 0.6 ? questionFractionLecture(denMax) : questionFractionComparer(denMax))
    : (Math.random() < 0.5 ? questionFractionSimplifier(denMax) : questionFractionCalculer(denMax));
  const afficher = () => {
    if (i >= total) return finJeuFractions(corps, titre, bonnes, total, jeuFractionsEntrainement);
    const q = generer();
    corps.querySelector("#fr-compteur").textContent = `${i + 1} / ${total}`;
    const zone = corps.querySelector(".game-body");
    const suivant = () => { i += 1; afficher(); };
    if (q.type === "qcm") {
      zone.innerHTML = `${q.visuel || ""}<div class="tj-question" style="font-size:20px">${q.enonce}</div>
        <div class="bonmot-choix">${q.choix.map((c, k) => `<button class="choix-btn bonmot-btn" data-k="${k}">${c}</button>`).join("")}</div>
        <div id="fr-resultat"></div>`;
      zone.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
        const ok = Number(b.dataset.k) === q.bonneReponse;
        zone.querySelectorAll("[data-k]").forEach(x => {
          x.disabled = true;
          if (Number(x.dataset.k) === q.bonneReponse) x.classList.add("correct");
          else if (x === b) x.classList.add("incorrect");
        });
        noterFraction(ok);
        if (ok) bonnes += 1;
        zone.querySelector("#fr-resultat").innerHTML = `<button class="btn-primary btn-block" id="fr-suivant">Suivant →</button>`;
        zone.querySelector("#fr-suivant").addEventListener("click", suivant);
      }));
    } else {
      zone.innerHTML = `<div class="tj-question" style="font-size:20px">${q.enonce}</div>
        <div class="ap-ecrire tj-ecrire"><input type="text" class="exo-input" id="fr-saisie" placeholder="ex: 3/4" autocomplete="off"><button class="btn-primary btn-small" id="fr-ok">OK</button></div>
        <div id="fr-resultat"></div>`;
      const valider = () => {
        const input = zone.querySelector("#fr-saisie");
        const v = input.value.trim().replace(/\s/g, "");
        if (!v || input.disabled) return;
        const ok = v === q.bonneTexte;
        input.disabled = true;
        zone.querySelector("#fr-ok").disabled = true;
        input.classList.add(ok ? "correct" : "incorrect");
        noterFraction(ok);
        if (ok) bonnes += 1;
        zone.querySelector("#fr-resultat").innerHTML = `${ok ? "" : `<div class="pr-verdict ko">Réponse : ${q.bonneTexte}</div>`}<button class="btn-primary btn-block" id="fr-suivant">Suivant →</button>`;
        zone.querySelector("#fr-suivant").addEventListener("click", suivant);
      };
      zone.querySelector("#fr-ok").addEventListener("click", valider);
      zone.querySelector("#fr-saisie").addEventListener("keydown", e => { if (e.key === "Enter") valider(); });
      zone.querySelector("#fr-saisie").focus();
    }
  };
  afficher();
}

function finJeuFractions(corps, titre, bonnes, total, relancer) {
  corps.querySelector(".game-body").innerHTML = `<div class="today-score${total && bonnes / total < 0.7 ? " score-low" : ""}">${titre} : ${bonnes}/${total}</div>
    <button class="btn-primary btn-block" id="fr-encore">🔁 Encore</button>
    <button class="btn-ghost-small" id="fr-fermer">Fermer</button>`;
  corps.querySelector("#fr-encore").addEventListener("click", relancer);
  corps.querySelector("#fr-fermer").addEventListener("click", () => document.getElementById("modal-libre-close").click());
}

// ------------------------------------------------------------
// VERBES IRRÉGULIERS ANGLAIS — traduction (QCM) + formes (prétérit, + participe si 3 colonnes).
// Réservé à Lucie (Léonie trop débutante). Repris de la liste de leoluce (verbes-anglais.html),
// participe passé ajouté pour l'option 3 colonnes.
// ------------------------------------------------------------
const VERBES_IRREGULIERS = [
  { inf: "Be", past: ["was", "were"], pp: ["been"], fr: "être" },
  { inf: "Become", past: ["became"], pp: ["become"], fr: "devenir" },
  { inf: "Build", past: ["built"], pp: ["built"], fr: "construire" },
  { inf: "Buy", past: ["bought"], pp: ["bought"], fr: "acheter" },
  { inf: "Bring", past: ["brought"], pp: ["brought"], fr: "apporter" },
  { inf: "Come", past: ["came"], pp: ["come"], fr: "venir" },
  { inf: "Choose", past: ["chose"], pp: ["chosen"], fr: "choisir" },
  { inf: "Do", past: ["did"], pp: ["done"], fr: "faire" },
  { inf: "Drink", past: ["drank"], pp: ["drunk"], fr: "boire" },
  { inf: "Drive", past: ["drove"], pp: ["driven"], fr: "conduire" },
  { inf: "Eat", past: ["ate"], pp: ["eaten"], fr: "manger" },
  { inf: "Fall", past: ["fell"], pp: ["fallen"], fr: "tomber" },
  { inf: "Feel", past: ["felt"], pp: ["felt"], fr: "ressentir" },
  { inf: "Feed", past: ["fed"], pp: ["fed"], fr: "nourrir" },
  { inf: "Find", past: ["found"], pp: ["found"], fr: "trouver" },
  { inf: "Forget", past: ["forgot"], pp: ["forgotten"], fr: "oublier" },
  { inf: "Fly", past: ["flew"], pp: ["flown"], fr: "voler" },
  { inf: "Get", past: ["got"], pp: ["got"], fr: "obtenir" },
  { inf: "Give", past: ["gave"], pp: ["given"], fr: "donner" },
  { inf: "Go", past: ["went"], pp: ["gone"], fr: "aller" },
  { inf: "Grow", past: ["grew"], pp: ["grown"], fr: "grandir" },
  { inf: "Hide", past: ["hid"], pp: ["hidden"], fr: "cacher" },
  { inf: "Hear", past: ["heard"], pp: ["heard"], fr: "entendre" },
  { inf: "Have", past: ["had"], pp: ["had"], fr: "avoir" },
  { inf: "Hold", past: ["held"], pp: ["held"], fr: "tenir" },
  { inf: "Hurt", past: ["hurt"], pp: ["hurt"], fr: "blesser" },
  { inf: "Keep", past: ["kept"], pp: ["kept"], fr: "garder" },
  { inf: "Know", past: ["knew"], pp: ["known"], fr: "savoir" },
  { inf: "Leave", past: ["left"], pp: ["left"], fr: "quitter" },
  { inf: "Lose", past: ["lost"], pp: ["lost"], fr: "perdre" },
  { inf: "Make", past: ["made"], pp: ["made"], fr: "fabriquer" },
  { inf: "Meet", past: ["met"], pp: ["met"], fr: "rencontrer" },
  { inf: "Put", past: ["put"], pp: ["put"], fr: "mettre" },
  { inf: "Pay", past: ["paid"], pp: ["paid"], fr: "payer" },
  { inf: "Read", past: ["read"], pp: ["read"], fr: "lire" },
  { inf: "Run", past: ["ran"], pp: ["run"], fr: "courir" },
  { inf: "Say", past: ["said"], pp: ["said"], fr: "dire" },
  { inf: "See", past: ["saw"], pp: ["seen"], fr: "voir" },
  { inf: "Send", past: ["sent"], pp: ["sent"], fr: "envoyer" },
  { inf: "Sell", past: ["sold"], pp: ["sold"], fr: "vendre" },
  { inf: "Show", past: ["showed"], pp: ["shown"], fr: "montrer" },
  { inf: "Sing", past: ["sang"], pp: ["sung"], fr: "chanter" },
  { inf: "Sit", past: ["sat"], pp: ["sat"], fr: "s'asseoir" },
  { inf: "Sleep", past: ["slept"], pp: ["slept"], fr: "dormir" },
  { inf: "Speak", past: ["spoke"], pp: ["spoken"], fr: "parler" },
  { inf: "Swim", past: ["swam"], pp: ["swum"], fr: "nager" },
  { inf: "Take", past: ["took"], pp: ["taken"], fr: "prendre" },
  { inf: "Tell", past: ["told"], pp: ["told"], fr: "raconter" },
  { inf: "Think", past: ["thought"], pp: ["thought"], fr: "penser" },
  { inf: "Throw", past: ["threw"], pp: ["thrown"], fr: "lancer" },
  { inf: "Understand", past: ["understood"], pp: ["understood"], fr: "comprendre" },
  { inf: "Wear", past: ["wore"], pp: ["worn"], fr: "porter" },
  { inf: "Wake", past: ["woke"], pp: ["woken"], fr: "se réveiller" },
  { inf: "Win", past: ["won"], pp: ["won"], fr: "gagner" },
  { inf: "Write", past: ["wrote"], pp: ["written"], fr: "écrire" },
];

let verbesEtat = { colonnes: 2, faits: {} };
function cleVerbe(v) { return v.inf.toLowerCase(); }
function infoVerbe(v) { return verbesEtat.faits[cleVerbe(v)] || null; }

async function enregistrerVerbes(champs) {
  try {
    await setDoc(doc(db, "verbesRevisions", eleveCourant), { eleve: eleveCourant, ...champs }, { merge: true });
    return true;
  } catch (err) {
    console.error("Verbes", err);
    toast(`⚠️ Non enregistré (${err.code || err.message})`);
    return false;
  }
}

function serieVerbes(n, pool = VERBES_IRREGULIERS) {
  const auj = todayISO();
  const rang = v => {
    const x = infoVerbe(v);
    if (!x) return 1;
    if (x.dernierResultat === false) return 0;
    if ((x.prochaineDate || "") <= auj) return 2 + x.niveau / 10;
    return 3 + x.niveau;
  };
  return melanger(pool).sort((a, b) => rang(a) - rang(b)).slice(0, n);
}

function noterVerbe(v, correct) {
  if (estParent()) return;
  const cle = cleVerbe(v);
  const x = { niveau: 0, vus: 0, rates: 0, ...(verbesEtat.faits[cle] || {}) };
  const monte = correct && x.monteLe !== todayISO();
  x.niveau = correct ? Math.min(x.niveau + (monte ? 1 : 0), 5) : Math.max(x.niveau - 1, 0);
  if (monte) x.monteLe = todayISO();
  x.vus += 1;
  if (!correct) x.rates += 1;
  x.dernierResultat = correct;
  const d = new Date();
  d.setDate(d.getDate() + (correct ? NIVEAUX_JOURS[x.niveau] : 0));
  x.prochaineDate = d.toISOString().slice(0, 10);
  verbesEtat.faits[cle] = x;
  journaliser({ correct, source: "verbes", question: v.inf, reponse: "" });
  enregistrerVerbes({ faits: { [cle]: x } });
}

async function loadVerbes() {
  const el = document.getElementById("verbes-contenu");
  const eleve = eleveCourant;
  let data = null;
  try {
    const snap = await getDoc(doc(db, "verbesRevisions", eleve));
    if (snap.exists()) data = snap.data();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger les verbes. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || matiereCourante !== "verbes") return;
  verbesEtat = { colonnes: data?.colonnes || 2, faits: data?.faits || {} };
  const sus = VERBES_IRREGULIERS.filter(v => (infoVerbe(v)?.niveau || 0) >= 3).length;
  el.innerHTML = `
    <div class="tb-hero">
      <div class="dic-kicker">💬 Verbes irréguliers</div>
      <h2>${verbesEtat.colonnes} colonnes : infinitif${verbesEtat.colonnes === 3 ? ", prétérit, participe" : ", prétérit"}</h2>
      <div class="dic-jauge"><span style="width:${Math.round(sus / VERBES_IRREGULIERS.length * 100)}%"></span></div>
      <div class="dic-jauge-txt">${sus} / ${VERBES_IRREGULIERS.length} bien sus</div>
      <div class="tb-choix-titre">Tu les travailles sur combien de colonnes en classe ?</div>
      <div class="vb-colonnes-grille" id="vb-colonnes">
        <button data-c="2" class="mus-choix-btn ${verbesEtat.colonnes === 2 ? "on" : ""}">2 colonnes<br>infinitif + prétérit</button>
        <button data-c="3" class="mus-choix-btn ${verbesEtat.colonnes === 3 ? "on" : ""}">3 colonnes<br>+ participe passé</button>
      </div>
    </div>
    <div class="dic-jeux">
      <button class="dic-jeu dj-verbes-trad"><span class="tc-emoji">🇫🇷</span><span class="tc-title">Traduction</span><span class="tc-sub">Que veut dire ce verbe ?</span></button>
      <button class="dic-jeu dj-verbes-formes"><span class="tc-emoji">✍️</span><span class="tc-title">Formes irrégulières</span><span class="tc-sub">Écris le(s) forme(s)</span></button>
    </div>`;
  el.querySelectorAll("#vb-colonnes [data-c]").forEach(b => b.addEventListener("click", async () => {
    if (await enregistrerVerbes({ colonnes: Number(b.dataset.c) })) loadVerbes();
  }));
  el.querySelector(".dj-verbes-trad").addEventListener("click", jeuVerbesTraduction);
  el.querySelector(".dj-verbes-formes").addEventListener("click", jeuVerbesFormes);
}

function distracteursFr(v, n = 2) {
  return melanger(VERBES_IRREGULIERS.filter(x => x.fr !== v.fr).map(x => x.fr)).slice(0, n);
}

function jeuVerbesTraduction() {
  const serie = serieVerbes(10);
  const titre = "🇫🇷 Traduction";
  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">${titre}</div><h3 id="vb-compteur"></h3></div><div class="game-body"></div>`);
  let i = 0, bonnes = 0;
  const afficher = () => {
    if (i >= serie.length) return finJeuVerbes(corps, titre, bonnes, serie.length, jeuVerbesTraduction);
    const v = serie[i];
    const choix = melanger([v.fr, ...distracteursFr(v)]);
    corps.querySelector("#vb-compteur").textContent = `${i + 1} / ${serie.length}`;
    corps.querySelector(".game-body").innerHTML = `<div class="tj-question" style="font-size:32px">${v.inf}</div>
      <div class="bonmot-choix">${choix.map((c, k) => `<button class="choix-btn bonmot-btn" data-k="${k}">${c}</button>`).join("")}</div>
      <div id="vb-resultat"></div>`;
    corps.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
      const ok = choix[Number(b.dataset.k)] === v.fr;
      corps.querySelectorAll("[data-k]").forEach(x => {
        x.disabled = true;
        if (x.textContent === v.fr) x.classList.add("correct");
        else if (x === b) x.classList.add("incorrect");
      });
      noterVerbe(v, ok);
      if (ok) bonnes += 1;
      corps.querySelector("#vb-resultat").innerHTML = `<button class="btn-primary btn-block" id="vb-suivant">Suivant →</button>`;
      corps.querySelector("#vb-suivant").addEventListener("click", () => { i += 1; afficher(); });
    }));
  };
  afficher();
}

function jeuVerbesFormes() {
  const serie = serieVerbes(10);
  const titre = "✍️ Formes irrégulières";
  const trois = verbesEtat.colonnes === 3;
  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">${titre}</div><h3 id="vb-compteur"></h3></div><div class="game-body"></div>`);
  let i = 0, bonnes = 0;
  const afficher = () => {
    if (i >= serie.length) return finJeuVerbes(corps, titre, bonnes, serie.length, jeuVerbesFormes);
    const v = serie[i];
    corps.querySelector("#vb-compteur").textContent = `${i + 1} / ${serie.length}`;
    corps.querySelector(".game-body").innerHTML = `<div class="tj-question" style="font-size:32px">${v.inf}</div>
      <div class="ap-ecrire tj-ecrire" style="flex-direction:column;align-items:stretch;gap:8px">
        <input type="text" class="exo-input" id="vb-pret" placeholder="prétérit" autocomplete="off">
        ${trois ? `<input type="text" class="exo-input" id="vb-pp" placeholder="participe passé" autocomplete="off">` : ""}
        <button class="btn-primary btn-small" id="vb-ok">OK</button>
      </div>
      <div id="vb-resultat"></div>`;
    const valider = () => {
      const pret = corps.querySelector("#vb-pret");
      const vPret = pret.value.trim().toLowerCase();
      const vPp = trois ? corps.querySelector("#vb-pp").value.trim().toLowerCase() : "";
      if (!vPret || (trois && !vPp) || pret.disabled) return;
      const okPret = v.past.includes(vPret);
      const okPp = !trois || v.pp.includes(vPp);
      const ok = okPret && okPp;
      corps.querySelectorAll(".exo-input").forEach(inp => { inp.disabled = true; });
      pret.classList.add(okPret ? "correct" : "incorrect");
      if (trois) corps.querySelector("#vb-pp").classList.add(okPp ? "correct" : "incorrect");
      corps.querySelector("#vb-ok").disabled = true;
      noterVerbe(v, ok);
      if (ok) bonnes += 1;
      corps.querySelector("#vb-resultat").innerHTML = `${ok ? "" : `<div class="pr-verdict ko">Réponse : ${v.past.join(" / ")}${trois ? ` — ${v.pp.join(" / ")}` : ""}</div>`}<button class="btn-primary btn-block" id="vb-suivant">Suivant →</button>`;
      corps.querySelector("#vb-suivant").addEventListener("click", () => { i += 1; afficher(); });
    };
    corps.querySelector("#vb-ok").addEventListener("click", valider);
    corps.querySelectorAll(".exo-input").forEach(inp => inp.addEventListener("keydown", e => { if (e.key === "Enter") valider(); }));
    corps.querySelector("#vb-pret").focus();
  };
  afficher();
}

function finJeuVerbes(corps, titre, bonnes, total, relancer) {
  corps.querySelector(".game-body").innerHTML = `<div class="today-score${total && bonnes / total < 0.7 ? " score-low" : ""}">${titre} : ${bonnes}/${total}</div>
    <button class="btn-primary btn-block" id="vb-encore">🔁 Encore</button>
    <button class="btn-ghost-small" id="vb-fermer">Fermer</button>`;
  corps.querySelector("#vb-encore").addEventListener("click", relancer);
  corps.querySelector("#vb-fermer").addEventListener("click", () => document.getElementById("modal-libre-close").click());
}

// ------------------------------------------------------------
// JEUX DE FRANÇAIS (fixes) — homophones, nature des mots, adjectifs, conjugaison, fonctions.
// Accessible depuis l'onglet Français → "🎮 Jeux", pour les deux élèves. Contenu relu et repris
// de leoluce (homophones.html, natures.html, adjectifs.html, conjugaison.html, fonctions.html).
// ------------------------------------------------------------
const HOMOPHONES = [
  { pair: "a / à", choices: ["a", "à"], qs: [
    { p: "Le chat {_} faim.", c: "a", e: "« a » = il a → verbe avoir au présent" },
    { p: "Elle va {_} l'école.", c: "à", e: "« à » = préposition de lieu" },
    { p: "Mon père {_} une voiture rouge.", c: "a", e: "« a » = verbe avoir → on peut remplacer par « avait »" },
    { p: "Il pense {_} toi.", c: "à", e: "« à » = préposition → on ne peut pas remplacer par « avait »" },
    { p: "Le soleil {_} brillé toute la journée.", c: "a", e: "« a » brillé = passé composé avec avoir" },
    { p: "Elle est bonne {_} la course.", c: "à", e: "« à » = préposition → « bonne à la course »" },
  ] },
  { pair: "on / ont", choices: ["on", "ont"], qs: [
    { p: "Les enfants {_} faim.", c: "ont", e: "« ont » = ils ont → verbe avoir. Remplace par « ils » → ça marche !" },
    { p: "{_} joue dans le jardin.", c: "on", e: "« on » = pronom. Remplace par « ils » → « ils joue » ne marche pas" },
    { p: "Ils {_} mangé la tarte.", c: "ont", e: "« ont » mangé = passé composé → ils ont" },
    { p: "{_} part demain.", c: "on", e: "« on » = pronom sujet" },
    { p: "Les oiseaux {_} froid.", c: "ont", e: "« ont » = verbe avoir → les oiseaux ont froid" },
    { p: "{_} dirait que c'est vrai.", c: "on", e: "« on » = pronom indéfini" },
  ] },
  { pair: "ou / où", choices: ["ou", "où"], qs: [
    { p: "Tu veux du pain {_} du gâteau ?", c: "ou", e: "« ou » = choix entre deux choses" },
    { p: "La ville {_} j'habite est belle.", c: "où", e: "« où » = lieu relatif. On peut remplacer par « dans laquelle »" },
    { p: "{_} est mon sac ?", c: "où", e: "« où » = question de lieu" },
    { p: "Il viendra lundi {_} mardi.", c: "ou", e: "« ou » = choix → on peut remplacer par « ou bien »" },
    { p: "Le parc {_} nous jouons est grand.", c: "où", e: "« où » = lieu → « dans lequel nous jouons »" },
    { p: "Tu préfères le bleu {_} le rouge ?", c: "ou", e: "« ou » = choix entre deux options" },
  ] },
  { pair: "est / et", choices: ["est", "et"], qs: [
    { p: "Le ciel {_} bleu.", c: "est", e: "« est » = il est → verbe être au présent" },
    { p: "J'aime le chocolat {_} la vanille.", c: "et", e: "« et » = liaison. On peut remplacer par « ainsi que »" },
    { p: "Elle {_} partie tôt ce matin.", c: "est", e: "« est » partie = passé composé avec être" },
    { p: "Il mange une pomme {_} une poire.", c: "et", e: "« et » = liaison entre deux éléments" },
    { p: "Ce film {_} passionnant.", c: "est", e: "« est » = verbe être → on peut remplacer par « était »" },
  ] },
  { pair: "son / sont", choices: ["son", "sont"], qs: [
    { p: "Les élèves {_} fatigués.", c: "sont", e: "« sont » = ils sont → remplace par « étaient » → ça marche !" },
    { p: "Elle a perdu {_} cahier.", c: "son", e: "« son » = déterminant possessif → son/sa/ses" },
    { p: "Les fleurs {_} belles.", c: "sont", e: "« sont » = verbe être au pluriel" },
    { p: "Il a rangé {_} manteau.", c: "son", e: "« son » = possessif → on ne peut pas remplacer par « étaient »" },
    { p: "Mes amis {_} gentils.", c: "sont", e: "« sont » = ils sont → « étaient » fonctionne à l'imparfait" },
    { p: "Le chien mange {_} repas.", c: "son", e: "« son » = déterminant possessif masculin" },
  ] },
  { pair: "c'est / ces / ses", choices: ["c'est", "ces", "ses"], qs: [
    { p: "Elle range {_} affaires.", c: "ses", e: "« ses » = possessif pluriel → ses affaires à elle" },
    { p: "{_} une belle journée.", c: "c'est", e: "« c'est » = présentation → on peut remplacer par « cela est »" },
    { p: "Je regarde {_} étoiles.", c: "ces", e: "« ces » = démonstratif → ces étoiles-là" },
    { p: "{_} magnifique !", c: "c'est", e: "« c'est » = cela est magnifique" },
    { p: "Il a pris {_} livres.", c: "ses", e: "« ses » = possessif → les livres qui lui appartiennent" },
  ] },
  { pair: "leur / leurs", choices: ["leur", "leurs"], qs: [
    { p: "Je {_} ai dit bonjour.", c: "leur", e: "« leur » = pronom COI → je dis à eux → singulier" },
    { p: "Ils rangent {_} affaires.", c: "leurs", e: "« leurs » = possessif pluriel → plusieurs affaires" },
    { p: "Elle {_} a offert un cadeau.", c: "leur", e: "« leur » = pronom → à eux/elles" },
    { p: "Les enfants ont fini {_} devoirs.", c: "leurs", e: "« leurs » = possessif → plusieurs devoirs" },
    { p: "Je {_} explique la leçon.", c: "leur", e: "« leur » = à eux → pronom COI" },
    { p: "Ils adorent {_} parents.", c: "leurs", e: "« leurs » = possessif pluriel → leurs parents à eux" },
  ] },
  { pair: "mais / mes / met", choices: ["mais", "mes", "met"], qs: [
    { p: "Je veux venir, {_} je suis fatigué.", c: "mais", e: "« mais » = opposition/contraste" },
    { p: "Elle {_} la table.", c: "met", e: "« met » = verbe mettre au présent → il/elle met" },
    { p: "J'ai perdu {_} clés.", c: "mes", e: "« mes » = possessif pluriel de première personne" },
    { p: "Il pleut, {_} il fait chaud.", c: "mais", e: "« mais » = opposition entre deux idées" },
    { p: "Elle {_} son manteau.", c: "met", e: "« met » = verbe mettre → on peut remplacer par « mettait »" },
    { p: "{_} parents sont gentils.", c: "mes", e: "« mes » = possessif pluriel → mes parents à moi" },
  ] },
];

const NATURES_NOMS = { nom: "nom", verbe: "verbe", adjectif: "adjectif", determinant: "déterminant", pronom: "pronom", preposition: "préposition", adverbe: "adverbe", conjonction: "conjonction", interjection: "interjection" };
const NATURE_PHRASES = [
  { text: [{ w: "Le", n: "determinant" }, { w: "petit", n: "adjectif" }, { w: "chat", n: "nom" }, { w: "mange", n: "verbe" }, { w: "du", n: "determinant" }, { w: "poisson", n: "nom" }, { w: ".", n: null }] },
  { text: [{ w: "Elle", n: "pronom" }, { w: "court", n: "verbe" }, { w: "très", n: "adverbe" }, { w: "vite", n: "adverbe" }, { w: "dans", n: "preposition" }, { w: "le", n: "determinant" }, { w: "jardin", n: "nom" }, { w: ".", n: null }] },
  { text: [{ w: "Les", n: "determinant" }, { w: "fleurs", n: "nom" }, { w: "sont", n: "verbe" }, { w: "belles", n: "adjectif" }, { w: "et", n: "conjonction" }, { w: "parfumées", n: "adjectif" }, { w: ".", n: null }] },
  { text: [{ w: "Mon", n: "determinant" }, { w: "chien", n: "nom" }, { w: "est", n: "verbe" }, { w: "grand", n: "adjectif" }, { w: "et", n: "conjonction" }, { w: "gentil", n: "adjectif" }, { w: ".", n: null }] },
  { text: [{ w: "Il", n: "pronom" }, { w: "joue", n: "verbe" }, { w: "souvent", n: "adverbe" }, { w: "avec", n: "preposition" }, { w: "ses", n: "determinant" }, { w: "amis", n: "nom" }, { w: ".", n: null }] },
  { text: [{ w: "La", n: "determinant" }, { w: "belle", n: "adjectif" }, { w: "princesse", n: "nom" }, { w: "chante", n: "verbe" }, { w: "doucement", n: "adverbe" }, { w: ".", n: null }] },
  { text: [{ w: "Nous", n: "pronom" }, { w: "aimons", n: "verbe" }, { w: "les", n: "determinant" }, { w: "gâteaux", n: "nom" }, { w: "au", n: "determinant" }, { w: "chocolat", n: "nom" }, { w: ".", n: null }] },
  { text: [{ w: "Oh", n: "interjection" }, { w: "!", n: null }, { w: "Ce", n: "determinant" }, { w: "livre", n: "nom" }, { w: "est", n: "verbe" }, { w: "passionnant", n: "adjectif" }, { w: ".", n: null }] },
  { text: [{ w: "Le", n: "determinant" }, { w: "soleil", n: "nom" }, { w: "brille", n: "verbe" }, { w: "mais", n: "conjonction" }, { w: "il", n: "pronom" }, { w: "fait", n: "verbe" }, { w: "froid", n: "adjectif" }, { w: ".", n: null }] },
  { text: [{ w: "Je", n: "pronom" }, { w: "lis", n: "verbe" }, { w: "un", n: "determinant" }, { w: "bon", n: "adjectif" }, { w: "livre", n: "nom" }, { w: ".", n: null }] },
  { text: [{ w: "Les", n: "determinant" }, { w: "enfants", n: "nom" }, { w: "rient", n: "verbe" }, { w: "joyeusement", n: "adverbe" }, { w: ".", n: null }] },
  { text: [{ w: "Elle", n: "pronom" }, { w: "met", n: "verbe" }, { w: "sa", n: "determinant" }, { w: "belle", n: "adjectif" }, { w: "robe", n: "nom" }, { w: "rouge", n: "adjectif" }, { w: ".", n: null }] },
  { text: [{ w: "Le", n: "determinant" }, { w: "cheval", n: "nom" }, { w: "galope", n: "verbe" }, { w: "rapidement", n: "adverbe" }, { w: "sur", n: "preposition" }, { w: "la", n: "determinant" }, { w: "plage", n: "nom" }, { w: ".", n: null }] },
  { text: [{ w: "Bravo", n: "interjection" }, { w: "!", n: null }, { w: "Tu", n: "pronom" }, { w: "as", n: "verbe" }, { w: "réussi", n: "verbe" }, { w: ".", n: null }] },
  { text: [{ w: "Il", n: "pronom" }, { w: "mange", n: "verbe" }, { w: "une", n: "determinant" }, { w: "pomme", n: "nom" }, { w: "verte", n: "adjectif" }, { w: ".", n: null }] },
];

const ADJECTIFS_QS = [
  { enonce: "Les chiens sont ____.", choices: ["grand", "grande", "grands", "grandes"], correct: "grands", expl: "« les chiens » → masculin pluriel → on ajoute -s → grands" },
  { enonce: "Des lapins ____ jouent.", choices: ["petit", "petite", "petits", "petites"], correct: "petits", expl: "« des lapins » → masculin pluriel → on ajoute -s → petits" },
  { enonce: "Les élèves sont ____.", choices: ["impatient", "impatiente", "impatients", "impatientes"], correct: "impatients", expl: "« les élèves » → masculin pluriel → on ajoute -s → impatients" },
  { enonce: "Les fleurs sont ____.", choices: ["beaux", "beau", "belle", "belles"], correct: "belles", expl: "« les fleurs » → féminin pluriel → belle + s → belles" },
  { enonce: "Des valises ____ partent.", choices: ["lourd", "lourds", "lourde", "lourdes"], correct: "lourdes", expl: "« des valises » → féminin pluriel → lourde + s → lourdes" },
  { enonce: "Les filles sont ____.", choices: ["sage", "sages", "sageux", "sageuse"], correct: "sages", expl: "« les filles » → féminin pluriel → sage + s → sages (déjà féminin)" },
  { enonce: "Ses ____ dessins brillent.", choices: ["beau", "beaux", "belle", "belles"], correct: "beaux", expl: "« beau » se termine par -eau → au pluriel on ajoute -x → beaux" },
  { enonce: "De ____ oiseaux chantent.", choices: ["nouveau", "nouveaux", "nouvelle", "nouvelles"], correct: "nouveaux", expl: "« nouveau » → -eau → on ajoute -x → nouveaux" },
  { enonce: "Ces jeux sont ____.", choices: ["génial", "géniaux", "génials", "géniale"], correct: "géniaux", expl: "« génial » se termine par -al → au pluriel → -aux → géniaux" },
  { enonce: "Des projets ____ commencent.", choices: ["royal", "royaux", "royals", "royale"], correct: "royaux", expl: "« royal » → -al → -aux → royaux" },
  { enonce: "Les animaux sont ____.", choices: ["amical", "amicals", "amicaux", "amicale"], correct: "amicaux", expl: "« amical » → -al → -aux → amicaux" },
  { enonce: "Les sacs sont ____.", choices: ["gros", "gross", "groses", "grosse"], correct: "gros", expl: "« gros » se termine déjà par -s → il ne change pas au pluriel" },
  { enonce: "Des manteaux ____ pendent.", choices: ["doux", "douxs", "douce", "douces"], correct: "doux", expl: "« doux » se termine par -x → il ne change pas au pluriel" },
  { enonce: "Une ____ maison brille.", choices: ["beau", "beaux", "belle", "belles"], correct: "belle", expl: "« une maison » → féminin singulier → belle" },
  { enonce: "Quel est le pluriel de « grand » (masc.) ?", choices: ["grands", "grandes", "grandaux", "grand"], correct: "grands", expl: "grand → masculin → on ajoute -s → grands" },
  { enonce: "Quel est le pluriel de « belle » (fém.) ?", choices: ["beaux", "belle", "belles", "belleux"], correct: "belles", expl: "belle → féminin → on ajoute -s → belles" },
  { enonce: "Quel est le pluriel de « beau » (masc.) ?", choices: ["beaus", "belles", "beaux", "beauxs"], correct: "beaux", expl: "beau → finit en -eau → on ajoute -x → beaux" },
  { enonce: "Quel est le pluriel de « nouveau » (masc.) ?", choices: ["nouveaus", "nouvelles", "nouveauxs", "nouveaux"], correct: "nouveaux", expl: "nouveau → finit en -eau → on ajoute -x → nouveaux" },
  { enonce: "Quel est le pluriel de « génial » (masc.) ?", choices: ["génials", "géniaux", "géniales", "géniaus"], correct: "géniaux", expl: "génial → finit en -al → devient -aux → géniaux" },
  { enonce: "Quel est le pluriel de « royal » (masc.) ?", choices: ["royals", "royales", "royaux", "royaus"], correct: "royaux", expl: "royal → finit en -al → devient -aux → royaux" },
  { enonce: "Quel est le pluriel de « gros » (masc.) ?", choices: ["gross", "groses", "gros", "grosses"], correct: "gros", expl: "gros → finit déjà en -s → ne change pas → gros" },
  { enonce: "Quel est le pluriel de « doux » (masc.) ?", choices: ["douxs", "douces", "doux", "douceux"], correct: "doux", expl: "doux → finit déjà en -x → ne change pas → doux" },
  { enonce: "Quel est le pluriel de « petit » (masc.) ?", choices: ["petites", "petit", "petits", "petitaux"], correct: "petits", expl: "petit → masculin → on ajoute -s → petits" },
  { enonce: "Quel est le pluriel de « chaud » (fém.) ?", choices: ["chaudes", "chauds", "chaude", "chaudaux"], correct: "chaudes", expl: "chaud au féminin → chaude → pluriel → chaudes" },
  { enonce: "Quel est le pluriel de « amical » (masc.) ?", choices: ["amicaux", "amicales", "amicals", "amicalux"], correct: "amicaux", expl: "amical → finit en -al → devient -aux → amicaux" },
  { enonce: "Quel est le pluriel de « impatient » (masc.) ?", choices: ["impatients", "impatientes", "impatient", "impatiaux"], correct: "impatients", expl: "impatient → masculin → on ajoute -s → impatients" },
];

const CONJUGAISON_QUESTIONS = [
  { pronom: "nous", inf: "manger", radical: "mange", correct: "ons", choices: ["ons", "ez", "ent", "ions"], phrase: "Nous {V} une pomme.", expl: "NOUS → présent 1er groupe → -ons → nous mangeons" },
  { pronom: "ils", inf: "chanter", radical: "chant", correct: "ent", choices: ["ons", "ez", "ent", "es"], phrase: "Ils {V} une chanson.", expl: "ILS → présent 1er groupe → -ent → ils chantent" },
  { pronom: "vous", inf: "jouer", radical: "jou", correct: "ez", choices: ["ons", "ez", "ent", "ais"], phrase: "Vous {V} au foot.", expl: "VOUS → présent 1er groupe → -ez → vous jouez" },
  { pronom: "il", inf: "finir", radical: "fin", correct: "it", choices: ["is", "it", "issons", "issez"], phrase: "Il {V} ses devoirs.", expl: "IL → présent 2e groupe → -it → il finit" },
  { pronom: "nous", inf: "finir", radical: "fin", correct: "issons", choices: ["issons", "issez", "issent", "isons"], phrase: "Nous {V} le travail.", expl: "NOUS → présent 2e groupe → -issons → nous finissons" },
  { pronom: "tu", inf: "être", radical: "", correct: "es", choices: ["es", "est", "sommes", "êtes"], phrase: "Tu {V} courageux.", expl: "TU ÊTRE → présent irrégulier → tu es" },
  { pronom: "j'", inf: "avoir", radical: "", correct: "ai", choices: ["ai", "as", "a", "avons"], phrase: "J'{V} faim.", expl: "J' AVOIR → présent → j'ai" },
  { pronom: "elle", inf: "aller", radical: "", correct: "va", choices: ["va", "vai", "alle", "aille"], phrase: "Elle {V} à l'école.", expl: "ELLE ALLER → présent irrégulier → elle va" },
  { pronom: "je", inf: "manger", radical: "mange", correct: "ais", choices: ["ais", "ait", "ions", "ez"], phrase: "Je {V} une glace.", expl: "JE → imparfait → -ais → je mangeais" },
  { pronom: "nous", inf: "jouer", radical: "jou", correct: "ions", choices: ["ions", "iez", "aient", "ais"], phrase: "Nous {V} dehors.", expl: "NOUS → imparfait → -ions → nous jouions" },
  { pronom: "ils", inf: "finir", radical: "finiss", correct: "aient", choices: ["aient", "ions", "iez", "ais"], phrase: "Ils {V} tard.", expl: "ILS → imparfait → -aient → ils finissaient" },
  { pronom: "tu", inf: "être", radical: "ét", correct: "ais", choices: ["ais", "ait", "ions", "ez"], phrase: "Tu {V} content.", expl: "TU ÊTRE → imparfait → tu étais" },
  { pronom: "elle", inf: "avoir", radical: "av", correct: "ait", choices: ["ait", "ais", "ions", "iez"], phrase: "Elle {V} peur.", expl: "ELLE AVOIR → imparfait → elle avait" },
  { pronom: "nous", inf: "aller", radical: "all", correct: "ions", choices: ["ions", "iez", "aient", "ais"], phrase: "Nous {V} à la mer.", expl: "NOUS ALLER → imparfait → nous allions" },
  { pronom: "je", inf: "manger", radical: "manger", correct: "ai", choices: ["ai", "as", "a", "ons"], phrase: "Je {V} ce soir.", expl: "JE → futur → -ai → je mangerai" },
  { pronom: "vous", inf: "chanter", radical: "chanter", correct: "ez", choices: ["ez", "ons", "ont", "as"], phrase: "Vous {V} demain.", expl: "VOUS → futur → -ez → vous chanterez" },
  { pronom: "il", inf: "finir", radical: "finir", correct: "a", choices: ["a", "as", "ai", "ont"], phrase: "Il {V} bientôt.", expl: "IL → futur → -a → il finira" },
  { pronom: "tu", inf: "être", radical: "ser", correct: "as", choices: ["as", "a", "ai", "ez"], phrase: "Tu {V} là.", expl: "TU ÊTRE → futur irrégulier → tu seras" },
  { pronom: "nous", inf: "avoir", radical: "aur", correct: "ons", choices: ["ons", "ez", "ont", "as"], phrase: "Nous {V} le temps.", expl: "NOUS AVOIR → futur irrégulier → nous aurons" },
  { pronom: "ils", inf: "aller", radical: "ir", correct: "ont", choices: ["ont", "ons", "ez", "as"], phrase: "Ils {V} au cinéma.", expl: "ILS ALLER → futur irrégulier → ils iront" },
  { pronom: "j'", inf: "manger", radical: "", correct: "ai", choices: ["ai", "as", "a", "avons"], phrase: "J'{V} mangé une pomme.", expl: "Passé composé avec AVOIR → j'ai mangé" },
  { pronom: "je", inf: "aller", radical: "", correct: "suis", choices: ["suis", "ai", "est", "es"], phrase: "Je {V} allé au marché.", expl: "ALLER → auxiliaire ÊTRE → je suis allé" },
  { pronom: "nous", inf: "finir", radical: "", correct: "avons", choices: ["avons", "sommes", "avez", "ont"], phrase: "Nous {V} fini le gâteau.", expl: "Passé composé avec AVOIR → nous avons fini" },
  { pronom: "elle", inf: "partir", radical: "", correct: "est", choices: ["est", "a", "sont", "ont"], phrase: "Elle {V} partie tôt.", expl: "PARTIR → auxiliaire ÊTRE → elle est partie" },
  { pronom: "je", inf: "manger", radical: "manger", correct: "ais", choices: ["ais", "ait", "ions", "ez"], phrase: "Je {V} bien.", expl: "JE → conditionnel → -ais → je mangerais" },
  { pronom: "nous", inf: "finir", radical: "finir", correct: "ions", choices: ["ions", "iez", "aient", "ais"], phrase: "Nous {V} plus vite.", expl: "NOUS → conditionnel → -ions → nous finirions" },
  { pronom: "ce", inf: "être", radical: "ser", correct: "ait", choices: ["ait", "ais", "ions", "ez"], phrase: "Ce {V} super.", expl: "ÊTRE → conditionnel → ce serait" },
  { pronom: "tu", inf: "avoir", radical: "aur", correct: "ais", choices: ["ais", "ait", "ions", "ez"], phrase: "Tu {V} raison.", expl: "AVOIR → conditionnel → tu aurais" },
];

const FONCTIONS_NOMS = { sujet: "sujet", verbe: "verbe", cod: "COD", coi: "COI", attribut: "attribut", cc_lieu: "complément de lieu", cc_temps: "complément de temps", cc_maniere: "complément de manière" };
const FONCTIONS_PHRASES = [
  { words: [{ w: "Le", f: "sujet" }, { w: "petit", f: "sujet" }, { w: "chat", f: "sujet" }, { w: "mange", f: "verbe" }, { w: "une", f: "cod" }, { w: "souris", f: "cod" }, { w: "dans", f: "cc_lieu" }, { w: "le", f: "cc_lieu" }, { w: "jardin", f: "cc_lieu" }, { w: ".", f: null }] },
  { words: [{ w: "Marie", f: "sujet" }, { w: "donne", f: "verbe" }, { w: "un", f: "cod" }, { w: "cadeau", f: "cod" }, { w: "à", f: "coi" }, { w: "son", f: "coi" }, { w: "ami", f: "coi" }, { w: "demain", f: "cc_temps" }, { w: ".", f: null }] },
  { words: [{ w: "Les", f: "sujet" }, { w: "enfants", f: "sujet" }, { w: "courent", f: "verbe" }, { w: "rapidement", f: "cc_maniere" }, { w: "dans", f: "cc_lieu" }, { w: "la", f: "cc_lieu" }, { w: "cour", f: "cc_lieu" }, { w: ".", f: null }] },
  { words: [{ w: "Mon", f: "sujet" }, { w: "père", f: "sujet" }, { w: "est", f: "verbe" }, { w: "médecin", f: "attribut" }, { w: ".", f: null }] },
  { words: [{ w: "Elle", f: "sujet" }, { w: "parle", f: "verbe" }, { w: "de", f: "coi" }, { w: "son", f: "coi" }, { w: "voyage", f: "coi" }, { w: "doucement", f: "cc_maniere" }, { w: ".", f: null }] },
  { words: [{ w: "Le", f: "sujet" }, { w: "chien", f: "sujet" }, { w: "aboie", f: "verbe" }, { w: "bruyamment", f: "cc_maniere" }, { w: "la", f: "cc_temps" }, { w: "nuit", f: "cc_temps" }, { w: ".", f: null }] },
  { words: [{ w: "Paul", f: "sujet" }, { w: "a", f: "verbe" }, { w: "lu", f: "verbe" }, { w: "ce", f: "cod" }, { w: "livre", f: "cod" }, { w: "hier", f: "cc_temps" }, { w: ".", f: null }] },
  { words: [{ w: "Les", f: "sujet" }, { w: "élèves", f: "sujet" }, { w: "semblent", f: "verbe" }, { w: "fatigués", f: "attribut" }, { w: "aujourd'hui", f: "cc_temps" }, { w: ".", f: null }] },
  { words: [{ w: "Le", f: "sujet" }, { w: "professeur", f: "sujet" }, { w: "explique", f: "verbe" }, { w: "la", f: "cod" }, { w: "leçon", f: "cod" }, { w: "clairement", f: "cc_maniere" }, { w: ".", f: null }] },
  { words: [{ w: "Ils", f: "sujet" }, { w: "pensent", f: "verbe" }, { w: "à", f: "coi" }, { w: "leurs", f: "coi" }, { w: "vacances", f: "coi" }, { w: "souvent", f: "cc_temps" }, { w: ".", f: null }] },
];

function construireQCM(enonce, choicesOriginal, correctValue, expl) {
  const choix = melanger([...new Set(choicesOriginal)]);
  return { enonce, choix, bonneReponse: choix.indexOf(correctValue), expl };
}
function qHomophones() {
  const groupe = HOMOPHONES[Math.floor(Math.random() * HOMOPHONES.length)];
  const q = groupe.qs[Math.floor(Math.random() * groupe.qs.length)];
  return construireQCM(q.p.replace("{_}", "____"), groupe.choices, q.c, q.e);
}
function qNature() {
  const phrase = NATURE_PHRASES[Math.floor(Math.random() * NATURE_PHRASES.length)];
  const candidats = phrase.text.filter(t => t.n);
  const cible = candidats[Math.floor(Math.random() * candidats.length)];
  const texte = phrase.text.map(t => (t === cible ? `<b>${t.w}</b>` : t.w)).join(" ");
  const autres = melanger(Object.keys(NATURES_NOMS).filter(n => n !== cible.n)).slice(0, 2).map(n => NATURES_NOMS[n]);
  return construireQCM(`${texte}<br>Quelle est la nature de « ${cible.w} » ?`, [NATURES_NOMS[cible.n], ...autres], NATURES_NOMS[cible.n], `« ${cible.w} » est un(e) ${NATURES_NOMS[cible.n]}.`);
}
function qAdjectifs() {
  const q = ADJECTIFS_QS[Math.floor(Math.random() * ADJECTIFS_QS.length)];
  return construireQCM(q.enonce, q.choices, q.correct, q.expl);
}
function qConjugaison() {
  const q = CONJUGAISON_QUESTIONS[Math.floor(Math.random() * CONJUGAISON_QUESTIONS.length)];
  const formes = q.choices.map(fin => q.radical + fin);
  const correct = q.radical + q.correct;
  const enonce = `${q.pronom} ____ (${q.inf}) : ${q.phrase.replace(/\{V\}|\{AUX\}/, "____")}`;
  return construireQCM(enonce, formes, correct, q.expl);
}
function qFonctions() {
  const phrase = FONCTIONS_PHRASES[Math.floor(Math.random() * FONCTIONS_PHRASES.length)];
  const groupes = [];
  phrase.words.forEach(w => {
    if (!w.f) { groupes.push(null); return; }
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.groupe.f === w.f) { dernier.groupe.mots.push(w.w); groupes.push(dernier); return; }
    const g = { f: w.f, mots: [w.w] };
    groupes.push({ groupe: g });
  });
  const groupesUniques = [...new Set(groupes.filter(Boolean).map(g => g.groupe))];
  const cible = groupesUniques[Math.floor(Math.random() * groupesUniques.length)];
  const texteComplet = phrase.words.map((w, i) => (groupes[i]?.groupe === cible ? `<b>${w.w}</b>` : w.w)).join(" ");
  const groupeTexte = cible.mots.join(" ");
  const autresDispo = melanger(Object.keys(FONCTIONS_NOMS).filter(f => f !== cible.f));
  const autres = autresDispo.slice(0, 2).map(f => FONCTIONS_NOMS[f]);
  return construireQCM(`${texteComplet}<br>Quelle est la fonction de « ${groupeTexte} » ?`, [FONCTIONS_NOMS[cible.f], ...autres], FONCTIONS_NOMS[cible.f], phrase.expl || `« ${groupeTexte} » = ${FONCTIONS_NOMS[cible.f]}.`);
}

const JEUX_FRANCAIS = [
  { id: "homophones", nom: "Homophones", emoji: "🔤", generer: qHomophones },
  { id: "nature", nom: "Nature des mots", emoji: "🌈", generer: qNature },
  { id: "adjectifs", nom: "Adjectifs", emoji: "🎨", generer: qAdjectifs },
  { id: "conjugaison", nom: "Conjugaison", emoji: "📝", generer: qConjugaison },
  { id: "fonctions", nom: "Fonctions", emoji: "🔍", generer: qFonctions },
];

let jeuxFrEtat = {};
async function enregistrerJeuxFr(champs) {
  try {
    await setDoc(doc(db, "jeuxFrRevisions", eleveCourant), { eleve: eleveCourant, ...champs }, { merge: true });
    return true;
  } catch (err) {
    console.error("JeuxFr", err);
    toast(`⚠️ Non enregistré (${err.code || err.message})`);
    return false;
  }
}

async function loadJeuxFrancais() {
  const el = document.getElementById("jeuxfr-contenu");
  const eleve = eleveCourant;
  let data = null;
  try {
    const snap = await getDoc(doc(db, "jeuxFrRevisions", eleve));
    if (snap.exists()) data = snap.data();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger les jeux. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || matiereCourante !== "francais") return;
  jeuxFrEtat = data || {};
  el.innerHTML = `
    <div class="tb-hero">
      <div class="dic-kicker">🎮 Jeux de français</div>
      <h2>Entraîne-toi en jouant</h2>
    </div>
    <div class="dic-jeux">${JEUX_FRANCAIS.map(j => {
      const niv = jeuxFrEtat[j.id]?.niveau || 0;
      return `<button class="dic-jeu dj-jeufr" data-jeu="${j.id}"><span class="tc-emoji">${j.emoji}</span><span class="tc-title">${j.nom}</span><span class="tc-sub">Niveau ${niv}/5</span></button>`;
    }).join("")}</div>`;
  el.querySelectorAll("[data-jeu]").forEach(b => b.addEventListener("click", () => jouerJeuFrancais(b.dataset.jeu)));
}

function jouerJeuFrancais(jeuId) {
  const jeu = JEUX_FRANCAIS.find(j => j.id === jeuId);
  const titre = `${jeu.emoji} ${jeu.nom}`;
  const total = 8;
  let i = 0, bonnes = 0;
  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">${titre}</div><h3 id="jf-compteur"></h3></div><div class="game-body"></div>`);
  const afficher = () => {
    if (i >= total) return finJeuFrancais(corps, titre, bonnes, total, jeuId);
    const q = jeu.generer();
    corps.querySelector("#jf-compteur").textContent = `${i + 1} / ${total}`;
    const zone = corps.querySelector(".game-body");
    zone.innerHTML = `<div class="jf-question">${q.enonce}</div>
      <div class="bonmot-choix">${q.choix.map((c, k) => `<button class="choix-btn bonmot-btn" data-k="${k}">${c}</button>`).join("")}</div>
      <div id="jf-resultat"></div>`;
    zone.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
      const ok = Number(b.dataset.k) === q.bonneReponse;
      zone.querySelectorAll("[data-k]").forEach(x => {
        x.disabled = true;
        if (Number(x.dataset.k) === q.bonneReponse) x.classList.add("correct");
        else if (x === b) x.classList.add("incorrect");
      });
      noterJeuFrancais(jeuId, ok);
      if (ok) bonnes += 1;
      zone.querySelector("#jf-resultat").innerHTML = `<div class="exo-explication">${q.expl || ""}</div><button class="btn-primary btn-block" id="jf-suivant">Suivant →</button>`;
      zone.querySelector("#jf-suivant").addEventListener("click", () => { i += 1; afficher(); });
    }));
  };
  afficher();
}

function noterJeuFrancais(jeuId, correct) {
  if (estParent()) return;
  const x = { niveau: 0, vus: 0, rates: 0, ...(jeuxFrEtat[jeuId] || {}) };
  x.niveau = correct ? Math.min(x.niveau + 1, 5) : Math.max(x.niveau - 1, 0);
  x.vus += 1;
  if (!correct) x.rates += 1;
  jeuxFrEtat[jeuId] = x;
  journaliser({ correct, source: `jeufr-${jeuId}`, question: jeuId });
  enregistrerJeuxFr({ [jeuId]: x });
}

function finJeuFrancais(corps, titre, bonnes, total, jeuId) {
  corps.querySelector(".game-body").innerHTML = `<div class="today-score${total && bonnes / total < 0.7 ? " score-low" : ""}">${titre} : ${bonnes}/${total}</div>
    <button class="btn-primary btn-block" id="jf-encore">🔁 Encore</button>
    <button class="btn-ghost-small" id="jf-fermer">Fermer</button>`;
  corps.querySelector("#jf-encore").addEventListener("click", () => jouerJeuFrancais(jeuId));
  corps.querySelector("#jf-fermer").addEventListener("click", () => document.getElementById("modal-libre-close").click());
}

// ------------------------------------------------------------
// JAPONAIS — hiragana : observer, voir le tracé animé, puis s'entraîner avec correction
// trait par trait (Hanzi Writer, données kanji-writer-data-jp sur jsDelivr).
// ------------------------------------------------------------
const HIRA_COLS = [
  { id: "a", label: "あ列", chars: [["あ", "a", "あい", "amour"], ["い", "i", "いぬ", "chien"], ["う", "u", "うえ", "au-dessus"], ["え", "e", "え", "dessin"], ["お", "o", "おかあさん", "maman"]] },
  { id: "ka", label: "か列", chars: [["か", "ka", "かさ", "parapluie"], ["き", "ki", "き", "arbre"], ["く", "ku", "くつ", "chaussures"], ["け", "ke", "けいたい", "téléphone"], ["こ", "ko", "こい", "carpe"]] },
  { id: "sa", label: "さ列", chars: [["さ", "sa", "さくら", "cerisier"], ["し", "shi", "しろくま", "ours blanc"], ["す", "su", "すし", "sushi"], ["せ", "se", "せんせい", "professeur"], ["そ", "so", "そら", "ciel"]] },
  { id: "ta", label: "た列", chars: [["た", "ta", "たこ", "pieuvre"], ["ち", "chi", "ちず", "carte"], ["つ", "tsu", "つき", "lune"], ["て", "te", "て", "main"], ["と", "to", "とけい", "montre"]] },
  { id: "na", label: "な列", chars: [["な", "na", "なか", "intérieur"], ["に", "ni", "にく", "viande"], ["ぬ", "nu", "ぬの", "tissu"], ["ね", "ne", "ねこ", "chat"], ["の", "no", "のはら", "prairie"]] },
  { id: "ha", label: "は列", chars: [["は", "ha", "はな", "fleur"], ["ひ", "hi", "ひと", "personne"], ["ふ", "fu", "ふね", "bateau"], ["へ", "he", "へそ", "nombril"], ["ほ", "ho", "ほし", "étoile"]] },
  { id: "ma", label: "ま列", chars: [["ま", "ma", "まち", "ville"], ["み", "mi", "みみ", "oreille"], ["む", "mu", "むし", "insecte"], ["め", "me", "め", "œil"], ["も", "mo", "もも", "pêche"]] },
  { id: "ya", label: "や列", chars: [["や", "ya", "やま", "montagne"], ["ゆ", "yu", "ゆき", "neige"], ["よ", "yo", "よてい", "programme"]] },
  { id: "ra", label: "ら列", chars: [["ら", "ra", "らいねん", "année prochaine"], ["り", "ri", "りか", "sciences"], ["る", "ru", "くるま", "voiture"], ["れ", "re", "れきし", "histoire"], ["ろ", "ro", "しろくま", "ours blanc"]] },
  { id: "wa", label: "わ列", chars: [["わ", "wa", "わに", "crocodile"], ["を", "wo", "ごはんをたべる", "manger du riz"], ["ん", "n", "しんかんせん", "shinkansen"]] },
];

const KATA_COLS = [
  { id: "a", label: "ア列", chars: [["ア", "a", "アイス", "glace"], ["イ", "i", "イギリス", "Angleterre"], ["ウ", "u", "ウール", "laine"], ["エ", "e", "エアコン", "climatisation"], ["オ", "o", "オレンジ", "orange"]] },
  { id: "ka", label: "カ列", chars: [["カ", "ka", "カメラ", "appareil photo"], ["キ", "ki", "キウイ", "kiwi"], ["ク", "ku", "クラス", "classe"], ["ケ", "ke", "ケーキ", "gâteau"], ["コ", "ko", "コアラ", "koala"]] },
  { id: "sa", label: "サ列", chars: [["サ", "sa", "サラダ", "salade"], ["シ", "shi", "シャツ", "chemise"], ["ス", "su", "スープ", "soupe"], ["セ", "se", "セーター", "pull"], ["ソ", "so", "ソファ", "canapé"]] },
  { id: "ta", label: "タ列", chars: [["タ", "ta", "タクシー", "taxi"], ["チ", "chi", "チーズ", "fromage"], ["ツ", "tsu", "ツアー", "excursion"], ["テ", "te", "テレビ", "télévision"], ["ト", "to", "トマト", "tomate"]] },
  { id: "na", label: "ナ列", chars: [["ナ", "na", "ナイフ", "couteau"], ["ニ", "ni", "ニット", "tricot"], ["ヌ", "nu", "ヌードル", "nouilles"], ["ネ", "ne", "ネクタイ", "cravate"], ["ノ", "no", "ノート", "cahier"]] },
  { id: "ha", label: "ハ列", chars: [["ハ", "ha", "ハンバーガー", "hamburger"], ["ヒ", "hi", "ヒーター", "radiateur"], ["フ", "fu", "フォーク", "fourchette"], ["ヘ", "he", "ヘリコプター", "hélicoptère"], ["ホ", "ho", "ホテル", "hôtel"]] },
  { id: "ma", label: "マ列", chars: [["マ", "ma", "マスク", "masque"], ["ミ", "mi", "ミルク", "lait"], ["ム", "mu", "ムービー", "film"], ["メ", "me", "メニュー", "menu"], ["モ", "mo", "モデル", "modèle"]] },
  { id: "ya", label: "ヤ列", chars: [["ヤ", "ya", "ヤード", "yard (unité)"], ["ユ", "yu", "ユーモア", "humour"], ["ヨ", "yo", "ヨーグルト", "yaourt"]] },
  { id: "ra", label: "ラ列", chars: [["ラ", "ra", "ラジオ", "radio"], ["リ", "ri", "リボン", "ruban"], ["ル", "ru", "ルール", "règle"], ["レ", "re", "レモン", "citron"], ["ロ", "ro", "ロボット", "robot"]] },
  { id: "wa", label: "ワ列", chars: [["ワ", "wa", "ワイン", "vin"], ["ヲ", "wo", "ヲ", "lettre très rare, presque plus utilisée"], ["ン", "n", "パン", "pain"]] },
];

function chargeurDonneesKana(char, onLoad, onError) {
  fetch(`https://cdn.jsdelivr.net/npm/kanji-writer-data-jp@0.0.1/${encodeURIComponent(char)}.json`)
    .then(r => r.json()).then(onLoad).catch(onError);
}

let japonaisEtat = { mastered: [], masteredKata: [] };
let japonaisScript = "hira";

function colsScript(script) { return script === "kata" ? KATA_COLS : HIRA_COLS; }
function masteredScript(script) { return script === "kata" ? japonaisEtat.masteredKata : japonaisEtat.mastered; }

async function enregistrerJaponais(champs) {
  try {
    await setDoc(doc(db, "japonaisRevisions", eleveCourant), { eleve: eleveCourant, ...champs }, { merge: true });
    return true;
  } catch (err) {
    console.error("Japonais", err);
    toast(`⚠️ Non enregistré (${err.code || err.message})`);
    return false;
  }
}

async function loadJaponais() {
  const el = document.getElementById("japonais-contenu");
  const eleve = eleveCourant;
  let data = null;
  try {
    const snap = await getDoc(doc(db, "japonaisRevisions", eleve));
    if (snap.exists()) data = snap.data();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger le japonais. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || matiereCourante !== "japonais") return;
  japonaisEtat = { mastered: data?.mastered || [], masteredKata: data?.masteredKata || [] };
  const cols = colsScript(japonaisScript);
  const mastered = masteredScript(japonaisScript);
  const total = cols.reduce((s, c) => s + c.chars.length, 0);
  const sus = mastered.length;
  el.innerHTML = `
    <div class="tb-hero">
      <div class="dic-kicker">🎌 Japonais</div>
      <h2>${japonaisScript === "kata" ? "Katakana" : "Hiragana"}</h2>
      <div class="dic-jauge"><span style="width:${total ? Math.round(sus / total * 100) : 0}%"></span></div>
      <div class="dic-jauge-txt">${sus} / ${total} appris</div>
      <div class="vb-colonnes-grille" id="jp-script-choix">
        <button data-s="hira" class="mus-choix-btn ${japonaisScript === "hira" ? "on" : ""}">あ Hiragana</button>
        <button data-s="kata" class="mus-choix-btn ${japonaisScript === "kata" ? "on" : ""}">ア Katakana</button>
      </div>
    </div>
    <div class="dic-jeux">${cols.map((c, idx) => {
      const faits = c.chars.filter(ch => mastered.includes(ch[0])).length;
      const precedente = cols[idx - 1];
      const verrouillee = precedente && precedente.chars.filter(ch => mastered.includes(ch[0])).length < seuilColonne(precedente);
      return verrouillee
        ? `<div class="dic-jeu dj-japonais-verrouille"><span class="tc-emoji">🔒</span><span class="tc-title">${c.label}</span><span class="tc-sub">Termine « ${precedente.label} » d'abord</span></div>`
        : `<button class="dic-jeu dj-japonais" data-col="${c.id}"><span class="tc-emoji">${c.chars[0][0]}</span><span class="tc-title">${c.label}</span><span class="tc-sub">${faits} / ${c.chars.length} appris</span></button>`;
    }).join("")}${colsMaitrisees(cols, mastered) >= 2
      ? `<button class="dic-jeu" id="jp-revision"><span class="tc-emoji">📝</span><span class="tc-title">Test de révision</span><span class="tc-sub">Mélange de plusieurs colonnes</span></button>`
      : ""}</div>`;
  el.querySelectorAll("#jp-script-choix [data-s]").forEach(b => b.addEventListener("click", () => { japonaisScript = b.dataset.s; loadJaponais(); }));
  el.querySelectorAll("[data-col]").forEach(b => b.addEventListener("click", () => apprendreColonneJaponais(b.dataset.col, japonaisScript)));
  const revBtn = el.querySelector("#jp-revision");
  if (revBtn) revBtn.addEventListener("click", () => jeuRevisionJaponais(japonaisScript));
}

function colsMaitrisees(cols, mastered) {
  return cols.filter(c => c.chars.every(ch => mastered.includes(ch[0]))).length;
}

function seuilColonne(col) { return Math.min(3, col.chars.length); }

// Parcourt une colonne en 3 cartes par caractère (observer, tracé animé, s'entraîner).
// Un caractère tracé sans erreur est maîtrisé tout de suite ; s'il y a eu des erreurs, il repasse
// en fin de file et sera reproposé jusqu'à un tracé propre (maîtrise complète de la colonne).
function apprendreColonneJaponais(colId, script) {
  const col = colsScript(script).find(c => c.id === colId);
  const champMastered = script === "kata" ? "masteredKata" : "mastered";
  let file = col.chars.map((_, idx) => idx);
  let writer = null;
  let erreurs = 0;

  const carteObserver = (corps, kana, romaji, mot, sens, idx) => {
    corps.innerHTML = `<div style="text-align:center">
      <div style="font-size:90px;line-height:1">${kana}</div>
      <div style="font-family:'Baloo 2',sans-serif;font-size:22px;font-weight:900;color:#2d2a4a;margin-top:4px">${romaji}</div>
      <div style="color:#827cab;margin-top:4px">${mot} — ${sens}</div>
      <button class="btn-primary btn-block" id="jp-suite">Suivant → le tracé</button>
    </div>`;
    corps.querySelector("#jp-suite").addEventListener("click", () => carteTrace(corps, kana, idx));
  };

  const carteTrace = (corps, kana, idx) => {
    corps.innerHTML = `<div style="text-align:center">
      <div class="jp-writer-zone" id="jp-writer"></div>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:8px">
        <button class="btn-ghost-small" id="jp-rejouer">🔁 Revoir le tracé</button>
      </div>
      <button class="btn-primary btn-block" id="jp-suite">À ton tour d'écrire →</button>
    </div>`;
    writer = HanziWriter.create("jp-writer", kana, { width: 220, height: 220, padding: 12, strokeAnimationSpeed: 1, delayBetweenStrokes: 300, charDataLoader: chargeurDonneesKana });
    writer.animateCharacter();
    corps.querySelector("#jp-rejouer").addEventListener("click", () => writer.animateCharacter());
    corps.querySelector("#jp-suite").addEventListener("click", () => carteQuiz(corps, kana, idx));
  };

  const carteQuiz = (corps, kana, idx) => {
    erreurs = 0;
    corps.innerHTML = `<div style="text-align:center">
      <div class="jp-writer-zone" id="jp-writer"></div>
      <div id="jp-quiz-msg" style="margin-top:10px;font-weight:800;color:#6a6690">Dessine « ${kana} » dans le cadre</div>
    </div>`;
    writer = HanziWriter.create("jp-writer", kana, { width: 220, height: 220, padding: 12, showHintAfterMisses: 2, charDataLoader: chargeurDonneesKana });
    writer.quiz({
      onMistake: () => { erreurs += 1; corps.querySelector("#jp-quiz-msg").textContent = "Pas tout à fait, réessaie 🙂"; },
      onCorrectStroke: () => { corps.querySelector("#jp-quiz-msg").textContent = "Bien !"; },
      onComplete: () => {
        corps.querySelector("#jp-quiz-msg").textContent = erreurs === 0 ? "✅ Bravo, bien joué !" : "👍 Fait, on le reverra pour bien le fixer.";
        setTimeout(() => terminerCaractereJaponais(kana, idx, erreurs === 0), 700);
      },
    });
  };

  const terminerCaractereJaponais = async (kana, idx, propre) => {
    if (propre && !japonaisEtat[champMastered].includes(kana)) {
      japonaisEtat[champMastered].push(kana);
      await enregistrerJaponais({ [champMastered]: japonaisEtat[champMastered] });
    } else if (!propre) {
      file.push(idx); // repasse en fin de file, sera reproposé
    }
    if (!file.length) return finColonneJaponais();
    etape();
  };

  const finColonneJaponais = () => {
    const corps = document.getElementById("modal-libre-corps");
    const proposerRevision = colsMaitrisees(colsScript(script), japonaisEtat[champMastered]) >= 2;
    corps.innerHTML = `<div class="game-head hdr-tapprendre"><div class="modal-kicker">🎌 ${col.label}</div><h3>🎉 Colonne maîtrisée !</h3></div>
      <div class="game-body" style="text-align:center">
        ${proposerRevision ? `<button class="btn-primary btn-block" id="jp-revision-suite">📝 Petit test de révision</button>` : ""}
        <button class="btn-ghost-small" id="jp-fermer">Terminer</button>
      </div>`;
    corps.querySelector("#jp-fermer").addEventListener("click", () => { document.getElementById("modal-libre-close").click(); loadJaponais(); });
    const revBtn = corps.querySelector("#jp-revision-suite");
    if (revBtn) revBtn.addEventListener("click", () => jeuRevisionJaponais(script));
  };

  const etape = () => {
    const idx = file.shift();
    const [kana, romaji, mot, sens] = col.chars[idx];
    const corps = ouvrirLibre(`<div class="game-head hdr-tapprendre"><div class="modal-kicker">🎌 ${col.label}</div><h3>Encore ${file.length + 1} à voir</h3></div>
      <div class="game-body" id="jp-corps"></div>`);
    carteObserver(corps.querySelector("#jp-corps"), kana, romaji, mot, sens, idx);
  };
  etape();
}

// Petit QCM qui mélange des caractères déjà maîtrisés de plusieurs colonnes
// (romaji à retrouver), pour fixer la lecture au-delà de la colonne du jour.
function jeuRevisionJaponais(script) {
  const cols = colsScript(script);
  const mastered = masteredScript(script);
  const pool = melanger(cols.flatMap(c => c.chars).filter(([k]) => mastered.includes(k)));
  const serie = pool.slice(0, Math.min(8, pool.length));
  const allKana = cols.flatMap(c => c.chars);
  const titre = `📝 Révision ${script === "kata" ? "katakana" : "hiragana"}`;
  const corps = ouvrirLibre(`<div class="game-head hdr-tentrainement"><div class="modal-kicker">${titre}</div><h3 id="jp-rev-compteur"></h3></div><div class="game-body"></div>`);
  let i = 0, bonnes = 0;
  const afficher = () => {
    if (i >= serie.length) return finJeuRevisionJaponais(corps, titre, bonnes, serie.length, () => jeuRevisionJaponais(script));
    const [kana, romaji] = serie[i];
    const choix = melanger([romaji, ...melanger(allKana.filter(c => c[1] !== romaji)).slice(0, 3).map(c => c[1])]);
    corps.querySelector("#jp-rev-compteur").textContent = `${i + 1} / ${serie.length}`;
    corps.querySelector(".game-body").innerHTML = `<div class="tj-question" style="font-size:64px">${kana}</div>
      <div class="bonmot-choix">${choix.map((c, k) => `<button class="choix-btn bonmot-btn" data-k="${k}">${c}</button>`).join("")}</div>
      <div id="jp-rev-resultat"></div>`;
    corps.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
      const ok = choix[Number(b.dataset.k)] === romaji;
      corps.querySelectorAll("[data-k]").forEach(x => {
        x.disabled = true;
        if (x.textContent === romaji) x.classList.add("correct");
        else if (x === b) x.classList.add("incorrect");
      });
      if (ok) bonnes += 1;
      corps.querySelector("#jp-rev-resultat").innerHTML = `<button class="btn-primary btn-block" id="jp-rev-suivant">Suivant →</button>`;
      corps.querySelector("#jp-rev-suivant").addEventListener("click", () => { i += 1; afficher(); });
    }));
  };
  afficher();
}

function finJeuRevisionJaponais(corps, titre, bonnes, total, relancer) {
  corps.querySelector(".game-body").innerHTML = `<div class="today-score${total && bonnes / total < 0.7 ? " score-low" : ""}">${titre} : ${bonnes}/${total}</div>
    <button class="btn-primary btn-block" id="jp-rev-encore">🔁 Encore</button>
    <button class="btn-ghost-small" id="jp-rev-fermer">Fermer</button>`;
  corps.querySelector("#jp-rev-encore").addEventListener("click", relancer);
  corps.querySelector("#jp-rev-fermer").addEventListener("click", () => document.getElementById("modal-libre-close").click());
}

// ------------------------------------------------------------
// CONTRÔLES / DST — échéances par élève (saisies par le parent), priorité automatique 7 jours avant
// ------------------------------------------------------------
const echeancesCache = {};

async function echeancesDe(eleve) {
  if (!eleve) return [];
  if (echeancesCache[eleve]) return echeancesCache[eleve];
  try {
    const snap = await getDoc(doc(db, "echeancesRevisions", eleve));
    echeancesCache[eleve] = snap.exists() ? (snap.data().liste || []) : [];
  } catch (err) {
    console.error("Échéances", err);
    echeancesCache[eleve] = [];
  }
  return echeancesCache[eleve];
}

function dateFr(iso, opts = { day: "numeric", month: "short" }) {
  return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", opts);
}

function quandControle(e) {
  const auj = todayISO();
  if (e.debut <= auj && e.fin >= auj) return { cls: "ct-maintenant", txt: "cette semaine" };
  const jours = Math.round((Date.parse(e.debut + "T12:00:00") - Date.parse(auj + "T12:00:00")) / 86400000);
  if (jours <= 7) return { cls: "ct-bientot", txt: jours === 1 ? "demain" : `dans ${jours} jours` };
  if (jours <= 21) return { cls: "ct-proche", txt: `dans ${Math.round(jours / 7)} semaine${jours >= 11 ? "s" : ""}` };
  return { cls: "", txt: `le ${dateFr(e.debut, { day: "numeric", month: "long" })}` };
}

function libelleControle(e) {
  return e.matiere ? `${MATIERES_UI[e.matiere]?.emoji || ""} ${MATIERES_UI[e.matiere]?.nom || e.libelle}` : `📌 ${e.libelle}`;
}

function controleProche(liste, matiere) {
  const auj = todayISO();
  const dans7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const candidats = liste.filter(e => e.matiere === matiere && e.fin >= auj && e.debut <= dans7);
  candidats.sort((a, b) => a.debut.localeCompare(b.debut));
  return candidats[0] || null;
}

async function afficherBandeauControle() {
  const el = document.getElementById("dst-bandeau");
  if (!el) return;
  const eleve = eleveCourant, matiere = matiereCourante;
  const c = controleProche(await echeancesDe(eleve), matiere);
  if (eleve !== eleveCourant || matiere !== matiereCourante) return;
  if (!c) { el.hidden = true; return; }
  const aRevoir = Object.values(notionsById).filter(n => (n.matiere || "anglais") === matiere && n.type !== "figure" && (n.niveau || 0) < 3).length;
  el.hidden = false;
  el.innerHTML = `📅 <b>${esc(c.libelle)} ${quandControle(c).txt}</b> (semaine du ${dateFr(c.debut)} au ${dateFr(c.fin)}) — tes séances reprennent en priorité les notions pas encore sues${aRevoir ? ` : <b>${aRevoir} à revoir</b>` : ""}. Pense aussi au 📝 Contrôle blanc dans S'entraîner !`;
}

async function loadControles() {
  const el = document.getElementById("controles-contenu");
  const eleve = eleveCourant;
  const [liste, progSnap, coursSnap] = await Promise.all([
    echeancesDe(eleve),
    getDocs(query(collection(db, "progressionAnglais"), where("eleve", "==", eleve))),
    getDocs(query(collection(db, "coursAnglais"), where("eleve", "==", eleve))),
  ]);
  if (eleve !== eleveCourant) return;
  const prog = progSnap.docs.map(d => d.data()).filter(n => n.type !== "figure");
  const cours = coursSnap.docs.map(d => d.data());
  const auj = todayISO();
  const aVenir = liste.filter(e => e.fin >= auj).sort((a, b) => a.debut.localeCompare(b.debut));
  const passes = liste.filter(e => e.fin < auj).sort((a, b) => b.debut.localeCompare(a.debut));
  const ligne = (e, passe) => {
    const q = quandControle(e);
    const notions = e.matiere ? prog.filter(n => n.matiere === e.matiere) : [];
    const sus = notions.filter(n => (n.niveau || 0) >= 3).length;
    const nbCours = e.matiere ? cours.filter(c => c.matiere === e.matiere).length : 0;
    const etat = !e.matiere ? "" : !nbCours
      ? `<span class="ct-alerte">⚠️ Aucun cours importé : ajoute-le pour réviser</span>`
      : `<span class="ct-etat">${sus} / ${notions.length} notions sues</span>`;
    return `<div class="ct-ligne${passe ? " ct-passe" : ""}">
      <div class="ct-date"><b>${dateFr(e.debut)}</b><span>au ${dateFr(e.fin)}</span></div>
      <div class="ct-info"><div class="ct-mat">${esc(libelleControle(e))}</div>${passe ? "" : etat}</div>
      ${passe ? "" : `<span class="ct-quand ${q.cls}">${q.txt}</span>`}
      ${!passe && e.matiere && eleveInfo()?.matieres.includes(e.matiere) ? `<button class="btn-ghost-small ct-go" data-reviser="${e.matiere}">${nbCours ? "Réviser →" : "+ Ajouter le cours"}</button>` : ""}
    </div>`;
  };
  el.innerHTML = liste.length ? `
    <div class="ct-hero"><div class="dic-kicker">📅 Contrôles & DST</div>
      <h2>${aVenir[0] ? `Prochain : ${esc(libelleControle(aVenir[0]))}, ${quandControle(aVenir[0]).txt}` : "Plus de contrôle prévu"}</h2>
      <div class="dic-sub">7 jours avant chaque contrôle, les séances du jour de la matière reprennent en priorité tout ce qui n'est pas encore su.</div></div>
    <h3 class="section-title">À venir <span>${aVenir.length}</span></h3>
    <div class="ct-liste">${aVenir.map(e => ligne(e, false)).join("")}</div>
    ${passes.length ? `<details class="dic-archive"><summary><b>Déjà passés</b> <span class="muted">· ${passes.length}</span></summary><div class="ct-liste">${passes.map(e => ligne(e, true)).join("")}</div></details>` : ""}`
    : `<div class="panel-info">Aucun contrôle enregistré pour l'instant.</div>`;
  el.querySelectorAll("[data-reviser]").forEach(b => b.addEventListener("click", () => {
    choisirContexte(eleveCourant, b.dataset.reviser);
    const avecCours = cours.some(c => c.matiere === b.dataset.reviser);
    document.querySelector(`.tab-btn[data-tab="${avecCours ? (estParent() ? "notions" : "today") : "add"}"]`).click();
  }));
}

// RÉCAP PARENT (aperçu)
sur("btn-recap-test", "click", async (e) => {
  const btn = e.currentTarget;
  const status = document.getElementById("recap-status");
  btn.disabled = true;
  status.textContent = "Envoi…";
  try {
    const recapAnglaisTest = httpsCallable(functions, "recapAnglaisTest", { timeout: 60000 });
    const r = await recapAnglaisTest({}).then(res => res.data);
    status.textContent = `✅ Aperçu envoyé à ${r.destinataire}`;
  } catch (err) {
    console.error(err);
    status.textContent = "❌ Envoi impossible";
  } finally {
    btn.disabled = false;
  }
});

// ------------------------------------------------------------
// TABLEAU DE BORD PARENT (lecture seule)
// ------------------------------------------------------------
function serieDe(reponses) {
  const jours = new Set(reponses.map(r => r.date));
  let serie = 0;
  const d = new Date();
  if (!jours.has(todayISO())) d.setDate(d.getDate() - 1);
  while (jours.has(d.toISOString().slice(0, 10))) { serie += 1; d.setDate(d.getDate() - 1); }
  return { serie, aujourdhui: jours.has(todayISO()) };
}

// Temps de travail estimé à partir de l'heure des réponses : une pause de plus de 10 min = nouvelle session,
// chaque session compte (dernière − première réponse) + 1 min.
function minutesTravail(reponses) {
  const t = reponses.map(r => Date.parse(r.at)).filter(Boolean).sort((a, b) => a - b);
  if (!t.length) return 0;
  let total = 0, debut = t[0], prec = t[0];
  for (const x of t.slice(1)) {
    if (x - prec > 600000) { total += prec - debut + 60000; debut = x; }
    prec = x;
  }
  total += prec - debut + 60000;
  return Math.round(total / 60000);
}

function dureeTexte(min) {
  if (!min) return "0 min";
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}

function tauxReussite(reps) {
  return reps.length ? Math.round(reps.filter(r => r.correct).length / reps.length * 100) : null;
}

// Les vraies erreurs de la semaine (journal des réponses) : question, ce qu'elle a répondu, la bonne réponse.
// Une même question ratée plusieurs fois n'apparaît qu'une fois (×N). Les jeux qui ne gardent pas le détail
// (notes de musique, fractions, jeux de français) sont résumés en une ligne par jeu.
const SOURCES_MOT = ["dictee", "dictee-apprendre", "dictee-bonmot", "dictee-flash", "dictee-ecoute", "dictee-phrases", "flashcards", "prononciation"];
const NOMS_JEUX = { musique: "🎼 Lecture de notes", fractions: "🍕 Fractions", verbes: "💬 Verbes irréguliers", "jeufr-homophones": "🎮 Homophones", "jeufr-nature": "🎮 Nature des mots", "jeufr-adjectifs": "🎮 Adjectifs", "jeufr-conjugaison": "🎮 Conjugaison", "jeufr-fonctions": "🎮 Fonctions" };

function htmlErreursSemaine(reps, max = 6) {
  const ko = reps.filter(r => !r.correct).sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  const jeux = {};
  const parQuestion = new Map();
  ko.forEach(r => {
    const src = r.source || "";
    const estJeu = NOMS_JEUX[src] || src.startsWith("jeufr-");
    if (estJeu && !(src === "verbes" && r.question)) { const nom = NOMS_JEUX[src] || src; jeux[nom] = (jeux[nom] || 0) + 1; return; }
    if (!r.question) return;
    const cle = `${src}|${r.question}`;
    if (parQuestion.has(cle)) { parQuestion.get(cle).fois += 1; return; }
    parQuestion.set(cle, { ...r, fois: 1 });
  });
  const lignes = [...parQuestion.values()].map(r => {
    const surMot = SOURCES_MOT.includes(r.source) || r.source?.startsWith("dictee");
    const attendu = r.attendu || (surMot ? r.question : "");
    const donne = String(r.reponse || "").replace(/\s+/g, " ").trim();
    const quand = r.date ? new Date(r.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }) : "";
    const tag = r.notionId ? "button" : "div";
    return `<${tag} class="dash-err${r.notionId ? " dash-ko-btn" : ""}"${r.notionId ? ` data-notion="${esc(r.notionId)}" title="Revoir la fiche"` : ""}>
      ${surMot ? "" : `<span class="dash-err-q">${esc(r.question)}</span>`}
      <span class="dash-err-r"><span class="dash-err-ko">✗ ${r.source === "schema" ? `schéma : ${esc(donne)} cases justes` : donne ? `« ${esc(donne)} »` : "pas de réponse"}</span>${attendu ? ` <span class="dash-err-ok">→ ✓ « ${esc(attendu)} »</span>` : ""}</span>
      <span class="dash-err-meta">${r.fois > 1 ? `raté ${r.fois}× · ` : ""}${esc(quand)}</span>
    </${tag}>`;
  });
  const vus = lignes.slice(0, max).join("");
  const reste = lignes.slice(max);
  const jeuxHtml = Object.entries(jeux).map(([nom, n]) => `<div class="dash-err dash-err-jeu">${esc(nom)} : ${n} réponse${n > 1 ? "s" : ""} ratée${n > 1 ? "s" : ""}</div>`).join("");
  return vus + (reste.length ? `<details class="dash-err-plus"><summary>+ ${reste.length} autre${reste.length > 1 ? "s" : ""} erreur${reste.length > 1 ? "s" : ""}</summary>${reste.join("")}</details>` : "") + jeuxHtml;
}

async function carteEnfant(e) {
  const [progSnap, seanceSnap, repSnap, tablesSnap, echeances, echDoc] = await Promise.all([
    getDocs(query(collection(db, "progressionAnglais"), where("eleve", "==", e.uid))),
    getDocs(query(collection(db, "seancesAnglais"), where("eleve", "==", e.uid))),
    getDocs(query(collection(db, "reponsesAnglais"), where("eleve", "==", e.uid))),
    getDoc(doc(db, "tablesRevisions", e.uid)).catch(() => null),
    echeancesDe(e.uid),
    getDoc(doc(db, "echeancesRevisions", e.uid)).catch(() => null),
  ]);
  const motParent = echDoc?.exists() ? echDoc.data().motParent || null : null;
  const prochains = echeances.filter(x => x.fin >= todayISO()).sort((a, b) => a.debut.localeCompare(b.debut)).slice(0, 3);
  const progression = progSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const coursParMatiere = new Set(progression.map(n => n.matiere));
  const seances = seanceSnap.docs.map(d => d.data()).sort((a, b) => (b.finieLe || "").localeCompare(a.finieLe || ""));
  const reponses = repSnap.docs.map(d => d.data());
  const tables = tablesSnap?.exists() ? tablesSnap.data() : null;
  const depuis = new Date(Date.now() - 7 * 86400000).toISOString();
  const depuis14 = new Date(Date.now() - 14 * 86400000).toISOString();
  const semaine = reponses.filter(r => r.at >= depuis);
  const avant = reponses.filter(r => r.at >= depuis14 && r.at < depuis);
  const joursSemaine = new Set(semaine.map(r => r.date)).size;
  const reussite = tauxReussite(semaine);
  const { serie, aujourdhui } = serieDe(reponses);
  const derniere = reponses.reduce((m, r) => (r.at > m ? r.at : m), "");
  const mat = m => x => (x.matiere || "anglais") === m;
  const minutesSemaine = e.matieres.reduce((s, m) => s + minutesTravail(semaine.filter(mat(m))), 0);

  const blocs = e.matieres.map(m => {
    const repS = semaine.filter(mat(m));
    const repA = avant.filter(mat(m));
    const min = minutesTravail(repS);
    const taux = tauxReussite(repS), tauxAvant = tauxReussite(repA);
    const evol = taux !== null && tauxAvant !== null ? taux - tauxAvant : null;
    let maitrise = null, faibles = "", vide = false;
    if (m === "tables") {
      const faits = Object.entries(tables?.faits || {});
      const actifs = (tables?.actives || []).flatMap(t => Array.from({ length: 10 }, (_, k) => `${t}x${k + 1}`));
      maitrise = actifs.length ? Math.round(actifs.filter(k => (tables.faits?.[k]?.niveau || 0) >= 3).length / actifs.length * 100) : null;
      const pires = faits.filter(([, x]) => x.dernierResultat === false || (x.rates > 0 && x.niveau < 3))
        .sort((a, b) => (b[1].rates - a[1].rates) || (a[1].niveau - b[1].niveau)).slice(0, 8);
      faibles = pires.map(([k, x]) => `<span class="dash-ko-item">${k.replace("x", " × ")} = ${k.split("x").reduce((p, v) => p * Number(v), 1)}${x.rates > 1 ? ` · raté ${x.rates}×` : ""}</span>`).join("");
      vide = !faits.length;
    } else {
      const prog = progression.filter(mat(m)).filter(x => x.type !== "figure");
      maitrise = prog.length ? Math.round(prog.reduce((s, n) => s + (n.niveau || 0), 0) / (prog.length * 5) * 100) : null;
      faibles = htmlErreursSemaine(repS);
      vide = !prog.length;
    }
    if (vide && !repS.length) return { vide: true, html: `<span class="dash-vide">${MATIERES_UI[m].emoji} ${MATIERES_UI[m].nom}</span>` };
    return { vide: false, min, html: `<div class="dash-mat">
      <button class="dash-mat-head" data-voir="${esc(e.uid)}|${m}">
        <span class="dm-nom">${MATIERES_UI[m].emoji} ${MATIERES_UI[m].nom}</span>
        <span class="dm-chiffre" title="Temps estimé sur 7 jours">⏱️ ${dureeTexte(min)}</span>
        <span class="dm-chiffre" title="Réussite sur 7 jours">${taux === null ? "—" : `✅ ${taux} %`}${evol ? ` <span class="${evol > 0 ? "dm-up" : "dm-down"}">${evol > 0 ? "▲" : "▼"} ${Math.abs(evol)}</span>` : ""}</span>
      </button>
      <div class="dm-maitrise"><span class="dm-bar"><span style="width:${maitrise || 0}%"></span></span><span class="dm-pct">${maitrise === null ? "—" : `${maitrise} % su`}</span></div>
      ${faibles ? `<div class="dm-faibles${m === "tables" ? "" : " dm-erreurs"}"><span class="dm-faibles-titre">${m === "tables" ? "À retravailler :" : "Ses erreurs de la semaine :"}</span>${faibles}</div>` : repS.length ? `<div class="dm-faibles dm-ok">👍 Aucune erreur cette semaine</div>` : `<div class="dm-faibles dm-rien">Pas travaillé cette semaine</div>`}
    </div>` };
  });
  const actifs = blocs.filter(b => !b.vide).sort((a, b) => b.min - a.min);
  const vides = blocs.filter(b => b.vide);

  return `<div class="dash-carte">
    <div class="dash-head">
      <div><div class="dash-nom">${esc(e.prenom)}</div>
        <div class="dash-sous">${e.niveau === "ce2" ? "CE2" : "Collège"} · ${derniere ? `dernière activité le ${new Date(derniere).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}` : "pas encore d'activité"}</div></div>
      ${serie ? `<span class="streak${aujourdhui ? "" : " streak-attente"}">🔥 ${serie}</span>` : ""}
    </div>
    <div class="dash-mot">${motParent?.texte
      ? `💌 <span class="dash-mot-texte">« ${esc(motParent.texte)} » <span class="astuce">· écrit le ${new Date(motParent.le).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}, s'affiche à sa prochaine connexion</span></span>`
      : `<span class="dash-mot-texte astuce">Un petit mot qui s'affichera quand ${esc(e.prenom)} se connectera.</span>`}
      <button class="btn-ghost-small" data-mot="${esc(e.uid)}">💌 ${motParent?.texte ? "Changer" : "Écrire un mot"}</button></div>
    <div class="stats-row dash-stats">
      <div class="stat"><div class="stat-val">${joursSemaine}<span>/7</span></div><div class="stat-lbl">jours actifs</div></div>
      <div class="stat"><div class="stat-val">${dureeTexte(minutesSemaine)}</div><div class="stat-lbl">de travail (7 j)</div></div>
      <div class="stat"><div class="stat-val">${semaine.length}</div><div class="stat-lbl">réponses (7 j)</div></div>
      <div class="stat"><div class="stat-val">${reussite === null ? "—" : `${reussite}<span>%</span>`}</div><div class="stat-lbl">de réussite</div></div>
    </div>
    ${prochains.length ? `<div class="exemples-title">📅 Prochains contrôles</div><div class="dash-ct">${prochains.map(x => `<div class="dash-ct-ligne"><span class="ct-quand ${quandControle(x).cls}">${quandControle(x).txt}</span><span>${esc(libelleControle(x))}</span>${x.matiere && !coursParMatiere.has(x.matiere) ? `<span class="ct-alerte">⚠️ aucun cours importé</span>` : ""}</div>`).join("")}</div>` : ""}
    <div class="exemples-title">Par matière <span class="astuce">· 7 derniers jours, ▲▼ = par rapport à la semaine d'avant · clique sur une notion pour la revoir avec elle</span></div>
    <div class="dash-mats">${actifs.map(b => b.html).join("")}</div>
    ${vides.length ? `<div class="dash-vides">Pas encore commencé : ${vides.map(b => b.html).join("")}</div>` : ""}
    ${seances.length ? `<div class="exemples-title">Dernières séances</div><div class="dash-seances">${seances.slice(0, 5).map(s => `<div class="dash-seance">
      <span>${esc(new Date(s.finieLe || s.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))}</span>
      <span>${MATIERES_UI[s.matiere || "anglais"]?.emoji || ""} ${s.type === "vitesse" ? "Jeu de vitesse" : "Séance du jour"}</span>
      <span class="dash-score">${s.type === "vitesse" ? `${s.score} pts` : `${s.score}/${s.total}`}</span>
    </div>`).join("")}</div>` : ""}
    ${graphiqueActivite(reponses)}
  </div>`;
}

async function loadDashboard() {
  if (!estParent()) return;
  const zone = document.getElementById("dashboard-contenu");
  zone.innerHTML = `<div class="panel-info">Chargement…</div>`;
  try {
    const cartes = await Promise.all(profil.eleves.map(carteEnfant));
    zone.innerHTML = `<div class="dash-grid">${cartes.join("")}</div>`;
    zone.querySelectorAll("[data-voir]").forEach(b => b.addEventListener("click", () => {
      const [uid, m] = b.dataset.voir.split("|");
      choisirContexte(uid, m);
      const notions = document.querySelector('.tab-btn[data-tab="notions"]');
      if (!notions.hidden) notions.click();
    }));
    zone.querySelectorAll("[data-notion]").forEach(b => b.addEventListener("click", () => openNotionModal(b.dataset.notion)));
    zone.querySelectorAll("[data-mot]").forEach(b => b.addEventListener("click", () => ecrireMotParent(b.dataset.mot)));
  } catch (err) {
    console.error(err);
    zone.innerHTML = `<div class="panel-info">❌ Impossible de charger le tableau de bord.</div>`;
  }
}

async function ecrireMotParent(uid) {
  const enfant = profil.eleves.find(x => x.uid === uid);
  let actuel = "";
  try {
    const snap = await getDoc(doc(db, "echeancesRevisions", uid));
    actuel = snap.exists() ? snap.data().motParent?.texte || "" : "";
  } catch (err) { console.error(err); }
  const corps = ouvrirLibre(`<div class="game-head hdr-tapprendre"><div class="modal-kicker">💌 Mot pour ${esc(enfant.prenom)}</div><h3>Ton petit message</h3></div>
    <div class="game-body">
      <textarea id="mot-parent-texte" class="mot-parent-texte" maxlength="200" rows="4" placeholder="Ex. : Bravo pour ta semaine ma chérie, je suis fière de toi !">${esc(actuel)}</textarea>
      <div class="astuce">Il s'affichera en haut de son écran à sa prochaine connexion, signé « Maman 💕 », puis disparaîtra.</div>
      <div class="mot-parent-actions">
        ${actuel ? `<button class="btn-ghost-small" id="mot-parent-effacer">🗑️ Retirer le mot</button>` : ""}
        <button class="btn-primary" id="mot-parent-envoyer">💌 Envoyer</button>
      </div>
      <div class="astuce" id="mot-parent-statut"></div>
    </div>`);
  const enregistrer = async (texte) => {
    const statut = corps.querySelector("#mot-parent-statut");
    statut.textContent = "Enregistrement…";
    try {
      await setDoc(doc(db, "echeancesRevisions", uid), { eleve: uid, motParent: texte ? { texte, le: new Date().toISOString() } : null }, { merge: true });
      document.getElementById("modal-libre").hidden = true;
      toast(texte ? `💌 Mot enregistré pour ${enfant.prenom}` : "Mot retiré");
      loadDashboard();
    } catch (err) {
      console.error(err);
      statut.textContent = "❌ Enregistrement impossible";
    }
  };
  corps.querySelector("#mot-parent-envoyer").addEventListener("click", () => {
    const texte = corps.querySelector("#mot-parent-texte").value.trim();
    if (!texte) { corps.querySelector("#mot-parent-statut").textContent = "Écris d'abord ton message 🙂"; return; }
    enregistrer(texte);
  });
  corps.querySelector("#mot-parent-effacer")?.addEventListener("click", () => enregistrer(null));
}

sur("btn-recap-test-dash", "click", async (e) => {
  const btn = e.currentTarget;
  const status = document.getElementById("recap-status-dash");
  btn.disabled = true;
  status.textContent = "Envoi…";
  try {
    const recapAnglaisTest = httpsCallable(functions, "recapAnglaisTest", { timeout: 60000 });
    const r = await recapAnglaisTest({}).then(res => res.data);
    status.textContent = `✅ Aperçu envoyé à ${r.destinataire}`;
  } catch (err) {
    console.error(err);
    status.textContent = "❌ Envoi impossible";
  } finally {
    btn.disabled = false;
  }
});

// ------------------------------------------------------------
// SCHÉMAS & CARTES À COMPLÉTER
// ------------------------------------------------------------
const MATIERES_FIGURES = ["svt", "histoire", "physique"];
let figuresById = {};
let pdfjsPret = null;

function chargerPdfJs() {
  if (!pdfjsPret) {
    pdfjsPret = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(window.pdfjsLib);
      };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return pdfjsPret;
}

async function pagesDepuisSources(sources) {
  const pages = [];
  for (const s of sources) {
    if (s.mimeType === "application/pdf") {
      const lib = await chargerPdfJs();
      const octets = Uint8Array.from(atob(s.data), c => c.charCodeAt(0));
      const pdf = await lib.getDocument({ data: octets }).promise;
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const vp = page.getViewport({ scale: 1.6 });
        const c = document.createElement("canvas");
        c.width = vp.width; c.height = vp.height;
        await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
        pages.push(c.toDataURL("image/jpeg", 0.85));
      }
    } else {
      pages.push(`data:${s.mimeType};base64,${s.data}`);
    }
  }
  return pages;
}

function recadrer(dataUrl, rect, maxDim = 1100, qualite = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const sx = rect.x * img.naturalWidth, sy = rect.y * img.naturalHeight;
      const sw = rect.w * img.naturalWidth, sh = rect.h * img.naturalHeight;
      const ratio = Math.min(1, maxDim / Math.max(sw, sh));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(sw * ratio)); c.height = Math.max(1, Math.round(sh * ratio));
      c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", qualite));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

// Pages du cours gardées (une par doc, < 1 Mo) pour préparer les schémas plus tard sans nouvelle photo.
async function enregistrerPagesCours(coursId, pages) {
  if (!coursId || !pages.length) return;
  const eleve = eleveCourant, matiere = matiereCourante;
  for (let i = 0; i < pages.length; i++) {
    let image = "";
    for (const [dim, q] of [[1600, 0.8], [1300, 0.7], [1000, 0.6]]) {
      image = await recadrer(pages[i], { x: 0, y: 0, w: 1, h: 1 }, dim, q);
      if (image.length < 900000) break;
    }
    await setDoc(doc(db, "pagesCours", `${coursId}_p${i + 1}`), {
      eleve, matiere, coursId, page: i + 1, image, dateAjout: new Date().toISOString(),
    });
  }
}

async function chargerPagesCours(coursId) {
  const snap = await getDocs(query(collection(db, "pagesCours"), where("eleve", "==", eleveCourant), where("coursId", "==", coursId)));
  return snap.docs.map(d => d.data()).sort((a, b) => a.page - b.page).map(p => p.image);
}

function choisirFichiersCours() {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,application/pdf";
    input.multiple = true;
    input.addEventListener("change", async () => {
      const sources = [];
      for (const file of input.files) {
        if (file.type === "application/pdf") sources.push({ mimeType: "application/pdf", data: await fileToBase64(file) });
        else sources.push(await resizeImage(file, 1600, 0.85));
      }
      resolve(sources);
    });
    input.click();
  });
}

// Tracé d'un rectangle (souris ou doigt) sur une image ; coordonnées normalisées 0-1.
function zoneDeSelection(stage, onRect) {
  const sel = document.createElement("div");
  sel.className = "fig-sel";
  sel.hidden = true;
  stage.style.touchAction = "none";
  stage.appendChild(sel);
  let depart = null;
  const pos = e => {
    const r = stage.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const norm = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  const majSel = (a, b) => {
    const r = norm(a, b);
    Object.assign(sel.style, { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` });
  };
  stage.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    depart = pos(e);
    majSel(depart, depart);
    sel.hidden = false;
  });
  stage.addEventListener("pointermove", e => { if (depart) majSel(depart, pos(e)); });
  stage.addEventListener("pointerup", e => {
    if (!depart) return;
    const rect = norm(depart, pos(e));
    depart = null;
    sel.hidden = true;
    if (rect.w > 0.01 && rect.h > 0.01) onRect(rect);
  });
}

async function enregistrerFigure({ coursId, titre, type, image, legendes }) {
  const ref = await addDoc(collection(db, "figuresRevisions"), {
    eleve: eleveCourant, matiere: matiereCourante, coursId: coursId || null,
    titre, type, image, legendes, dateAjout: new Date().toISOString(),
  });
  await setDoc(doc(db, "progressionAnglais", `fig_${ref.id}`), {
    eleve: eleveCourant, matiere: matiereCourante, coursId: coursId || null,
    type: "figure", label: titre, figureId: ref.id,
    niveau: 0, dernierResultat: null, prochaineDate: todayISO(), dernierVu: null,
  });
  return ref.id;
}

async function supprimerFigure(id) {
  await deleteDoc(doc(db, "figuresRevisions", id));
  await deleteDoc(doc(db, "progressionAnglais", `fig_${id}`));
}

// L'IA localise le cadre de la figure et le texte de chaque légende sur la page ;
// on recadre et on convertit les boîtes dans le repère de l'image recadrée.
async function preparerFigureAuto(pageDataUrl, figure) {
  const envoi = await recadrer(pageDataUrl, { x: 0, y: 0, w: 1, h: 1 }, 1600);
  const localiser = httpsCallable(functions, "localiserFigureRevisions", { timeout: 120000 });
  const r = await localiser({ eleve: eleveCourant, image: envoi.split(",")[1], titre: figure.titre || "", legendes: figure.legendes || [] }).then(x => x.data);
  const quarts = ((Math.round((Number(r.rotation) || 0) / 90) % 4) + 4) % 4;
  const tournerBoite = b => ({ x0: 1000 - b.y1, x1: 1000 - b.y0, y0: b.x0, y1: b.x1 });
  for (let t = 0; t < quarts; t++) {
    pageDataUrl = await tournerImage(pageDataUrl);
    r.figure = tournerBoite(r.figure);
    r.legendes = r.legendes.map(l => ({ texte: l.texte, ...tournerBoite(l) }));
  }
  const marge = 0.02;
  const f = r.figure;
  const rect = {
    x: Math.max(0, f.x0 / 1000 - marge), y: Math.max(0, f.y0 / 1000 - marge),
    w: 0, h: 0,
  };
  rect.w = Math.min(1, f.x1 / 1000 + marge) - rect.x;
  rect.h = Math.min(1, f.y1 / 1000 + marge) - rect.y;
  if (rect.w < 0.05 || rect.h < 0.05) throw new Error("Figure non localisée");
  const pad = 0.004;
  const clamp = v => Math.min(1, Math.max(0, v));
  const legendes = separerCases(r.legendes.map(l => {
    const x0 = clamp((l.x0 / 1000 - pad - rect.x) / rect.w), y0 = clamp((l.y0 / 1000 - pad - rect.y) / rect.h);
    const x1 = clamp((l.x1 / 1000 + pad - rect.x) / rect.w), y1 = clamp((l.y1 / 1000 + pad - rect.y) / rect.h);
    return { texte: l.texte, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }).filter(l => l.w > 0.01 && l.h > 0.01));
  if (legendes.length < 2) throw new Error("Légendes non localisées");
  return { titre: figure.titre || "Figure", type: figure.type || "schema", image: await imageFigure(pageDataUrl, rect), legendes };
}

async function imageFigure(page, rect) {
  for (const [dim, q] of [[1600, 0.85], [1300, 0.78], [1000, 0.7]]) {
    const im = await recadrer(page, rect, dim, q);
    if (im.length < 800000) return im;
  }
  return recadrer(page, rect, 800, 0.6);
}

// Deux cases qui se chevauchent sont coupées au milieu de leur zone commune.
function separerCases(cases) {
  const l = cases.map(c => ({ ...c }));
  const ecart = 0.004;
  const couper = (a, b, pos, taille) => {
    const [avant, apres] = a[pos] <= b[pos] ? [a, b] : [b, a];
    const milieu = (Math.max(avant[pos], apres[pos]) + Math.min(avant[pos] + avant[taille], apres[pos] + apres[taille])) / 2;
    const finApres = apres[pos] + apres[taille];
    avant[taille] = Math.max(0.006, milieu - ecart / 2 - avant[pos]);
    apres[pos] = Math.min(milieu + ecart / 2, finApres - 0.006);
    apres[taille] = finApres - apres[pos];
  };
  for (let passe = 0; passe < 3; passe++) {
    for (let i = 0; i < l.length; i++) {
      for (let j = i + 1; j < l.length; j++) {
        const a = l[i], b = l[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox <= 0 || oy <= 0) continue;
        if (oy <= ox) couper(a, b, "y", "h");
        else couper(a, b, "x", "w");
      }
    }
  }
  return l;
}

async function tournerFigure(fig) {
  return {
    ...fig,
    image: await tournerImage(fig.image),
    legendes: fig.legendes.map(l => ({ ...l, x: 1 - (l.y + l.h), y: l.x, w: l.h, h: l.w })),
  };
}

function avecZoom(stage) {
  const bloc = document.createElement("div");
  const zone = document.createElement("div");
  zone.className = "fig-zoom";
  zone.appendChild(stage);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn-ghost-small fig-zoom-btn";
  btn.textContent = "🔍 Agrandir";
  btn.addEventListener("click", () => {
    const grand = zone.classList.toggle("zoome");
    btn.textContent = grand ? "🔍 Réduire" : "🔍 Agrandir";
  });
  bloc.append(btn, zone);
  return bloc;
}

function tournerImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalHeight; c.height = img.naturalWidth;
      const ctx = c.getContext("2d");
      ctx.translate(c.width, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, 0, 0);
      resolve(c.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function apercuFigure(fig) {
  const stage = document.createElement("div");
  stage.className = "fig-stage fig-apercu";
  stage.innerHTML = `<img src="${fig.image}" class="fig-img" alt="" draggable="false">`;
  fig.legendes.forEach((l, n) => {
    const b = document.createElement("div");
    b.className = "fig-masque rempli";
    Object.assign(b.style, { left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: `${l.w * 100}%`, height: `${l.h * 100}%` });
    b.innerHTML = `<span class="fig-num">${n + 1}</span>`;
    stage.appendChild(b);
  });
  return stage;
}

// Assistant de configuration : image → recadrage → légendes → placement. Résout "ok" | "passe".
function assistantFigure({ coursId, figure = {}, pages = [], rang = "", manuel = false }) {
  return new Promise(resolve => {
    const corps = document.getElementById("modal-libre-corps");
    document.getElementById("modal-libre").hidden = false;
    const entete = etape => `<div class="game-head hdr-figure"><div class="modal-kicker">🗺️ ${rang ? `Figure ${esc(rang)} · ` : ""}${esc(etape)}</div><h3>${esc(figure.titre || "Nouveau schéma ou carte")}</h3></div>`;
    let image = null, recadree = null;

    const etapeSource = () => {
      corps.innerHTML = `${entete("1. Choisis l'image")}<div class="game-body">
        ${pages.length ? `<p class="muted">Sur quelle page se trouve la figure ?</p><div class="fig-pages">${pages.map((p, i) => `<button class="fig-page${figure.page === i + 1 ? " suggeree" : ""}" data-page="${i}"><img src="${p}" alt=""><span>Page ${i + 1}${figure.page === i + 1 ? " · proposée" : ""}</span></button>`).join("")}</div>` : ""}
        <label class="btn-ghost-small fig-upload">📷 ${pages.length ? "Utiliser une autre photo" : "Choisir une photo de la figure"}<input type="file" accept="image/*" hidden></label>
        <div class="fig-nav"><button class="btn-ghost-small" id="fig-passer">Passer cette figure</button></div></div>`;
      corps.querySelectorAll("[data-page]").forEach(b => b.addEventListener("click", () => { image = pages[Number(b.dataset.page)]; apresChoixImage(); }));
      corps.querySelector(".fig-upload input").addEventListener("change", async e => {
        const f = e.target.files[0];
        if (!f) return;
        const r = await resizeImage(f, 2000, 0.9);
        image = `data:${r.mimeType};base64,${r.data}`;
        apresChoixImage();
      });
      corps.querySelector("#fig-passer").addEventListener("click", () => resolve("passe"));
    };

    const apresChoixImage = () => (manuel ? etapeCadrage() : etapeAuto());

    const etapeAuto = async () => {
      corps.innerHTML = `${entete("Préparation automatique")}<div class="game-body"><div class="loading-exos">✂️ L'IA repère le schéma et cache les légendes…</div></div>`;
      let prete;
      try {
        prete = await preparerFigureAuto(image, figure);
      } catch (err) {
        console.error(err);
        etapeCadrage();
        corps.querySelector(".game-body").insertAdjacentHTML("afterbegin", `<p class="pr-verdict ko">L'IA n'a pas réussi à placer les cases : fais-le à la main, c'est rapide.</p>`);
        return;
      }
      const afficher = () => {
        corps.innerHTML = `${entete("Vérifie le schéma vierge")}<div class="game-body">
          <p class="muted">Chaque légende doit être cachée par une case numérotée.</p>
          <div id="fig-apercu-auto"></div>
          <button class="btn-primary btn-block" id="fig-ok-auto">✅ C'est bon, enregistrer</button>
          <div class="fig-nav"><button class="btn-ghost-small" id="fig-tourner-auto">↻ Tourner</button><button class="btn-ghost-small" id="fig-manuel">✋ Faire à la main</button></div></div>`;
        corps.querySelector("#fig-apercu-auto").appendChild(avecZoom(apercuFigure(prete)));
        corps.querySelector("#fig-tourner-auto").addEventListener("click", async () => { prete = await tournerFigure(prete); afficher(); });
        corps.querySelector("#fig-manuel").addEventListener("click", etapeCadrage);
        corps.querySelector("#fig-ok-auto").addEventListener("click", async e => {
          const btn = e.currentTarget;
          btn.disabled = true;
          btn.textContent = "Enregistrement…";
          try {
            await enregistrerFigure({ coursId, ...prete });
            resolve("ok");
          } catch (err) {
            console.error(err);
            btn.disabled = false;
            btn.textContent = "❌ Échec, réessayer";
          }
        });
      };
      afficher();
    };

    const etapeCadrage = () => {
      corps.innerHTML = `${entete("2. Recadre la figure")}<div class="game-body">
        <p class="muted">Trace un rectangle autour de la figure (clic-glisser, ou au doigt).</p>
        <div class="fig-stage"><img src="${image}" class="fig-img" alt="" draggable="false"></div>
        <div class="fig-nav"><button class="btn-ghost-small" id="fig-retour">← Retour</button><button class="btn-ghost-small" id="fig-tourner">↻ Tourner</button><button class="btn-ghost-small" id="fig-tout">Garder toute l'image</button></div></div>`;
      corps.querySelector("#fig-retour").addEventListener("click", etapeSource);
      corps.querySelector("#fig-tourner").addEventListener("click", async () => { image = await tournerImage(image); etapeCadrage(); });
      const suite = async rect => { recadree = await imageFigure(image, rect); etapeLegendes(); };
      corps.querySelector("#fig-tout").addEventListener("click", () => suite({ x: 0, y: 0, w: 1, h: 1 }));
      zoneDeSelection(corps.querySelector(".fig-stage"), suite);
    };

    const etapeLegendes = () => {
      corps.innerHTML = `${entete("3. Les légendes")}<div class="game-body">
        <label class="fig-label">Titre<input type="text" id="fig-titre" value="${esc(figure.titre || "")}" placeholder="ex : Le cœur humain"></label>
        <label class="fig-label">Légendes à apprendre (une par ligne)<textarea id="fig-legendes" rows="6">${esc((figure.legendes || []).join("\n"))}</textarea></label>
        <div class="fig-nav"><button class="btn-ghost-small" id="fig-retour">← Retour</button><button class="btn-primary btn-small" id="fig-placer">Placer les légendes →</button></div></div>`;
      corps.querySelector("#fig-retour").addEventListener("click", etapeCadrage);
      corps.querySelector("#fig-placer").addEventListener("click", () => {
        figure.titre = corps.querySelector("#fig-titre").value.trim() || "Figure";
        const textes = corps.querySelector("#fig-legendes").value.split("\n").map(s => s.trim()).filter(Boolean);
        if (textes.length >= 2) etapePlacement(textes);
      });
    };

    const etapePlacement = textes => {
      const placees = [];
      const historique = [];
      let i = 0;
      corps.innerHTML = `${entete("4. Encadre chaque légende")}<div class="game-body">
        <p class="fig-consigne" id="fig-consigne"></p>
        <div class="fig-stage"><img src="${recadree}" class="fig-img" alt="" draggable="false"></div>
        <div class="fig-nav"><button class="btn-ghost-small" id="fig-annuler">↺ Annuler</button><button class="btn-ghost-small" id="fig-sauter">Pas visible, passer</button></div>
        <button class="btn-primary btn-block" id="fig-enregistrer" hidden>✅ Enregistrer la figure</button></div>`;
      const stage = corps.querySelector(".fig-stage");
      const maj = () => {
        stage.querySelectorAll(".fig-box").forEach(b => b.remove());
        placees.forEach((p, n) => {
          const b = document.createElement("div");
          b.className = "fig-box";
          Object.assign(b.style, { left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, height: `${p.h * 100}%` });
          b.textContent = n + 1;
          stage.appendChild(b);
        });
        const fini = i >= textes.length;
        corps.querySelector("#fig-consigne").innerHTML = fini
          ? `C'est fait : ${placees.length} légende${placees.length > 1 ? "s" : ""} placée${placees.length > 1 ? "s" : ""}.`
          : `Encadre « <b>${esc(textes[i])}</b> » sur la figure <span class="muted">(${i + 1}/${textes.length})</span>`;
        corps.querySelector("#fig-enregistrer").hidden = !(fini && placees.length >= 2);
        corps.querySelector("#fig-sauter").hidden = fini;
      };
      zoneDeSelection(stage, rect => {
        if (i >= textes.length) return;
        placees.push({ texte: textes[i], ...rect });
        historique.push("place");
        i += 1;
        maj();
      });
      corps.querySelector("#fig-sauter").addEventListener("click", () => { historique.push("saute"); i += 1; maj(); });
      corps.querySelector("#fig-annuler").addEventListener("click", () => {
        const dernier = historique.pop();
        if (!dernier) return;
        if (dernier === "place") placees.pop();
        i -= 1;
        maj();
      });
      corps.querySelector("#fig-enregistrer").addEventListener("click", async e => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = "Enregistrement…";
        try {
          await enregistrerFigure({ coursId, titre: figure.titre, type: figure.type || "schema", image: recadree, legendes: placees });
          resolve("ok");
        } catch (err) {
          console.error(err);
          btn.textContent = "❌ Échec, réessayer";
          btn.disabled = false;
        }
      });
      maj();
    };

    etapeSource();
  });
}

function afficherBilanFigures(coursId, resultats, pages) {
  const ok = resultats.filter(r => r.ok).length;
  const corps = ouvrirLibre(`<div class="game-head hdr-figure"><div class="modal-kicker">🗺️ Schémas & cartes</div><h3>${ok} schéma${ok > 1 ? "s" : ""} vierge${ok > 1 ? "s" : ""} prêt${ok > 1 ? "s" : ""}</h3></div>
    <div class="game-body" id="fig-bilan"><p class="muted">Vérifie que chaque légende est bien cachée par une case. Sinon, refais-la à la main.</p></div>`);
  const zone = corps.querySelector("#fig-bilan");
  resultats.forEach(r => {
    const bloc = document.createElement("div");
    bloc.className = "fig-bilan-item";
    bloc.innerHTML = `<div class="gram-card-title">${r.ok ? "✅" : "⚠️"} ${esc(r.figure.titre)}</div>${r.ok ? "" : `<p class="muted">L'IA n'a pas réussi à placer les cases automatiquement.</p>`}`;
    if (r.ok) bloc.appendChild(avecZoom(apercuFigure(r.prete)));
    const nav = document.createElement("div");
    nav.className = "fig-nav";
    nav.innerHTML = `${r.ok ? `<button class="btn-ghost-small fig-tourner-bilan">↻ Tourner</button>` : ""}<button class="btn-ghost-small fig-main-bilan">✋ ${r.ok ? "Refaire à la main" : "Faire à la main"}</button>`;
    nav.querySelector(".fig-tourner-bilan")?.addEventListener("click", async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        r.prete = await tournerFigure(r.prete);
        await updateDoc(doc(db, "figuresRevisions", r.id), { image: r.prete.image, legendes: r.prete.legendes });
        afficherBilanFigures(coursId, resultats, pages);
      } catch (err) {
        console.error(err);
        btn.textContent = "❌ Échec";
      }
    });
    nav.querySelector(".fig-main-bilan").addEventListener("click", async () => {
      if (r.ok) await supprimerFigure(r.id);
      await assistantFigure({ coursId, figure: { ...r.figure }, pages, manuel: true });
      afficherBilanFigures(coursId, resultats.filter(x => x !== r), pages);
    });
    bloc.appendChild(nav);
    zone.appendChild(bloc);
  });
  const fin = document.createElement("button");
  fin.className = "btn-primary btn-block";
  fin.textContent = "C'est bon !";
  fin.addEventListener("click", () => document.getElementById("modal-libre-close").click());
  zone.appendChild(fin);
}

// Un schéma ou une carte à apprendre, à la demande : cours → page → nom → tout de suite (IA) ou plus tard (préparé hors appli).
function demanderFigure() {
  const histoire = matiereCourante === "histoire";
  const coursListe = Object.entries(coursById).filter(([, c]) => c.statut !== "attente")
    .sort(([, a], [, b]) => (b.dateAjout || "").localeCompare(a.dateAjout || ""))
    .map(([id, c]) => ({ coursId: id, titre: c.titre || "Cours" }));
  const corps = ouvrirLibre(`<div class="game-head hdr-figure"><div class="modal-kicker">🗺️ Schémas${histoire ? " & cartes" : ""}</div><h3>Apprendre un schéma${histoire ? " ou une carte" : ""}</h3></div>
    <div class="game-body" id="fig-ajout-corps"></div>`);
  const zone = corps.querySelector("#fig-ajout-corps");
  const fermer = () => document.getElementById("modal-libre-close").click();

  const etapeCours = () => {
    zone.innerHTML = `<p class="muted">Dans quel cours ?</p>
      ${coursListe.map((c, i) => `<button class="cours-choix" data-c="${i}"><span>${esc(c.titre)}</span><span>→</span></button>`).join("")}
      <button class="cours-choix" id="fig-libre"><span>📷 Une autre figure (photo)</span><span class="muted">tu tapes les légendes toi-même</span></button>`;
    zone.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => etapePage(coursListe[Number(b.dataset.c)])));
    zone.querySelector("#fig-libre").addEventListener("click", async () => {
      await assistantFigure({ coursId: null, figure: {}, pages: [] });
      fermer();
      loadNotions();
    });
  };

  const etapePage = async c => {
    zone.innerHTML = `<div class="loading-exos">Chargement des pages du cours…</div>`;
    let pages = [];
    try { pages = await chargerPagesCours(c.coursId); } catch (err) { console.error(err); }
    if (!pages.length) {
      zone.innerHTML = `<p class="muted">Les pages de ce cours n'ont pas été gardées.</p>
        <button class="btn-primary btn-block" id="fig-donner">📎 Donner les pages de ce cours (photo ou PDF)</button>
        <p class="muted">Une seule fois : elles sont gardées pour la suite.</p>
        <button class="btn-ghost-small" id="fig-retour">← Retour</button>`;
      zone.querySelector("#fig-retour").addEventListener("click", etapeCours);
      zone.querySelector("#fig-donner").addEventListener("click", async e => {
        const b = e.currentTarget;
        const sources = await choisirFichiersCours();
        if (!sources.length) return;
        b.disabled = true;
        b.textContent = "Lecture et sauvegarde des pages…";
        try {
          await enregistrerPagesCours(c.coursId, await pagesDepuisSources(sources));
          etapePage(c);
        } catch (err) {
          console.error(err);
          b.disabled = false;
          b.textContent = "❌ Échec, réessayer";
        }
      });
      return;
    }
    zone.innerHTML = `<p class="muted">Sur quelle page est ${histoire ? "le schéma ou la carte" : "le schéma"} ?</p>
      <div class="fig-pages">${pages.map((p, i) => `<button class="fig-page" data-p="${i}"><img src="${p}" alt=""><span>Page ${i + 1}</span></button>`).join("")}</div>
      <button class="btn-ghost-small" id="fig-retour">← Retour</button>`;
    zone.querySelector("#fig-retour").addEventListener("click", etapeCours);
    zone.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => etapeNom(c, pages, Number(b.dataset.p))));
  };

  const etapeNom = (c, pages, i) => {
    zone.innerHTML = `<img src="${pages[i]}" class="fig-page-choisie" alt="">
      <label class="fig-label">Son nom<input type="text" id="fig-nom" maxlength="80" placeholder="${histoire ? "ex : L'empire de Charlemagne" : "ex : Le cœur"}"></label>
      ${histoire ? `<div class="fig-nav"><label><input type="radio" name="fig-type" value="schema" checked> Schéma</label><label><input type="radio" name="fig-type" value="carte"> Carte</label></div>` : ""}
      <div class="envoi-modes">
        <button class="btn-primary envoi-mode" id="fig-vite"><b>⚡ Tout de suite</b><span>prêt dans 1 minute</span></button>
        <button class="btn-primary envoi-mode envoi-attente" id="fig-attente"><b>🕓 Je peux attendre</b><span>prêt un peu plus tard</span></button>
      </div>
      <div class="fig-nav"><button class="btn-ghost-small" id="fig-retour">← Autre page</button><button class="btn-ghost-small" id="fig-main">✋ Le faire à la main</button></div>
      <div class="panel-info" id="fig-statut" hidden></div>`;
    const lire = () => ({
      titre: zone.querySelector("#fig-nom").value.trim() || (histoire ? "Carte ou schéma" : "Schéma"),
      type: zone.querySelector("input[name=fig-type]:checked")?.value || "schema",
      page: i + 1,
    });
    const statut = zone.querySelector("#fig-statut");
    const vite = zone.querySelector("#fig-vite"), attente = zone.querySelector("#fig-attente");
    zone.querySelector("#fig-retour").addEventListener("click", () => etapePage(c));
    vite.addEventListener("click", async () => {
      const f = lire();
      vite.disabled = attente.disabled = true;
      statut.hidden = false;
      statut.textContent = "✂️ Je prépare le schéma vierge…";
      try {
        const prete = await preparerFigureAuto(pages[i], f);
        const id = await enregistrerFigure({ coursId: c.coursId, ...prete });
        afficherBilanFigures(c.coursId, [{ ok: true, id, figure: f, page: pages[i], prete }], pages);
      } catch (err) {
        console.error(err);
        afficherBilanFigures(c.coursId, [{ ok: false, figure: f, page: pages[i] }], pages);
      }
      loadNotions();
    });
    attente.addEventListener("click", async () => {
      const f = lire();
      vite.disabled = attente.disabled = true;
      statut.hidden = false;
      try {
        await addDoc(collection(db, "figuresRevisions"), {
          eleve: eleveCourant, matiere: matiereCourante, coursId: c.coursId,
          titre: f.titre, type: f.type, page: f.page, statut: "attente",
          image: "", legendes: [], dateAjout: new Date().toISOString(),
        });
        statut.textContent = `🕓 C'est noté ! « ${f.titre} » est en préparation.`;
        loadNotions();
      } catch (err) {
        console.error(err);
        statut.textContent = "❌ Oups, la demande n'a pas été enregistrée. Réessaie.";
        vite.disabled = attente.disabled = false;
      }
    });
    zone.querySelector("#fig-main").addEventListener("click", async () => {
      await assistantFigure({ coursId: c.coursId, figure: lire(), pages, manuel: true });
      fermer();
      loadNotions();
    });
  };

  etapeCours();
}

// Exercice : replacer chaque étiquette sur sa case numérotée.
function renderFigureExercice(fig, { onAnswered } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "fig-exo";
  const legendes = fig.legendes || [];
  const ordre = melanger(legendes.map((l, i) => i));
  wrap.innerHTML = `<p class="muted">Clique sur une étiquette, puis sur la case où elle va. Clique sur une case remplie pour la vider.</p>
    <div class="fig-stage fig-jeu"><img src="${fig.image}" class="fig-img" alt="" draggable="false"></div>
    <div class="fig-etiquettes"></div>
    <button class="btn-primary btn-block fig-valider" disabled>Valider</button>
    <div class="fig-resultat"></div>`;
  const stage = wrap.querySelector(".fig-stage");
  const etiq = wrap.querySelector(".fig-etiquettes");
  wrap.insertBefore(avecZoom(stage), etiq);
  const valider = wrap.querySelector(".fig-valider");
  const placement = new Array(legendes.length).fill(null);
  let selection = null;
  let fini = false;
  const masques = legendes.map((l, i) => {
    const m = document.createElement("button");
    m.className = "fig-masque";
    Object.assign(m.style, { left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: `${l.w * 100}%`, height: `${l.h * 100}%` });
    m.addEventListener("click", () => {
      if (fini) return;
      if (selection !== null) {
        const ancien = placement.indexOf(selection);
        if (ancien >= 0) placement[ancien] = null;
        placement[i] = selection;
        selection = null;
      } else {
        placement[i] = null;
      }
      maj();
    });
    stage.appendChild(m);
    return m;
  });
  const maj = () => {
    masques.forEach((m, i) => {
      const p = placement[i];
      m.classList.toggle("rempli", p !== null);
      m.innerHTML = p !== null ? `<span class="fig-txt">${esc(legendes[p].texte)}</span>` : `<span class="fig-num">${i + 1}</span>`;
    });
    etiq.innerHTML = "";
    ordre.forEach(idx => {
      const c = document.createElement("button");
      c.className = `mot-chip${selection === idx ? " choisi" : ""}`;
      c.textContent = legendes[idx].texte;
      c.disabled = fini || placement.includes(idx);
      c.addEventListener("click", () => { selection = selection === idx ? null : idx; maj(); });
      etiq.appendChild(c);
    });
    valider.disabled = fini || placement.some(p => p === null);
  };
  valider.addEventListener("click", () => {
    fini = true;
    maj();
    let bonnes = 0;
    masques.forEach((m, i) => {
      const ok = normaliser(legendes[placement[i]].texte) === normaliser(legendes[i].texte);
      if (ok) bonnes += 1;
      m.classList.add(ok ? "ok" : "ko");
      m.innerHTML = `<span class="fig-txt">${esc(legendes[i].texte)}</span>`;
    });
    const total = legendes.length;
    const reussi = bonnes / total >= 0.8;
    wrap.querySelector(".fig-resultat").innerHTML = `<div class="today-score${reussi ? "" : " score-low"}">${bonnes === total ? "🏆" : reussi ? "🎉" : "💪"} ${bonnes}/${total} légendes bien placées</div>`;
    onAnswered?.(reussi, bonnes, total);
  });
  maj();
  return wrap;
}

function ouvrirFigure(fig) {
  const corps = ouvrirLibre(`<div class="game-head hdr-figure"><div class="modal-kicker">🗺️ ${fig.type === "carte" ? "Carte" : "Schéma"} à compléter</div><h3>${esc(fig.titre)}</h3></div><div class="game-body"></div>`);
  const body = corps.querySelector(".game-body");
  const lancer = () => {
    body.innerHTML = "";
    body.appendChild(renderFigureExercice(fig, {
      onAnswered: (ok, bonnes, total) => {
        enregistrerReponse(`fig_${fig.id}`, ok, { source: "schema", question: fig.titre, reponse: `${bonnes}/${total}` });
        const actions = document.createElement("div");
        actions.className = "fig-nav";
        actions.innerHTML = `<button class="btn-primary btn-small">🔁 Recommencer</button>${fig.statut === "a_refaire"
          ? `<span class="pill pill-attente">🕓 Confié : il sera refait bientôt</span>`
          : `<button class="btn-ghost-small fig-confier">🕓 Cases mal placées ? Me le confier</button>`}<button class="btn-ghost-small fig-suppr">🗑️ Supprimer cette figure</button>`;
        actions.querySelector(".btn-primary").addEventListener("click", lancer);
        actions.querySelector(".fig-confier")?.addEventListener("click", async e => {
          const b = e.currentTarget;
          b.disabled = true;
          try {
            await updateDoc(doc(db, "figuresRevisions", fig.id), { statut: "a_refaire", demandeLe: new Date().toISOString() });
            fig.statut = "a_refaire";
            b.textContent = "✅ Confié : il sera refait bientôt";
          } catch (err) {
            console.error(err);
            b.disabled = false;
            b.textContent = "❌ Échec, réessayer";
          }
        });
        const suppr = actions.querySelector(".fig-suppr");
        suppr.addEventListener("click", async () => {
          if (!suppr.dataset.confirme) { suppr.dataset.confirme = "1"; suppr.textContent = "Confirmer la suppression ?"; return; }
          try {
            await deleteDoc(doc(db, "figuresRevisions", fig.id));
            await deleteDoc(doc(db, "progressionAnglais", `fig_${fig.id}`));
            document.getElementById("modal-libre-close").click();
          } catch (err) {
            console.error(err);
            suppr.textContent = "❌ Suppression impossible";
          }
        });
        body.appendChild(actions);
      },
    }));
  };
  lancer();
}

async function ajouterSectionFigures(el) {
  if (!MATIERES_FIGURES.includes(matiereCourante)) return;
  const snap = await getDocs(query(collection(db, "figuresRevisions"), where("eleve", "==", eleveCourant)));
  const figs = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(f => f.matiere === matiereCourante);
  figuresById = Object.fromEntries(figs.map(f => [f.id, f]));
  el.querySelector("#fig-section")?.remove();
  el.insertAdjacentHTML("beforeend", `<div id="fig-section"><h3 class="section-title">🗺️ Schémas${matiereCourante === "histoire" ? " & cartes" : ""} <span>${figs.length}</span></h3>
    <div class="fig-grid">${figs.map(f => {
      if (f.statut === "attente") {
        return `<div class="fig-carte fig-carte-attente"><div class="fig-attente-visuel">⏳</div>
          <div class="fig-carte-info"><span class="pill pill-attente">en préparation</span><div class="gram-card-title">${esc(f.titre)}</div></div></div>`;
      }
      const n = notionsById[`fig_${f.id}`];
      const st = statutNiveau(n?.niveau || 0);
      return `<button class="fig-carte ${st.cls}" data-fig="${esc(f.id)}"><img src="${f.image}" alt="">
        <div class="fig-carte-info"><span class="pill ${st.cls}">${st.label}</span>${n ? marqueDerniere(n) : ""}
        ${f.statut === "a_refaire" ? `<span class="pill pill-attente">🕓 à refaire</span>` : ""}<div class="gram-card-title">${esc(f.titre)}</div><div class="gram-card-cours">${(f.legendes || []).length} légendes</div>${barreNiveau(n?.niveau || 0)}</div></button>`;
    }).join("")}
    <button class="fig-ajout" id="fig-ajout">➕ Apprendre un schéma${matiereCourante === "histoire" ? " ou une carte" : ""}</button></div></div>`);
  el.querySelectorAll("[data-fig]").forEach(b => b.addEventListener("click", () => ouvrirFigure(figuresById[b.dataset.fig])));
  el.querySelector("#fig-ajout").addEventListener("click", demanderFigure);
}

async function afficherFigureDuJour() {
  const bloc = document.getElementById("block-figure");
  bloc.hidden = true;
  if (!MATIERES_FIGURES.includes(matiereCourante)) return;
  const contexte = idSeanceDuJour();
  try {
    const snap = await getDocs(query(collection(db, "progressionAnglais"), where("eleve", "==", eleveCourant)));
    const dues = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(n => n.type === "figure" && n.matiere === matiereCourante && (n.prochaineDate || "") <= todayISO())
      .sort((a, b) => (b.dernierResultat === false) - (a.dernierResultat === false) || (a.niveau || 0) - (b.niveau || 0));
    if (!dues.length || contexte !== idSeanceDuJour()) return;
    const figSnap = await getDoc(doc(db, "figuresRevisions", dues[0].figureId));
    if (!figSnap.exists() || contexte !== idSeanceDuJour()) return;
    const fig = { id: figSnap.id, ...figSnap.data() };
    bloc.hidden = false;
    const zone = document.getElementById("figure-du-jour");
    zone.innerHTML = `<div class="gram-card-title fig-titre-jour">${esc(fig.titre)}</div>`;
    zone.appendChild(renderFigureExercice(fig, {
      onAnswered: (ok, b, t) => enregistrerReponse(`fig_${fig.id}`, ok, { source: "schema", question: fig.titre, reponse: `${b}/${t}` }),
    }));
  } catch (err) {
    console.error("Figure du jour", err);
  }
}

// ------------------------------------------------------------
// POÉSIE : écouter, vers par vers, réciter au micro
// ------------------------------------------------------------
let poesieChoisie = null;
let poesieEtat = null;
let poesieLecture = null;
let poesieMicro = null;

const FIN_DE_PHRASE = /[.!?…»]\s*$/;
const ANDROID = /Android/i.test(navigator.userAgent);

function decouperPoesie(texte) {
  const lignes = String(texte || "").replace(/\r/g, "").split("\n").map(l => l.replace(/\s+/g, " ").trim());
  while (lignes.length && !lignes[0]) lignes.shift();
  while (lignes.length && !lignes[lignes.length - 1]) lignes.pop();
  const vers = lignes.filter(Boolean);
  const parties = [];
  if (lignes.some(l => !l)) {
    let debut = 0, n = 0;
    lignes.forEach(l => {
      if (l) { n += 1; return; }
      if (n > debut) { parties.push({ d: debut, f: n }); debut = n; }
    });
    if (n > debut) parties.push({ d: debut, f: n });
  } else {
    let debut = 0;
    vers.forEach((v, i) => {
      const taille = i + 1 - debut;
      if ((taille >= 3 && FIN_DE_PHRASE.test(v)) || taille >= 8 || i === vers.length - 1) { parties.push({ d: debut, f: i + 1 }); debut = i + 1; }
    });
  }
  return { vers, parties };
}

function texteAvecParties(vers, parties) {
  return parties.map(p => vers.slice(p.d, p.f).join("\n")).join("\n\n");
}

function portee() {
  const { cours, partie } = poesieEtat;
  const p = partie === null ? { d: 0, f: cours.vers.length } : cours.parties[partie];
  return {
    debut: p.d,
    lignes: cours.vers.slice(p.d, p.f),
    nom: partie === null ? "Toute la poésie" : `Partie ${partie + 1}`,
    cle: partie === null ? "tout" : `p${partie}`,
    finsDePartie: new Set(cours.parties.map(x => x.f - 1 - p.d)),
  };
}

function arreterPoesie() {
  poesieLecture = null;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  if (poesieMicro) { poesieMicro.stop(); poesieMicro = null; }
}

async function loadPoesie() {
  const el = document.getElementById("poesie-contenu");
  const eleve = eleveCourant;
  let snap;
  try {
    snap = await getDocs(query(collection(db, "coursAnglais"), where("eleve", "==", eleve)));
  } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger les poésies. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || matiereCourante !== "poesie") return;
  const poesies = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .filter(c => c.matiere === "poesie" && Array.isArray(c.vers) && Array.isArray(c.parties))
    .sort((a, b) => (b.dateAjout || "").localeCompare(a.dateAjout || ""));
  if (!poesies.length) {
    poesieEtat = null;
    el.innerHTML = `<div class="po-vide"><div class="po-vide-emoji">🎭</div><p>Pas encore de poésie. Ajoute celle que tu apprends en ce moment !</p><button class="btn-primary" id="po-ajouter">+ Ajouter une poésie</button></div>`;
    el.querySelector("#po-ajouter").addEventListener("click", () => editerPoesie(null));
    return;
  }
  const cours = poesies.find(p => p.id === poesieChoisie) || poesies[0];
  const partie = poesieEtat?.cours?.id === cours.id && poesieEtat.partie !== null && poesieEtat.partie < cours.parties.length ? poesieEtat.partie : null;
  poesieEtat = { cours, partie };
  const archive = cours.id !== poesies[0].id;
  const suivi = cours.suivi || {};
  const etoile = cle => suivi[cle]?.reussiLe ? " ⭐" : "";
  const nbSues = cours.parties.filter((_, i) => suivi[`p${i}`]?.reussiLe).length;
  const p = portee();
  el.innerHTML = `
    <div class="po-hero${archive ? " po-hero-archive" : ""}">
      <div class="dic-kicker">🎭 ${archive ? "Une ancienne poésie" : "Ma poésie du moment"}</div>
      <h2>${esc(cours.titre)}</h2>
      ${cours.auteur ? `<div class="po-auteur">${esc(cours.auteur)}</div>` : ""}
      <div class="po-resume">${cours.vers.length} vers · ${cours.parties.length} partie${cours.parties.length > 1 ? "s" : ""}${nbSues ? ` · ⭐ ${nbSues} récitée${nbSues > 1 ? "s" : ""} sans erreur` : ""}</div>
    </div>
    <div class="exemples-title">Qu'est-ce que tu travailles ?</div>
    <div class="po-portees">
      <button class="po-portee${partie === null ? " active" : ""}" data-partie="">Toute la poésie${etoile("tout")}</button>
      ${cours.parties.map((_, i) => `<button class="po-portee${partie === i ? " active" : ""}" data-partie="${i}">Partie ${i + 1}${etoile(`p${i}`)}</button>`).join("")}
    </div>
    <div class="dic-jeux po-jeux">
      <button class="dic-jeu po-jeu-ecoute" data-pjeu="ecoute"><span class="tc-emoji">🔊</span><span class="tc-title">J'écoute</span><span class="tc-sub">La poésie lue doucement</span></button>
      <button class="dic-jeu po-jeu-vers" data-pjeu="vers"><span class="tc-emoji">🃏</span><span class="tc-title">Vers par vers</span><span class="tc-sub">Je dis la suite, je vérifie</span></button>
      <button class="dic-jeu po-jeu-recite" data-pjeu="recite"><span class="tc-emoji">🎤</span><span class="tc-title">Je récite</span><span class="tc-sub">Le micro m'écoute</span></button>
    </div>
    <div class="po-texte">${p.lignes.map((v, k) => `<div class="po-texte-vers${p.finsDePartie.has(k) && k < p.lignes.length - 1 ? " po-fin-partie" : ""}">${esc(v)}</div>`).join("")}</div>
    <div class="po-actions">
      <button class="btn-ghost-small" id="po-modifier">✏️ Modifier</button>
      <button class="btn-ghost-small" id="po-ajouter">+ Nouvelle poésie</button>
      ${archive ? `<button class="btn-ghost-small" id="po-retour">↩️ Revenir à la poésie du moment</button>` : ""}
    </div>
    ${poesies.length > 1 ? `<details class="po-archives"><summary>📚 Mes autres poésies (${poesies.length - 1})</summary>${poesies.filter(x => x.id !== cours.id).map(x => `<div class="po-archive"><span>${esc(x.titre)}</span><button class="btn-ghost-small" data-retravailler="${esc(x.id)}">Retravailler</button></div>`).join("")}</details>` : ""}`;
  el.querySelectorAll("[data-partie]").forEach(b => b.addEventListener("click", () => {
    poesieEtat.partie = b.dataset.partie === "" ? null : Number(b.dataset.partie);
    loadPoesie();
  }));
  el.querySelectorAll("[data-pjeu]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.pjeu === "ecoute") jeuEcoutePoesie();
    if (b.dataset.pjeu === "vers") jeuVersParVers();
    if (b.dataset.pjeu === "recite") jeuRecitePoesie();
  }));
  el.querySelector("#po-modifier").addEventListener("click", () => editerPoesie(cours));
  el.querySelector("#po-ajouter").addEventListener("click", () => editerPoesie(null));
  el.querySelector("#po-retour")?.addEventListener("click", () => { poesieChoisie = null; loadPoesie(); });
  el.querySelectorAll("[data-retravailler]").forEach(b => b.addEventListener("click", () => { poesieChoisie = b.dataset.retravailler; poesieEtat = null; loadPoesie(); window.scrollTo({ top: 0, behavior: "smooth" }); }));
}

function editerPoesie(cours) {
  const corps = ouvrirLibre(`<div class="game-head hdr-poesie"><div class="modal-kicker">🎭 ${cours ? "Modifier la poésie" : "Nouvelle poésie"}</div><h3>${cours ? esc(cours.titre) : "Copie ta poésie"}</h3></div>
    <div class="game-body">
      <label class="po-label">Titre<input id="po-titre" class="po-champ" value="${esc(cours?.titre || "")}" placeholder="Titre de la poésie"></label>
      <label class="po-label">Auteur<input id="po-auteur" class="po-champ" value="${esc(cours?.auteur || "")}" placeholder="Nom de l'auteur"></label>
      <label class="po-label">Les vers, un par ligne<textarea id="po-vers" class="po-champ po-zone" rows="12" placeholder="Colle ou tape la poésie ici">${esc(cours ? texteAvecParties(cours.vers, cours.parties) : "")}</textarea></label>
      <div class="astuce">Une ligne vide = on passe à la partie suivante. Sans ligne vide, la poésie est découpée toute seule en petites parties.</div>
      <div id="po-apercu" class="po-apercu"></div>
      <div id="po-statut" class="po-statut"></div>
      <button class="btn-primary btn-block" id="po-enregistrer">Enregistrer</button>
      ${cours ? `<button class="btn-ghost-small po-suppr" id="po-supprimer">🗑️ Supprimer cette poésie</button>` : ""}
    </div>`);
  const zone = corps.querySelector("#po-vers");
  const statut = corps.querySelector("#po-statut");
  const apercu = () => {
    const { vers, parties } = decouperPoesie(zone.value);
    corps.querySelector("#po-apercu").innerHTML = vers.length
      ? `<b>${vers.length} vers en ${parties.length} partie${parties.length > 1 ? "s" : ""} :</b>${parties.map((p, i) => `<div>Partie ${i + 1} · ${p.f - p.d} vers <span class="astuce">« ${esc(vers[p.d])} … »</span></div>`).join("")}`
      : "";
  };
  zone.addEventListener("input", apercu);
  apercu();
  corps.querySelector("#po-enregistrer").addEventListener("click", async (e) => {
    const titre = corps.querySelector("#po-titre").value.trim();
    const auteur = corps.querySelector("#po-auteur").value.trim();
    const { vers, parties } = decouperPoesie(zone.value);
    if (!titre) { statut.textContent = "Il manque le titre."; return; }
    if (!vers.length) { statut.textContent = "Il manque les vers de la poésie."; return; }
    e.currentTarget.disabled = true;
    statut.textContent = "Enregistrement…";
    try {
      if (cours) {
        const memesParties = JSON.stringify(parties) === JSON.stringify(cours.parties) && vers.length === cours.vers.length;
        await updateDoc(doc(db, "coursAnglais", cours.id), { titre, auteur, vers, parties, ...(memesParties ? {} : { suivi: {} }) });
      } else {
        const ref = await addDoc(collection(db, "coursAnglais"), {
          eleve: eleveCourant, matiere: "poesie", format: "poesie", titre, auteur, vers, parties,
          vocabulaire: [], grammaire: [], recap: "", suivi: {}, dateAjout: new Date().toISOString(),
        });
        poesieChoisie = null;
        poesieEtat = { cours: { id: ref.id }, partie: null };
      }
      document.getElementById("modal-libre").hidden = true;
      loadPoesie();
    } catch (err) {
      console.error("Poésie", err);
      e.currentTarget.disabled = false;
      statut.textContent = "❌ Impossible d'enregistrer la poésie. Réessaie dans un moment.";
    }
  });
  const suppr = corps.querySelector("#po-supprimer");
  suppr?.addEventListener("click", async () => {
    if (!suppr.dataset.confirme) { suppr.dataset.confirme = "1"; suppr.textContent = "⚠️ Touche encore pour supprimer pour de bon"; return; }
    try {
      await deleteDoc(doc(db, "coursAnglais", cours.id));
      poesieChoisie = null;
      poesieEtat = null;
      document.getElementById("modal-libre").hidden = true;
      loadPoesie();
    } catch (err) {
      console.error("Poésie", err);
      statut.textContent = "❌ Impossible de supprimer la poésie.";
    }
  });
}

function enteteJeuPoesie(kicker) {
  return `<div class="game-head hdr-poesie"><div class="modal-kicker">${kicker} · ${esc(portee().nom)}</div><h3>${esc(poesieEtat.cours.titre)}</h3></div>`;
}

function direVers(texte, rate, fin) {
  if (!("speechSynthesis" in window)) return false;
  const u = new SpeechSynthesisUtterance(texte);
  const v = voixPour("fr");
  if (v) u.voice = v;
  u.lang = v?.lang || "fr-FR";
  u.rate = rate;
  u.onend = fin;
  u.onerror = fin;
  speechSynthesis.speak(u);
  return true;
}

// 1. J'ÉCOUTE : lecture vers par vers, le vers lu s'allume ; toucher un vers le lit seul.
function jeuEcoutePoesie() {
  arreterPoesie();
  const p = portee();
  const corps = ouvrirLibre(`${enteteJeuPoesie("🔊 J'écoute")}
    <div class="game-body">
      <div class="po-vitesses"><button class="po-vitesse" data-rate="0.65">🐢 Lent</button><button class="po-vitesse active" data-rate="0.85">🙂 Normal</button></div>
      <div class="po-lignes">${p.lignes.map((v, k) => `<button class="po-ligne${p.finsDePartie.has(k) && k < p.lignes.length - 1 ? " po-fin-partie" : ""}" data-k="${k}">${esc(v)}</button>`).join("")}</div>
      <button class="btn-primary btn-block" id="po-play">▶ Écouter</button>
      <div class="astuce">Touche un vers pour l'entendre tout seul.</div>
    </div>`);
  if (!("speechSynthesis" in window)) {
    corps.querySelector(".game-body").innerHTML = `<div class="panel-info">😕 La lecture à voix haute ne marche pas sur cet appareil.</div>`;
    return;
  }
  let rate = 0.85;
  const btn = corps.querySelector("#po-play");
  const lignes = [...corps.querySelectorAll(".po-ligne")];
  const marquer = k => lignes.forEach((l, i) => l.classList.toggle("po-actif", i === k));
  const fin = () => { poesieLecture = null; marquer(-1); btn.textContent = "▶ Écouter"; };
  const lire = (k, enchainer) => {
    arreterPoesie();
    const jeton = {};
    poesieLecture = jeton;
    btn.textContent = "⏸ Arrêter";
    const suivant = i => {
      if (poesieLecture !== jeton) return;
      if (i >= p.lignes.length || (!enchainer && i > k)) { fin(); return; }
      marquer(i);
      lignes[i].scrollIntoView({ block: "nearest", behavior: "smooth" });
      direVers(p.lignes[i], rate, () => { if (poesieLecture === jeton) setTimeout(() => suivant(i + 1), enchainer ? (p.finsDePartie.has(i) ? 900 : 350) : 0); });
    };
    suivant(k);
  };
  btn.addEventListener("click", () => { if (poesieLecture) { arreterPoesie(); fin(); } else lire(0, true); });
  lignes.forEach((l, k) => l.addEventListener("click", () => lire(k, false)));
  corps.querySelectorAll(".po-vitesse").forEach(b => b.addEventListener("click", () => {
    corps.querySelectorAll(".po-vitesse").forEach(x => x.classList.toggle("active", x === b));
    rate = Number(b.dataset.rate);
  }));
}

// 2. VERS PAR VERS : elle dit la suite dans sa tête, touche la carte, et le vrai texte apparaît.
function jeuVersParVers() {
  arreterPoesie();
  const p = portee();
  const corps = ouvrirLibre(`${enteteJeuPoesie("🃏 Vers par vers")}<div class="game-body"></div>`);
  const body = corps.querySelector(".game-body");
  const parPartie = poesieEtat.partie === null && poesieEtat.cours.parties.length > 1;
  const choisir = () => {
    body.innerHTML = `<p class="po-consigne">Combien de vers à la fois ?</p>
      <div class="po-choix-pas">${[1, 2, 3, 4, 5].filter(n => n === 1 || n <= p.lignes.length).map(n => `<button class="po-pas" data-pas="${n}">${n} vers</button>`).join("")}
      ${parPartie ? `<button class="po-pas po-pas-partie" data-pas="partie">Partie par partie</button>` : ""}</div>`;
    body.querySelectorAll("[data-pas]").forEach(b => b.addEventListener("click", () => jouer(b.dataset.pas)));
  };
  const jouer = pas => {
    const morceaux = [];
    if (pas === "partie") poesieEtat.cours.parties.forEach(x => morceaux.push({ d: x.d - p.debut, f: x.f - p.debut }));
    else for (let d = 0; d < p.lignes.length; d += Number(pas)) morceaux.push({ d, f: Math.min(d + Number(pas), p.lignes.length) });
    let vus = 0;
    const afficher = () => {
      const fini = vus >= morceaux.length;
      const prochain = morceaux[vus];
      const n = prochain ? prochain.f - prochain.d : 0;
      const quoi = pas === "partie"
        ? `la partie ${vus + 1}`
        : vus === 0 ? (n === 1 ? "le premier vers" : `les ${n} premiers vers`) : (n === 1 ? "le vers suivant" : `les ${n} vers suivants`);
      const finVu = vus ? morceaux[vus - 1].f : 0;
      const debutDernier = vus ? morceaux[vus - 1].d : 0;
      body.innerHTML = `
        <div class="po-revele">${p.lignes.slice(0, finVu).map((v, k) => `<div class="po-vers${k >= debutDernier ? " po-vers-nouveau" : ""}${p.finsDePartie.has(k) && k < p.lignes.length - 1 ? " po-fin-partie" : ""}">${esc(v)}</div>`).join("")}</div>
        ${fini
          ? `<div class="po-bravo">🎉 C'est la fin de ${poesieEtat.partie === null ? "la poésie" : "la partie"} !</div>
             <button class="btn-primary btn-block" id="po-encore">🔁 Recommencer</button>
             <button class="btn-ghost-small" id="po-changer">🔢 Changer le nombre de vers</button>`
          : `<button class="po-carte" id="po-carte"><span class="po-carte-titre">💭 Dis ${quoi} dans ta tête…</span><span class="po-carte-sous">puis touche la carte pour vérifier</span></button>
             <div class="po-avance">${vus} / ${morceaux.length}</div>
             ${vus ? `<button class="btn-ghost-small" id="po-encore">🔁 Recommencer depuis le début</button>` : ""}`}`;
      body.querySelector("#po-carte")?.addEventListener("click", () => { vus += 1; afficher(); body.querySelector(".po-vers-nouveau")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
      body.querySelector("#po-encore")?.addEventListener("click", () => { vus = 0; afficher(); });
      body.querySelector("#po-changer")?.addEventListener("click", choisir);
      if (fini && !estParent()) journaliser({ correct: true, source: "poesie-vers", question: `${poesieEtat.cours.titre} · ${p.nom} (vers par vers)` });
    };
    afficher();
  };
  choisir();
}

// 3. JE RÉCITE : le micro du navigateur transcrit, on compare au texte et on montre les écarts.
function motsPoesie(texte) {
  return String(texte || "").match(/[\p{L}\p{N}]+/gu) || [];
}

function normaliserMot(m) {
  return m.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function distanceMots(a, b) {
  const ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = ligne[0];
    ligne[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = ligne[j];
      ligne[j] = Math.min(ligne[j] + 1, ligne[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return ligne[b.length];
}

function memeMot(a, b) {
  if (a === b) return true;
  const n = Math.max(a.length, b.length);
  if (n < 4) return false;
  return distanceMots(a, b) <= (n >= 7 ? 2 : 1);
}

// Les petits mots (le, de, et, sur…) oubliés seuls ne comptent pas : le micro les avale souvent.
const PETIT_MOT = 3;

function comparerRecitation(lignes, dit) {
  const attendus = [];
  const affichage = lignes.map((ligne, l) => ligne.split(/(\s+)/).map(morceau => {
    const mots = motsPoesie(morceau).map(m => { attendus.push({ l, n: normaliserMot(m), statut: "ok" }); return attendus.length - 1; });
    return { texte: morceau, mots };
  }));
  const ditBrut = motsPoesie(dit);
  const dits = ditBrut.map(normaliserMot);
  const m = attendus.length, n = dits.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) {
    dp[i][j] = memeMot(attendus[i].n, dits[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const paires = [];
  for (let i = 0, j = 0; i < m && j < n;) {
    if (memeMot(attendus[i].n, dits[j]) && dp[i][j] === dp[i + 1][j + 1] + 1) { paires.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  const ditParLigne = lignes.map(() => []);
  const notes = {};
  paires.forEach(([i, j]) => ditParLigne[attendus[i].l].push(ditBrut[j]));
  const bornes = [[-1, -1], ...paires, [m, n]];
  for (let k = 0; k < bornes.length - 1; k++) {
    const [i0, j0] = bornes[k], [i1, j1] = bornes[k + 1];
    const trou = attendus.slice(i0 + 1, i1).map((_, x) => i0 + 1 + x);
    const ditTrou = ditBrut.slice(j0 + 1, j1);
    if (!trou.length) continue;
    if (ditTrou.length) ditParLigne[attendus[trou[0]].l].push(...ditTrou);
    if (trou.every(i => attendus[i].n.length <= PETIT_MOT)) continue;
    trou.forEach(i => { attendus[i].statut = ditTrou.length ? "change" : "oubli"; });
    if (ditTrou.length) notes[trou[trou.length - 1]] = ditTrou.join(" ");
  }
  const dernierDit = paires.length ? paires[paires.length - 1][0] : -1;
  attendus.forEach((a, i) => { if (i > dernierDit && a.statut === "oubli") a.statut = "pasrecite"; });
  const etatLigne = lignes.map((_, l) => {
    const tous = attendus.filter(a => a.l === l);
    if (tous.length && tous.every(a => a.statut === "pasrecite" || (a.statut === "ok" && attendus.indexOf(a) > dernierDit))) return "pasrecite";
    const siens = tous.filter(a => a.n.length > PETIT_MOT);
    if (siens.length && siens.every(a => a.statut === "oubli")) return "saute";
    return tous.some(a => a.statut === "oubli" || a.statut === "change") ? "erreur" : "ok";
  });
  const arrete = attendus.some(a => a.statut === "pasrecite");
  return { affichage, attendus, notes, etatLigne, ditParLigne, arrete, rien: !ditBrut.length };
}

function htmlRecitation(res, lignes) {
  return lignes.map((ligne, l) => {
    const etat = res.etatLigne[l];
    const mots = res.affichage[l].map(({ texte, mots }) => {
      if (!mots.length || etat === "saute" || etat === "pasrecite") return esc(texte);
      const statuts = mots.map(i => res.attendus[i].statut);
      const cls = statuts.includes("change") ? "po-m-change" : statuts.includes("oubli") ? "po-m-oubli" : statuts.includes("pasrecite") ? "po-m-pasrecite" : "";
      const note = mots.map(i => res.notes[i]).find(Boolean);
      return `${cls ? `<span class="${cls}">${esc(texte)}</span>` : esc(texte)}${note ? ` <span class="po-dit">(j'ai entendu « ${esc(note)} »)</span>` : ""}`;
    }).join("");
    const marque = etat === "saute" ? `<span class="po-saute-tag">vers oublié</span>` : "";
    return `<button class="po-ligne po-l-${etat}" data-l="${l}">${mots}${marque}</button>`;
  }).join("");
}

function jeuRecitePoesie() {
  arreterPoesie();
  const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  const p = portee();
  const cours = poesieEtat.cours;
  const corps = ouvrirLibre(`${enteteJeuPoesie("🎤 Je récite")}<div class="game-body"></div>`);
  const body = corps.querySelector(".game-body");
  if (!Reco) {
    body.innerHTML = `<div class="panel-info">😕 Le micro ne sait pas écouter dans ce navigateur. Essaie avec Chrome, sur la tablette ou sur l'ordinateur.</div>`;
    return;
  }
  const quoi = poesieEtat.partie === null ? "toute la poésie" : `la partie ${poesieEtat.partie + 1}`;
  const accueil = () => {
    body.innerHTML = `<p class="po-consigne">Quand tu es prête, touche 🎤 et récite <b>${quoi}</b>.<br>Touche ⏹ quand tu as fini.</p>
      <button class="po-micro" id="po-micro">🎤</button>
      <div class="po-etat" id="po-etat">Touche le micro pour commencer</div>`;
    body.querySelector("#po-micro").addEventListener("click", demarrer);
  };
  const demarrer = async () => {
    arreterPoesie();
    const etat = { actif: true, fini: false, analyse: false, finals: [], interim: "", morceaux: [], url: null };
    body.innerHTML = `<p class="po-consigne">Récite <b>${quoi}</b>…</p>
      <button class="po-micro po-micro-actif" id="po-stop">⏹</button>
      <div class="po-etat" id="po-etat">🎧 J'écoute…</div>`;
    // Sur Android le micro ne peut pas servir à la fois à l'enregistrement et à la reconnaissance.
    if (!ANDROID && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
      try {
        etat.flux = await navigator.mediaDevices.getUserMedia({ audio: true });
        etat.enreg = new MediaRecorder(etat.flux);
        etat.enreg.ondataavailable = e => { if (e.data.size) etat.morceaux.push(e.data); };
        etat.enreg.start();
      } catch (err) { console.warn("Enregistrement", err); }
    }
    const couper = () => {
      try { if (etat.enreg?.state === "recording") etat.enreg.stop(); } catch {}
      etat.flux?.getTracks().forEach(t => t.stop());
    };
    const reco = new Reco();
    reco.lang = "fr-FR";
    reco.interimResults = true;
    reco.continuous = !ANDROID;
    reco.maxAlternatives = 1;
    const majEtat = () => {
      const nb = motsPoesie([...etat.finals, etat.interim].join(" ")).length;
      const el = body.querySelector("#po-etat");
      if (el) el.textContent = nb ? `🎧 J'écoute… (${nb} mot${nb > 1 ? "s" : ""} entendu${nb > 1 ? "s" : ""})` : "🎧 J'écoute…";
    };
    reco.onresult = e => {
      etat.interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) etat.finals.push(r[0].transcript); else etat.interim += r[0].transcript;
      }
      majEtat();
    };
    reco.onerror = e => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { etat.actif = false; etat.erreur = "Le micro n'est pas autorisé. Autorise-le dans le navigateur, puis réessaie."; }
      else if (e.error === "network") { etat.actif = false; etat.erreur = "Le micro a besoin d'internet pour comprendre. Vérifie la connexion, puis réessaie."; }
      else if (e.error === "audio-capture") { etat.actif = false; etat.erreur = "Je ne trouve pas de micro sur cet appareil."; }
    };
    const analyser = () => {
      if (etat.analyse) return;
      etat.analyse = true;
      couper();
      setTimeout(() => afficherResultat([...etat.finals, etat.interim].join(" "), etat), 150);
    };
    reco.onend = () => {
      if (etat.actif) { try { reco.start(); } catch {} return; }
      if (etat.fini) { analyser(); return; }
      couper();
      if (etat.erreur) body.innerHTML = `<div class="panel-info">😕 ${esc(etat.erreur)}</div><button class="btn-primary btn-block" id="po-encore">🔁 Réessayer</button>`;
      body.querySelector("#po-encore")?.addEventListener("click", accueil);
    };
    poesieMicro = { stop: () => { etat.actif = false; etat.analyse = true; try { reco.abort(); } catch {} couper(); } };
    try { reco.start(); } catch (err) { console.error(err); }
    body.querySelector("#po-stop").addEventListener("click", () => {
      etat.actif = false;
      etat.fini = true;
      poesieMicro = null;
      body.querySelector("#po-etat").textContent = "⏳ Je regarde ce que tu as dit…";
      try { reco.stop(); } catch { analyser(); }
      setTimeout(analyser, 2500);
    });
  };
  const afficherResultat = (dit, etat) => {
    const res = comparerRecitation(p.lignes, dit);
    const audio = etat.morceaux.length ? URL.createObjectURL(new Blob(etat.morceaux, { type: etat.enreg?.mimeType || "audio/webm" })) : null;
    if (res.rien) {
      body.innerHTML = `<div class="panel-info">🤔 Je n'ai rien entendu. Approche-toi du micro et parle un peu plus fort.</div><button class="btn-primary btn-block" id="po-encore">🔁 Réessayer</button>`;
      body.querySelector("#po-encore").addEventListener("click", accueil);
      return;
    }
    const recites = res.etatLigne.map((e, l) => l).filter(l => res.etatLigne[l] !== "pasrecite");
    const sautes = res.etatLigne.filter(e => e === "saute").length;
    let oublis = 0, changes = 0;
    res.affichage.forEach((mots, l) => {
      if (res.etatLigne[l] !== "erreur") return;
      mots.forEach(({ mots: ids }) => {
        const st = ids.map(i => res.attendus[i].statut);
        if (st.includes("change")) changes += 1; else if (st.includes("oubli")) oublis += 1;
      });
    });
    const arrete = res.arrete;
    const sansFaute = !sautes && !oublis && !changes;
    const morceauxBilan = [
      oublis && `${oublis} mot${oublis > 1 ? "s" : ""} oublié${oublis > 1 ? "s" : ""}`,
      changes && `${changes} mot${changes > 1 ? "s" : ""} différent${changes > 1 ? "s" : ""}`,
      sautes && `${sautes} vers oublié${sautes > 1 ? "s" : ""}`,
    ].filter(Boolean);
    body.innerHTML = `
      <div class="po-bilan${sansFaute ? " po-bilan-ok" : ""}">${sansFaute ? (arrete ? "👍 Aucune erreur jusqu'où tu es allée !" : "🎉 Bravo, je n'ai entendu aucune erreur !") : `Voici ce que j'ai remarqué : ${morceauxBilan.join(" · ")}`}</div>
      ${arrete ? `<div class="po-arret">Tu t'es arrêtée avant la fin : la suite est en gris.</div>` : ""}
      <div class="po-legende"><span class="po-m-oubli">oublié</span> <span class="po-m-change">différent</span></div>
      <div class="po-lignes po-resultat">${htmlRecitation(res, p.lignes)}</div>
      <div class="astuce">Touche un vers pour l'écouter. Le micro peut mal entendre : si tu es sûre de toi, c'est peut-être lui qui s'est trompé 😉</div>
      ${audio ? `<div class="po-reecoute">🎧 Je me réécoute :<audio controls src="${audio}"></audio></div>` : ""}
      <details class="po-brut"><summary>Ce que le micro a entendu</summary>${esc(dit)}</details>
      <button class="btn-primary btn-block" id="po-encore">🔁 Recommencer</button>`;
    body.querySelectorAll("[data-l]").forEach(b => b.addEventListener("click", () => {
      arreterPoesie();
      direVers(p.lignes[Number(b.dataset.l)], 0.85, () => {});
    }));
    body.querySelector("#po-encore").addEventListener("click", accueil);
    if (estParent()) return;
    recites.forEach(l => journaliser({
      correct: res.etatLigne[l] === "ok", source: "poesie",
      question: `${cours.titre} · vers ${p.debut + l + 1}`,
      reponse: res.etatLigne[l] === "saute" ? "" : res.ditParLigne[l].join(" "),
      attendu: p.lignes[l],
    }));
    const ancien = cours.suivi?.[p.cle] || {};
    const reussiLe = sansFaute && !arrete ? todayISO() : ancien.reussiLe || null;
    const nouveau = { le: todayISO(), essais: (ancien.essais || 0) + 1, erreurs: oublis + changes + sautes, ...(reussiLe ? { reussiLe } : {}) };
    cours.suivi = { ...(cours.suivi || {}), [p.cle]: nouveau };
    updateDoc(doc(db, "coursAnglais", cours.id), { [`suivi.${p.cle}`]: nouveau }).catch(err => console.error("Suivi poésie", err));
  };
  accueil();
}

// ------------------------------------------------------------
// MON CAHIER D'ANGLAIS : les cours de la prof retranscrits avec ses couleurs
// (bleu = vocabulaire, rouge = tournures et règles), à apprendre par cœur.
// Balisage des lignes : {b:…} bleu, {r:…} rouge ; une ligne qui commence par « ! » est une règle (jamais cachée).
// ------------------------------------------------------------
let cahierCache = false;

function cahierCourant() {
  const id = Object.keys(coursById).find(k => coursById[k].format === "cahier");
  return id ? { id, ...coursById[id] } : null;
}

function texteLigneCahier(ligne) {
  return String(ligne || "").replace(/^!/, "").replace(/\{[rb]:([^}]*)\}/g, "$1");
}

function htmlLigneCahier(ligne, cacher) {
  const regle = String(ligne || "").startsWith("!");
  const corps = esc(String(ligne || "").replace(/^!/, "")).replace(/\{([rb]):([^}]*)\}/g, (_, c, t) => {
    const cls = c === "b" ? "ca-bleu" : "ca-rouge";
    return cacher && !regle ? `<button class="${cls} ca-trou" data-trou>${t}</button>` : `<span class="${cls}">${t}</span>`;
  });
  return { regle, html: corps };
}

function motsCouleurCahier(cahier, couleur) {
  return Object.values(notionsById).filter(n => n.coursId === cahier.id && n.type === "vocabulaire" && couleurMot(n) === couleur);
}

async function loadCahier() {
  const el = document.getElementById("cahier-contenu");
  const eleve = eleveCourant;
  try { await chargerCoursNotions(); } catch (err) {
    console.error(err);
    el.innerHTML = `<div class="panel-info">❌ Impossible de charger le cahier. Recharge la page.</div>`;
    return;
  }
  if (eleve !== eleveCourant || !LANGUES_UI.includes(matiereCourante)) return;
  const cahier = cahierCourant();
  const deLangue = matiereCourante === "espagnol" ? "d'espagnol" : "d'anglais";
  if (!cahier || !Array.isArray(cahier.lecons) || !cahier.lecons.length) {
    el.innerHTML = `<div class="panel-info">📓 Ton cahier ${matiereCourante === "espagnol" ? "d'espagnol" : "d'anglais"} n'est pas encore retranscrit. Prends en photo les pages de ton cahier dans « + Un cours » : elles seront recopiées ici avec les couleurs de ta prof.</div>`;
    return;
  }
  const bleus = motsCouleurCahier(cahier, "bleu"), rouges = motsCouleurCahier(cahier, "rouge");
  const chapitres = [];
  cahier.lecons.forEach((l, i) => {
    let g = chapitres.find(c => c.titre === (l.chapitre || ""));
    if (!g) { g = { titre: l.chapitre || "", lecons: [] }; chapitres.push(g); }
    g.lecons.push([i, l]);
  });
  chapitres.reverse().forEach(g => g.lecons.reverse());
  el.innerHTML = `
    <div class="ca-hero">
      <div class="dic-kicker">📓 Mon cahier ${deLangue}</div>
      <h2>Les cours de ta prof</h2>
      <div class="ca-legende"><span class="ca-bleu">en bleu</span> le vocabulaire · <span class="ca-rouge">en rouge</span> les tournures et la grammaire</div>
      ${cahier.legende ? `<div class="ca-legende-note">${esc(cahier.legende)}</div>` : ""}
    </div>
    <div class="ca-recaps">
      <button class="ca-recap ca-recap-bleu" data-recap="bleu"><span class="tc-emoji">🔵</span><span class="tc-title">Récap des mots en bleu</span><span class="tc-sub">${bleus.length} mots · ${pctDe(bleus)} % su</span></button>
      <button class="ca-recap ca-recap-rouge" data-recap="rouge"><span class="tc-emoji">🔴</span><span class="tc-title">Récap des mots en rouge</span><span class="tc-sub">${rouges.length} tournures · ${pctDe(rouges)} % su</span></button>
    </div>
    ${chapitres.map(g => `
      <div class="exemples-title">${esc(g.titre || "Leçons")}</div>
      <div class="ca-lecons">${g.lecons.map(([i, l]) => `<button class="ca-lecon" data-lecon="${i}"><span class="ca-date">${esc(l.date ? new Date(l.date + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "")}</span><span class="ca-titre">${esc(l.titre)}</span></button>`).join("")}</div>`).join("")}`;
  el.querySelectorAll("[data-lecon]").forEach(b => b.addEventListener("click", () => ouvrirLeconCahier(cahier, Number(b.dataset.lecon))));
  el.querySelectorAll("[data-recap]").forEach(b => b.addEventListener("click", () => ouvrirRecapCahier(cahier, b.dataset.recap)));
}

function lireLignesCahier(lignes, depuis, surFin) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const jeton = {};
  poesieLecture = jeton;
  const suivant = i => {
    if (poesieLecture !== jeton || i >= lignes.length) { if (poesieLecture === jeton) poesieLecture = null; surFin?.(-1); return; }
    surFin?.(i);
    const brut = lignes[i];
    const u = new SpeechSynthesisUtterance(texteLigneCahier(brut));
    const langue = brut.startsWith("!") ? "fr" : langueMatiere(matiereCourante);
    const v = voixPour(langue);
    if (v) u.voice = v;
    u.lang = v?.lang || CODES_LANGUE[langue];
    u.rate = 0.85;
    const fin = () => { if (poesieLecture === jeton) setTimeout(() => suivant(i + 1), 400); };
    u.onend = fin;
    u.onerror = fin;
    speechSynthesis.speak(u);
  };
  suivant(depuis);
}

function ouvrirLeconCahier(cahier, index) {
  arreterPoesie();
  const l = cahier.lecons[index];
  const date = l.date ? new Date(l.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "";
  const corps = ouvrirLibre(`<div class="game-head hdr-cahier"><div class="modal-kicker">📓 ${esc(l.chapitre || "Mon cahier")}${date ? ` · ${esc(date)}` : ""}</div><h3>${esc(l.titre)}</h3></div><div class="game-body"></div>`);
  const body = corps.querySelector(".game-body");
  const afficher = () => {
    body.innerHTML = `
      <div class="ca-outils">
        <button class="btn-ghost-small${cahierCache ? " actif" : ""}" id="ca-cacher">${cahierCache ? "👀 Tout montrer" : "🙈 Cacher les mots en couleur"}</button>
        <button class="btn-ghost-small" id="ca-ecouter">🔊 Tout écouter</button>
      </div>
      ${l.consigne ? `<div class="ca-consigne">📌 ${esc(l.consigne)}</div>` : ""}
      ${cahierCache ? `<div class="astuce">Récite dans ta tête, puis touche un trou pour vérifier.</div>` : ""}
      <div class="ca-texte">${l.lignes.map((ligne, k) => {
        const { regle, html } = htmlLigneCahier(ligne, cahierCache);
        return `<div class="ca-ligne${regle ? " ca-regle" : ""}" data-k="${k}"><span class="ca-ligne-texte">${html}</span><button class="ca-ecoute" data-dire="${k}" title="Écouter">🔊</button></div>`;
      }).join("")}</div>
      ${Array.isArray(l.questions) && l.questions.length ? `<div class="ca-questions"><div class="exemples-title">❓ Questions</div>${l.questions.map((q, k) => `<div class="ca-q"><div class="ca-q-texte">${k + 1}. ${esc(q.q)}</div><button class="btn-ghost-small ca-voir" data-rep="${k}">Voir la réponse</button><div class="ca-rep" hidden>✅ ${esc(q.r)}</div></div>`).join("")}</div>` : ""}
      <div class="ca-nav">
        ${index > 0 ? `<button class="btn-ghost-small" data-aller="${index - 1}">‹ Leçon d'avant</button>` : "<span></span>"}
        ${index < cahier.lecons.length - 1 ? `<button class="btn-ghost-small" data-aller="${index + 1}">Leçon suivante ›</button>` : ""}
      </div>`;
    const lignesEl = [...body.querySelectorAll(".ca-ligne")];
    const marquer = i => lignesEl.forEach((x, k) => x.classList.toggle("ca-actif", k === i));
    body.querySelector("#ca-cacher").addEventListener("click", () => { cahierCache = !cahierCache; arreterPoesie(); afficher(); });
    body.querySelector("#ca-ecouter").addEventListener("click", () => { if (poesieLecture) { arreterPoesie(); marquer(-1); } else lireLignesCahier(l.lignes, 0, marquer); });
    body.querySelectorAll("[data-dire]").forEach(b => b.addEventListener("click", () => lireLignesCahier([l.lignes[Number(b.dataset.dire)]], 0, i => marquer(i < 0 ? -1 : Number(b.dataset.dire)))));
    body.querySelectorAll("[data-trou]").forEach(b => b.addEventListener("click", () => b.classList.add("ca-revele")));
    body.querySelectorAll("[data-rep]").forEach(b => b.addEventListener("click", () => { b.nextElementSibling.hidden = false; b.hidden = true; }));
    body.querySelectorAll("[data-aller]").forEach(b => b.addEventListener("click", () => ouvrirLeconCahier(cahier, Number(b.dataset.aller))));
  };
  afficher();
}

let recapEtat = { chapitre: "", sens: false, mot: false };

function ouvrirRecapCahier(cahier, couleur, chapitre = null) {
  arreterPoesie();
  const tousMots = motsCouleurCahier(cahier, couleur);
  const titre = couleur === "bleu" ? "🔵 Récap des mots en bleu" : "🔴 Récap des mots en rouge";
  const ordreLecon = new Map(cahier.lecons.map((l, i) => [l.titre, i]));
  const chapitreDeLecon = new Map(cahier.lecons.map(l => [l.titre, l.chapitre || ""]));
  const themeDe = n => n.theme || infoMot(n)?.theme || "";
  const chapitres = [...new Set(cahier.lecons.map(l => l.chapitre || ""))].reverse().filter(c => tousMots.some(n => chapitreDeLecon.get(themeDe(n)) === c));
  if (chapitre === null || (chapitre && !chapitres.includes(chapitre))) chapitre = chapitres[0] || "";
  recapEtat.chapitre = chapitre;
  const mots = tousMots.filter(n => !chapitre || chapitreDeLecon.get(themeDe(n)) === chapitre);
  const parLecon = new Map();
  mots.forEach(n => {
    const t = themeDe(n);
    if (!parLecon.has(t)) parLecon.set(t, []);
    parLecon.get(t).push(n);
  });
  const groupes = [...parLecon.entries()].sort((a, b) => (ordreLecon.get(b[0]) ?? -1) - (ordreLecon.get(a[0]) ?? -1));
  const court = c => c.split(" · ")[0] || "Autres";
  const corps = ouvrirLibre(`<div class="game-head ${couleur === "bleu" ? "hdr-ca-bleu" : "hdr-ca-rouge"}"><div class="modal-kicker">📓 Mon cahier ${matiereCourante === "espagnol" ? "d'espagnol" : "d'anglais"}</div><h3>${titre}</h3></div>
    <div class="game-body">
      ${chapitres.length > 1 ? `<div class="vf-cats ca-filtre-chap">${[["", "Tout"], ...chapitres.map(c => [c, court(c)])].map(([k, l]) => `<button class="vf-cat${chapitre === k ? " actif" : ""}" data-chap="${esc(k)}" title="${esc(k)}">${esc(l)}</button>`).join("")}</div>` : ""}
      <div class="vocab-resume"><b>${mots.length}</b> ${couleur === "bleu" ? "mots" : "tournures"} · ${pctDe(mots)} % su</div>
      <div class="theme-actions">${boutonsRevisionVocab("crev")}</div>
      <div class="ca-masquers"><label class="ca-masquer"><input type="checkbox" id="ca-masquer-sens"${recapEtat.sens ? " checked" : ""}> Cacher le sens</label><label class="ca-masquer"><input type="checkbox" id="ca-masquer-mot"${recapEtat.mot ? " checked" : ""}> Cacher le mot</label></div>
      <div class="astuce">Coche une case pour te tester, puis touche un trou pour vérifier.</div>
      <div class="ca-recap-liste${recapEtat.sens ? " ca-sens-caches" : ""}${recapEtat.mot ? " ca-mots-caches" : ""}">${groupes.map(([t, ns]) => `
        <div class="exemples-title">${esc(t || "Autres")}</div>
        ${ns.map(n => `<div class="ca-recap-ligne"><span class="ca-terme ${couleur === "bleu" ? "ca-bleu" : "ca-rouge"}">${esc(n.label)}</span><span class="ca-sens">${esc(tradDe(n))}</span></div>`).join("")}`).join("")}
      </div>
    </div>`);
  corps.querySelectorAll("[data-chap]").forEach(b => b.addEventListener("click", () => ouvrirRecapCahier(cahier, couleur, b.dataset.chap)));
  corps.querySelectorAll("[data-crev]").forEach(b => b.addEventListener("click", () => lancerRevisionVocab(b.dataset.crev, `${titre.replace(/^\S+\s/, "")}${chapitre ? ` · ${court(chapitre)}` : ""}`, mots)));
  const liste = corps.querySelector(".ca-recap-liste");
  corps.querySelector("#ca-masquer-sens").addEventListener("change", e => { recapEtat.sens = e.target.checked; liste.classList.toggle("ca-sens-caches", recapEtat.sens); });
  corps.querySelector("#ca-masquer-mot").addEventListener("change", e => { recapEtat.mot = e.target.checked; liste.classList.toggle("ca-mots-caches", recapEtat.mot); });
  liste.querySelectorAll(".ca-sens, .ca-terme").forEach(s => s.addEventListener("click", () => s.classList.add("ca-revele")));
}

document.addEventListener("click", (e) => { if (e.target.closest("#ca-acces")) document.querySelector('.tab-btn[data-tab="cahier"]')?.click(); });

window.__appPrete = true;
