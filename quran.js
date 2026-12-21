const API = "https://api.quran.com/api/v4";
const $ = (id) => document.getElementById(id);
const audio = $("audio");
let chapters = [], reciters = [], current = null, sorted = false, request = 0;

async function getJSON(path) {
  const response = await fetch(API + path);
  if (!response.ok) throw new Error("Erreur HTTP : " + response.status);
  return response.json();
}
const loadChapters = async () => (await getJSON("/chapters?language=fr")).chapters;
const loadReciters = async () => (await getJSON("/resources/recitations?language=fr")).recitations;

async function play(chapter) {
  current = chapter;
  const ticket = ++request;
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  $("now").textContent = `Chargement de ${chapter.name_simple}...`;
  render();
  try {
    const { audio_file } = await getJSON(`/chapter_recitations/${$("reciterSelect").value}/${chapter.id}`);
    if (ticket !== request) return;
    if (!audio_file?.audio_url) throw new Error("Pas d'audio");
    audio.src = audio_file.audio_url;
    $("now").textContent = `${chapter.id}. ${chapter.name_simple} : ${$("reciterSelect").selectedOptions[0].text}`;
    audio.play().catch(() => {});
  } catch (error) {
    if (ticket === request) $("now").textContent = "Audio indisponible. Choisissez une autre voix.";
  }
}
function row(chapter) {
  const button = document.createElement("button");
  button.className = "row" + (current?.id === chapter.id ? " on" : "");
  button.innerHTML = `<i>${chapter.id}</i><span>${chapter.name_simple}<small>${chapter.translated_name.name}, ${chapter.verses_count} versets</small></span><em>${chapter.name_arabic}</em>`;
  button.addEventListener("click", () => play(chapter));
  return button;
}
function render() {
  const keyword = $("searchInput").value.toLowerCase();
  let list = chapters.filter((c) => c.name_simple.toLowerCase().includes(keyword));
  if (sorted) list = [...list].sort((a, b) => b.verses_count - a.verses_count);
  $("tracksContainer").replaceChildren(...list.map(row));
  $("trackCount").textContent = `(${list.length})`;
}
function chooseReciter(id) {
  $("reciterSelect").value = id;
  document.querySelectorAll("#reciters button").forEach((b) => b.classList.toggle("on", b.dataset.id === String(id)));
  if (current) play(current);
}
function step(direction) {
  if (!chapters.length) return;
  const next = chapters[(current?.id ?? (direction > 0 ? 0 : 1)) - 1 + direction];
  if (next) play(next);
}

$("searchInput").addEventListener("input", () => { render(); $("sourates").scrollIntoView(); });
$("reciterSelect").addEventListener("change", (e) => chooseReciter(e.target.value));
$("prevBtn").addEventListener("click", () => step(-1));
$("nextBtn").addEventListener("click", () => step(1));
audio.addEventListener("ended", () => step(1));
$("sortBtn").addEventListener("click", () => {
  sorted = !sorted;
  $("sortBtn").textContent = sorted ? "Ordre d'origine" : "Trier par versets";
  render();
});
$("randomBtn").addEventListener("click", () => {
  if (!chapters.length) return;
  const chapter = chapters[Math.floor(Math.random() * chapters.length)];
  play(chapter);
  $("highlight").replaceChildren(row(chapter));
  $("highlight").scrollIntoView({ block: "center" });
});

async function init() {
  try {
    [chapters, reciters] = await Promise.all([loadChapters(), loadReciters()]);
    const label = (r) => (r.style ? `${r.reciter_name} (${r.style})` : r.reciter_name);
    $("reciterSelect").replaceChildren(...reciters.map((r) => new Option(label(r), r.id)));
    $("reciters").replaceChildren(...reciters.map((r) => {
      const b = document.createElement("button");
      b.dataset.id = r.id;
      b.innerHTML = `<b>${r.reciter_name[0]}</b>${label(r)}`;
      b.addEventListener("click", () => chooseReciter(r.id));
      return b;
    }));
    $("quick").replaceChildren(...[18, 36, 2, 67, 1, 55, 56, 112].map((id) => {
      const b = document.createElement("button");
      b.textContent = chapters[id - 1].name_simple;
      b.addEventListener("click", () => play(chapters[id - 1]));
      return b;
    }));
    chooseReciter(reciters[0].id);
    render();
    $("statusMessage").textContent = "";
  } catch (error) {
    console.error(error);
    $("statusMessage").textContent = "Chargement impossible. Vérifiez la connexion puis rechargez la page.";
  }
}
init();
