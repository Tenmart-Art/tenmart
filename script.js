// 已綁定你的 Google Apps Script 網頁應用程式網址
const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";

let siteData = { settings: [], products: [], dealers: [], news: [] };
let currentBrand = "ALL";
let currentCategory = "ALL";
let adminPassword = "";

const defaultCategories = ["球拍", "球線", "其他"];

// 初始化載入資料
window.onload = () => {
  fetchData();
};

async function fetchData() {
  try {
    const res = await fetch(API_URL);
    siteData = await res.json();
    renderFilters();
    renderProducts();
    renderNews();
    renderRegionOptions();
    renderDealers();
    renderAdminLists();
  } catch (err) {
    document.getElementById("productContainer").innerHTML = "資料載入失敗，請確認 Apps Script 部署權限設為「任何人」。";
  }
}

// 渲染前台篩選按鈕（品牌 + 類別）
function renderFilters() {
  const brands = [...new Set([
    ...siteData.settings.filter(s => s.type === "brand").map(s => s.name),
    ...siteData.products.map(p => p.brand)
  ])].filter(Boolean);

  const categories = [...new Set([
    ...defaultCategories,
    ...siteData.settings.filter(s => s.type === "category").map(s => s.name),
    ...siteData.products.map(p => p.category)
  ])].filter(Boolean);

  const brandRow = document.getElementById("brandFilterRow");
  brandRow.innerHTML = `<span class="filter-label">品牌：</span>
    <button class="chip ${currentBrand === 'ALL' ? 'active' : ''}" onclick="selectBrand('ALL', this)">全部品牌</button>` +
    brands.map(b => `<button class="chip ${currentBrand === b ? 'active' : ''}" onclick="selectBrand('${b}', this)">${b}</button>`).join("");

  const catRow = document.getElementById("categoryFilterRow");
  catRow.innerHTML = `<span class="filter-label">類別：</span>
    <button class="chip ${currentCategory === 'ALL' ? 'active' : ''}" onclick="selectCategory('ALL', this)">全部類別</button>` +
    categories.map(c => `<button class="chip ${currentCategory === c ? 'active' : ''}" onclick="selectCategory('${c}', this)">${c}</button>`).join("");

  // 同步更新後台下拉選單
  const admBrand = document.getElementById("admBrand");
  admBrand.innerHTML = brands.length
    ? brands.map(b => `<option value="${b}">${b}</option>`).join("")
    : `<option value="">請先至「品牌/類別管理」新增品牌</option>`;

  const admCategory = document.getElementById("admCategory");
  admCategory.innerHTML = categories.map(c => `<option value="${c}">${c}</option>`).join("") +
    `<option value="__NEW__">+ 新增自訂類別...</option>`;
}

function selectBrand(brand, btn) {
  currentBrand = brand;
  document.querySelectorAll("#brandFilterRow .chip").forEach(c => c.classList.remove("active"));
  btn.classList.add("active");
  renderProducts();
}

function selectCategory(cat, btn) {
  currentCategory = cat;
  document.querySelectorAll("#categoryFilterRow .chip").forEach(c => c.classList.remove("active"));
  btn.classList.add("active");
  renderProducts();
}

// 渲染產品卡片
function renderProducts() {
  const container = document.getElementById("productContainer");
  const filtered = siteData.products.filter(p => {
    if (p.status && p.status !== "active") return false;
    const matchBrand = currentBrand === "ALL" || p.brand === currentBrand;
    const matchCat = currentCategory === "ALL" || p.category === currentCategory;
    return matchBrand && matchCat;
  });

  if (filtered.length === 0) {
    container.className = "loader";
    container.innerHTML = "目前此分類尚無商品資料。";
    return;
  }

  container.className = "product-grid";
  container.innerHTML = filtered.map(p => `
    <div class="product-card" onclick='showProductDetail(${JSON.stringify(p).replace(/'/g, "&#39;")})'>
      <div class="product-img-wrap">
        <img src="${p.image || 'https://via.placeholder.com/300x300?text=No+Image'}" alt="${p.name}" loading="lazy">
      </div>
      <div class="product-body">
        <div class="product-tags">
          <span class="tag">${p.brand || '精選'}</span>
          <span class="tag cat">${p.category || '器材'}</span>
        </div>
        <div class="product-name">${p.name}</div>
        <div class="product-specs">${p.specs || ''}</div>
        <div class="product-price">${p.price || '洽詢經銷商'}</div>
      </div>
    </div>
  `).join("");
}

function showProductDetail(p) {
  document.getElementById("productDetailContent").innerHTML = `
    <div class="detail-img-box">
      <img src="${p.image || ''}" alt="${p.name}">
    </div>
    <div class="product-tags">
      <span class="tag">${p.brand}</span>
      <span class="tag cat">${p.category}</span>
    </div>
    <h2 class="detail-title">${p.name}</h2>
    <div class="product-price detail-price">${p.price || ''}</div>
    <p class="detail-specs-box"><strong>規格：</strong>${p.specs || '無'}</p>
    <p class="detail-desc">${p.description || ''}</p>
  `;
  document.getElementById("productDetailModal").style.display = "flex";
}

function closeProductDetail() {
  document.getElementById("productDetailModal").style.display = "none";
}

// 渲染最新消息
function renderNews() {
  const el = document.getElementById("newsContainer");
  if (!siteData.news.length) {
    el.innerHTML = "<p class='empty-text'>目前無最新消息</p>";
    return;
  }
  el.innerHTML = siteData.news.map(n => `
    <div class="news-item">
      <div class="news-date">${String(n.date).split('T')[0]}</div>
      <div class="news-title">${n.title}</div>
      <div class="news-content">${n.content}</div>
    </div>
  `).join("");
}

// 渲染經銷據點
function renderRegionOptions() {
  const regions = [...new Set(siteData.dealers.map(d => d.region))].filter(Boolean);
  const sel = document.getElementById("regionFilter");
  sel.innerHTML = `<option value="ALL">全部地區</option>` + regions.map(r => `<option value="${r}">${r}</option>`).join("");
}

function renderDealers() {
  const region = document.getElementById("regionFilter").value;
  const list = siteData.dealers.filter(d => region === "ALL" || d.region === region);
  const el = document.getElementById("dealersContainer");
  if (!list.length) {
    el.innerHTML = "<p class='empty-text'>尚無經銷商資料</p>";
    return;
  }
  el.innerHTML = list.map(d => `
    <div class="dealer-item">
      <strong>[${d.region}] ${d.name}</strong>
      <div class="dealer-info">📞 ${d.phone} ｜ 📍 ${d.address}</div>
    </div>
  `).join("");
}

// ================= 後台管理功能 =================
function openAdminModal() {
  if (!adminPassword) {
    const pwd = prompt("請輸入後台管理密碼：");
    if (!pwd) return;
    adminPassword = pwd;
  }
  document.getElementById("adminModal").style.display = "flex";
}

function closeAdminModal() {
  document.getElementById("adminModal").style.display = "none";
}

function switchAdminTab(tabId, btn) {
  document.querySelectorAll(".admin-tab-content").forEach(t => t.style.display = "none");
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(tabId).style.display = "block";
  btn.classList.add("active");
}

function toggleNewCatInput() {
  const val = document.getElementById("admCategory").value;
  document.getElementById("admNewCategory").style.display = val === "__NEW__" ? "block" : "none";
}

async function postApi(payload) {
  payload.password = adminPassword;
  const res = await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  const json = await res.json();
  if (!json.success && json.message === "管理密碼錯誤") {
    adminPassword = "";
    alert("管理密碼錯誤，請重新登入！");
  }
  return json;
}

// 核心功能：先上傳圖片到 Google Drive「品牌/類別」資料夾，再寫入 Google Sheet Products
async function submitProductWithUpload() {
  const brand = document.getElementById("admBrand").value;
  const catSelect = document.getElementById("admCategory").value;
  const newCat = document.getElementById("admNewCategory").value.trim();
  const category = catSelect === "__NEW__" ? newCat : catSelect;

  const name = document.getElementById("admName").value.trim();
  const price = document.getElementById("admPrice").value.trim();
  const specs = document.getElementById("admSpecs").value.trim();
  const description = document.getElementById("admDesc").value.trim();
  const fileInput = document.getElementById("admImageFile");

  if (!brand) return alert("請先選擇或新增品牌！");
  if (!category) return alert("請選擇或輸入類別名稱！");
  if (!name) return alert("請輸入產品名稱！");
  if (!fileInput.files.length) return alert("請選擇要上傳的產品照片！");

  const btn = document.getElementById("btnSaveProduct");
  btn.disabled = true;
  btn.textContent = "⏳ 正在上傳照片至 Google Drive...";

  try {
    if (catSelect === "__NEW__" && newCat) {
      await postApi({ action: "addSetting", type: "category", name: newCat });
    }

    const file = fileInput.files[0];
    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const uploadRes = await postApi({
      action: "uploadImage",
      data: {
        base64Data,
        fileName: file.name,
        mimeType: file.type,
        brand,
        category
      }
    });

    if (!uploadRes.success) {
      throw new Error(uploadRes.message || "圖片上傳失敗");
    }

    btn.textContent = "⏳ 正在寫入產品資料表...";

    const saveRes = await postApi({
      action: "saveProduct",
      data: {
        brand,
        category,
        name,
        price,
        image: uploadRes.imageUrl,
        specs,
        description,
        status: "active"
      }
    });

    if (saveRes.success) {
      alert(`✅ 上架成功！照片已存入 Drive「${uploadRes.folderPath}」資料夾。`);
      document.getElementById("admName").value = "";
      document.getElementById("admPrice").value = "";
      document.getElementById("admSpecs").value = "";
      document.getElementById("admDesc").value = "";
      fileInput.value = "";
      fetchData();
    } else {
      throw new Error(saveRes.message);
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "上傳照片並儲存產品";
  }
}

async function submitSetting() {
  const type = document.getElementById("setType").value;
  const name = document.getElementById("setName").value.trim();
  if (!name) return alert("請輸入名稱");
  const res = await postApi({ action: "addSetting", type, name });
  if (res.success) {
    document.getElementById("setName").value = "";
    fetchData();
  }
}

async function deleteSetting(type, name) {
  if (!confirm(`確定刪除 ${name}？`)) return;
  const res = await postApi({ action: "deleteSetting", type, name });
  if (res.success) fetchData();
}

async function deleteItem(sheet, id) {
  if (!confirm("確定刪除此筆資料？")) return;
  const res = await postApi({ action: "deleteById", sheet, id });
  if (res.success) fetchData();
}

async function submitNews() {
  const res = await postApi({
    action: "addNews",
    data: {
      date: document.getElementById("newsDate").value,
      title: document.getElementById("newsTitle").value,
      content: document.getElementById("newsContent").value
    }
  });
  if (res.success) {
    alert("已新增消息");
    fetchData();
  }
}

async function submitDealer() {
  const res = await postApi({
    action: "addDealer",
    data: {
      region: document.getElementById("dealerRegion").value,
      name: document.getElementById("dealerName").value,
      phone: document.getElementById("dealerPhone").value,
      address: document.getElementById("dealerAddr").value
    }
  });
  if (res.success) {
    alert("已新增經銷商");
    fetchData();
  }
}

function renderAdminLists() {
  document.getElementById("admProductList").innerHTML = siteData.products.map(p => `
    <div class="admin-list-item">
      <span><strong>[${p.brand} / ${p.category}]</strong> ${p.name}</span>
      <button class="btn-del" onclick="deleteItem('Products', '${p.id}')">刪除</button>
    </div>
  `).join("");

  document.getElementById("admSettingList").innerHTML = siteData.settings.map(s => `
    <div class="admin-list-item">
      <span>[${s.type === 'brand' ? '品牌' : '類別'}] ${s.name}</span>
      <button class="btn-del" onclick="deleteSetting('${s.type}', '${s.name}')">刪除</button>
    </div>
  `).join("");
}
