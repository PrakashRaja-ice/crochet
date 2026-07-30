/* Crochet Nurse by Akku — vanilla JS store + admin studio (localStorage backed) */
(function () {
  "use strict";

  var ADMIN_USER = "Crochet @1";
  var ADMIN_PASS = "A3pple@123#";
  var STORE_KEY = "cn_products_v1";
  var AUTH_KEY = "cn_admin_session";
  var PLACEHOLDER = "img/product-placeholder.jpg";

  /* Seed catalogue lives in products.json (fetched at boot).
     FALLBACK is used only if the JSON file cannot be read
     (e.g. the page is opened straight from disk with file://). */
  var SEED_URL = "products.json";
  var FALLBACK = [
    { id: "p1", name: "Marigold Granny Square Throw", description: "A generous throw of hand-joined granny squares in marigold, rust and cream cotton.", price: 5499, category: "Home", image: "img/p1-granny-throw.jpg", featured: true },
    { id: "p2", name: "Sandstone Bucket Hat", description: "Tightly worked cotton bucket hat with a soft brim that holds its shape all summer.", price: 1299, category: "Accessories", image: "img/p2-bucket-hat.jpg", featured: true },
    { id: "p3", name: "Cloudwool Baby Blanket", description: "Feather-light merino blend blanket in a shell stitch, gentle on newborn skin.", price: 3899, category: "Baby", image: "img/p3-baby-blanket.jpg", featured: true }
  ];

  /* ---------- helpers ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function money(v) {
    return "Rs. " + Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid() { return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function toast(msg, kind) {
    var box = $("#toasts");
    var el = document.createElement("div");
    el.className = "toast" + (kind ? " " + kind : "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 2800);
  }

  /* ---------- state ---------- */
  var products = [];
  var isAdmin = false;
  var filter = "All";
  var search = "";
  var editingId = null;
  var pendingImage = null;

  /* Fetch the seed catalogue from products.json. Returns a promise that
     always resolves with an array (falls back to FALLBACK on any error). */
  function fetchSeed() {
    if (typeof fetch !== "function") return Promise.resolve(FALLBACK.slice());
    return fetch(SEED_URL, { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        var list = Array.isArray(data) ? data : (data && data.products);
        if (!Array.isArray(list) || !list.length) throw new Error("empty seed");
        return list;
      })
      .catch(function () { return FALLBACK.slice(); });
  }

  /* Load saved products from localStorage; if nothing is saved yet,
     seed the catalogue from products.json. */
  function load() {
    isAdmin = localStorage.getItem(AUTH_KEY) === "1";
    var saved = null;
    try {
      var raw = localStorage.getItem(STORE_KEY);
      saved = raw ? JSON.parse(raw) : null;
    } catch (e) { saved = null; }

    if (Array.isArray(saved) && saved.length) {
      products = saved;
      return Promise.resolve(products);
    }
    return fetchSeed().then(function (list) {
      products = list;
      save();
      return products;
    });
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(products)); }
    catch (e) { toast("Storage is full — try a smaller photo.", "err"); }
  }

  /* ---------- rendering ---------- */
  function imgOf(p) { return p.image || PLACEHOLDER; }

  function cardHTML(p, admin) {
    return '<article class="card" data-id="' + p.id + '">' +
      '<div class="thumb" data-view="' + p.id + '">' +
        (p.featured ? '<span class="badge">Featured</span>' : "") +
        '<img src="' + esc(imgOf(p)) + '" alt="' + esc(p.name) + '" loading="lazy">' +
      "</div>" +
      '<div class="body">' +
        '<span class="eyebrow">' + esc(p.category) + "</span>" +
        '<div class="row"><h3>' + esc(p.name) + "</h3><span class=\"price\">" + money(p.price) + "</span></div>" +
        '<p class="desc">' + esc(p.description) + "</p>" +
        '<div class="actions">' +
          (admin
            ? '<button class="btn sm ghost" data-edit="' + p.id + '">Edit</button>' +
              '<button class="btn sm danger" data-del="' + p.id + '">Delete</button>'
            : '<button class="btn sm ghost" data-view="' + p.id + '">View details</button>' +
              '<a class="btn sm" href="#contact" data-enquire="' + p.id + '">Enquire</a>') +
        "</div>" +
      "</div></article>";
  }

  function visibleProducts() {
    var q = search.trim().toLowerCase();
    return products.filter(function (p) {
      var okCat = filter === "All" || p.category === filter;
      var okQ = !q || (p.name + " " + p.description + " " + p.category).toLowerCase().indexOf(q) > -1;
      return okCat && okQ;
    });
  }

  function renderFeatured() {
    var list = products.filter(function (p) { return p.featured; }).slice(0, 3);
    if (!list.length) list = products.slice(0, 3);
    $("#featured-grid").innerHTML = list.map(function (p) { return cardHTML(p, false); }).join("");
  }

  function renderFilters() {
    var cats = ["All"].concat(products.map(function (p) { return p.category; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }).sort());
    if (cats.indexOf(filter) === -1) filter = "All";
    $("#chips").innerHTML = cats.map(function (c) {
      return '<button class="chip' + (c === filter ? " active" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>";
    }).join("");
  }

  function renderShop() {
    var list = visibleProducts();
    $("#shop-count").textContent = list.length + (list.length === 1 ? " piece" : " pieces");
    $("#shop-grid").innerHTML = list.length
      ? list.map(function (p) { return cardHTML(p, false); }).join("")
      : '<div class="empty" style="grid-column:1/-1">No pieces match that search yet.</div>';
  }

  function renderAdmin() {
    $("#admin-locked").hidden = isAdmin;
    $("#admin-panel").hidden = !isAdmin;
    if (!isAdmin) { $("#admin-grid").innerHTML = ""; return; }
    var total = products.reduce(function (s, p) { return s + Number(p.price || 0); }, 0);
    $("#stat-count").textContent = products.length;
    $("#stat-featured").textContent = products.filter(function (p) { return p.featured; }).length;
    $("#stat-value").textContent = money(total);
    $("#admin-grid").innerHTML = products.length
      ? products.map(function (p) { return cardHTML(p, true); }).join("")
      : '<div class="empty" style="grid-column:1/-1">No products yet. Use “Add product” to publish your first piece.</div>';
  }

  function renderAuthUI() {
    $("#login-btn").hidden = isAdmin;
    $("#logout-btn").hidden = !isAdmin;
    $("#admin-link").hidden = false;
  }

  function renderAll() {
    renderFeatured();
    renderFilters();
    renderShop();
    renderAdmin();
    renderAuthUI();
  }

  /* ---------- navigation ---------- */
  var PAGES = ["home", "shop", "craft", "contact", "admin"];
  function show(page) {
    if (PAGES.indexOf(page) === -1) page = "home";
    if (page === "admin") renderAdmin();
    PAGES.forEach(function (id) { $("#page-" + id).hidden = id !== page; });
    $$("nav.main a").forEach(function (a) { a.classList.toggle("active", a.getAttribute("data-page") === page); });
    $("nav.main").classList.remove("open");
    if (location.hash.slice(1) !== page) history.replaceState(null, "", "#" + page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- modals ---------- */
  function openModal(id) { $("#" + id).classList.add("open"); document.body.style.overflow = "hidden"; }
  function closeModal(id) { $("#" + id).classList.remove("open"); document.body.style.overflow = ""; }
  function closeAll() { $$(".modal").forEach(function (m) { m.classList.remove("open"); }); document.body.style.overflow = ""; }

  function openDetails(id) {
    var p = products.find(function (x) { return x.id === id; });
    if (!p) return;
    $("#d-img").src = imgOf(p);
    $("#d-img").alt = p.name;
    $("#d-cat").textContent = p.category;
    $("#d-name").textContent = p.name;
    $("#d-price").textContent = money(p.price);
    $("#d-desc").textContent = p.description || "Handmade to order in the studio.";
    openModal("details-modal");
  }

  /* ---------- ADMIN: product editor (name, PRICE in Rs., details, PHOTO) ----------
     Opens the editor modal. Passing an id = EDIT that product,
     passing null = ADD a brand new product. All handled here in JS. */
  function openEditor(id) {
    editingId = id || null;
    pendingImage = null;
    var p = id ? products.find(function (x) { return x.id === id; }) : null;
    $("#editor-title").textContent = p ? "Edit product" : "Add product";
    $("#f-name").value = p ? p.name : "";
    $("#f-price").value = p ? p.price : "";        // price is editable, stored as a number in rupees
    $("#f-category").value = p ? p.category : "General";
    $("#f-desc").value = p ? p.description : "";   // product detail text is editable
    $("#f-featured").checked = p ? !!p.featured : false;
    $("#f-image").value = "";
    $("#f-preview").src = p && p.image ? p.image : PLACEHOLDER;
    openModal("editor-modal");
  }


  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-page],[data-view],[data-edit],[data-del],[data-cat],[data-close],[data-enquire]");
    if (!t) return;

    if (t.hasAttribute("data-page")) { e.preventDefault(); show(t.getAttribute("data-page")); return; }
    if (t.hasAttribute("data-enquire")) {
      var ep = products.find(function (x) { return x.id === t.getAttribute("data-enquire"); });
      e.preventDefault(); show("contact");
      if (ep) { $("#c-message").value = "I would like to enquire about: " + ep.name + " (" + money(ep.price) + ")."; }
      return;
    }
    if (t.hasAttribute("data-view")) { openDetails(t.getAttribute("data-view")); return; }
    if (t.hasAttribute("data-cat")) { filter = t.getAttribute("data-cat"); renderFilters(); renderShop(); return; }
    if (t.hasAttribute("data-close")) { closeAll(); return; }

    if (!isAdmin) return;
    if (t.hasAttribute("data-edit")) { openEditor(t.getAttribute("data-edit")); return; }
    if (t.hasAttribute("data-del")) {
      var id = t.getAttribute("data-del");
      var p = products.find(function (x) { return x.id === id; });
      if (!p || !window.confirm('Delete "' + p.name + '"? Its photo and price are removed too.')) return;
      products = products.filter(function (x) { return x.id !== id; });
      save(); renderAll(); toast("Product deleted.", "ok");
    }
  });

  $$(".modal .backdrop").forEach(function (b) { b.addEventListener("click", closeAll); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });

  $("#burger").addEventListener("click", function () { $("nav.main").classList.toggle("open"); });

  $("#shop-search").addEventListener("input", function (e) { search = e.target.value; renderShop(); });

  $("#login-btn").addEventListener("click", function () { openModal("login-modal"); setTimeout(function () { $("#l-user").focus(); }, 50); });
  $("#logout-btn").addEventListener("click", function () {
    isAdmin = false; localStorage.removeItem(AUTH_KEY);
    renderAll(); show("home"); toast("Signed out — customer view.", "ok");
  });
  $("#locked-login").addEventListener("click", function () { openModal("login-modal"); });

  $("#login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var u = $("#l-user").value.trim();
    var pw = $("#l-pass").value;
    if (u !== ADMIN_USER || pw !== ADMIN_PASS) { toast("Incorrect username or password.", "err"); return; }
    isAdmin = true; localStorage.setItem(AUTH_KEY, "1");
    $("#login-form").reset();
    closeAll(); renderAll(); show("admin");
    toast("Welcome back to the studio.", "ok");
  });

  $("#add-btn").addEventListener("click", function () { openEditor(null); });

  /* ADMIN: publish changes to the hosted site.
     Product edits live in this browser's localStorage, so a hosted page only
     shows them to you. Download the updated products.json and commit it to the
     repo — then every visitor sees the new prices, photos and details. */
  $("#export-btn").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ products: products }, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "products.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("products.json downloaded — replace the file in your repo to publish.", "ok");
  });

  $("#import-btn").addEventListener("click", function () { $("#import-file").click(); });
  $("#import-file").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var list = Array.isArray(data) ? data : (data && data.products);
        if (!Array.isArray(list) || !list.length) throw new Error("bad file");
        products = list;
        save(); renderAll();
        toast("Catalogue imported.", "ok");
      } catch (err) { toast("That file is not a valid products.json.", "err"); }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  /* ADMIN: image upload — the chosen file is read in the browser with FileReader,
     turned into a data URL and saved with the product (no server needed). */
  $("#f-image").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) { toast("Please choose a photo under 2.5 MB.", "err"); e.target.value = ""; return; }
    var reader = new FileReader();
    reader.onload = function () { pendingImage = String(reader.result); $("#f-preview").src = pendingImage; };
    reader.readAsDataURL(file);
  });


  /* ADMIN: save — adds a new product or writes the edited price / photo /
     details back onto the existing one, then persists to localStorage. */
  $("#editor-form").addEventListener("submit", function (e) {
    e.preventDefault(); /* stop the form reloading the page — otherwise edits are lost */


    var name = $("#f-name").value.trim();
    var price = Number($("#f-price").value);
    if (!name) { toast("A product name is required.", "err"); return; }
    if (!isFinite(price) || price < 0) { toast("Enter a valid price in rupees.", "err"); return; }

    var data = {
      name: name,
      price: price,
      category: $("#f-category").value.trim() || "General",
      description: $("#f-desc").value.trim(),
      featured: $("#f-featured").checked
    };

    if (editingId) {
      products = products.map(function (p) {
        if (p.id !== editingId) return p;
        return Object.assign({}, p, data, { image: pendingImage || p.image });
      });
      toast("Product updated.", "ok");
    } else {
      products.unshift(Object.assign({ id: uid(), image: pendingImage || "" }, data));
      toast("Product added.", "ok");
    }
    save(); closeAll(); renderAll();
  });

  $("#contact-form").addEventListener("submit", function (e) {
    e.preventDefault();
    toast("Thank you — Akku will reply within two working days.", "ok");
    e.target.reset();
  });

  window.addEventListener("hashchange", function () { show(location.hash.slice(1)); });

  /* ---------- boot ---------- */
  $("#year").textContent = new Date().getFullYear();
  show(location.hash.slice(1) || "home");
  load().then(function () {
    renderAll();
    show(location.hash.slice(1) || "home");
  });
})();
