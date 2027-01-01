const $ = (selector) => document.querySelector(selector);
const all = (selector) => document.querySelectorAll(selector);

// ---------- 1. THE FILM ----------
// The film is a list of pictures. Scrolling chooses which picture we see.
// Phones get their own small pictures, so the film stays smooth.
const FRAMES = 49;
const canvas = $("#canvas");
const pen = canvas.getContext("2d", { alpha: false });
const film = $(".film");
const stage = $(".stage");
const scenes = all(".scene");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = innerWidth / innerHeight < 0.62;
const folder = phone ? "frames-phone" : "frames";

const pictures = []; // only pictures that are ready to draw
let length = 1;      // how many pixels of scrolling the film takes
let shown = 0;       // where the film is now, from 0 to 1
let drawn = null;    // the last picture we drew
let moving = false;

// Load every 8th picture first, then fill the gaps.
// The whole film works early, and then it gets smoother.
const waiting = [];
for (const step of [8, 4, 2, 1]) {
  for (let i = 0; i < FRAMES; i += step) if (!waiting.includes(i)) waiting.push(i);
}
if (calm) waiting.length = 1;
for (let i = 0; i < 4; i++) loadNext(); // 4 downloads at the same time

function loadNext() {
  if (waiting.length === 0) return;
  const i = waiting.shift();
  const picture = new Image();
  picture.onload = () => {
    pictures[i] = phone ? keepReady(picture) : picture;
    play();
    loadNext();
  };
  picture.onerror = loadNext; // skip a picture that didn't arrive
  picture.src = `${folder}/${String(i).padStart(2, "0")}.webp`;
}

// On phones, copy each picture to a small hidden canvas.
// It stays open in memory, so drawing it is instant. Works on old iPhones too
function keepReady(picture) {
  const copy = document.createElement("canvas");
  copy.width = picture.naturalWidth;
  copy.height = picture.naturalHeight;
  copy.getContext("2d").drawImage(picture, 0, 0);
  return copy;
}

// Measure only when the screen size changes, not on every scroll
function measure() {
  length = Math.max(1, film.offsetHeight - stage.offsetHeight);
  const ratio = stage.clientWidth / stage.clientHeight;
  canvas.height = phone ? 675 : stage.clientHeight;
  canvas.width = Math.round(canvas.height * ratio);
  drawn = null;
  play();
}

function play() {
  if (moving) return;
  moving = true;
  requestAnimationFrame(next);
}

function next() {
  const target = Math.min(1, Math.max(0, scrollY / length));
  shown += (target - shown) * (phone ? 0.4 : 0.25); // follow the finger softly
  if (calm || Math.abs(target - shown) < 0.001) shown = target;

  const picture = closest(Math.round(shown * (FRAMES - 1)));
  if (picture && picture !== drawn) {
    draw(picture);
    drawn = picture;
  }

  const scene = shown < 0.25 ? 0 : shown < 0.65 ? 1 : 2;
  scenes.forEach((element, n) => element.classList.toggle("on", n === scene));

  moving = shown !== target;
  if (moving) requestAnimationFrame(next);
}

// The picture we want, or the nearest one that is ready
function closest(i) {
  for (let far = 0; far < FRAMES; far++) {
    if (pictures[i - far]) return pictures[i - far];
    if (pictures[i + far]) return pictures[i + far];
  }
}

// Fill the screen without stretching
function draw(picture) {
  const scale = Math.max(canvas.width / picture.width, canvas.height / picture.height);
  const width = picture.width * scale;
  const height = picture.height * scale;
  const side = phone ? 0.5 : 0.66; // which part stays visible
  pen.drawImage(picture, (canvas.width - width) * side, (canvas.height - height) / 2, width, height);
}

addEventListener("scroll", play, { passive: true });
addEventListener("resize", measure);
measure();

// ---------- 2. TWO LANGUAGES ----------
let arabic = false;
for (const element of all("[data-ar]")) element.dataset.en = element.textContent;

$("#language").addEventListener("click", () => {
  arabic = !arabic;
  document.documentElement.lang = arabic ? "ar" : "en";
  document.documentElement.dir = arabic ? "rtl" : "ltr";
  for (const element of all("[data-ar]")) element.textContent = arabic ? element.dataset.ar : element.dataset.en;
  $("#language").textContent = arabic ? "English" : "عربي";
  $("#language").lang = arabic ? "en" : "ar";
  showOrder();
  showNow();
});

// ---------- 3. THE ORDER ----------
const order = new Map(); // drink -> how many
const money = (amount) => (arabic ? `${amount} جنيه` : `${amount} EGP`);

for (const item of all(".item")) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "add";
  button.addEventListener("click", () => {
    order.set(item, (order.get(item) || 0) + 1);
    showOrder();
  });
  item.append(button);

  // Show this drink in the big picture
  const show = () => ($("#preview-image").src = item.querySelector("img").src);
  item.addEventListener("pointerenter", show);
  item.addEventListener("focusin", show);
}

$("#clear").addEventListener("click", () => {
  order.clear();
  showOrder();
});

function showOrder() {
  let drinks = 0;
  let total = 0;
  let message = arabic ? "أهلا وِش، عايز أطلب:\n" : "Hello Wesh, I want to order:\n";

  for (const item of all(".item")) {
    const count = order.get(item) || 0;
    const price = Number(item.dataset.price);
    const name = item.querySelector("h4").textContent;
    const button = item.querySelector(".add");

    button.textContent = count ? `${count} × ${price}` : money(price);
    button.classList.toggle("chosen", count > 0);
    button.setAttribute("aria-label", arabic ? `أضف ${name}، ${money(price)}` : `Add ${name}, ${money(price)}`);

    if (count) {
      drinks += count;
      total += count * price;
      message += `${count} × ${name}\n`;
    }
  }

  $("#order").hidden = drinks === 0;
  $("#order-text").textContent = arabic
    ? `المشروبات: ${drinks}، الإجمالي: ${money(total)}`
    : `${drinks} ${drinks === 1 ? "drink" : "drinks"}, ${money(total)}`;
  message += arabic ? `الإجمالي: ${money(total)}` : `Total: ${money(total)}`;
  $("#send").href = whatsapp(message);
}

// For a real café, write its number after wa.me/
function whatsapp(message) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

// ---------- 4. THE RESERVATION ----------
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }); // like 2027-01-31
$("#date").min = today;
$("#date").value = today;

$("#form").addEventListener("submit", (event) => {
  event.preventDefault(); // stay on this page
  const [date, time, guests, room] = ["#date", "#time", "#guests", "#room"].map((id) => $(id).value);
  const message = arabic
    ? `أهلا وِش، عايز أحجز طاولة.\nاليوم: ${date}\nالساعة: ${time}\nالأفراد: ${guests}\nالمكان: ${room}`
    : `Hello Wesh, I want to reserve a table.\nDate: ${date}\nTime: ${time}\nGuests: ${guests}\nRoom: ${room}`;
  window.open(whatsapp(message), "_blank");
});

// ---------- 5. OPEN NOW? (Cairo time) ----------
function showNow() {
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Cairo" })) % 24;
  const text =
    hour < 9 ? ["Closed now. We open at 9 AM.", "مقفول دلوقتي. بنفتح 9 الصبح."]
    : hour < 17 ? ["Open now: quiet hours.", "فاتحين دلوقتي: ساعات الهدوء."]
    : ["Open now, until midnight.", "فاتحين دلوقتي لحد 12 بالليل."];
  $("#now").textContent = text[arabic ? 1 : 0];
}

showOrder();
showNow();
