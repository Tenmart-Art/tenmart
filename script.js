const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";

let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };
let currentBrand = "ALL";
let currentCategory = "ALL";
const defaultCategories = ["球拍", "球線", "其他"];

window.onload = () => fetchData();

function toggleMobileMenu() {
  document.getElementById("mainNav").classList.toggle("open");
}

function closeMobileMenu() {
  document.getElementById("mainNav").classList.remove("open");
}

function showSection(sec) {
  document.querySelectorAll(".content-section").forEach(el => el.classList.remove("active"));
  document.getElementById("sec-" + sec).classList.add("active");
  if (sec === "products") backToList();
}

async function fetchData() {
  try {
    const res = await fetch(API_URL);
    siteData = await res.json();
    renderBanners();
    renderSidebarMenus();
    renderProducts();
    renderNews();
    renderRegionOptions();
    renderDealers();
  } catch (err) {
    document.getElementById("productContainer").innerHTML = "資料載入失敗，請確認 Apps Script 部署權限設為「任何人」。";
  }
}

// ================= 首頁自動輪播圖 =================
let currentSlide = 0;
let slideTimer = null;

function renderBanners() {
  const banners = siteData.banners || [];
  const wrapper = document.getElementById("bannerWrapper");
  if (!banners.length) {
    wrapper.classList.add("hidden");
    return;
  }

  wrapper.classList.remove("hidden");
  document.getElementById("bannerSlider").innerHTML = banners.map((b, i) => `
    <div class="banner-slide ${i === 0 ? 'active' : ''}">
      ${b.link ? `<a href="${b.link}" target="_blank">` : ''}
        <img src="${b.image}" alt="${b.title || '首頁活動'}">
      ${b.link ? `</a>` : ''}
    </div>
  `).join("");

  document.getElementById("bannerDots").innerHTML = banners.map((_, i) => `
    <span class="dot ${i === 0 ? 'active' : ''}" onclick="goToSlide(${i})"></span>
  `).join("");

  startAutoSlide();
}

function goToSlide(index) {
  const slides = document.querySelectorAll(".banner-slide");
  const dots = document.querySelectorAll(".banner-dots .dot");
  if (!slides.length) return;

  currentSlide = (index + slides.length) % slides.length;
  slides.forEach((s, i) => s.classList.toggle("active", i === currentSlide));
  dots.forEach((d, i) => d.classList.toggle("active", i === currentSlide));
}

function changeSlide(step) {
  goToSlide(currentSlide + step);
  startAutoSlide();
}

function startAutoSlide() {
  if (slideTimer) clearInterval(slideTimer);
  slideTimer = setInterval(() => goToSlide(currentSlide + 1), 4000);
}

// ================= 側邊欄與產品列表 =================
function renderSidebarMenus() {
  const brands = [...new Set([
    ...siteData.settings.filter(s => s.type === "brand").map(s => s.name),
    ...siteData.products.map(p => p.brand)
  ])].filter(Boolean);

  const categories = [...new Set([
    ...defaultCategories,
    ...siteData.settings.filter(s => s.type === "category").map(s => s.name),
    ...siteData.products.map(p => p.category)
  ])].filter(Boolean);

  document.getElementById("categoryMenu").innerHTML =
    `<li><button class="${currentCategory === 'ALL' ? 'active' : ''}" onclick="selectCategory('ALL')">全部類別</button></li>` +
    categories.map(c => `<li><button class="${currentCategory === c ? 'active' : ''}" onclick="selectCategory('${c}')">${c}</button></li>`).join("");

  document.getElementById("brandMenu").innerHTML =
    `<li><button class="${currentBrand === 'ALL' ? 'active' : ''}" onclick="selectBrand('ALL')">全部品牌</button></li>` +
    brands.map(b => `<li><button class="${currentBrand === b ? 'active' : ''}" onclick="selectBrand('${b}')">${b}</button></li>`).join("");
}

function selectCategory(cat) {
  currentCategory = cat;
  showSection("products");
  renderSidebarMenus();
  renderProducts();
}

function selectBrand(brand) {
  currentBrand = brand;
  showSection("products");
  renderSidebarMenus();
  renderProducts();
}

function onSearchInput() {
  showSection("products");
  renderProducts();
}

function renderProducts() {
  const kw = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const container = document.getElementById("productContainer");

  const bText = currentBrand === "ALL" ? "全部品牌" : currentBrand;
  const cText = currentCategory === "ALL" ? "全部類別" : currentCategory;
  document.getElementById("breadcrumb").innerText = `產品介紹 > ${cText} > ${bText}`;

  const filtered = siteData.products.filter(p => {
    if (p.status && p.status !== "active") return false;
    const matchBrand = currentBrand === "ALL" || p.brand === currentBrand;
    const matchCat = currentCategory === "ALL" || p.category === currentCategory;
    const text = `${p.name} ${p.brand} ${p.category}`.toLowerCase();
    return matchBrand && matchCat && (!kw || text.includes(kw));
  });

  if (filtered.length === 0) {
    container.className = "loader";
    container.innerHTML = "目前此分類尚無商品資料。";
    return;
  }

  container.className = "product-grid";
  container.innerHTML = filtered.map(p => `
    <div class="product-card" onclick="showProductDetail('${p.id}')">
      <div class="product-img-wrap">
        <img src="${p.image || 'https://via.placeholder.com/300x300?text=No+Image'}" alt="${p.name}" loading="lazy">
      </div>
      <div class="product-body">
        <div class="product-brand">${p.brand || ''} / ${p.category || ''}</div>
        <div class="product-name">${p.name}</div>
      </div>
    </div>
  `).join("");
}

function showProductDetail(id) {
  const p = siteData.products.find(item => String(item.id) === String(id));
  if (!p) return;

  document.getElementById("breadcrumb").innerText = `產品介紹 > ${p.category || ''} > ${p.name}`;
  document.getElementById("productListView").classList.add("hidden");
  document.getElementById("productDetailView").classList.remove("hidden");

  const introImg = (p.description && String(p.description).startsWith("http")) ? p.description : p.image;

  document.getElementById("productDetailContent").innerHTML = `
    <div class="detail-header">
      <span class="detail-tag">${p.brand || ''} / ${p.category || ''}</span>
      <h1 class="classic-detail-title">${p.name}</h1>
    </div>
    <div class="detail-intro-wrap">
      <img src="${introImg || 'https://via.placeholder.com/800x600?text=No+Image'}" alt="${p.name}">
    </div>
  `;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function backToList() {
  document.getElementById("productDetailView").classList.add("hidden");
  document.getElementById("productListView").classList.remove("hidden");
}

// ================= 最新消息與經銷商 =================
function renderNews() {
  const el = document.getElementById("newsContainer");
  if (!siteData.news.length) {
    el.innerHTML = "<p class='loader'>目前無最新消息</p>";
    return;
  }
  el.innerHTML = siteData.news.map(n => `
    <div class="news-item" onclick="showNewsDetail('${n.id}')">
      ${n.image ? `<img class="news-thumb" src="${n.image}" alt="${n.title}" loading="lazy">` : ''}
      <div>
        <div class="news-date">${String(n.date).split('T')[0]}</div>
        <div class="news-title">${n.title}</div>
        <div class="news-content">${n.content}</div>
      </div>
    </div>
  `).join("");
}

function showNewsDetail(id) {
  const n = siteData.news.find(item => String(item.id) === String(id));
  if (!n) return;
  document.getElementById("newsModalContent").innerHTML = `
    ${n.image ? `<div class="modal-img-wrap"><img src="${n.image}" alt="${n.title}"></div>` : ''}
    <div class="news-date">${String(n.date).split('T')[0]}</div>
    <h2 class="modal-news-title">${n.title}</h2>
    <p class="modal-news-body">${n.content || ''}</p>
  `;
  document.getElementById("newsModal").style.display = "flex";
}

function closeNewsModal() {
  document.getElementById("newsModal").style.display = "none";
}

function renderRegionOptions() {
  const regions = [...new Set(siteData.dealers.map(d => d.region))].filter(Boolean);
  document.getElementById("regionFilter").innerHTML =
    `<option value="ALL">全部地區</option>` + regions.map(r => `<option value="${r}">${r}</option>`).join("");
}

function renderDealers() {
  const region = document.getElementById("regionFilter").value;
  const list = siteData.dealers.filter(d => region === "ALL" || d.region === region);
  const el = document.getElementById("dealersContainer");
  if (!list.length) {
    el.innerHTML = "<p class='loader'>尚無經銷商資料</p>";
    return;
  }
  el.innerHTML = list.map(d => `
    <div class="dealer-item">
      <strong>[${d.region}] ${d.name}</strong>
      <div class="dealer-info">📞 ${d.phone} ｜ 📍 ${d.address}</div>
    </div>
  `).join("");
}
