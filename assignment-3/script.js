// Assignment 3: Interactive Storefront, Cart, Regex Validation & Live JSON Fetch
// Plain ES6+ JavaScript (no external frameworks)

const CART_STORAGE_KEY = 'stride_cart_v1';
const FREE_SHIPPING_THRESHOLD = 75;
const FLAT_SHIPPING_FEE = 8;

// Regular expressions for client-side validation (Lecture 14)
const VALIDATION_PATTERNS = {
  name: /^[A-Za-z][A-Za-z\s'-]{1,59}$/,
  email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  phone: /^(?=(?:\D*\d){10,15}\D*$)(?:\+?\d|\(\d)[\d\s()-]{8,19}\d$/,
  address: /^(?=(?:.*[A-Za-z]){4,})[A-Za-z0-9\s,.\-#/]{10,160}$/
};

// In-memory application state
let products = [];
let cart = loadCartFromStorage();
let activeFilter = 'all';
let searchQuery = '';
let toastTimer = null;

// --- Storage & Utility Helpers ---

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCartToStorage() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Fallback to pure in-memory cart if storage is unavailable
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amount) {
  return `$${Number(amount).toFixed(2)}`;
}

// --- Cart Core Operations (Lecture 12: map / filter / reduce) ---

function getCartItemCount() {
  return cart.reduce((total, item) => total + item.quantity, 0);
}

function getCartSubtotal() {
  return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function updateCartBadge() {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  const count = getCartItemCount();
  badge.textContent = String(count);
}

function showCartToast(message) {
  const toast = document.getElementById('cart-toast');
  const toastText = document.getElementById('cart-toast-text');
  if (!toast || !toastText) return;

  toastText.textContent = message;
  toast.classList.remove('opacity-0', 'translate-y-4', 'pointer-events-none');
  toast.classList.add('opacity-100', 'translate-y-0');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2600);
}

function addToCart({ id, name, price, colorName, colorHex, sizeGroup = 'women', size = '8', quantity = 1 }) {
  const cleanQty = Math.max(1, Math.min(20, Number(quantity) || 1));
  const key = `${id}::${colorName}::${sizeGroup}::${size}`;

  const existingItem = cart.find((item) => item.key === key);
  if (existingItem) {
    cart = cart.map((item) =>
      item.key === key ? { ...item, quantity: item.quantity + cleanQty } : item
    );
  } else {
    cart = [
      ...cart,
      {
        key,
        id,
        name,
        price: Number(price),
        colorName,
        colorHex,
        sizeGroup,
        size,
        quantity: cleanQty
      }
    ];
  }

  saveCartToStorage();
  updateCartBadge();
  showCartToast(`Added ${name} to cart`);
}

function updateCartItemQuantity(key, newQuantity) {
  const parsed = parseInt(newQuantity, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    removeFromCart(key);
    return;
  }

  const clamped = Math.min(20, parsed);
  cart = cart.map((item) =>
    item.key === key ? { ...item, quantity: clamped } : item
  );

  saveCartToStorage();
  updateCartBadge();
  renderCartPage();
}

function removeFromCart(key) {
  cart = cart.filter((item) => item.key !== key);
  saveCartToStorage();
  updateCartBadge();
  renderCartPage();
}

function clearCart() {
  cart = [];
  saveCartToStorage();
  updateCartBadge();
  renderCartPage();
}

// --- Fetch Products (Lecture 15: Async / Await + Fetch API) ---

async function fetchProducts() {
  const response = await fetch('products.json');
  if (!response.ok) {
    throw new Error(`Failed to load products.json (HTTP ${response.status})`);
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error('Invalid products.json format: expected an array');
  }
  return data;
}

// --- Index Page: Dynamic Product Grid & Filtering ---

function getFilteredProducts() {
  return products.filter((product) => {
    const matchesFilter =
      activeFilter === 'all' ||
      (activeFilter === 'new' && product.tags.includes('new')) ||
      product.category === activeFilter;

    if (!matchesFilter) return false;

    if (!searchQuery.trim()) return true;
    const term = searchQuery.trim().toLowerCase();
    return (
      product.name.toLowerCase().includes(term) ||
      product.colorName.toLowerCase().includes(term) ||
      product.category.toLowerCase().includes(term) ||
      product.description.toLowerCase().includes(term)
    );
  });
}

function createProductCardMarkup(product) {
  const badgeMarkup = product.badge
    ? `<span class="rounded-full bg-[#ece9e3] px-4 py-1.5 text-sm font-medium uppercase">${escapeHtml(product.badge)}</span>`
    : '';

  const categoryLabel = product.category === 'men' ? "Men's" : "Women's";

  return `
    <article class="flex flex-col rounded-3xl bg-white p-6 shadow-xs transition hover:shadow-md">
      <div class="flex h-8 items-start justify-between">
        ${badgeMarkup}
        <span class="ml-auto font-mono text-xs uppercase text-stone-400">${escapeHtml(categoryLabel)}</span>
      </div>
      <a href="product.html?id=${encodeURIComponent(product.id)}" class="my-6 flex aspect-square flex-col items-center justify-center rounded-xl bg-stone-100 p-6 transition hover:bg-stone-200/70">
        <span class="h-20 w-20 rounded-full border border-stone-300 shadow-inner" style="background-color: ${escapeHtml(product.colorHex)};"></span>
        <span class="mt-4 font-mono text-[11px] uppercase tracking-widest text-stone-500">View Details</span>
      </a>
      <h3 class="text-base font-medium uppercase">
        <a href="product.html?id=${encodeURIComponent(product.id)}" class="hover:underline">${escapeHtml(product.name)}</a>
      </h3>
      <p class="mt-1 text-base text-stone-600">${escapeHtml(product.colorName)}</p>
      <div class="mt-4 flex items-center justify-between">
        <span class="h-8 w-8 rounded-full border border-stone-300" style="background-color: ${escapeHtml(product.colorHex)};" title="${escapeHtml(product.colorName)}"></span>
        <span class="text-base font-medium">$${escapeHtml(product.price)}</span>
      </div>
      <button type="button" data-add-id="${escapeHtml(product.id)}" class="add-to-cart-btn mt-5 cursor-pointer rounded-full bg-stone-900 py-3 text-base font-semibold text-white transition hover:bg-stone-700">
        Add to Cart
      </button>
    </article>
  `;
}

function updateFilterButtons() {
  const filterButtons = document.querySelectorAll('.filter-btn');
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === activeFilter;
    btn.classList.toggle('bg-stone-900', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('bg-white', !isActive);
    btn.classList.toggle('text-stone-700', !isActive);
  });
}

function renderProductGrid() {
  const grid = document.getElementById('product-grid');
  const countLabel = document.getElementById('product-count-label');
  if (!grid) return;

  const filtered = getFilteredProducts();
  updateFilterButtons();

  if (countLabel) {
    countLabel.textContent = `Showing ${filtered.length} of ${products.length} styles`;
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full rounded-3xl bg-white p-10 text-center">
        <p class="text-base font-medium text-stone-800">No shoes match your current filter.</p>
        <button id="reset-filters-btn" type="button" class="mt-4 cursor-pointer rounded-full bg-stone-900 px-6 py-2.5 text-xs font-semibold uppercase text-white hover:bg-stone-700">
          Show All Shoes
        </button>
      </div>
    `;
    const resetBtn = document.getElementById('reset-filters-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        activeFilter = 'all';
        searchQuery = '';
        const searchInput = document.getElementById('product-search-input');
        if (searchInput) searchInput.value = '';
        renderProductGrid();
      });
    }
    return;
  }

  grid.innerHTML = filtered.map((product) => createProductCardMarkup(product)).join('');
}

async function initIndexPage() {
  const grid = document.getElementById('product-grid');
  if (!grid) return;

  const urlParams = new URLSearchParams(window.location.search);
  const initialFilter = urlParams.get('filter');
  if (initialFilter && ['all', 'new', 'men', 'women'].includes(initialFilter)) {
    activeFilter = initialFilter;
  }

  // Filter buttons
  const filterContainer = document.getElementById('category-filters');
  if (filterContainer) {
    filterContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;
      activeFilter = btn.dataset.filter || 'all';
      renderProductGrid();
    });
  }

  // Navigation / promo / hero filter links
  document.querySelectorAll('[data-nav-filter]').forEach((link) => {
    link.addEventListener('click', () => {
      const filter = link.dataset.navFilter;
      if (filter) {
        activeFilter = filter;
        renderProductGrid();
      }
      const menuToggle = document.getElementById('menu-toggle');
      if (menuToggle) menuToggle.checked = false;
    });
  });

  // Search toggle & input
  const searchToggleBtn = document.getElementById('search-toggle-btn');
  const searchBar = document.getElementById('header-search-bar');
  const searchInput = document.getElementById('product-search-input');
  const searchClearBtn = document.getElementById('search-clear-btn');

  if (searchToggleBtn && searchBar) {
    searchToggleBtn.addEventListener('click', () => {
      searchBar.classList.toggle('hidden');
      if (!searchBar.classList.contains('hidden') && searchInput) {
        searchInput.focus();
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderProductGrid();
    });
  }

  if (searchClearBtn && searchInput) {
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      renderProductGrid();
    });
  }

  // Event delegation for Add to Cart buttons on rendered cards
  grid.addEventListener('click', (e) => {
    const button = e.target.closest('.add-to-cart-btn');
    if (!button) return;

    const productId = button.dataset.addId;
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const defaultGroup = product.category === 'men' ? 'men' : 'women';
    const availableSizes = product.sizes[defaultGroup].filter(
      (s) => !(product.unavailableSizes || []).includes(s)
    );
    const defaultSize = availableSizes[2] || availableSizes[0] || '8';

    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      colorName: product.colorName,
      colorHex: product.colorHex,
      sizeGroup: defaultGroup,
      size: defaultSize,
      quantity: 1
    });

    const originalText = 'Add to Cart';
    button.textContent = 'Added ✓';
    button.classList.add('bg-emerald-800');
    button.classList.remove('bg-stone-900');
    setTimeout(() => {
      button.textContent = originalText;
      button.classList.remove('bg-emerald-800');
      button.classList.add('bg-stone-900');
    }, 1000);
  });

  // Load products dynamically from products.json
  try {
    products = await fetchProducts();
    renderProductGrid();
  } catch (error) {
    const countLabel = document.getElementById('product-count-label');
    if (countLabel) countLabel.textContent = 'Unable to load products';
    grid.innerHTML = `
      <div class="col-span-full rounded-3xl bg-white p-8 text-center text-sm text-rose-700">
        Could not load <code>products.json</code>. Please serve this site over a local HTTP server (e.g. Live Server or <code>npx serve</code>).
      </div>
    `;
  }
}

// --- Product Detail Page (product.html) ---

async function initProductDetailPage() {
  const pageRoot = document.getElementById('product-detail-page');
  if (!pageRoot) return;

  try {
    products = await fetchProducts();
  } catch {
    const titleEl = document.getElementById('product-title');
    if (titleEl) titleEl.textContent = 'Unable to load product';
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get('id');
  const product = products.find((p) => p.id === requestedId) || products[0];
  if (!product) return;

  let selectedColor = product.colors[0] || {
    name: product.colorName,
    hex: product.colorHex,
    note: product.colorNote
  };
  let selectedSizeGroup = product.category === 'men' ? 'men' : 'women';
  let selectedSize = null;

  const titleEl = document.getElementById('product-title');
  const breadcrumbName = document.getElementById('product-breadcrumb-name');
  const breadcrumbCat = document.getElementById('product-breadcrumb-category');
  const badgeEl = document.getElementById('product-badge');
  const priceEl = document.getElementById('product-price');
  const shippingPill = document.getElementById('shipping-pill');
  const descEl = document.getElementById('product-description');
  const swatchesEl = document.getElementById('color-swatches');
  const colorNameEl = document.getElementById('selected-color-name');
  const colorNoteEl = document.getElementById('selected-color-note');
  const swatchPreviewEl = document.getElementById('product-swatch-preview');
  const captionEl = document.getElementById('product-preview-caption');
  const sizeGridEl = document.getElementById('size-grid');
  const sizeErrorEl = document.getElementById('size-error');
  const switchLinkEl = document.getElementById('switch-size-group-link');
  const qtyInput = document.getElementById('qty');
  const qtyDecrease = document.getElementById('qty-decrease');
  const qtyIncrease = document.getElementById('qty-increase');
  const addBtn = document.getElementById('detail-add-to-cart');
  const feedbackEl = document.getElementById('detail-cart-feedback');

  document.title = `${product.name} | Stride`;
  if (titleEl) titleEl.textContent = product.name;
  if (breadcrumbName) breadcrumbName.textContent = product.name;
  if (breadcrumbCat) {
    breadcrumbCat.textContent = product.category === 'men' ? "Men's" : "Women's";
    breadcrumbCat.href = `index.html?filter=${product.category}#products`;
  }
  if (badgeEl) {
    if (product.badge) {
      badgeEl.textContent = product.badge;
      badgeEl.classList.remove('hidden');
    } else {
      badgeEl.classList.add('hidden');
    }
  }
  if (priceEl) priceEl.textContent = `$${product.price}`;
  if (shippingPill) {
    shippingPill.classList.toggle('hidden', product.price < FREE_SHIPPING_THRESHOLD);
  }
  if (descEl) descEl.textContent = product.description;

  function renderColors() {
    if (colorNameEl) colorNameEl.textContent = selectedColor.name;
    if (colorNoteEl) {
      colorNoteEl.textContent = selectedColor.note ? `(${selectedColor.note})` : '';
    }
    if (swatchPreviewEl) swatchPreviewEl.style.backgroundColor = selectedColor.hex;
    if (captionEl) captionEl.textContent = `${product.name} · ${selectedColor.name}`;

    if (!swatchesEl) return;
    swatchesEl.innerHTML = product.colors
      .map((c) => {
        const isSelected = c.name === selectedColor.name;
        const ringClass = isSelected ? 'ring-2 ring-stone-900 ring-offset-2' : '';
        return `
          <button
            type="button"
            data-color-name="${escapeHtml(c.name)}"
            class="color-swatch-btn h-10 w-10 cursor-pointer rounded-full border border-stone-300 ${ringClass}"
            style="background-color: ${escapeHtml(c.hex)};"
            aria-label="${escapeHtml(c.name)}"
            title="${escapeHtml(c.name)}"
          ></button>
        `;
      })
      .join('');
  }

  function renderSizes() {
    const sizes = product.sizes[selectedSizeGroup] || [];
    const unavailable = product.unavailableSizes || [];
    const firstAvailable = sizes.find((s) => !unavailable.includes(s)) || null;

    if (!selectedSize || !sizes.includes(selectedSize) || unavailable.includes(selectedSize)) {
      selectedSize = firstAvailable;
    }

    document.querySelectorAll('.size-tab').forEach((tab) => {
      const isCurrent = tab.dataset.sizeGroup === selectedSizeGroup;
      tab.classList.toggle('border-stone-900', isCurrent);
      tab.classList.toggle('text-stone-900', isCurrent);
      tab.classList.toggle('border-transparent', !isCurrent);
      tab.classList.toggle('text-stone-500', !isCurrent);
    });

    if (switchLinkEl) {
      switchLinkEl.textContent = selectedSizeGroup === 'women' ? "Men's sizes" : "Women's sizes";
    }

    if (!sizeGridEl) return;
    sizeGridEl.innerHTML = sizes
      .map((size) => {
        const isOut = unavailable.includes(size);
        const isSelected = size === selectedSize && !isOut;
        if (isOut) {
          return `<button type="button" disabled class="border border-stone-300 py-3 text-center text-sm font-medium text-stone-300 line-through">${escapeHtml(size)}</button>`;
        }
        const activeClasses = isSelected
          ? 'border-stone-900 bg-stone-900 text-white'
          : 'border-stone-300 hover:border-stone-900';
        return `<button type="button" data-size="${escapeHtml(size)}" class="size-btn cursor-pointer border py-3 text-center text-sm font-medium transition ${activeClasses}">${escapeHtml(size)}</button>`;
      })
      .join('');
  }

  if (swatchesEl) {
    swatchesEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.color-swatch-btn');
      if (!btn) return;
      const found = product.colors.find((c) => c.name === btn.dataset.colorName);
      if (found) {
        selectedColor = found;
        renderColors();
      }
    });
  }

  document.querySelectorAll('.size-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      selectedSizeGroup = tab.dataset.sizeGroup;
      selectedSize = null;
      renderSizes();
    });
  });

  if (switchLinkEl) {
    switchLinkEl.addEventListener('click', () => {
      selectedSizeGroup = selectedSizeGroup === 'women' ? 'men' : 'women';
      selectedSize = null;
      renderSizes();
    });
  }

  if (sizeGridEl) {
    sizeGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.size-btn');
      if (!btn) return;
      selectedSize = btn.dataset.size;
      if (sizeErrorEl) sizeErrorEl.classList.add('hidden');
      renderSizes();
    });
  }

  if (qtyDecrease && qtyInput) {
    qtyDecrease.addEventListener('click', () => {
      const current = parseInt(qtyInput.value, 10) || 1;
      qtyInput.value = String(Math.max(1, current - 1));
    });
  }

  if (qtyIncrease && qtyInput) {
    qtyIncrease.addEventListener('click', () => {
      const current = parseInt(qtyInput.value, 10) || 1;
      qtyInput.value = String(Math.min(20, current + 1));
    });
  }

  if (addBtn) {
    addBtn.addEventListener('click', () => {
      if (!selectedSize) {
        if (sizeErrorEl) {
          sizeErrorEl.textContent = 'Please select an available size.';
          sizeErrorEl.classList.remove('hidden');
        }
        return;
      }

      const qty = Math.max(1, Math.min(20, parseInt(qtyInput?.value, 10) || 1));
      addToCart({
        id: product.id,
        name: product.name,
        price: product.price,
        colorName: selectedColor.name,
        colorHex: selectedColor.hex,
        sizeGroup: selectedSizeGroup,
        size: selectedSize,
        quantity: qty
      });

      if (feedbackEl) {
        feedbackEl.innerHTML = `Added ${qty} × ${escapeHtml(product.name)} (${escapeHtml(selectedColor.name)}, Size ${escapeHtml(selectedSize)}) to cart. <a href="cart.html" class="underline">Go to Cart</a>`;
        feedbackEl.classList.remove('hidden');
      }
    });
  }

  renderColors();
  renderSizes();
}

// --- Cart & Checkout Page (cart.html) ---

function renderCartPage() {
  const cartPage = document.getElementById('cart-page');
  if (!cartPage) return;

  const itemsContainer = document.getElementById('cart-items-container');
  const emptyState = document.getElementById('cart-empty-state');
  const subtitleEl = document.getElementById('cart-summary-subtitle');
  const clearBtn = document.getElementById('clear-cart-btn');
  const summaryCountEl = document.getElementById('summary-item-count');
  const subtotalEl = document.getElementById('summary-subtotal');
  const shippingEl = document.getElementById('summary-shipping');
  const thresholdMsgEl = document.getElementById('shipping-threshold-msg');
  const totalEl = document.getElementById('summary-total');

  const totalItems = getCartItemCount();
  const subtotal = getCartSubtotal();
  const shipping = cart.length === 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const total = subtotal + shipping;

  if (subtitleEl) {
    subtitleEl.textContent = `${totalItems} ${totalItems === 1 ? 'item' : 'items'} in your bag`;
  }
  if (summaryCountEl) summaryCountEl.textContent = String(totalItems);
  if (subtotalEl) subtotalEl.textContent = formatMoney(subtotal);
  if (shippingEl) {
    shippingEl.textContent = cart.length === 0 ? '$0.00' : shipping === 0 ? 'Free' : formatMoney(shipping);
  }
  if (thresholdMsgEl) {
    if (cart.length === 0) {
      thresholdMsgEl.textContent = 'Free shipping on orders over $75.';
    } else if (shipping === 0) {
      thresholdMsgEl.textContent = 'You unlocked free shipping!';
    } else {
      thresholdMsgEl.textContent = `Add ${formatMoney(FREE_SHIPPING_THRESHOLD - subtotal)} more for free shipping.`;
    }
  }
  if (totalEl) totalEl.textContent = formatMoney(total);

  if (clearBtn) {
    clearBtn.classList.toggle('hidden', cart.length === 0);
  }

  if (cart.length === 0) {
    if (itemsContainer) itemsContainer.innerHTML = '';
    if (emptyState) emptyState.classList.remove('hidden');
    return;
  }

  if (emptyState) emptyState.classList.add('hidden');
  if (!itemsContainer) return;

  // Render all cart items using Array.prototype.map() (Lecture 12)
  itemsContainer.innerHTML = cart
    .map((item) => {
      const lineTotal = item.price * item.quantity;
      const sizeGroupLabel = item.sizeGroup === 'men' ? "Men's" : "Women's";
      return `
        <div class="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between" data-cart-key="${escapeHtml(item.key)}">
          <div class="flex items-center gap-4">
            <a href="product.html?id=${encodeURIComponent(item.id)}" class="flex h-20 w-20 flex-none items-center justify-center rounded-2xl bg-stone-100">
              <span class="h-10 w-10 rounded-full border border-stone-300" style="background-color: ${escapeHtml(item.colorHex)};"></span>
            </a>
            <div>
              <h3 class="text-base font-semibold uppercase">
                <a href="product.html?id=${encodeURIComponent(item.id)}" class="hover:underline">${escapeHtml(item.name)}</a>
              </h3>
              <p class="mt-0.5 text-sm text-stone-600">${escapeHtml(item.colorName)} · ${escapeHtml(sizeGroupLabel)} ${escapeHtml(item.size)}</p>
              <p class="mt-1 text-sm font-medium text-stone-800">${formatMoney(item.price)} each</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
            <div class="inline-flex items-center rounded-full border border-stone-300">
              <button type="button" data-action="decrease" data-key="${escapeHtml(item.key)}" class="cart-qty-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-stone-100" aria-label="Decrease quantity">
                <i class="bi bi-dash"></i>
              </button>
              <input
                type="number"
                min="1"
                max="20"
                value="${escapeHtml(item.quantity)}"
                data-key="${escapeHtml(item.key)}"
                aria-label="Quantity for ${escapeHtml(item.name)}"
                class="cart-qty-input qty-input w-10 bg-transparent text-center text-sm font-medium outline-none"
              >
              <button type="button" data-action="increase" data-key="${escapeHtml(item.key)}" class="cart-qty-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-stone-100" aria-label="Increase quantity">
                <i class="bi bi-plus"></i>
              </button>
            </div>

            <div class="min-w-20 text-right font-semibold">${formatMoney(lineTotal)}</div>

            <button type="button" data-remove-key="${escapeHtml(item.key)}" class="cart-remove-btn cursor-pointer text-xs font-semibold uppercase tracking-wide text-stone-500 underline hover:text-rose-700">
              Remove
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

function validateCheckoutField(fieldName, rawValue) {
  const value = rawValue.trim();

  if (fieldName === 'name') {
    if (!value) return 'Please enter your full name.';
    if (!VALIDATION_PATTERNS.name.test(value)) {
      return 'Name must be 2–60 letters (spaces, hyphens, or apostrophes allowed).';
    }
    return '';
  }

  if (fieldName === 'email') {
    if (!value) return 'Please enter your email address.';
    if (!VALIDATION_PATTERNS.email.test(value)) {
      return 'Enter a valid email address (e.g. name@example.com).';
    }
    return '';
  }

  if (fieldName === 'phone') {
    if (!value) return 'Please enter your phone number.';
    if (!VALIDATION_PATTERNS.phone.test(value)) {
      return 'Enter a valid phone number with 10–15 digits (e.g. 0300-1234567 or +1 555-123-4567).';
    }
    return '';
  }

  if (fieldName === 'address') {
    if (!value) return 'Please enter your shipping address.';
    if (!VALIDATION_PATTERNS.address.test(value)) {
      return 'Address must be at least 10 characters and include street/city details.';
    }
    return '';
  }

  return '';
}

function setFieldValidationUI(inputEl, errorEl, errorMessage) {
  if (!inputEl || !errorEl) return;

  if (errorMessage) {
    errorEl.textContent = errorMessage;
    errorEl.classList.remove('hidden');
    inputEl.classList.add('border-rose-700', 'bg-rose-50/40');
    inputEl.classList.remove('border-stone-300');
    inputEl.setAttribute('aria-invalid', 'true');
  } else {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
    inputEl.classList.remove('border-rose-700', 'bg-rose-50/40');
    inputEl.classList.add('border-stone-300');
    inputEl.removeAttribute('aria-invalid');
  }
}

function initCartPage() {
  const cartPage = document.getElementById('cart-page');
  if (!cartPage) return;

  const itemsContainer = document.getElementById('cart-items-container');
  const clearBtn = document.getElementById('clear-cart-btn');
  const checkoutForm = document.getElementById('checkout-form');
  const formErrorEl = document.getElementById('checkout-form-error');
  const confirmationEl = document.getElementById('order-confirmation');
  const confirmationDetailsEl = document.getElementById('order-confirmation-details');

  renderCartPage();

  if (clearBtn) {
    clearBtn.addEventListener('click', clearCart);
  }

  if (itemsContainer) {
    itemsContainer.addEventListener('click', (e) => {
      const qtyBtn = e.target.closest('.cart-qty-btn');
      if (qtyBtn) {
        const key = qtyBtn.dataset.key;
        const action = qtyBtn.dataset.action;
        const item = cart.find((entry) => entry.key === key);
        if (!item) return;

        const nextQty = action === 'increase' ? item.quantity + 1 : item.quantity - 1;
        updateCartItemQuantity(key, nextQty);
        return;
      }

      const removeBtn = e.target.closest('.cart-remove-btn');
      if (removeBtn) {
        removeFromCart(removeBtn.dataset.removeKey);
      }
    });

    itemsContainer.addEventListener('change', (e) => {
      const qtyInput = e.target.closest('.cart-qty-input');
      if (!qtyInput) return;
      updateCartItemQuantity(qtyInput.dataset.key, qtyInput.value);
    });
  }

  // Checkout form validation
  if (checkoutForm) {
    const fields = [
      { name: 'name', input: document.getElementById('checkout-name'), error: document.getElementById('error-name') },
      { name: 'email', input: document.getElementById('checkout-email'), error: document.getElementById('error-email') },
      { name: 'phone', input: document.getElementById('checkout-phone'), error: document.getElementById('error-phone') },
      { name: 'address', input: document.getElementById('checkout-address'), error: document.getElementById('error-address') }
    ];

    fields.forEach(({ name, input, error }) => {
      if (!input) return;

      input.addEventListener('blur', () => {
        const msg = validateCheckoutField(name, input.value);
        setFieldValidationUI(input, error, msg);
      });

      input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') {
          const msg = validateCheckoutField(name, input.value);
          setFieldValidationUI(input, error, msg);
        }
        if (formErrorEl) formErrorEl.classList.add('hidden');
      });
    });

    checkoutForm.addEventListener('submit', (e) => {
      e.preventDefault();

      if (formErrorEl) {
        formErrorEl.textContent = '';
        formErrorEl.classList.add('hidden');
      }

      let firstInvalidInput = null;
      let hasError = false;

      fields.forEach(({ name, input, error }) => {
        if (!input) return;
        const msg = validateCheckoutField(name, input.value);
        setFieldValidationUI(input, error, msg);
        if (msg) {
          hasError = true;
          if (!firstInvalidInput) firstInvalidInput = input;
        }
      });

      if (cart.length === 0) {
        hasError = true;
        if (formErrorEl) {
          formErrorEl.textContent = 'Your cart is empty. Please add at least one item before placing an order.';
          formErrorEl.classList.remove('hidden');
        }
      }

      if (hasError) {
        if (firstInvalidInput) firstInvalidInput.focus();
        return;
      }

      const itemCount = getCartItemCount();
      const subtotal = getCartSubtotal();
      const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
      const total = subtotal + shipping;
      const customerName = fields[0].input.value.trim();
      const customerEmail = fields[1].input.value.trim();
      const orderId = `STR-${Math.floor(100000 + Math.random() * 900000)}`;

      if (confirmationDetailsEl) {
        confirmationDetailsEl.innerHTML = `
          Thank you, <strong>${escapeHtml(customerName)}</strong>! Your order <strong>${escapeHtml(orderId)}</strong> for <strong>${itemCount} ${itemCount === 1 ? 'item' : 'items'}</strong> (${formatMoney(total)}) has been placed. A confirmation note was sent to <strong>${escapeHtml(customerEmail)}</strong>.
        `;
      }

      if (confirmationEl) confirmationEl.classList.remove('hidden');
      checkoutForm.classList.add('hidden');
      clearCart();
    });
  }
}

// --- Footer Newsletter Form ---

function initNewsletterForm() {
  const form = document.getElementById('newsletter-form');
  const emailInput = document.getElementById('newsletter-email');
  const feedback = document.getElementById('newsletter-feedback');
  if (!form || !emailInput || !feedback) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = emailInput.value.trim();
    if (!VALIDATION_PATTERNS.email.test(value)) {
      feedback.textContent = 'Please enter a valid email address.';
      feedback.className = 'mt-2 text-xs text-rose-300';
      return;
    }

    feedback.textContent = `Subscribed ${value} to Stride updates.`;
    feedback.className = 'mt-2 text-xs text-emerald-300';
    emailInput.value = '';
  });
}

// --- Bootstrap ---

document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  initNewsletterForm();
  initIndexPage();
  initProductDetailPage();
  initCartPage();
});
