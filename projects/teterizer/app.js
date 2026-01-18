// Simple Amazon-like frontend (no real backend). All state is in memory + localStorage.

const PRODUCTS = [
  {
    id: 1,
    name: "Wireless Headphones",
    price: 59.99,
    image:
      "https://images.pexels.com/photos/3394664/pexels-photo-3394664.jpeg?auto=compress&cs=tinysrgb&w=600",
    rating: 4.5,
    reviewsCount: 1234,
    description:
      "Comfortable over-ear wireless headphones with 20 hours battery life and deep bass.",
    category: "Electronics",
  },
  {
    id: 2,
    name: "Mechanical Keyboard",
    price: 89.99,
    image:
      "https://images.pexels.com/photos/2115257/pexels-photo-2115257.jpeg?auto=compress&cs=tinysrgb&w=600",
    rating: 4.7,
    reviewsCount: 842,
    description:
      "RGB mechanical keyboard with blue switches and full N-key rollover.",
    category: "Electronics",
  },
  {
    id: 3,
    name: "Smartwatch",
    price: 129.99,
    image:
      "https://images.pexels.com/photos/190819/pexels-photo-190819.jpeg?auto=compress&cs=tinysrgb&w=600",
    rating: 4.3,
    reviewsCount: 651,
    description:
      "Track your fitness, notifications, and heart rate with this sleek smartwatch.",
    category: "Wearables",
  },
  {
    id: 4,
    name: "Gaming Mouse",
    price: 39.99,
    image:
      "https://images.pexels.com/photos/845255/pexels-photo-845255.jpeg?auto=compress&cs=tinysrgb&w=600",
    rating: 4.6,
    reviewsCount: 523,
    description:
      "High precision gaming mouse with customizable DPI and RGB lighting.",
    category: "Electronics",
  },
];

// State
let cart = [];
let currentUser = null;
let currentProduct = null;

// DOM elements
const views = {
  home: document.getElementById("view-home"),
  product: document.getElementById("view-product"),
  cart: document.getElementById("view-cart"),
  checkout: document.getElementById("view-checkout"),
};

const productListEl = document.getElementById("product-list");
const productDetailEl = document.getElementById("product-detail");
const cartItemsEl = document.getElementById("cart-items");
const cartTotalEl = document.getElementById("cart-total");
const checkoutSummaryEl = document.getElementById("checkout-summary");
const checkoutTotalEl = document.getElementById("checkout-total");
const cartCountEl = document.getElementById("cart-count");
const userGreetingEl = document.getElementById("user-greeting");
const authButtonEl = document.getElementById("auth-button");
const backToHomeButton = document.getElementById("back-to-home");
const goToCheckoutButton = document.getElementById("go-to-checkout");
const checkoutForm = document.getElementById("checkout-form");
const orderSuccessEl = document.getElementById("order-success");

// Bootstrap modal instance
let authModal;

function loadState() {
  try {
    const savedCart = JSON.parse(localStorage.getItem("teterizer_cart"));
    if (Array.isArray(savedCart)) cart = savedCart;
  } catch {}

  try {
    const savedUser = JSON.parse(localStorage.getItem("teterizer_user"));
    if (savedUser && savedUser.email) currentUser = savedUser;
  } catch {}
}

function saveState() {
  localStorage.setItem("teterizer_cart", JSON.stringify(cart));
  localStorage.setItem("teterizer_user", JSON.stringify(currentUser));
}

function formatPrice(amount) {
  return amount.toFixed(2);
}

function switchView(name) {
  Object.entries(views).forEach(([key, el]) => {
    if (!el) return;
    el.classList.toggle("d-none", key !== name);
  });
}

function renderProducts() {
  productListEl.innerHTML = "";
  PRODUCTS.forEach((product) => {
    const col = document.createElement("div");
    col.className = "col-12 col-sm-6 col-md-4 col-lg-3 mb-4";

    col.innerHTML = `
      <div class="card h-100 product-card">
        <img src="${product.image}" class="card-img-top product-image" alt="${product.name}" />
        <div class="card-body d-flex flex-column">
          <h5 class="card-title">${product.name}</h5>
          <p class="card-text mb-1"><strong>$${formatPrice(product.price)}</strong></p>
          <p class="card-text small text-muted mb-2">
            ⭐ ${product.rating} (${product.reviewsCount.toLocaleString()} ratings)
          </p>
          <div class="mt-auto d-grid gap-2">
            <button class="btn btn-sm btn-outline-primary" data-action="view" data-id="${product.id}">View details</button>
            <button class="btn btn-sm btn-warning" data-action="add" data-id="${product.id}">Add to Cart</button>
          </div>
        </div>
      </div>
    `;

    productListEl.appendChild(col);
  });
}

function renderProductDetail(product) {
  productDetailEl.innerHTML = `
    <div class="col-md-6 mb-3">
      <img src="${product.image}" class="img-fluid rounded product-image-lg" alt="${product.name}" />
    </div>
    <div class="col-md-6">
      <h2>${product.name}</h2>
      <p class="h4 text-danger">$${formatPrice(product.price)}</p>
      <p class="small text-muted mb-1">Category: ${product.category}</p>
      <p class="small text-muted mb-3">⭐ ${product.rating} (${product.reviewsCount.toLocaleString()} ratings)</p>
      <p>${product.description}</p>
      <button class="btn btn-warning me-2" id="detail-add-to-cart">Add to Cart</button>
      <button class="btn btn-outline-secondary" id="detail-back">Back to results</button>
    </div>
  `;

  const addBtn = document.getElementById("detail-add-to-cart");
  const backBtn = document.getElementById("detail-back");

  addBtn.addEventListener("click", () => {
    addToCart(product.id);
  });

  backBtn.addEventListener("click", () => {
    switchView("home");
  });
}

function renderCart() {
  cartItemsEl.innerHTML = "";

  if (cart.length === 0) {
    cartItemsEl.innerHTML = '<p>Your cart is empty.</p>';
    cartTotalEl.textContent = "0.00";
    cartCountEl.textContent = "0";
    return;
  }

  let total = 0;
  let count = 0;

  cart.forEach((item) => {
    const product = PRODUCTS.find((p) => p.id === item.productId);
    if (!product) return;

    const itemTotal = product.price * item.quantity;
    total += itemTotal;
    count += item.quantity;

    const row = document.createElement("div");
    row.className = "card mb-2";
    row.innerHTML = `
      <div class="card-body d-flex align-items-center justify-content-between gap-3">
        <div class="d-flex align-items-center gap-3">
          <img src="${product.image}" alt="${product.name}" class="cart-thumb rounded" />
          <div>
            <h6 class="mb-1">${product.name}</h6>
            <p class="mb-0 small">$${formatPrice(product.price)} each</p>
          </div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <button class="btn btn-sm btn-outline-secondary" data-action="decrease" data-id="${product.id}">-</button>
          <span>${item.quantity}</span>
          <button class="btn btn-sm btn-outline-secondary" data-action="increase" data-id="${product.id}">+</button>
          <strong class="ms-3">$${formatPrice(itemTotal)}</strong>
          <button class="btn btn-sm btn-outline-danger" data-action="remove" data-id="${product.id}">Remove</button>
        </div>
      </div>
    `;

    cartItemsEl.appendChild(row);
  });

  cartTotalEl.textContent = formatPrice(total);
  cartCountEl.textContent = String(count);
}

function renderCheckoutSummary() {
  checkoutSummaryEl.innerHTML = "";

  if (cart.length === 0) {
    checkoutSummaryEl.innerHTML = '<p>Your cart is empty.</p>';
    checkoutTotalEl.textContent = "0.00";
    return;
  }

  let total = 0;

  cart.forEach((item) => {
    const product = PRODUCTS.find((p) => p.id === item.productId);
    if (!product) return;

    const itemTotal = product.price * item.quantity;
    total += itemTotal;

    const row = document.createElement("div");
    row.className = "d-flex justify-content-between mb-1";
    row.innerHTML = `
      <span>${product.name} x ${item.quantity}</span>
      <span>$${formatPrice(itemTotal)}</span>
    `;

    checkoutSummaryEl.appendChild(row);
  });

  checkoutTotalEl.textContent = formatPrice(total);
}

function addToCart(productId) {
  const existing = cart.find((item) => item.productId === productId);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ productId, quantity: 1 });
  }
  saveState();
  renderCart();
}

function changeCartQuantity(productId, delta) {
  const item = cart.find((i) => i.productId === productId);
  if (!item) return;

  item.quantity += delta;
  if (item.quantity <= 0) {
    cart = cart.filter((i) => i.productId !== productId);
  }

  saveState();
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter((i) => i.productId !== productId);
  saveState();
  renderCart();
}

function updateUserUI() {
  if (currentUser) {
    userGreetingEl.textContent = `Hello, ${currentUser.email}`;
    authButtonEl.textContent = "Sign Out";
  } else {
    userGreetingEl.textContent = "Hello, sign in";
    authButtonEl.textContent = "Sign In";
  }
}

function handleNavClick(e) {
  const link = e.target.closest("a[data-view]");
  if (!link) return;
  e.preventDefault();
  const view = link.getAttribute("data-view");

  if (view === "cart") {
    renderCart();
  }
  if (view === "checkout") {
    renderCheckoutSummary();
  }

  switchView(view);
}

function setupNav() {
  document.addEventListener("click", handleNavClick);

  if (backToHomeButton) {
    backToHomeButton.addEventListener("click", () => {
      switchView("home");
    });
  }

  if (goToCheckoutButton) {
    goToCheckoutButton.addEventListener("click", () => {
      renderCheckoutSummary();
      switchView("checkout");
    });
  }
}

function setupProductListEvents() {
  productListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.getAttribute("data-action");
    const id = Number(btn.getAttribute("data-id"));
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) return;

    if (action === "view") {
      currentProduct = product;
      renderProductDetail(product);
      switchView("product");
    }

    if (action === "add") {
      addToCart(id);
    }
  });
}

function setupCartEvents() {
  cartItemsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.getAttribute("data-action");
    const id = Number(btn.getAttribute("data-id"));

    if (action === "increase") changeCartQuantity(id, 1);
    if (action === "decrease") changeCartQuantity(id, -1);
    if (action === "remove") removeFromCart(id);
  });
}

function setupAuth() {
  const modalEl = document.getElementById("auth-modal");
  if (modalEl) {
    authModal = new bootstrap.Modal(modalEl);
  }

  authButtonEl.addEventListener("click", () => {
    if (currentUser) {
      // Sign out
      currentUser = null;
      saveState();
      updateUserUI();
      return;
    }

    // Open sign-in modal
    document.getElementById("auth-email").value = "";
    document.getElementById("auth-password").value = "";
    authModal?.show();
  });

  const authSubmitBtn = document.getElementById("auth-submit");
  authSubmitBtn.addEventListener("click", () => {
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value.trim();

    if (!email || !password) {
      alert("Please enter email and password (mock).");
      return;
    }

    // Mock sign-in: just store email client-side
    currentUser = { email };
    saveState();
    updateUserUI();
    authModal?.hide();
  });
}

function setupCheckout() {
  checkoutForm.addEventListener("submit", (e) => {
    e.preventDefault();

    if (cart.length === 0) {
      alert("Your cart is empty.");
      return;
    }

    // Simple mock: just show success, clear cart
    cart = [];
    saveState();
    renderCart();
    renderCheckoutSummary();

    orderSuccessEl.classList.remove("d-none");
    setTimeout(() => {
      orderSuccessEl.classList.add("d-none");
    }, 3000);
  });
}

function init() {
  loadState();
  renderProducts();
  renderCart();
  updateUserUI();

  setupNav();
  setupProductListEvents();
  setupCartEvents();
  setupAuth();
  setupCheckout();

  switchView("home");
}

window.addEventListener("DOMContentLoaded", init);
