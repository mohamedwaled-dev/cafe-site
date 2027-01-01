const $ = (selector) => document.querySelector(selector);
const all = (selector) => document.querySelectorAll(selector);

// ---------- 1. THE FILM ----------
// The film is a list of pictures. Scrolling chooses which picture we see.
const FRAMES = 49;
const canvas = $("#canvas");
const pen = canvas.getContext("2d");
const film = $(".film");
const scenes = all(".scene");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const pictures = [];
for (let i = 0; i < (calm ? 1 : FRAMES); i++) {
  const picture = new Image();
  picture.onload = drawFilm;
  picture.src = `frames/${String(i).padStart(2, "0")}.webp`;
  pictures.push(picture);
}

function drawFilm() {
  // 0 = start of the film, 1 = end of the film
  const length = film.offsetHeight - innerHeight;
  const progress = length > 0 ? Math.min(1, Math.max(0, scrollY / length)) : 0;

  // If the right picture isn't ready yet, use the closest earlier one
  let i = Math.round(progress * (pictures.length - 1));
  while (i > 0 && !pictures[i].complete) i--;
  const picture = pictures[i];
  if (!picture.complete || !picture.naturalWidth) return;

  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;

  // Fill the screen without stretching. 0.66 keeps the cup visible on phones
  const scale = Math.max(canvas.width / picture.width, canvas.height / picture.height);
  const width = picture.width * scale;
  const height = picture.height * scale;
  pen.drawImage(picture, (canvas.width - width) * 0.66, (canvas.height - height) / 2, width, height);

  const scene = progress < 0.25 ? 0 : progress < 0.65 ? 1 : 2;
  scenes.forEach((element, n) => element.classList.toggle("on", n === scene));
}
addEventListener("scroll", () => requestAnimationFrame(drawFilm), { passive: true });
addEventListener("resize", drawFilm);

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
    ? `أهلا وِش، عايز أحجز ترابيزة.\nاليوم: ${date}\nالساعة: ${time}\nالأفراد: ${guests}\nالمكان: ${room}`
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
