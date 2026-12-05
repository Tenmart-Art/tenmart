const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";
let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };

window.onload = () => fetchData();

async function fetchData() {
  try {
    const res = await fetch(API_URL);
    siteData = await res.json();
    renderSelectOptions();
    renderAdminLists();
    renderNewProductsAdmin();
  } catch (err) { 
    console.error(err);
    alert("載入後台資料失敗"); 
  }
}

// 密碼快取與自動拋出錯誤的 postApi
let adminPwd = sessionStorage.getItem("adminPwd") || "";
async function postApi(payload) {
  if (!adminPwd) {
    adminPwd = prompt("請輸入管理密碼") || "";
  }
  payload.password = adminPwd;
  
  const res = await fetch(API_URL, { 
    method: "POST", 
    headers: { "Content-Type": "text/plain;charset=utf-8" }, 
    body: JSON.stringify(payload) 
  });
  const json = await res.json();
  if (!json.success) {
    if (json.message === "密碼錯誤") {
      adminPwd = "";
      sessionStorage.removeItem("adminPwd");
    }
    throw new Error(json.message || "操作失敗");
  }
  sessionStorage.setItem("adminPwd", adminPwd);
  return json;
}

function switchAdminTab(tabId, btn) {
  document.querySelectorAll(".admin-tab-content").forEach(t => t.style.display = "none");
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(tabId).style.display = "block";
  btn.classList.add("active");
  if (tabId === 'tab-banner') renderNewProductsAdmin();
}

function renderSelectOptions() {
  const brands = [...new Set([...siteData.settings.filter(s => s.type === "brand").map(s => s.name), ...siteData.products.map(p => p.brand)])].filter(Boolean);
  const categories = [...new Set([...["球拍", "球線", "配件"], ...siteData.settings.filter(s => s.type === "category").map(s => s.name)])];
  const sports = [...new Set([...["不分", "網球", "壁球"], ...siteData.settings.filter(s => s.type === "sport" || s.type === "運動").map(s => s.name)])];

  document.getElementById("admBrand").innerHTML = brands.length ? brands.map(b => `<option value="${b}">${b}</option>`).join("") : `<option value="">請先新增品牌</option>`;
  document.getElementById("admCategory").innerHTML = categories.map(c => `<option value="${c}">${c}</option>`).join("");
  document.getElementById("admSport").innerHTML = sports.map(s => `<option value="${s}">${s}</option>`).join("");
  document.getElementById("bannerProduct").innerHTML = `<option value="">不指定</option>` + siteData.products.map(p => `<option value="product:${p.id}">[${p.brand}] ${p.name}</option>`).join("");

  const filterBrandEl = document.getElementById("filterAdminBrand");
  const filterCatEl = document.getElementById("filterAdminCategory");
  const filterNewBrandEl = document.getElementById("filterNewBrand");

  if (filterBrandEl) {
    const curBrand = filterBrandEl.value;
    filterBrandEl.innerHTML = `<option value="ALL">全部品牌</option>` + brands.map(b => `<option value="${b}">${b}</option>`).join("");
    filterBrandEl.value = curBrand || "ALL";
  }
  if (filterCatEl) {
    const curCat = filterCatEl.value;
    filterCatEl.innerHTML = `<option value="ALL">全部類別</option>` + categories.map(c => `<option value="${c}">${c}</option>`).join("");
    filterCatEl.value = curCat || "ALL";
  }
  if (filterNewBrandEl) {
    const curNewBrand = filterNewBrandEl.value;
    filterNewBrandEl.innerHTML = `<option value="ALL">全部品牌</option>` + brands.map(b => `<option value="${b}">${b}</option>`).join("");
    filterNewBrandEl.value = curNewBrand || "ALL";
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function editProductItem(id) {
  const p = siteData.products.find(item => String(item.id) === String(id));
  if (!p) return;

  document.getElementById("editProductId").value = p.id;
  document.getElementById("admBrand").value = p.brand || "";
  document.getElementById("admCategory").value = p.category || "球拍";
  document.getElementById("admSport").value = p.sport || "不分";
  document.getElementById("admPrice").value = p.price || "";
  document.getElementById("admName").value = p.name || "";
  document.getElementById("admSpecs").value = p.specs || "";
  
  document.getElementById("existingThumbImage").value = p.image || "";
  document.getElementById("existingDetailImage").value = p.description || "";

  document.getElementById("editingProductTitle").textContent = p.name;
  document.getElementById("productEditBanner").classList.remove("hidden");
  document.getElementById("btnSaveProduct").textContent = "確認更新產品資料";
  
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetProductForm() {
  document.getElementById("editProductId").value = "";
  document.getElementById("existingThumbImage").value = "";
  document.getElementById("existingDetailImage").value = "";
  document.getElementById("admName").value = "";
  document.getElementById("admPrice").value = "";
  document.getElementById("admSpecs").value = "";
  document.getElementById("admImageFile").value = "";
  document.getElementById("admDetailImageFile").value = "";
  document.getElementById("productEditBanner").classList.add("hidden");
  document.getElementById("btnSaveProduct").textContent = "💾 確認儲存並寫入 Google Sheets (自動置頂)";
}

async function submitProductWithUpload() {
  const id = document.getElementById("editProductId").value;
  const brand = document.getElementById("admBrand").value;
  const category = document.getElementById("admCategory").value;
  const sport = document.getElementById("admSport").value;
  const price = document.getElementById("admPrice").value.trim();
  const name = document.getElementById("admName").value.trim();
  const specs = document.getElementById("admSpecs").value.trim();

  // 保持原有商品的 status 與 isNew 狀態，避免編輯時被重設
  const existingProd = siteData.products.find(x => String(x.id) === String(id)) || {};
  const status = existingProd.status || "active";
  const isNew = existingProd.isNew || "false";

  const thumbInput = document.getElementById("admImageFile");
  const detailInput = document.getElementById("admDetailImageFile");

  let thumbUrl = document.getElementById("existingThumbImage").value;
  let detailUrl = document.getElementById("existingDetailImage").value;

  if (!brand || !name) return alert("請填寫品牌與產品名稱！");

  const btn = document.getElementById("btnSaveProduct");
  btn.disabled = true;

  try {
    if (thumbInput.files.length > 0) {
      btn.textContent = "⏳ 正在上傳產品小圖...";
      const thumbRes = await postApi({ action: "uploadImage", data: { base64Data: await fileToBase64(thumbInput.files[0]), fileName: thumbInput.files[0].name, mimeType: thumbInput.files[0].type, brand, category } });
      if (thumbRes.success) thumbUrl = thumbRes.imageUrl;
    }

    if (detailInput.files.length > 0) {
      btn.textContent = "⏳ 正在上傳產品詳細介紹圖...";
      const detailRes = await postApi({ action: "uploadImage", data: { base64Data: await fileToBase64(detailInput.files[0]), fileName: detailInput.files[0].name, mimeType: detailInput.files[0].type, brand, category } });
      if (detailRes.success) detailUrl = detailRes.imageUrl;
    }

    btn.textContent = "⏳ 正在儲存至 Google Sheets (自動置頂)...";
    await postApi({ 
      action: "saveProduct", 
      data: { id, brand, category, sport, name, price, image: thumbUrl, specs, description: detailUrl, status, isNew } 
    });

    alert(id ? "✅ 產品資料更新成功！" : "✅ 新產品上架成功（已自動置頂）！");
    resetProductForm();
    fetchData();
  } catch (err) { 
    alert("❌ 發生錯誤：" + err.message); 
  } finally { 
    btn.disabled = false; 
    btn.textContent = "💾 確認儲存並寫入 Google Sheets (自動置頂)"; 
  }
}

async function quickSaveProduct(id) {
  const p = siteData.products.find(item => String(item.id) === String(id));
  if (!p) return;

  const isVisible = document.getElementById(`status_${id}`).checked;
  const newStatus = isVisible ? "active" : "hidden";

  const btn = document.getElementById(`btn_save_${id}`);
  const originalText = btn.textContent;
  btn.textContent = "儲存中...";
  btn.disabled = true;

  try {
    await postApi({ 
      action: "saveProduct", 
      data: { 
        id: p.id, brand: p.brand, category: p.category, sport: p.sport, 
        name: p.name, price: p.price, image: p.image, specs: p.specs, 
        description: p.description, status: newStatus, isNew: p.isNew || "false"
      } 
    });
    btn.textContent = "已儲存 ✓";
    setTimeout(() => { btn.textContent = originalText; btn.disabled = false; }, 1200);
    fetchData();
  } catch (err) {
    alert("❌ 儲存失敗：" + err.message);
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

async function quickToggleNewProduct(id) {
  const p = siteData.products.find(item => String(item.id) === String(id));
  if (!p) return;

  const isNewChecked = document.getElementById(`tab_new_chk_${id}`).checked;
  const btn = document.getElementById(`btn_new_save_${id}`);
  const originalText = btn.textContent;
  btn.textContent = "儲存中...";
  btn.disabled = true;

  try {
    await postApi({ 
      action: "saveProduct", 
      data: { 
        id: p.id, brand: p.brand, category: p.category, sport: p.sport, 
        name: p.name, price: p.price, image: p.image, specs: p.specs, 
        description: p.description, status: p.status || "active", isNew: isNewChecked ? "true" : "false"
      } 
    });
    btn.textContent = "已儲存 ✓";
    setTimeout(() => { btn.textContent = originalText; btn.disabled = false; }, 1200);
    fetchData();
  } catch (err) {
    alert("❌ 儲存失敗：" + err.message);
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

async function submitSetting() {
  try {
    const type = document.getElementById("setType").value;
    const name = document.getElementById("setName").value.trim();
    if (!name) return alert("請輸入名稱！");
    await postApi({ action: "addSetting", type, name });
    document.getElementById("setName").value = "";
    alert("✅ 已新增設定");
    fetchData();
  } catch (err) {
    alert("❌ 新增失敗：" + err.message);
  }
}

async function deleteSetting(type, name) {
  if (!confirm(`確定刪除 ${type}: ${name}？`)) return;
  try {
    await postApi({ action: "deleteSetting", type, name });
    fetchData();
  } catch (err) {
    alert("❌ 刪除失敗：" + err.message);
  }
}

async function submitNewsWithImage() {
  try {
    const date = document.getElementById("newsDate").value;
    const title = document.getElementById("newsTitle").value.trim();
    const content = document.getElementById("newsContent").value.trim();
    const fileInput = document.getElementById("newsImageFile");
    if (!date || !title) return alert("請填寫日期與標題！");

    let imageUrl = "";
    if (fileInput.files.length > 0) {
      const uploadRes = await postApi({ action: "uploadNewsImage", data: { base64Data: await fileToBase64(fileInput.files[0]), fileName: fileInput.files[0].name, mimeType: fileInput.files[0].type } });
      if (uploadRes.success) imageUrl = uploadRes.imageUrl;
    }

    await postApi({ action: "saveNews", data: { date, title, content, image: imageUrl } });
    document.getElementById("newsTitle").value = "";
    document.getElementById("newsContent").value = "";
    document.getElementById("newsImageFile").value = "";
    alert("✅ 最新消息發布成功！");
    fetchData();
  } catch (err) {
    alert("❌ 發布失敗：" + err.message);
  }
}

async function submitDealer() {
  try {
    await postApi({ action: "addDealer", data: { region: document.getElementById("dealerRegion").value, name: document.getElementById("dealerName").value, phone: document.getElementById("dealerPhone").value, address: document.getElementById("dealerAddr").value } });
    alert("✅ 經銷商新增成功");
    fetchData();
  } catch (err) {
    alert("❌ 新增失敗：" + err.message);
  }
}

async function submitBannerWithUpload() {
  try {
    const fileInput = document.getElementById("bannerFile");
    if (!fileInput.files.length) return alert("請選擇輪播圖片！");
    
    const uploadRes = await postApi({ action: "uploadImage", data: { base64Data: await fileToBase64(fileInput.files[0]), fileName: fileInput.files[0].name, mimeType: fileInput.files[0].type, brand: "首頁輪播", category: "Banners" } });
    if (!uploadRes.success || !uploadRes.imageUrl) throw new Error("圖片上傳失敗");

    await postApi({ action: "saveBanner", data: { image: uploadRes.imageUrl, title: document.getElementById("bannerTitle").value, link: document.getElementById("bannerProduct").value } });
    alert("✅ 輪播圖上傳成功！");
    fetchData();
  } catch (err) {
    alert("❌ 上傳失敗：" + err.message);
  }
}

async function deleteItem(sheet, id) {
  if (!confirm("確定刪除此項目？")) return;
  try {
    await postApi({ action: "deleteById", sheet, id });
    fetchData();
  } catch (err) {
    alert("❌ 刪除失敗：" + err.message);
  }
}

let draggedItemIndex = null;

function handleDragStart(e) {
  draggedItemIndex = Number(e.currentTarget.dataset.index);
  e.dataTransfer.effectAllowed = "move";
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
}

async function handleDrop(e) {
  e.preventDefault();
  const targetItem = e.currentTarget.closest(".admin-list-item");
  if (!targetItem) return;
  const targetIndex = Number(targetItem.dataset.index);

  if (draggedItemIndex === null || draggedItemIndex === targetIndex) return;

  const movedItem = siteData.products.splice(draggedItemIndex, 1)[0];
  siteData.products.splice(targetIndex, 0, movedItem);

  renderAdminLists();

  try {
    const productIds = siteData.products.map(p => p.id);
    await postApi({ action: "reorderProducts", productIds });
  } catch (err) {
    alert("❌ 排序儲存失敗：" + err.message);
    fetchData();
  }
}

function renderAdminLists() {
  const banners = siteData.banners || [];
  const products = siteData.products || [];
  const settings = siteData.settings || [];
  const news = siteData.news || [];
  const dealers = siteData.dealers || [];

  document.getElementById("countProduct").textContent = `(${products.length})`;
  document.getElementById("countSetting").textContent = `(${settings.length})`;
  document.getElementById("countNews").textContent = `(${news.length})`;
  document.getElementById("countDealer").textContent = `(${dealers.length})`;
  document.getElementById("countBanner").textContent = `(${banners.length})`;
  
  const selectedBrand = document.getElementById("filterAdminBrand") ? document.getElementById("filterAdminBrand").value : "ALL";
  const selectedCat = document.getElementById("filterAdminCategory") ? document.getElementById("filterAdminCategory").value : "ALL";

  document.getElementById("admProductList").innerHTML = products.map((p, idx) => {
    if (selectedBrand !== "ALL" && p.brand !== selectedBrand) return "";
    if (selectedCat !== "ALL" && p.category !== selectedCat) return "";

    const isVisible = (!p.status || p.status === "active");

    return `
      <div class="admin-list-item" draggable="true" data-index="${idx}" ondragstart="handleDragStart(event)" ondragover="handleDragOver(event)" ondrop="handleDrop(event)" style="display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border-bottom: 1px solid #e4e4e7; gap: 12px; flex-wrap: wrap; cursor: grab; ${!isVisible ? 'background:#fef2f2;' : ''}">
        <span class="adm-prod-info" style="flex: 1; min-width: 240px; display: flex; align-items: center; gap: 8px;">
          <span style="color:#94a3b8; cursor:grab; font-weight:bold;" title="按住可上下拖曳排序">⋮⋮</span>
          <strong>[${p.brand || ''}/${p.category || ''} - ${p.sport || '不分'}]</strong> ${p.name} ${p.price ? '('+p.price+')' : ''}
        </span>

        <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
          <label style="font-size: 0.85rem; display: flex; align-items: center; gap: 4px; cursor: pointer;">
            <input type="checkbox" id="status_${p.id}" ${isVisible ? 'checked' : ''} style="width: 16px; height: 16px;"> 前台顯示
          </label>

          <button id="btn_save_${p.id}" onclick="quickSaveProduct('${p.id}')" style="background: #f4f4f5; color: #27272a; border: 1px solid #d4d4d8; padding: 5px 10px; border-radius: 4px; cursor: pointer; font-size: 0.85rem; font-weight: 600;">儲存變更</button>

          <div class="list-item-actions" style="display: flex; gap: 6px;">
            <button class="btn-edit" onclick="editProductItem('${p.id}')">編輯</button>
            <button class="btn-del" onclick="deleteItem('Products', '${p.id}')">刪除</button>
          </div>
        </div>
      </div>`;
  }).join("") || "<p class='empty-pad' style='padding:16px; color:#71717a;'>尚無符合條件的產品資料</p>";

  document.getElementById("admSettingList").innerHTML = settings.map(s => `<div class="admin-list-item"><span>[${s.type}] ${s.name}</span><button class="btn-del" onclick="deleteSetting('${s.type}', '${String(s.name).replace(/'/g, "\\'")}')">刪除</button></div>`).join("") || "<p class='empty-pad'>尚無自訂設定</p>";
  document.getElementById("admNewsList").innerHTML = news.map(n => `<div class="admin-list-item"><span>${n.title}</span><button class="btn-del" onclick="deleteItem('News', '${n.id}')">刪除</button></div>`).join("") || "<p class='empty-pad'>尚無消息</p>";
  document.getElementById("admDealerList").innerHTML = dealers.map(d => `<div class="admin-list-item"><span>[${d.region}] ${d.name}</span><button class="btn-del" onclick="deleteItem('Dealers', '${d.id}')">刪除</button></div>`).join("") || "<p class='empty-pad'>尚無經銷商</p>";
  document.getElementById("admBannerList").innerHTML = banners.map(b => `<div class="admin-list-item"><span><img src="${b.image}" width="60" style="vertical-align:middle;margin-right:10px;">${b.title || '輪播圖'}</span><button class="btn-del" onclick="deleteItem('Banners', '${b.id}')">刪除</button></div>`).join("") || "<p class='empty-pad'>尚無輪播圖</p>";
}

function renderNewProductsAdmin() {
  const products = siteData.products || [];
  const selectedBrand = document.getElementById("filterNewBrand") ? document.getElementById("filterNewBrand").value : "ALL";
  const container = document.getElementById("admNewProductList");
  if (!container) return;

  container.innerHTML = products.map(p => {
    if (selectedBrand !== "ALL" && p.brand !== selectedBrand) return "";
    const isNew = (String(p.isNew) === "true");

    return `
      <div class="admin-list-item" style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-bottom: 1px solid #e1e7ed; gap: 8px;">
        <span style="font-size:0.85rem; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${p.name}">
          <strong>[${p.brand}]</strong> ${p.name}
        </span>
        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
          <label style="font-size: 0.8rem; display: flex; align-items: center; gap: 3px; cursor: pointer; background: #fef3c7; padding: 2px 6px; border-radius: 4px;">
            <input type="checkbox" id="tab_new_chk_${p.id}" ${isNew ? 'checked' : ''} style="width: 14px; height: 14px;"> 新品
          </label>
          <button id="btn_new_save_${p.id}" onclick="quickToggleNewProduct('${p.id}')" style="background: #496b8a; color: #fff; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">儲存</button>
        </div>
      </div>`;
  }).join("") || "<p class='empty-pad'>尚無產品</p>";
}
