// Stride Full-Stack Client Script (connects static HTML pages with Express APIs & Cart routes)

const FREE_SHIPPING_THRESHOLD = 75;
const FLAT_SHIPPING_FEE = 8;

const VALIDATION_PATTERNS = {
  name: /^[A-Za-z][A-Za-z\s'-]{1,59}$/,
  email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  phone: /^(?=(?:\D*\d){10,15}\D*$)(?:\+?\d|\(\d)[\d\s()-]{8,19}\d$/,
  address: /^(?=(?:.*[A-Za-z]){4,})[A-Za-z0-9\s,.\-#/]{10,160}$/
};

let cart = [];
let activeFilter = 'all';
let searchQuery = '';
let toastTimer = null;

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

function updateCartBadge(countOverride) {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  const count =
    typeof countOverride === 'number'
      ? countOverride
      : cart.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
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

const AUTH_TOKEN_KEY = 'stride_token';
const AUTH_USER_KEY = 'stride_user';

function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function getAuthUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveAuthSession(token, user) {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

function clearAuthSession() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

function renderHeaderAuth() {
  const container = document.getElementById('header-auth-controls');
  if (!container) return;

  const user = getAuthUser();
  const token = getAuthToken();

  if (user && token) {
    const firstName = String(user.fullName || user.email || 'Account').split(' ')[0];
    container.innerHTML = `
      <span class="hidden text-xs font-medium text-stone-600 md:inline">Hi, ${escapeHtml(firstName)}</span>
      <button id="header-logout-btn" type="button" class="cursor-pointer rounded-full border border-stone-300 px-3 py-1 text-xs font-semibold uppercase text-stone-700 transition hover:border-stone-900 hover:text-stone-900">
        Logout
      </button>
    `;
    const logoutBtn = document.getElementById('header-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        clearAuthSession();
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
        } catch {
          // Ignore network errors on logout
        }
        renderHeaderAuth();
        updateCheckoutAuthGate();
      });
    }
  } else {
    container.innerHTML = `
      <a href="/login" class="rounded-full border border-stone-300 px-3.5 py-1 text-xs font-semibold uppercase text-stone-800 transition hover:border-stone-900">
        Login
      </a>
    `;
  }
}

function updateCheckoutAuthGate() {
  const gate = document.getElementById('checkout-auth-gate');
  const checkoutForm = document.getElementById('checkout-form');
  const confirmationEl = document.getElementById('order-confirmation');
  if (!gate || !checkoutForm) return;
  if (confirmationEl && !confirmationEl.classList.contains('hidden')) return;

  const user = getAuthUser();
  const token = getAuthToken();
  const isLoggedIn = Boolean(user && token);

  gate.classList.toggle('hidden', isLoggedIn);
  checkoutForm.classList.toggle('hidden', !isLoggedIn);

  if (isLoggedIn) {
    const nameInput = document.getElementById('checkout-name');
    const emailInput = document.getElementById('checkout-email');
    if (nameInput && !nameInput.value && user.fullName) nameInput.value = user.fullName;
    if (emailInput && !emailInput.value && user.email) emailInput.value = user.email;
  }
}

async function postJson(url, payload = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data.msg || 'Request failed');
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function syncCartFromServer() {
  try {
    const response = await fetch('/cart/data');
    if (!response.ok) return;
    const data = await response.json();
    cart = data.cart || [];
    updateCartBadge(data.itemCount);
  } catch (err) {
    console.error(err);
  }
}

async function addToCartRequest(payload) {
  const data = await postJson('/cart/add', payload);
  cart = data.cart || [];
  updateCartBadge(data.itemCount);
  showCartToast(`Added ${data.addedName || 'item'} to cart`);
  return data;
}

function createProductCardMarkup(product) {
  const badgeMarkup = product.badge
    ? `<span class="rounded-full bg-[#ece9e3] px-4 py-1.5 text-sm font-medium uppercase">${escapeHtml(product.badge)}</span>`
    : '';
  const catSlug = product.category && product.category.slug ? product.category.slug : 'women';
  const categoryLabel = catSlug === 'men' ? "Men's" : "Women's";
  const imageSrc = product.image || `/images/products/${product.slug}.jpg`;

  return `
    <article class="group/card flex flex-col rounded-3xl bg-white p-6 shadow-xs transition hover:shadow-md">
      <div class="flex h-8 items-start justify-between">
        ${badgeMarkup}
        <span class="ml-auto font-mono text-xs uppercase text-stone-400">${escapeHtml(categoryLabel)}</span>
      </div>
      <a href="/product/${encodeURIComponent(product.slug)}" class="my-5 flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[#f5f5f4] p-4 transition group-hover/card:bg-stone-200/60">
        <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(product.name)}" loading="lazy" class="h-full w-full object-contain transition duration-300 group-hover/card:scale-105">
      </a>
      <h3 class="text-base font-medium uppercase">
        <a href="/product/${encodeURIComponent(product.slug)}" class="hover:underline">${escapeHtml(product.name)}</a>
      </h3>
      <p class="mt-1 text-base text-stone-600">${escapeHtml(product.colorName)}</p>
      <div class="mt-4 flex items-center justify-between">
        <span class="h-8 w-8 rounded-full border border-stone-300" style="background-color: ${escapeHtml(product.colorHex)};" title="${escapeHtml(product.colorName)}"></span>
        <span class="text-base font-medium">$${escapeHtml(product.price)}</span>
      </div>
      <button type="button" data-add-id="${escapeHtml(product.slug)}" class="add-to-cart-btn mt-5 cursor-pointer rounded-full bg-stone-900 py-3 text-base font-semibold text-white transition hover:bg-stone-700">
        Add to Cart
      </button>
    </article>
  `;
}

function initProductGridHandlers() {
  document.addEventListener('click', async (e) => {
    const button = e.target.closest('.add-to-cart-btn');
    if (!button) return;

    const slug = button.dataset.addId;
    if (!slug) return;

    try {
      await addToCartRequest({ slug, quantity: 1 });
      button.textContent = 'Added ✓';
      button.classList.add('bg-emerald-800');
      button.classList.remove('bg-stone-900');
      setTimeout(() => {
        button.textContent = 'Add to Cart';
        button.classList.remove('bg-emerald-800');
        button.classList.add('bg-stone-900');
      }, 1000);
    } catch (err) {
      console.error(err);
    }
  });
}

// --- Home Page (/) ---

function updateFilterButtons() {
  document.querySelectorAll('.filter-btn').forEach((btn) => {
    const isActive = btn.dataset.filter === activeFilter;
    btn.classList.toggle('bg-stone-900', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('bg-white', !isActive);
    btn.classList.toggle('text-stone-700', !isActive);
  });
}

async function loadFilteredProducts() {
  const grid = document.getElementById('product-grid');
  const countLabel = document.getElementById('product-count-label');
  if (!grid) return;

  updateFilterButtons();

  const params = new URLSearchParams();
  if (activeFilter && activeFilter !== 'all') params.set('filter', activeFilter);
  if (searchQuery.trim()) params.set('search', searchQuery.trim());

  try {
    const response = await fetch(`/api/shop/products?${params.toString()}`);
    if (!response.ok) throw new Error('Failed to fetch products');
    const data = await response.json();
    const list = data.products || [];

    if (countLabel) {
      countLabel.textContent = `Showing ${list.length} ${list.length === 1 ? 'style' : 'styles'}`;
    }

    if (list.length === 0) {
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
          loadFilteredProducts();
        });
      }
      return;
    }

    grid.innerHTML = list.map((p) => createProductCardMarkup(p)).join('');
  } catch (err) {
    console.error(err);
    if (countLabel) countLabel.textContent = 'Unable to load products';
  }
}

function initHomePage() {
  const grid = document.getElementById('product-grid');
  if (!grid) return;

  const urlParams = new URLSearchParams(window.location.search);
  const initialFilter = urlParams.get('filter');
  if (initialFilter && ['all', 'new', 'men', 'women'].includes(initialFilter)) {
    activeFilter = initialFilter;
  }

  loadFilteredProducts();

  const filterContainer = document.getElementById('category-filters');
  if (filterContainer) {
    filterContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;
      activeFilter = btn.dataset.filter || 'all';
      loadFilteredProducts();
    });
  }

  document.querySelectorAll('[data-nav-filter]').forEach((link) => {
    link.addEventListener('click', () => {
      const href = link.getAttribute('href') || '';
      if (!href.startsWith('#')) return;
      activeFilter = link.dataset.navFilter || 'all';
      loadFilteredProducts();
      const menuToggle = document.getElementById('menu-toggle');
      if (menuToggle) menuToggle.checked = false;
    });
  });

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
    let debounceTimer = null;
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(loadFilteredProducts, 180);
    });
  }

  if (searchClearBtn && searchInput) {
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      loadFilteredProducts();
    });
  }
}

// --- Shop & Category Page (/shop, /shop/category/:slug) ---

async function initShopPage() {
  const shopPage = document.getElementById('shop-page');
  if (!shopPage) return;

  const headingEl = document.getElementById('shop-heading');
  const breadcrumbEl = document.getElementById('shop-breadcrumb');
  const countEl = document.getElementById('shop-count-label');
  const gridEl = document.getElementById('shop-product-grid');
  const paginationEl = document.getElementById('shop-pagination');
  const searchForm = document.getElementById('shop-search-form');
  const searchInput = document.getElementById('shop-search-input');

  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const categorySlug = pathParts[0] === 'shop' && pathParts[1] === 'category' ? pathParts[2] : null;
  const params = new URLSearchParams(window.location.search);
  const filter = categorySlug || params.get('filter') || 'all';
  const search = params.get('search') || '';
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1);

  if (searchInput) searchInput.value = search;

  const titleMap = {
    all: 'All Shoes',
    new: 'New Arrivals',
    men: "Men's Shoes",
    women: "Women's Shoes"
  };
  const label = titleMap[filter] || 'Shop Shoes';
  document.title = `${label} | Stride`;
  if (headingEl) headingEl.textContent = label;
  if (breadcrumbEl) breadcrumbEl.textContent = label;

  document.querySelectorAll('.shop-filter-pill').forEach((pill) => {
    const isActive = pill.dataset.shopFilter === filter;
    pill.classList.toggle('bg-stone-900', isActive);
    pill.classList.toggle('text-white', isActive);
    pill.classList.toggle('bg-[#ece9e3]', !isActive);
    pill.classList.toggle('text-stone-700', !isActive);
  });

  async function loadShopResults(currentSearch, currentPage) {
    const apiParams = new URLSearchParams();
    if (filter !== 'all') apiParams.set('filter', filter);
    if (currentSearch.trim()) apiParams.set('search', currentSearch.trim());
    apiParams.set('page', String(currentPage));
    apiParams.set('limit', '8');

    try {
      const response = await fetch(`/api/shop/products?${apiParams.toString()}`);
      if (!response.ok) throw new Error('Failed to load shop products');
      const data = await response.json();
      const list = data.products || [];

      if (countEl) {
        countEl.textContent = `${data.total} ${data.total === 1 ? 'style' : 'styles'} available`;
      }

      if (list.length === 0) {
        gridEl.innerHTML = `
          <div class="col-span-full rounded-2xl bg-[#ece9e3] p-10 text-center">
            <p class="text-base font-medium text-stone-800">No shoes match your current filter.</p>
            <a href="/shop" class="mt-4 inline-block rounded-full bg-stone-900 px-6 py-2.5 text-xs font-semibold uppercase text-white hover:bg-stone-700">Show All Shoes</a>
          </div>
        `;
        if (paginationEl) paginationEl.classList.add('hidden');
        return;
      }

      gridEl.innerHTML = list.map((p) => createProductCardMarkup(p)).join('');

      if (paginationEl && data.totalPages > 1) {
        const basePath = categorySlug ? `/shop/category/${categorySlug}` : '/shop';
        const makePageHref = (p) => {
          const nextParams = new URLSearchParams();
          if (!categorySlug && filter !== 'all') nextParams.set('filter', filter);
          if (currentSearch.trim()) nextParams.set('search', currentSearch.trim());
          nextParams.set('page', String(p));
          return `${basePath}?${nextParams.toString()}`;
        };

        let linksHtml = '';
        if (data.page > 1) {
          linksHtml += `<a href="${makePageHref(data.page - 1)}" class="rounded-full border border-stone-300 px-4 py-2 text-xs font-semibold uppercase hover:border-stone-900">Prev</a>`;
        }
        for (let i = 1; i <= data.totalPages; i++) {
          const cls =
            i === data.page
              ? 'bg-stone-900 text-white'
              : 'border border-stone-300 text-stone-700 hover:border-stone-900';
          linksHtml += `<a href="${makePageHref(i)}" class="rounded-full px-3.5 py-2 text-xs font-semibold ${cls}">${i}</a>`;
        }
        if (data.page < data.totalPages) {
          linksHtml += `<a href="${makePageHref(data.page + 1)}" class="rounded-full border border-stone-300 px-4 py-2 text-xs font-semibold uppercase hover:border-stone-900">Next</a>`;
        }

        paginationEl.innerHTML = `
          <p class="text-sm text-stone-600">Page <strong>${data.page}</strong> of <strong>${data.totalPages}</strong></p>
          <div class="flex items-center gap-2">${linksHtml}</div>
        `;
        paginationEl.classList.remove('hidden');
        paginationEl.classList.add('flex');
      } else if (paginationEl) {
        paginationEl.classList.add('hidden');
      }
    } catch (err) {
      console.error(err);
      if (countEl) countEl.textContent = 'Unable to load products';
    }
  }

  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      loadShopResults(searchInput.value, 1);
    });
  }

  loadShopResults(search, page);
}

// --- Product Detail Page (/product/:slug) ---

async function initProductDetailPage() {
  const pageRoot = document.getElementById('product-detail-page');
  if (!pageRoot) return;

  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const urlParams = new URLSearchParams(window.location.search);
  const requestedSlug =
    (pathParts[0] === 'product' && pathParts[1]) || urlParams.get('id') || 'everyday-slip-on';

  let product;
  try {
    const response = await fetch(`/api/shop/products/${encodeURIComponent(requestedSlug)}`);
    if (!response.ok) throw new Error('Product not found');
    product = await response.json();
  } catch (err) {
    console.error(err);
    const titleEl = document.getElementById('product-title');
    if (titleEl) titleEl.textContent = 'Product not found';
    return;
  }

  const catSlug = product.category && product.category.slug ? product.category.slug : 'women';
  const catLabel = catSlug === 'men' ? "Men's" : "Women's";

  let selectedColor = (product.colors && product.colors[0]) || {
    name: product.colorName,
    hex: product.colorHex,
    note: product.colorNote
  };
  let selectedSizeGroup = catSlug === 'men' ? 'men' : 'women';
  let selectedSize = null;

  const titleEl = document.getElementById('product-title');
  const breadcrumbCat = document.getElementById('product-breadcrumb-category');
  const breadcrumbName = document.getElementById('product-breadcrumb-name');
  const badgeEl = document.getElementById('product-badge');
  const mainImgEl = document.getElementById('product-main-image');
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
    breadcrumbCat.textContent = catLabel;
    breadcrumbCat.href = `/shop/category/${catSlug}`;
  }
  if (badgeEl) {
    if (product.badge) {
      badgeEl.textContent = product.badge;
      badgeEl.classList.remove('hidden');
    } else {
      badgeEl.classList.add('hidden');
    }
  }
  if (mainImgEl) {
    mainImgEl.src = product.image || `/images/products/${product.slug}.jpg`;
    mainImgEl.alt = product.name;
  }
  if (priceEl) priceEl.textContent = `$${product.price}`;
  if (shippingPill) shippingPill.classList.toggle('hidden', product.price < FREE_SHIPPING_THRESHOLD);
  if (descEl) descEl.textContent = product.description || '';

  function renderColors() {
    if (colorNameEl) colorNameEl.textContent = selectedColor.name;
    if (colorNoteEl) colorNoteEl.textContent = selectedColor.note ? `(${selectedColor.note})` : '';
    if (swatchPreviewEl) swatchPreviewEl.style.backgroundColor = selectedColor.hex;
    if (captionEl) captionEl.textContent = `${product.name} · ${selectedColor.name}`;

    if (!swatchesEl || !product.colors) return;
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
    const sizes = (product.sizes && product.sizes[selectedSizeGroup]) || [];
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
    addBtn.addEventListener('click', async () => {
      if (!selectedSize) {
        if (sizeErrorEl) {
          sizeErrorEl.textContent = 'Please select an available size.';
          sizeErrorEl.classList.remove('hidden');
        }
        return;
      }

      const qty = Math.max(1, Math.min(20, parseInt(qtyInput?.value, 10) || 1));
      try {
        await addToCartRequest({
          slug: product.slug,
          colorName: selectedColor.name,
          colorHex: selectedColor.hex,
          sizeGroup: selectedSizeGroup,
          size: selectedSize,
          quantity: qty
        });

        if (feedbackEl) {
          feedbackEl.innerHTML = `Added ${qty} × ${escapeHtml(product.name)} (${escapeHtml(selectedColor.name)}, Size ${escapeHtml(selectedSize)}) to cart. <a href="/cart" class="underline">Go to Cart</a>`;
          feedbackEl.classList.remove('hidden');
        }
      } catch (err) {
        console.error(err);
      }
    });
  }

  renderColors();
  renderSizes();
}

// --- Cart & Checkout Page (/cart) ---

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

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = cart.length === 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const total = subtotal + shipping;

  updateCartBadge(totalItems);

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
  if (clearBtn) clearBtn.classList.toggle('hidden', cart.length === 0);

  if (cart.length === 0) {
    if (itemsContainer) itemsContainer.innerHTML = '';
    if (emptyState) emptyState.classList.remove('hidden');
    return;
  }

  if (emptyState) emptyState.classList.add('hidden');
  if (!itemsContainer) return;

  itemsContainer.innerHTML = cart
    .map((item) => {
      const lineTotal = item.price * item.quantity;
      const sizeGroupLabel = item.sizeGroup === 'men' ? "Men's" : "Women's";
      return `
        <div class="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between" data-cart-key="${escapeHtml(item.key)}">
          <div class="flex items-center gap-4">
            <a href="/product/${encodeURIComponent(item.id)}" class="flex h-20 w-20 flex-none items-center justify-center overflow-hidden rounded-2xl bg-[#f5f5f4] p-2">
              <img src="${escapeHtml(item.image || `/images/products/${item.id}.jpg`)}" alt="${escapeHtml(item.name)}" class="h-full w-full object-contain">
            </a>
            <div>
              <h3 class="text-base font-semibold uppercase">
                <a href="/product/${encodeURIComponent(item.id)}" class="hover:underline">${escapeHtml(item.name)}</a>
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
      return 'Enter a valid phone number with 10–15 digits.';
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

async function initCartPage() {
  const cartPage = document.getElementById('cart-page');
  if (!cartPage) return;

  const itemsContainer = document.getElementById('cart-items-container');
  const clearBtn = document.getElementById('clear-cart-btn');
  const checkoutForm = document.getElementById('checkout-form');
  const formErrorEl = document.getElementById('checkout-form-error');
  const confirmationEl = document.getElementById('order-confirmation');
  const confirmationDetailsEl = document.getElementById('order-confirmation-details');

  await syncCartFromServer();
  renderCartPage();
  updateCheckoutAuthGate();

  const urlParams = new URLSearchParams(window.location.search);
  const placedOrderNumber = urlParams.get('order');
  if (placedOrderNumber && confirmationEl && confirmationDetailsEl && checkoutForm) {
    confirmationDetailsEl.innerHTML = `Your order <strong>${escapeHtml(placedOrderNumber)}</strong> has been placed and saved.`;
    confirmationEl.classList.remove('hidden');
    checkoutForm.classList.add('hidden');
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', async () => {
      const data = await postJson('/cart/clear');
      cart = data.cart || [];
      renderCartPage();
    });
  }

  if (itemsContainer) {
    itemsContainer.addEventListener('click', async (e) => {
      const qtyBtn = e.target.closest('.cart-qty-btn');
      if (qtyBtn) {
        const key = qtyBtn.dataset.key;
        const item = cart.find((entry) => entry.key === key);
        if (!item) return;

        const nextQty = qtyBtn.dataset.action === 'increase' ? item.quantity + 1 : item.quantity - 1;
        const data = await postJson('/cart/update', { key, quantity: nextQty });
        cart = data.cart || [];
        renderCartPage();
        return;
      }

      const removeBtn = e.target.closest('.cart-remove-btn');
      if (removeBtn) {
        const data = await postJson('/cart/remove', { key: removeBtn.dataset.removeKey });
        cart = data.cart || [];
        renderCartPage();
      }
    });

    itemsContainer.addEventListener('change', async (e) => {
      const qtyInput = e.target.closest('.cart-qty-input');
      if (!qtyInput) return;
      const data = await postJson('/cart/update', { key: qtyInput.dataset.key, quantity: qtyInput.value });
      cart = data.cart || [];
      renderCartPage();
    });
  }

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
        setFieldValidationUI(input, error, validateCheckoutField(name, input.value));
      });

      input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') {
          setFieldValidationUI(input, error, validateCheckoutField(name, input.value));
        }
        if (formErrorEl) formErrorEl.classList.add('hidden');
      });
    });

    checkoutForm.addEventListener('submit', async (e) => {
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

      try {
        const order = await postJson('/api/orders', {
          name: fields[0].input.value.trim(),
          email: fields[1].input.value.trim(),
          phone: fields[2].input.value.trim(),
          address: fields[3].input.value.trim(),
          items: cart
        });

        const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
        if (confirmationDetailsEl) {
          confirmationDetailsEl.innerHTML = `
            Thank you, <strong>${escapeHtml(order.customer.name)}</strong>! Your order <strong>${escapeHtml(order.orderNumber)}</strong> for <strong>${itemCount} ${itemCount === 1 ? 'item' : 'items'}</strong> (${formatMoney(order.total)}) has been saved. A confirmation note was sent to <strong>${escapeHtml(order.customer.email)}</strong>.
          `;
        }

        cart = [];
        renderCartPage();
        if (confirmationEl) confirmationEl.classList.remove('hidden');
        checkoutForm.classList.add('hidden');
      } catch (err) {
        if (err.status === 401) {
          clearAuthSession();
          window.location.href = '/login?next=/cart';
          return;
        }
        if (formErrorEl) {
          formErrorEl.textContent = err.message || 'Could not place order. Please try again.';
          formErrorEl.classList.remove('hidden');
        }
      }
    });
  }
}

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

function initAuthPage() {
  const authPage = document.getElementById('auth-page');
  if (!authPage) return;

  const params = new URLSearchParams(window.location.search);
  const nextRaw = params.get('next') || '/';
  const nextUrl = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/';

  const redirectNote = document.getElementById('auth-redirect-note');
  if (redirectNote && params.get('next') === '/cart') {
    redirectNote.classList.remove('hidden');
  }

  let mode = 'login';
  const nameWrap = document.getElementById('auth-name-wrap');
  const fullNameInput = document.getElementById('auth-fullname');
  const emailInput = document.getElementById('auth-email');
  const passwordInput = document.getElementById('auth-password');
  const headingEl = document.getElementById('auth-heading');
  const subtitleEl = document.getElementById('auth-subtitle');
  const submitBtn = document.getElementById('auth-submit-btn');
  const errorEl = document.getElementById('auth-error');
  const authForm = document.getElementById('auth-form');

  function setMode(nextMode) {
    mode = nextMode;
    document.querySelectorAll('.auth-tab').forEach((tab) => {
      const active = tab.dataset.authTab === mode;
      tab.classList.toggle('bg-stone-900', active);
      tab.classList.toggle('text-white', active);
      tab.classList.toggle('text-stone-700', !active);
    });

    const isSignup = mode === 'signup';
    if (nameWrap) nameWrap.classList.toggle('hidden', !isSignup);
    if (headingEl) headingEl.textContent = isSignup ? 'Create account' : 'Welcome back';
    if (subtitleEl) subtitleEl.textContent = isSignup ? 'Sign up to place orders and checkout faster.' : 'Sign in to your Stride account.';
    if (submitBtn) submitBtn.textContent = isSignup ? 'Create Account' : 'Log In';
    if (passwordInput) passwordInput.autocomplete = isSignup ? 'new-password' : 'current-password';
    if (errorEl) errorEl.classList.add('hidden');
  }

  document.querySelectorAll('.auth-tab').forEach((tab) => {
    tab.addEventListener('click', () => setMode(tab.dataset.authTab || 'login'));
  });

  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errorEl) errorEl.classList.add('hidden');

      const email = (emailInput?.value || '').trim();
      const password = passwordInput?.value || '';
      const fullName = (fullNameInput?.value || '').trim();

      if (mode === 'signup' && fullName.length < 2) {
        if (errorEl) {
          errorEl.textContent = 'Please enter your full name.';
          errorEl.classList.remove('hidden');
        }
        return;
      }
      if (!VALIDATION_PATTERNS.email.test(email)) {
        if (errorEl) {
          errorEl.textContent = 'Please enter a valid email address.';
          errorEl.classList.remove('hidden');
        }
        return;
      }
      if (password.length < 6) {
        if (errorEl) {
          errorEl.textContent = 'Password must be at least 6 characters.';
          errorEl.classList.remove('hidden');
        }
        return;
      }

      try {
        const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
        const payload = mode === 'signup' ? { fullName, email, password } : { email, password };
        const data = await postJson(endpoint, payload);
        saveAuthSession(data.token, data.user);
        window.location.href = nextUrl;
      } catch (err) {
        if (errorEl) {
          errorEl.textContent = err.message || 'Authentication failed.';
          errorEl.classList.remove('hidden');
        }
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderHeaderAuth();
  syncCartFromServer();
  initNewsletterForm();
  initProductGridHandlers();
  initAuthPage();
  initHomePage();
  initShopPage();
  initProductDetailPage();
  initCartPage();
});
