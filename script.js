const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";
let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };
let currentBrand = "ALL", currentCategory = "ALL", currentSport = "ALL", currentLang = "zh";
let currentSlide = 0, slideTimer = null, refreshTimer = null;

const langData = {
  zh: { title:"TENMART 天麥企業｜專業運動用品型錄", products:"產品介紹", dealers:"經銷據點", blog:"品牌專欄", contact:"聯絡我們 Contact Us", store:"經銷據點", search:"輸入品名、品牌或類別查詢...", allProd:"全部商品", sportTitle:"運動項目", catTitle:"產品類別", brandTitle:"代理品牌", allSports:"全部運動", allCats:"全部類別", allBrands:"全部品牌", back:"← 返回產品列表", dealerTitle:"經銷據點 DEALERS", newsTitle:"品牌專欄 / 最新消息 NEWS", lineText:"加好友諮詢", inquiryBtn:"點此加 LINE 專人詢問", inquiryPrompt:"對此商品有興趣或想了解庫存與優惠？", specsTitle:"規格說明：", noProd:"找不到符合條件的產品。", clear:"清除篩選", homeProducts:"瀏覽全部商品", allRegions:"全部地區" },
  en: { title:"TENMART Sports Catalog", products:"Products", dealers:"Dealers", blog:"News & Blog", contact:"Contact Us", store:"Dealer Locations", search:"Search products, brands or categories...", allProd:"All Products", sportTitle:"Sports", catTitle:"Categories", brandTitle:"Brands", allSports:"All Sports", allCats:"All Categories", allBrands:"All Brands", back:"← Back to Products", dealerTitle:"DEALER LOCATIONS", newsTitle:"NEWS & BLOG", lineText:"LINE Inquiry", inquiryBtn:"Inquire via LINE", inquiryPrompt:"Interested in this item or want to check stock?", specsTitle:"Specifications:", noProd:"No matching products found.", clear:"Clear filters", homeProducts:"Browse All Products", allRegions:"All Regions" }
};

const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const unique = arr => [...new Set(arr.map(v => String(v ?? "").trim()).filter(Boolean))];

window.addEventListener("load", () => {
  fetchData();
  refreshTimer = setInterval(() => fetchData({ silent: true }), 60000);
});

function checkAdminPassword() {
  const pwd = prompt("請輸入管理員密碼：");
  if (pwd === "tenmart2026") location.href = "admin.html";
  else if (pwd !== null) alert("密碼錯誤！");
}

function toggleLang() {
  currentLang = currentLang === "zh" ? "en" : "zh";
  $("langBtn").textContent = currentLang === "zh" ? "EN" : "繁中";
  updateTexts(); renderNavMenus(); renderProducts();
}

function updateTexts() {
  const t = langData[currentLang];
  document.title = t.title;
  const textMap = { navProductsBtn:t.products, navDealersBtn:t.dealers, footerBlogBtn:t.blog, navContactBtn:t.contact, navStoreBtn:t.store, searchAllText:t.allProd, sportNavLabel:t.sportTitle, categoryNavLabel:t.catTitle, brandNavLabel:t.brandTitle, dealerHeaderTitle:t.dealerTitle, newsHeaderTitle:t.newsTitle, lineFloatText:t.lineText, backBtn:t.back, clearFilterBtn:t.clear, homeProductsBtn:t.homeProducts, homeNewsBtn:t.blog };
  Object.entries(textMap).forEach(([id, value]) => { if ($(id)) $(id).textContent = value; });
  if ($("searchInput")) $("searchInput").placeholder = t.search;
  renderRegionOptions();
}

function toggleSearchBox() {
  const bar = $("topSearchBar"); bar.classList.toggle("hidden");
  if (!bar.classList.contains("hidden")) { showSection("products"); $("searchInput").focus(); }
}

function goToAllProducts() {
  if ($("searchInput")) $("searchInput").value = "";
  currentBrand = currentCategory = currentSport = "ALL";
  $("topSearchBar").classList.add("hidden");
  renderNavMenus(); showSection("products"); renderProducts();
}

function showSection(sec) {
  document.querySelectorAll(".content-section").forEach(el => el.classList.remove("active"));
  const target = $("sec-" + sec); if (target) target.classList.add("active");
  if (sec === "products") backToList();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function fetchData(options = {}) {
  try {
    const response = await fetch(API_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const incoming = await response.json();
    siteData = { settings: incoming.settings || [], products: incoming.products || [], dealers: incoming.dealers || [], news: incoming.news || [], banners: incoming.banners || [] };
    renderBanners(); renderNavMenus(); renderProducts(); renderNews(); renderRegionOptions(); renderDealers();
  } catch (err) {
    console.error("讀取網站資料失敗：", err);
    if (!options.silent && $("productContainer")) $("productContainer").innerHTML = "目前無法載入資料，請稍後重新整理。";
  }
}

function getFilterOptions() {
  const brands = unique([...siteData.settings.filter(s => s.type === "brand").map(s => s.name), ...siteData.products.map(p => p.brand)]);
  const categories = unique(["球拍", "球線", "配件", ...siteData.settings.filter(s => s.type === "category").map(s => s.name), ...siteData.products.map(p => p.category)]);
  const sports = unique(["不分", "網球", "壁球", "匹克球", ...siteData.settings.filter(s => ["sport", "運動"].includes(s.type)).map(s => s.name), ...siteData.products.map(p => p.sport)]);
  return { brands, categories, sports };
}

function renderNavMenus() {
  const t = langData[currentLang], { brands, categories, sports } = getFilterOptions();
  fillSelect("navSportSelect", t.allSports, sports, currentSport);
  fillSelect("navCategorySelect", t.allCats, categories, currentCategory);
  fillSelect("navBrandSelect", t.allBrands, brands, currentBrand);
}
function fillSelect(id, allLabel, values, selected) {
  const el = $(id); if (!el) return;
  el.innerHTML = `<option value="ALL">${escapeHTML(allLabel)}</option>` + values.map(v => `<option value="${escapeHTML(v)}">${escapeHTML(v)}</option>`).join("");
  el.value = values.includes(selected) ? selected : "ALL";
}
function selectCategory(value) { currentCategory = value; showSection("products"); renderProducts(); }
function selectSport(value) { currentSport = value; showSection("products"); renderProducts(); }
function selectBrand(value) { currentBrand = value; showSection("products"); renderProducts(); }
function onSearchInput() { showSection("products"); renderProducts(); }

function renderProducts() {
  const t = langData[currentLang], kw = ($("searchInput")?.value || "").trim().toLowerCase(), container = $("productContainer");
  if (!container) return;
  const filtered = siteData.products.filter(p => {
    if (p.status === "hidden") return false;
    const matchBrand = currentBrand === "ALL" || p.brand === currentBrand;
    const matchCat = currentCategory === "ALL" || p.category === currentCategory;
    const matchSport = currentSport === "ALL" || p.sport === currentSport || p.sport === "不分";
    const searchable = `${p.name || ""} ${p.brand || ""} ${p.category || ""} ${p.sport || ""} ${p.specs || ""} ${p.price || ""}`.toLowerCase();
    return matchBrand && matchCat && matchSport && (!kw || searchable.includes(kw));
  });
  if (!filtered.length) { container.className = "loader empty-state"; container.textContent = t.noProd; return; }
  container.className = "product-grid";
  container.innerHTML = filtered.map(p => `<article class="product-card" role="button" tabindex="0" onclick="showProductDetail('${escapeHTML(p.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();showProductDetail('${escapeHTML(p.id)}')}">
    <div class="product-img-wrap">${p.image ? `<img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" loading="lazy">` : `<div class="no-product-image">TENMART</div>`}</div>
    <div class="product-body"><div class="product-brand">${escapeHTML(p.brand || "")} / ${escapeHTML(p.category || "")} · ${escapeHTML(p.sport || "不分")}</div><div class="product-name">${escapeHTML(p.name)}</div>${p.specs ? `<div class="product-specs-preview">${escapeHTML(p.specs)}</div>` : ""}${p.price ? `<div class="product-price">${escapeHTML(p.price)}</div>` : ""}</div></article>`).join("");
  const countLabel = currentLang === "zh" ? `共 ${filtered.length} 項商品` : `${filtered.length} products`;
  const crumb = $("breadcrumb"); if (crumb) crumb.textContent = `${t.products} > ${countLabel}`;
}

function showProductDetail(id) {
  const t = langData[currentLang], p = siteData.products.find(item => String(item.id) === String(id)); if (!p) return;
  $("breadcrumb").textContent = `${t.products} > ${p.category || ""} > ${p.name || ""}`;
  $("productListView").classList.add("hidden"); $("productDetailView").classList.remove("hidden");
  const introImg = p.description && /^https?:\/\//i.test(String(p.description)) ? p.description : p.image;
  const lineText = encodeURIComponent(`您好，我想詢問關於 [${p.brand || ""} ${p.name || ""}] 的產品資訊與購買方式：`);
  const lineInquiryUrl = `https://line.me/R/msg/text/?${lineText}`;
  $("productDetailContent").innerHTML = `<div class="detail-header"><span class="detail-tag">${escapeHTML(p.brand || "")} / ${escapeHTML(p.category || "")} · ${escapeHTML(p.sport || "不分")}</span><h1 class="classic-detail-title">${escapeHTML(p.name)}</h1>${p.price ? `<div class="price-highlight">${escapeHTML(p.price)}</div>` : ""}</div>
    <div class="product-inquiry-bar"><span>${escapeHTML(t.inquiryPrompt)}</span><a href="${lineInquiryUrl}" target="_blank" rel="noopener">${escapeHTML(t.inquiryBtn)}</a></div>
    ${p.specs ? `<div class="detail-specs-box"><strong>${escapeHTML(t.specsTitle)}</strong><p>${escapeHTML(p.specs)}</p></div>` : ""}
    ${introImg ? `<div class="detail-intro-wrap"><img src="${escapeHTML(introImg)}" alt="${escapeHTML(p.name)}"></div>` : ""}`;
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function backToList() { if ($("productDetailView")) $("productDetailView").classList.add("hidden"); if ($("productListView")) $("productListView").classList.remove("hidden"); }

function renderBanners() {
  const banners = siteData.banners || [], slider = $("bannerSlider"); if (!slider) return;
  if (!banners.length) { slider.innerHTML = `<div class="loader">${currentLang === "zh" ? "尚無輪播圖片" : "No banner images yet"}</div>`; $("bannerDots").innerHTML = ""; stopAutoSlide(); return; }
  currentSlide = Math.min(currentSlide, banners.length - 1);
  slider.innerHTML = banners.map((b, i) => `<div class="banner-slide ${i === currentSlide ? "active" : ""}" data-index="${i}" role="button" tabindex="0" aria-label="${escapeHTML(b.title || `Banner ${i+1}`)}" onclick="onBannerClick('${escapeHTML(b.link || "")}')"><img src="${escapeHTML(b.image || "")}" alt="${escapeHTML(b.title || "TENMART Banner")}" loading="${i === 0 ? "eager" : "lazy"}"></div>`).join("");
  $("bannerDots").innerHTML = banners.map((_, i) => `<button type="button" class="dot ${i === currentSlide ? "active" : ""}" aria-label="第 ${i+1} 張" onclick="goToSlide(${i})"></button>`).join("");
  document.querySelector(".banner-arrow.prev")?.classList.toggle("hidden", banners.length < 2);
  document.querySelector(".banner-arrow.next")?.classList.toggle("hidden", banners.length < 2);
  if (banners.length > 1) startAutoSlide(); else stopAutoSlide();
}
function onBannerClick(link) { if (link && link.startsWith("product:")) { showSection("products"); showProductDetail(link.slice(8).trim()); } else goToAllProducts(); }
function goToSlide(index) { const slides = document.querySelectorAll(".banner-slide"), dots = document.querySelectorAll(".banner-dots .dot"); if (!slides.length) return; currentSlide = (index + slides.length) % slides.length; slides.forEach((s,i) => s.classList.toggle("active", i === currentSlide)); dots.forEach((d,i) => d.classList.toggle("active", i === currentSlide)); }
function changeSlide(step) { goToSlide(currentSlide + step); startAutoSlide(); }
function startAutoSlide() { stopAutoSlide(); slideTimer = setInterval(() => goToSlide(currentSlide + 1), 5000); }
function stopAutoSlide() { if (slideTimer) clearInterval(slideTimer); slideTimer = null; }

function renderNews() {
  const el = $("newsContainer"); if (!el) return;
  if (!siteData.news.length) { el.innerHTML = `<p class="loader">${currentLang === "zh" ? "目前無最新消息" : "No news available"}</p>`; return; }
  el.innerHTML = siteData.news.map(n => `<article class="news-item" role="button" tabindex="0" onclick="showNewsDetail('${escapeHTML(n.id)}')"><div class="news-thumb-wrap">${n.image ? `<img class="news-thumb" src="${escapeHTML(n.image)}" alt="" loading="lazy">` : ""}</div><div><div class="news-date">${escapeHTML(String(n.date || "").split("T")[0])}</div><h2 class="news-title">${escapeHTML(n.title)}</h2><p class="news-content">${escapeHTML(n.content || "")}</p></div></article>`).join("");
}
function showNewsDetail(id) { const n = siteData.news.find(item => String(item.id) === String(id)); if (!n) return; $("newsModalContent").innerHTML = `${n.image ? `<div class="modal-img-wrap"><img src="${escapeHTML(n.image)}" alt="${escapeHTML(n.title)}"></div>` : ""}<div class="news-date">${escapeHTML(String(n.date || "").split("T")[0])}</div><h2>${escapeHTML(n.title)}</h2><p>${escapeHTML(n.content || "")}</p>`; $("newsModal").classList.add("open"); }
function closeNewsModal() { $("newsModal")?.classList.remove("open"); }
function renderRegionOptions() { const el = $("regionFilter"); if (!el) return; const old = el.value || "ALL", regions = unique(siteData.dealers.map(d => d.region)); el.innerHTML = `<option value="ALL">${escapeHTML(langData[currentLang].allRegions)}</option>` + regions.map(r => `<option value="${escapeHTML(r)}">${escapeHTML(r)}</option>`).join(""); el.value = regions.includes(old) ? old : "ALL"; }
function renderDealers() { const el = $("dealersContainer"); if (!el) return; const region = $("regionFilter")?.value || "ALL", list = siteData.dealers.filter(d => region === "ALL" || d.region === region); if (!list.length) { el.innerHTML = `<p class="loader">${currentLang === "zh" ? "尚無經銷商資料" : "No dealer information"}</p>`; return; } el.innerHTML = list.map(d => `<article class="dealer-item"><strong>[${escapeHTML(d.region)}] ${escapeHTML(d.name)}</strong><div class="dealer-info">${d.phone ? `電話：${escapeHTML(d.phone)}　` : ""}${d.address ? `地址：${escapeHTML(d.address)}` : ""}</div></article>`).join(""); }
