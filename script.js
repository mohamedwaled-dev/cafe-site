const $ = (selector) => document.querySelector(selector);
const all = (selector) => document.querySelectorAll(selector);

// ---------- 1. THE FILM ----------
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = matchMedia("(max-width: 899px)").matches;

if (phone) startPhoneFilm();
else startLaptopFilm();

// Phones: one video. Each text has its own place in the film.
// When you scroll to a text, the video plays until that place and stops.
function startPhoneFilm() {
  const video = $("#phone-film");
  const scenes = [...all(".scene")];
  const SPEED = 30;            // pictures in one second
  const stops = [0, 72, 144];  // the picture where each text stops
  const MIRROR = 308;          // after the film, the same film is saved backward

  let goal = 0;      // the picture we want
  let backward = false;
  let watching = false;

  video.muted = true;
  video.preload = "auto";
  video.src = "film-phone.mp4?v=5";

  // Which picture do we see now, from 0 to 144?
  function picture() {
    const n = video.currentTime * SPEED;
    return n <= 144 ? n : Math.max(0, Math.min(144, MIRROR - n));
  }

  function go(stop) {
    goal = stop;
    const now = picture();
    if (Math.abs(goal - now) < 1.5) return;

    // To go the other way, jump to the same picture in the other half
    const needBackward = goal < now;
    if (needBackward !== backward) {
      backward = needBackward;
      video.currentTime = (backward ? MIRROR - now : now) / SPEED;
    }
    video.play().then(watch).catch(() => {
      // The phone doesn't allow playing yet: show the right picture at once
      video.currentTime = (backward ? MIRROR - goal : goal) / SPEED;
    });
  }

  // Stop the video when it arrives
  function watch() {
    if (watching) return;
    watching = true;
    requestAnimationFrame(check);
  }
  function check() {
    const arrived = backward ? picture() <= goal : picture() >= goal;
    if (arrived || video.paused) {
      video.pause();
      watching = false;
    } else requestAnimationFrame(check);
  }

  // Runs only when a text comes to the middle of the screen, not on every scroll
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      scenes.forEach((scene) => scene.classList.toggle("on", scene === entry.target));
      go(stops[scenes.indexOf(entry.target)]);
    }
  }, { rootMargin: "-50% 0px -50% 0px" });
  scenes.forEach((scene) => observer.observe(scene));
}

// Laptops: a list of pictures. Scrolling chooses which picture we see
function startLaptopFilm() {
  const FRAMES = 49;
  const canvas = $("#canvas");
  const pen = canvas.getContext("2d");
  const film = $(".film");
  const stage = $(".stage");
  const scenes = all(".scene");

  const pictures = []; // only pictures that are ready
  let length = 1;      // how many pixels of scrolling the film takes
  let shown = 0;       // where the film is now, from 0 to 1
  let drawn = null;    // the last picture we drew
  let moving = false;

  for (let i = 0; i < (calm ? 1 : FRAMES); i++) {
    const picture = new Image();
    picture.onload = () => {
      pictures[i] = picture;
      play();
    };
    picture.src = `frames/${String(i).padStart(2, "0")}.webp`;
  }

  // Measure only when the window changes, not on every scroll
  function measure() {
    length = Math.max(1, film.offsetHeight - stage.offsetHeight);
    canvas.width = stage.clientWidth;
    canvas.height = stage.clientHeight;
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
    shown += (target - shown) * 0.25; // follow the scroll softly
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
    pen.drawImage(picture, (canvas.width - width) * 0.66, (canvas.height - height) / 2, width, height);
  }

  addEventListener("scroll", play, { passive: true });
  addEventListener("resize", measure);
  measure();
}

// ---------- 2. TWO LANGUAGES ----------
let arabic = false;
for (const element of all("[data-ar]")) element.dataset.en = element.textContent;

$("#language").addEventListener("click", () => {
  arabic = !arabic;
  localStorage.setItem("language", arabic ? "ar" : "en"); // the About page reads this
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

  // The minus button removes one drink
  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "minus";
  minus.textContent = "−";
  minus.addEventListener("click", () => {
    order.set(item, order.get(item) - 1);
    showOrder();
    if (order.get(item) === 0) button.focus();
  });

  const amount = document.createElement("div");
  amount.className = "amount";
  amount.append(minus, button);
  item.append(amount);

  // Show this drink in the big picture
  const photo = item.querySelector("img").src;
  const show = () => {
    const preview = $("#preview-image");
    if (preview.src === photo) return;
    preview.src = photo;
    preview.animate([{ opacity: 0.2 }, { opacity: 1 }], 350);
  };
  // On laptops, load the photos early so they change without waiting
  if (!phone) addEventListener("load", () => (new Image().src = photo));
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

    const minus = item.querySelector(".minus");
    minus.hidden = count === 0;
    minus.setAttribute("aria-label", arabic ? `شيل واحد ${name}` : `Remove one ${name}`);

    if (count) {
      drinks += count;
      total += count * price;
      message += `${count} × ${name}\n`;
    }
  }
  const offer = drinks >= 3;
  const before = total; // the price before the discount
  if (offer) total = Math.round(before * 0.9);

  const label = arabic ? `المشروبات: ${drinks}` : `${drinks} ${drinks === 1 ? "drink" : "drinks"}`;
  const more = 3 - drinks; // how many drinks until the discount
  const hint = arabic
    ? `زوّد ${more === 1 ? "مشروب" : "مشروبين"} كمان وخد خصم 10%`
    : `Add ${more} more for 10% off`;

  $("#order").hidden = drinks === 0;
  $("#order-text").innerHTML = offer
    ? `${label} <span class="price"><del>${money(before)}</del> <strong>${money(total)}</strong></span> <small>${arabic ? "خصم 10%" : "10% off"}</small>`
    : `${label} <span class="price"><strong>${money(total)}</strong></span> <small>${hint}</small>`;

  if (offer) message += arabic ? `قبل الخصم: ${money(before)}\nخصم 10%\n` : `Before: ${money(before)}\n10% discount\n`;
  message += arabic ? `الإجمالي: ${money(total)}` : `Total: ${money(total)}`;
  $("#send").href = whatsapp(message);

  // Save the order in the browser
  const saved = {};
  for (const [item, count] of order) saved[item.querySelector("h4").dataset.en] = count;
  localStorage.setItem("order", JSON.stringify(saved));
}

// For a real café, write its number after wa.me/
function whatsapp(message) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

// ---------- 4. THE RESERVATION ----------
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }); // like 2027-01-31
$("#date").min = today;
$("#date").value = today;

// The About page sends the room in the address, like index.html?room=1
const room = new URLSearchParams(location.search).get("room");
if (["0", "1", "2"].includes(room)) $("#room").selectedIndex = Number(room);

$("#form").addEventListener("submit", (event) => {
  event.preventDefault(); // stay on this page
    const [name, date, time, guests, room] = ["#name", "#date", "#time", "#guests", "#room"].map((id) => $(id).value);
  
  // Stop a booking for a time that has already passed today
  const now = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
  if (date === today && time <= now) {
    $("#time").setCustomValidity(arabic ? "الوقت ده عدّى. اختار وقت تاني." : "This time has passed. Please choose a later one.");
    $("#time").reportValidity();
    return;
  }
  const message = arabic
    ? `أهلا وِش، عايز أحجز طاولة.\nالاسم: ${name}\nاليوم: ${date}\nالساعة: ${time}\nالأفراد: ${guests}\nالمكان: ${room}`
    : `Hello Wesh, I want to reserve a table.\nName: ${name}\nDate: ${date}\nTime: ${time}\nGuests: ${guests}\nRoom: ${room}`;
  window.open(whatsapp(message), "_blank");
});

// Remove the warning when the customer changes the date or the time
for (const id of ["#date", "#time"]) $(id).addEventListener("input", () => $("#time").setCustomValidity(""));

// ---------- 5. OPEN NOW? (Cairo time) ----------
function showNow() {
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Cairo" })) % 24;
  const text =
    hour < 9 ? ["Closed now. We open at 9 AM.", "مقفول دلوقتي. بنفتح 9 الصبح."]
    : hour < 17 ? ["Open now: quiet hours.", "فاتحين دلوقتي: ساعات الهدوء."]
    : ["Open now, until midnight.", "فاتحين دلوقتي لحد 12 بالليل."];
  $("#now").textContent = text[arabic ? 1 : 0];
}

// Bring back the order after a refresh
const old = JSON.parse(localStorage.getItem("order") || "{}");
for (const item of all(".item")) {
  const count = old[item.querySelector("h4").dataset.en];
  if (count) order.set(item, count);
}

showOrder();
showNow();

// Open in the language the visitor chose last time
if (localStorage.getItem("language") === "ar") $("#language").click();
