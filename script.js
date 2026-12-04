const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";

let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };
let currentBrand = "ALL";
let currentCategory = "ALL";
let currentSport = "ALL";
let currentLang = "zh";

const langData = {
  zh: {
    title: "TENMART 天麥企業｜專業運動用品型錄",
    products: "產品介紹",
    dealers: "📍 經銷據點",
    blog: "品牌專欄 Blog",
    contact: "聯絡我們 Contact Us",
    store: "門市資訊",
    search: "輸入品名、品牌或類別查詢...",
    allProd: "全部商品",
    sportTitle: "運動項目 Sport",
    catTitle: "產品類別 Category",
    brandTitle: "代理品牌 Brand",
    allSports: "全部運動",
    allCats: "全部類別",
    allBrands: "全部品牌",
    back: "← 返回產品列表",
    dealerTitle: "📍 經銷據點 DEALERS",
    newsTitle: "📢 品牌專欄 / 最新消息 NEWS",
    lineText: "加好友諮詢",
    inquiryBtn: "點此加 LINE 專人詢問",
    inquiryPrompt: "💬 對此商品有興趣或想了解庫存與優惠？",
    specsTitle: "規格說明：",
    noProd: "找不到符合條件的產品。"
  },
  en: {
    title: "TENMART Sports Catalog",
    products: "Products",
    dealers: "📍 Dealers",
    blog: "Blog",
    contact: "Contact Us",
    store: "Store Location",
    search: "Search products, brands...",
    allProd: "All Products",
    sportTitle: "Sports",
    catTitle: "Categories",
    brandTitle: "Brands",
    allSports: "All Sports",
    allCats: "All Categories",
    allBrands: "All Brands",
    back: "← Back to List",
    dealerTitle: "📍 DEALERS",
    newsTitle: "📢 NEWS & BLOG",
    lineText: "LINE Inquiry",
    inquiryBtn: "Inquire via LINE",
    inquiryPrompt: "💬 Interested in this item or stock check?",
    specsTitle: "Specifications:",
    noProd: "No products found."
  }
};

window.onload = () => { fetchData(); };

// 點擊 © 需輸入密碼才能進後台
function checkAdminPassword() {
  const pwd = prompt("請輸入管理員密碼：");
  if (pwd === "tenmart2026") {
    window.location.href = "admin.html";
  } else if (pwd !== null) {
    alert("密碼錯誤！");
  }
}

function toggleLang() {
  currentLang = currentLang === "zh" ? "en" : "zh";
  document.getElementById("langBtn").innerText = currentLang === "zh" ? "EN" : "繁中";
  updateTexts();
  renderSidebarMenus();
  renderProducts();
}

function updateTexts() {
  const t = langData[currentLang];
  document.title = t.title;
  document.getElementById("navProductsBtn").innerText = t.products;
  document.getElementById("navDealersBtn").innerText = t.dealers;
  document.getElementById("navBlogBtn").innerText = t.blog;
  document.getElementById("navContactBtn").innerText = t.contact;
  document.getElementById("navStoreBtn").innerText = t.store;
  document.getElementById("searchInput").placeholder = t.search;
  document.getElementById("searchAllText").innerText = t.allProd;
  document.getElementById("sportTitle").innerText = t.sportTitle;
  document.getElementById("catTitle").innerText = t.catTitle;
  document.getElementById("brandTitle").innerText = t.brandTitle;
  document.getElementById("dealerHeaderTitle").innerText = t.dealerTitle;
  document.getElementById("newsHeaderTitle").innerText = t.newsTitle;
  document.getElementById("lineFloatText").innerText = t.lineText;
  document.getElementById("backBtn").innerText = t.back;
}

function toggleSearchBox() {
  const bar = document.getElementById("topSearchBar");
  bar.classList.toggle("hidden");
  if (!bar.classList.contains("hidden")) {
    showSection("products");
    document.getElementById("searchInput").focus();
  }
}

function goToAllProducts() {
  document.getElementById("searchInput").value = "";
  currentBrand = "ALL";
  currentCategory = "ALL";
  currentSport = "ALL";
  document.getElementById("topSearchBar").classList.add("hidden");
  showSection("products");
  renderSidebarMenus();
  renderProducts();
}

function showSection(sec) {
  document.querySelectorAll(".content-section").forEach(el => el.classList.remove("active"));
  document.getElementById("sec-" + sec).classList.add("active");
  if (sec === "products") backToList();
  window.scrollTo({ top: 0, behavior: "smooth" });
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
    console.error(err);
  }
}

let currentSlide = 0;
let slideTimer = null;

function renderBanners() {
  const banners = siteData.banners || [];
  const slider = document.getElementById("bannerSlider");
  if (!banners.length) {
    slider.innerHTML = "<div class='loader'>尚無輪播圖片</div>";
    return;
  }
  slider.innerHTML = banners.map((b, i) => `
    <div class="banner-slide ${i === 0 ? 'active' : ''}" onclick="onBannerClick('${String(b.link || '').replace(/'/g, "\\'")}')">
      <img src="${b.image}" alt="${b.title || ''}">
    </div>
  `).join("");
  document.getElementById("bannerDots").innerHTML = banners.map((_, i) => `
    <span class="dot ${i === 0 ? 'active' : ''}" onclick="event.stopPropagation(); goToSlide(${i})"></span>
  `).join("");
  startAutoSlide();
}

function onBannerClick(link) {
  if (link && link.startsWith("product:")) {
    const prodId = link.replace("product:", "").trim();
    showSection("products");
    showProductDetail(prodId);
    return;
  }
  goToAllProducts();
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

function renderSidebarMenus() {
  const t = langData[currentLang];
  const brands = [...new Set([...siteData.settings.filter(s => s.type === "brand").map(s => s.name), ...siteData.products.map(p => p.brand)])].filter(Boolean);
  
  // 從 settings 或預設清單抓取類別與運動項目
  const categories = [...new Set([...["球拍", "球線", "配件"], ...siteData.settings.filter(s => s.type === "category").map(s => s.name)])];
  const sports = [...new Set([...["不分", "網球", "壁球"], ...siteData.settings.filter(s => s.type === "sport" || s.type === "運動").map(s => s.name)])];

  document.getElementById("sportMenu").innerHTML =
    `<li><button class="${currentSport === 'ALL' ? 'active' : ''}" onclick="selectSport('ALL')">${t.allSports}</button></li>` +
    sports.map(s => `<li><button class="${currentSport === s ? 'active' : ''}" onclick="selectSport('${s}')">${s}</button></li>`).join("");

  document.getElementById("categoryMenu").innerHTML =
    `<li><button class="${currentCategory === 'ALL' ? 'active' : ''}" onclick="selectCategory('ALL')">${t.allCats}</button></li>` +
    categories.map(c => `<li><button class="${currentCategory === c ? 'active' : ''}" onclick="selectCategory('${c}')">${c}</button></li>`).join("");

  document.getElementById("brandMenu").innerHTML =
    `<li><button class="${currentBrand === 'ALL' ? 'active' : ''}" onclick="selectBrand('ALL')">${t.allBrands}</button></li>` +
    brands.map(b => `<li><button class="${currentBrand === b ? 'active' : ''}" onclick="selectBrand('${b}')">${b}</button></li>`).join("");
}

function selectCategory(cat) { currentCategory = cat; showSection("products"); renderProducts(); }
function selectSport(sport) { currentSport = sport; showSection("products"); renderProducts(); }
function selectBrand(brand) { currentBrand = brand; showSection("products"); renderProducts(); }
function onSearchInput() { showSection("products"); renderProducts(); }

// 產品列表改為「純文字列表模式」（不放照片）
// 前台產品列表（恢復帶有小圖的卡片格狀模式）
function renderProducts() {
  const t = langData[currentLang];
  const kw = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const container = document.getElementById("productContainer");

  const filtered = siteData.products.filter(p => {
    if (p.status && p.status === "hidden") return false;
    const matchBrand = currentBrand === "ALL" || p.brand === currentBrand;
    const matchCat = currentCategory === "ALL" || p.category === currentCategory;
    const matchSport = currentSport === "ALL" || p.sport === currentSport || p.sport === "不分";
    const text = `${p.name} ${p.brand} ${p.category} ${p.specs} ${p.price}`.toLowerCase();
    return matchBrand && matchCat && matchSport && (!kw || text.includes(kw));
  });

  if (!filtered.length) {
    container.className = "loader";
    container.innerHTML = t.noProd;
    return;
  }

  container.className = "product-grid"; // 恢復格狀卡片排版
  container.innerHTML = filtered.map(p => `
    <div class="product-card" onclick="showProductDetail('${p.id}')">
      <div class="product-img-wrap"><img src="${p.image}" alt="${p.name}" loading="lazy"></div>
      <div class="product-body">
        <div class="product-brand">${p.brand || ''} / ${p.category || ''} [${p.sport || '不分'}]</div>
        <div class="product-name">${p.name}</div>
        ${p.specs ? `<div class="product-specs-preview">${p.specs}</div>` : ''}
        ${p.price ? `<div class="product-price">${p.price}</div>` : ''}
      </div>
    </div>
  `).join("");
}

function showProductDetail(id) {
  const t = langData[currentLang];
  const p = siteData.products.find(item => String(item.id) === String(id));
  if (!p) return;

  document.getElementById("breadcrumb").innerText = `產品介紹 > ${p.category} > ${p.name}`;
  document.getElementById("productListView").classList.add("hidden");
  document.getElementById("productDetailView").classList.remove("hidden");

  const introImg = (p.description && String(p.description).startsWith("http")) ? p.description : p.image;
  const lineText = encodeURIComponent(`您好，我想詢問關於 [${p.brand} ${p.name}] 的產品資訊與購買方式：`);
  const lineInquiryUrl = `https://line.me/R/msg/text/?${lineText}`;

  document.getElementById("productDetailContent").innerHTML = `
    <div class="detail-header">
      <span class="detail-tag">${p.brand} / ${p.category} [${p.sport || '不分'}]</span>
      <h1 class="classic-detail-title">${p.name}</h1>
      ${p.price ? `<div class="price-highlight" style="margin-top:6px;font-size:1.1rem;font-weight:700;color:var(--accent);">${p.price}</div>` : ''}
    </div>
    
    <div class="product-inquiry-bar" style="margin: 16px 0; background: #f0fdf4; border: 1px solid #bbf7d0; padding: 12px 16px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
      <span style="font-weight: 600; color: #166534;">${t.inquiryPrompt}</span>
      <a href="${lineInquiryUrl}" target="_blank" style="background: #06c755; color: #fff; padding: 8px 16px; border-radius: 20px; font-weight: 700; font-size: 0.9rem; display: inline-flex; align-items: center; gap: 6px;">
        <span>${t.inquiryBtn}</span>
      </a>
    </div>

    ${p.specs ? `<div class="detail-specs-box" style="background:#f8fafc;padding:12px;border-left:4px solid var(--primary);margin-bottom:16px;"><strong>${t.specsTitle}</strong><p style="white-space:pre-line;margin-top:4px;">${p.specs}</p></div>` : ''}
    <div class="detail-intro-wrap"><img src="${introImg}" alt="${p.name}"></div>
  `;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function backToList() {
  document.getElementById("productDetailView").classList.add("hidden");
  document.getElementById("productListView").classList.remove("hidden");
}

function renderNews() {
  const el = document.getElementById("newsContainer");
  if (!siteData.news.length) { el.innerHTML = "<p class='loader'>目前無最新消息</p>"; return; }
  el.innerHTML = siteData.news.map(n => `
    <div class="news-item" onclick="showNewsDetail('${n.id}')">
      ${n.image ? `<img class="news-thumb" src="${n.image}">` : ''}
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
    ${n.image ? `<div class="modal-img-wrap"><img src="${n.image}"></div>` : ''}
    <div class="news-date">${String(n.date).split('T')[0]}</div>
    <h2 style="margin:6px 0 12px;color:var(--primary);">${n.title}</h2>
    <p style="white-space:pre-line;">${n.content || ''}</p>
  `;
  document.getElementById("newsModal").style.display = "flex";
}
function closeNewsModal() { document.getElementById("newsModal").style.display = "none"; }
function renderRegionOptions() {
  const regions = [...new Set(siteData.dealers.map(d => d.region))].filter(Boolean);
  document.getElementById("regionFilter").innerHTML = `<option value="ALL">全部地區</option>` + regions.map(r => `<option value="${r}">${r}</option>`).join("");
}
function renderDealers() {
  const region = document.getElementById("regionFilter").value;
  const list = siteData.dealers.filter(d => region === "ALL" || d.region === region);
  const el = document.getElementById("dealersContainer");
  if (!list.length) { el.innerHTML = "<p class='loader'>尚無經銷商資料</p>"; return; }
  el.innerHTML = list.map(d => `<div class="dealer-item"><strong>[${d.region}] ${d.name}</strong><div class="dealer-info">📞 ${d.phone} ｜ 📍 ${d.address}</div></div>`).join("");
}
