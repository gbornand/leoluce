// Cahier d'anglais de Lucie, retranscrit à partir du scan du 09/12 (9 pages, cours zIFRxaJSPotV2ZbI6VvL).
// {b:…} = écrit en bleu (vocabulaire), {r:…} = écrit en rouge (tournures, règles). « ! » en début de ligne = règle.
// Orthographe de Lucie corrigée quand c'était une faute de copie (dangerous, boroughs, Statue of Liberty…).
const C1 = "Chapter 1 · The United Kingdom";
const C2 = "Chapter 2 · Mirror, mirror, who am I?";
const C3 = "Chapter 3 · City life in New York City";

const lecons = [
  { chapitre: C1, date: "2026-09-16", titre: "A trip to Scotland", lignes: [
    "1) I {r:would love to} visit an old castle because I want to discover the {b:history} of Scotland.",
    "2) I {r:would love to} play rugby on a {b:field}.",
    "3) I {r:would like to} {b:play with fire} because it is dangerous but it {b:seems} fun.",
    "4) I {r:would love to} {b:travel} by car because you can {b:explore} the country.",
    "5) I {r:would like to} {b:jump from a cliff} as it is really {b:impressive}. I would feel {b:brave}.",
  ] },
  { chapitre: C1, date: "2026-09-18", titre: "The best town in England", lignes: [
    "1) {r:I think that} Manchester is {b:the best} English city as you can visit many {b:impressive} museums like the National Football Museum.",
    "2) {r:I think that} London is the best English city because there is an {b:amazing} river and a {b:wonderful} park. You {r:should} visit Hyde Park.",
    "3) You {r:should} visit the famous university in Cambridge and {b:explore} the gardens. Do you know that some Harry Potter scenes were shot here?",
    "4) I think that York is the best English city as there are {b:spectacular} festivals.",
    "!5) {r:On utilise « should » suivi d'un verbe à l'infinitif pour donner un conseil.} {b:Pour convaincre quelqu'un, on peut aussi utiliser des adjectifs.}",
  ] },
  { chapitre: C1, date: "2026-09-23", titre: "Adventure in Northern Ireland", lignes: [
    "1) {r:I believe that} Northern Ireland is the best country in the United Kingdom as we can see {b:giant cliffs} and {b:huge rocks}. You can also go on {b:a hike} in the mountains.",
    "2) {b:Hurling} is an Irish sport. Two teams play on a field. They must wear a {b:helmet} not to get hurt. To win, you have to {b:score} as many points as {b:possible}.",
    "3) I would like to play hurling because it is a {b:mix between} football and rugby.",
    "4) I would not like to play hurling because, {r:in my opinion}, it is very dangerous.",
  ] },
  { chapitre: C1, date: "2026-09-29", titre: "A common identity", lignes: [
    "1) People in the United Kingdom all {b:share} {b:the same} language, the same culture and the same traditions. {r:However}, each country of the United Kingdom is {b:unique}.",
    "2) The word « Britishness » was created in the 19th century. It means that people from the United Kingdom feel like they have two {b:identities}.",
    "3) For example, in the video, a person says « I am English and British ».",
  ] },
  { chapitre: C2, date: "", titre: "Describing your life", lignes: [
    "1) A « draw my life » video is a video that you make to {b:explain} your life. You need {b:drawings} to {b:illustrate} your life. You can talk about your {b:hobbies} and your {b:identity} (your name, your age…).",
    "2) A {b:Chinese portrait} is a {b:poem} about {b:yourself} and about what you like.",
    "3) {r:If I were} an animal, {r:I would be} a horse. {r:If I were} a colour, {r:I would be} {b:purple}.",
    "!4) {r:Pour faire un portrait chinois, on commence par « If I were » + la catégorie (colour, film…) (= si j'étais) puis « I would be » (= je serais) + la réponse (purple, Star Wars).}",
  ] },
  { chapitre: C2, date: "2026-10-13", titre: "Diary of a Wimpy Kid", lignes: [
    "1) A {b:diary} is a book that you write to talk about your day and your secrets.",
    "2) {r:At the top}, there are many {b:sentences} with words with {b:capital letters}.",
    "3) {r:In the middle}, there is a drawing. I can see three students / pupils.",
    "4) {r:At the bottom}, there is another drawing to illustrate the text. The students are in the {b:cafeteria}.",
    "!5) {r:Pour localiser quelque chose dans l'espace, on utilise « on the right / on the left », « at the top / at the bottom », « in the middle ».}",
  ] },
  { chapitre: C2, date: "2026-10-14", titre: "The best students", lignes: [
    "1) A {b:yearbook} is a book that you create with your {b:classmates}. There are pictures of the students and the {b:staff} (= adults who work). There is a {b:quotation} next to each student.",
    "2) I would like to create a yearbook to {b:remember} the school year.",
    "3) Lucie thinks that she is {r:the strongest} student. Juan thinks that he is {r:the most serious} student.",
    "!4) {r:Au superlatif, si l'adjectif est court, on ajoute -est (ex : the smartest). Si l'adjectif est long, on écrit « the most » + adjectif (ex : the most beautiful).}",
  ] },
  { chapitre: C2, date: "2026-11-04", titre: "Social media: real or not?", lignes: [
    "1) A {b:selfie} is a picture that you take of yourself with your phone.",
    "2) {r:However}, those pictures are not real because some people use {b:beauty filters} to {b:appear} more beautiful on {b:social media} like Instagram. {b:Teenagers} think that people look like this in real life and {b:compare themselves}, {r:yet} they changed their face and body.",
    "!3) {r:En anglais, on peut utiliser « however / yet » pour nuancer une idée (= cependant).}",
  ] },
  { chapitre: C2, date: "2026-11-06", titre: "Self-portrait", lignes: [
    "1) The man {r:is painting} his {b:self-portrait}. He {r:is looking at} his {b:reflection} in the {b:mirror}. He {r:is holding} a {b:brush}.",
    "2) {r:However}, his self-portrait is not {b:realistic} because he {r:is wearing} glasses in real life but he does not paint them.",
    "3) The woman {r:is taking} a picture with an old {b:camera}. She {r:is wearing} a shirt and a hat.",
    "!4) {r:En anglais, pour parler de ce que quelqu'un est en train de faire, on utilise « be » conjugué, suivi d'un verbe auquel on ajoute -ing (ex : I am cooking, you are singing, he is crying).}",
  ] },
  { chapitre: C2, date: "2026-11-10", titre: "Behind the pictures", lignes: [
    "1) This video is an {b:extract} from the show « The Crown ».",
    "2) The British royal family is wearing an elegant {b:outfit} and {b:crowns}. They are smiling.",
    "3) {r:However / yet}, Queen Elizabeth II (= the second) is {b:stressed}. Her husband is screaming. The baby is crying.",
    "4) They have to {b:appear} happy on the picture. They want to show that they are rich and {b:powerful}. Maybe, some family members want more power.",
  ] },
  { chapitre: C2, date: "2026-11-13", titre: "The portrait of the National Portrait Gallery", lignes: [
    "1) The National Portrait Gallery is a museum in London. You can see old {b:paintings} but also {b:sculptures} and {b:medals}. There are seven {b:floors}.",
    "2) {r:In the background}, there is a {b:bookshelf} with a lot of books. He is writing a book because he is an {b:author}. On his desk, there is a {b:globe}.",
    "3) {r:In the foreground}, I can see a man. He is wearing glasses and he is holding a pen. He is looking at something in front of him.",
  ] },
  { chapitre: C3, date: "", titre: "5 boroughs in one city", lignes: [
    "1) New York City is a famous town in the United States of America, in the state of New York. The nickname of New York City is the Big Apple.",
    "2) New York City is made of 5 boroughs: Manhattan, the Bronx, Staten Island, Brooklyn and Queens.",
    "3) I think that {r:the best} borough is Brooklyn as you can go to the amusement park. {r:The best} borough is Staten Island because you can take the ferry (= boat) to visit the Statue of Liberty.",
    "4) In my opinion, the Bronx is the worst borough because it is very dangerous and I do not like basketball.",
  ] },
  { chapitre: C3, date: "2026-12-03", titre: "American vs French schools", lignes: [
    "1) American students eat lunch early. They only have 30 (thirty) minutes to eat, {r:whereas} in France, you have at least 1 hour to have lunch.",
    "2) In the United States, American pupils finish school at 2:30 PM. {r:However}, French pupils go home at 5 PM.",
    "3) The best school system is the French one because we start preschool one year after American students. In the United States, you go to preschool when you are 2 years old, {r:whereas} in France, you go to preschool when you are 3.",
  ] },
  { chapitre: C3, date: "2026-12-08", titre: "Two similar sports", lignes: [
    "1) We can see many players wearing a jersey and a helmet, and another one is wearing gloves and a cap. They practise different sports: baseball, basketball and hockey. To play baseball, a player has to throw a ball and another player must catch it.",
    "2) Streetball is played with fewer players (3 versus 3) than basketball. Streetball is {r:less strict than} basketball. Streetball is {r:less popular than} basketball. We play streetball outside, {r:yet} basketball games are inside.",
    "!3) {r:Pour former le comparatif d'infériorité, on a besoin de « less », suivi d'un adjectif. Il ne faut pas oublier « than ».}",
  ] },
];

// Le sens de chaque mot/tournure en couleur (ce qui part dans les récaps et les jeux).
const SENS = {
  bleu: {
    "history": ["l'histoire", "nom"], "field": ["un terrain, un champ", "nom"], "play with fire": ["jouer avec le feu", "verbe"],
    "seems": ["semble (to seem = sembler)", "verbe"], "travel": ["voyager", "verbe"], "explore": ["explorer", "verbe"],
    "jump from a cliff": ["sauter d'une falaise", "verbe"], "impressive": ["impressionnant", "adjectif"], "brave": ["courageux", "adjectif"],
    "the best": ["le meilleur, la meilleure", "adjectif"], "amazing": ["incroyable, génial", "adjectif"], "wonderful": ["merveilleux", "adjectif"],
    "spectacular": ["spectaculaire", "adjectif"], "giant cliffs": ["des falaises géantes", "nom"], "huge rocks": ["d'énormes rochers", "nom"],
    "a hike": ["une randonnée", "nom"], "Hurling": ["le hurling (sport irlandais)", "nom"], "helmet": ["un casque", "nom"],
    "score": ["marquer (des points)", "verbe"], "possible": ["possible", "adjectif"], "mix between": ["un mélange entre", "nom"],
    "share": ["partager", "verbe"], "the same": ["le même, la même", "autre"], "unique": ["unique", "adjectif"], "identities": ["des identités", "nom"],
    "explain": ["expliquer", "verbe"], "drawings": ["des dessins", "nom"], "illustrate": ["illustrer", "verbe"], "hobbies": ["les loisirs, les passe-temps", "nom"],
    "identity": ["l'identité", "nom"], "Chinese portrait": ["un portrait chinois", "nom"], "poem": ["un poème", "nom"], "yourself": ["toi-même", "autre"],
    "purple": ["violet", "adjectif"], "diary": ["un journal intime", "nom"], "sentences": ["des phrases", "nom"], "capital letters": ["des majuscules", "nom"],
    "cafeteria": ["la cantine, la cafétéria", "nom"], "yearbook": ["un album de fin d'année (avec les photos de la classe)", "nom"],
    "classmates": ["les camarades de classe", "nom"], "staff": ["le personnel (les adultes qui travaillent)", "nom"], "quotation": ["une citation", "nom"],
    "remember": ["se souvenir de", "verbe"], "selfie": ["un selfie", "nom"], "beauty filters": ["des filtres de beauté", "nom"], "appear": ["paraître, avoir l'air", "verbe"],
    "social media": ["les réseaux sociaux", "nom"], "Teenagers": ["les adolescents", "nom"], "compare themselves": ["se comparer", "verbe"],
    "self-portrait": ["un autoportrait", "nom"], "reflection": ["le reflet", "nom"], "mirror": ["un miroir", "nom"], "brush": ["un pinceau", "nom"],
    "realistic": ["réaliste", "adjectif"], "camera": ["un appareil photo", "nom"], "extract": ["un extrait", "nom"], "outfit": ["une tenue", "nom"],
    "crowns": ["des couronnes", "nom"], "stressed": ["stressé", "adjectif"], "powerful": ["puissant", "adjectif"], "paintings": ["des tableaux, des peintures", "nom"],
    "sculptures": ["des sculptures", "nom"], "medals": ["des médailles", "nom"], "floors": ["des étages", "nom"], "bookshelf": ["une étagère à livres", "nom"],
    "author": ["un auteur, un écrivain", "nom"], "globe": ["un globe terrestre", "nom"],
  },
  rouge: {
    "would love to": ["j'adorerais… (I would love to + verbe)"], "would like to": ["j'aimerais… (I would like to + verbe)"],
    "I think that": ["je pense que"], "should": ["devrais / devrait (pour donner un conseil)"], "I believe that": ["je crois que"],
    "in my opinion": ["à mon avis"], "However": ["cependant"], "If I were": ["si j'étais"], "I would be": ["je serais"],
    "At the top": ["en haut"], "In the middle": ["au milieu"], "At the bottom": ["en bas"],
    "the strongest": ["le plus fort (adjectif court : the + adjectif + -est)"], "the most serious": ["le plus sérieux (adjectif long : the most + adjectif)"],
    "yet": ["pourtant, cependant"], "is painting": ["est en train de peindre (be + verbe-ing)"], "is looking at": ["est en train de regarder"],
    "is holding": ["est en train de tenir"], "is wearing": ["porte (en ce moment)"], "is taking": ["est en train de prendre"],
    "However / yet": ["cependant, pourtant"], "In the background": ["à l'arrière-plan"], "In the foreground": ["au premier plan"],
    "the best": ["le meilleur"], "whereas": ["alors que, tandis que"], "less strict than": ["moins strict que (less + adjectif + than)"],
    "less popular than": ["moins populaire que"],
  },
};

module.exports = { lecons, SENS };
