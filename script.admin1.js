const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";

let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };
const defaultCategories = ["球拍", "球線","配件"];

// ================= 登入檢查：沒密碼就回首頁 =================
window.onload = () => {
  const pwd = sessionStorage.getItem("adminPwd");
  if (!pwd) { location.href = "index.html"; return; }
  document.getElementById("adminPwd").value = pwd;
  fetchData();
};

// ================= 小工具 =================
function val(id) {
  const el = document.getElementById(id);
  return el ? el.value : "";
}
function setVal(id, v) {
  const el = document.getElementById(id);
  if (el) el.value = v;
}
// 放進 onclick="..('xxx')" 的字串要跳脫單引號與雙引號
function q(s) {
  return String(s == null ? "" : s)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;");
}
// 顯示在 HTML 內容裡的文字
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function fetchData() {
  try {
    const res = await fetch(API_URL);
    siteData = await res.json();
    renderSelectOptions();
    renderAdminLists();
  } catch (err) {
    alert("資料載入失敗，請確認 Apps Script 部署權限設為「任何人」。");
  }
}

function switchAdminTab(tabId, btn) {
  document.querySelectorAll(".admin-tab-content").forEach(t => t.style.display = "none");
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(tabId).style.display = "block";
  btn.classList.add("active");
}

function toggleNewCatInput() {
  const v = val("admCategory");
  document.getElementById("admNewCategory").style.display = v === "__NEW__" ? "block" : "none";
}

function getAllBrands() {
  return [...new Set([
    ...siteData.settings.filter(s => s.type === "brand").map(s => s.name),
    ...siteData.products.map(p => p.brand)
  ])].filter(Boolean);
}

function getAllCategories() {
  return [...new Set([
    //...defaultCategories,
    ...siteData.settings.filter(s => s.type === "category").map(s => s.name),
    ...siteData.products.map(p => p.category)
  ])].filter(Boolean);
}

function renderSelectOptions() {
  const brandSel = document.getElementById("admBrand");
  const catSel = document.getElementById("admCategory");
  const keepBrand = brandSel.value;
  const keepCat = catSel.value;

  const brands = getAllBrands();
  const categories = getAllCategories();

  brandSel.innerHTML = brands.length
    ? brands.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join("")
    : `<option value="">請先至「品牌/類別」新增品牌</option>`;

  catSel.innerHTML = categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("") +
    `<option value="__NEW__">+ 新增自訂類別...</option>`;

  if (keepBrand && brands.includes(keepBrand)) brandSel.value = keepBrand;
  if (keepCat && (categories.includes(keepCat) || keepCat === "__NEW__")) catSel.value = keepCat;

  document.getElementById("bannerProduct").innerHTML =
    `<option value="">不指定（點擊前往全部商品）</option>` +
    siteData.products.map(p => `<option value="product:${esc(p.id)}">[${esc(p.brand)} / ${esc(p.category)}] ${esc(p.name)}</option>`).join("");
}

// ================= API 呼叫 =================
async function postApi(payload) {
  const pwd = val("adminPwd").trim();
  if (!pwd) {
    alert("請先在右上方輸入後台管理密碼！");
    return { success: false };
  }
  payload.password = pwd;

  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    // Apps Script 出錯時會回傳 HTML 頁面（常見原因：檔案太大、未授權、未重新部署）
    throw new Error("伺服器回應異常（可能是圖片太大、Apps Script 未授權或未重新部署）");
  }

  if (!json.success && json.message === "管理密碼錯誤") {
    sessionStorage.removeItem("adminPwd");
    alert("管理密碼錯誤，請重新輸入！");
  }
  return json;
}

// ================= 圖片壓縮：最長邊 1600px =================
// PNG 保留 PNG（保留透明背景），其他轉 JPEG
function prepareImage(file, maxSize = 1600, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);

      const isPng = file.type === "image/png";
      const mimeType = isPng ? "image/png" : "image/jpeg";
      const dataUrl = canvas.toDataURL(mimeType, quality);
      const baseName = file.name.replace(/\.[^.]+$/, "");
      const ext = isPng ? "png" : "jpg";

      resolve({
        base64Data: dataUrl.split(",")[1],
        mimeType,
        fileName: `${baseName}.${ext}`
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("無法讀取此圖片格式，請改用 JPG 或 PNG"));
    };
    img.src = url;
  });
}

async function uploadOneImage(action, file, namePrefix, extra) {
  const img = await prepareImage(file);
  const res = await postApi({
    action,
    data: {
      base64Data: img.base64Data,
      fileName: namePrefix + img.fileName,
      mimeType: img.mimeType,
      ...(extra || {})
    }
  });
  if (!res.success) throw new Error(res.message || "圖片上傳失敗");
  return res.imageUrl;
}

// ================= 1. 上架 / 編輯產品 =================
function editProduct(id) {
  const p = siteData.products.find(x => String(x.id) === String(id));
  if (!p) return;

  // 品牌、類別若不在選單內先補進去
  const brandSel = document.getElementById("admBrand");
  if (p.brand && ![...brandSel.options].some(o => o.value === p.brand)) {
    brandSel.insertAdjacentHTML("beforeend", `<option value="${esc(p.brand)}">${esc(p.brand)}</option>`);
  }
  const catSel = document.getElementById("admCategory");
  if (p.category && ![...catSel.options].some(o => o.value === p.category)) {
    catSel.insertAdjacentHTML("afterbegin", `<option value="${esc(p.category)}">${esc(p.category)}</option>`);
  }

  setVal("prodId", p.id);
  setVal("prodImg", p.image || "");
  setVal("prodDetailImg", p.description || "");
  brandSel.value = p.brand;
  catSel.value = p.category;
  toggleNewCatInput();
  setVal("admName", p.name);
  setVal("admImageFile", "");
  setVal("admDetailImageFile", "");

  const nameEl = document.getElementById("editingProdName");
  const bannerEl = document.getElementById("prodEditBanner");
  if (nameEl) nameEl.textContent = p.name;
  if (bannerEl) bannerEl.classList.remove("hidden");

  document.getElementById("btnSaveProduct").textContent = "儲存修改（不換圖可不選檔案）";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetProductForm() {
  ["prodId", "prodImg", "prodDetailImg", "admName", "admNewCategory", "admImageFile", "admDetailImageFile"]
    .forEach(id => setVal(id, ""));
  const bannerEl = document.getElementById("prodEditBanner");
  if (bannerEl) bannerEl.classList.add("hidden");
  document.getElementById("btnSaveProduct").textContent = "上傳圖片並儲存產品";
  toggleNewCatInput();
}

async function submitProductWithUpload() {
  const id = val("prodId");
  const isEdit = Boolean(id);
  const brand = val("admBrand");
  const catSelect = val("admCategory");
  const newCat = val("admNewCategory").trim();
  const category = catSelect === "__NEW__" ? newCat : catSelect;
  const name = val("admName").trim();
  const thumbInput = document.getElementById("admImageFile");
  const detailInput = document.getElementById("admDetailImageFile");

  if (!brand) return alert("請先選擇或新增品牌！");
  if (!category) return alert("請選擇或輸入類別名稱！");
  if (!name) return alert("請輸入產品名稱！");
  if (!isEdit && !thumbInput.files.length) return alert("請選擇「產品小圖」！");
  if (!isEdit && !detailInput.files.length) return alert("請選擇「產品介紹圖片」！");

  const btn = document.getElementById("btnSaveProduct");
  const originalText = btn.textContent;
  btn.disabled = true;

  try {
    if (catSelect === "__NEW__" && newCat) {
      const r = await postApi({ action: "addSetting", type: "category", name: newCat });
      if (!r.success) throw new Error(r.message || "新增類別失敗");
    }

    let thumbUrl = val("prodImg");
    let detailUrl = val("prodDetailImg");

    if (thumbInput.files.length) {
      btn.textContent = "⏳ (1/3) 正在上傳產品小圖...";
      thumbUrl = await uploadOneImage("uploadImage", thumbInput.files[0], "thumb_", { brand, category });
    }
    if (detailInput.files.length) {
      btn.textContent = "⏳ (2/3) 正在上傳產品介紹圖片...";
      detailUrl = await uploadOneImage("uploadImage", detailInput.files[0], "detail_", { brand, category });
    }

    btn.textContent = "⏳ (3/3) 正在寫入 Google Sheets...";
    const saveRes = await postApi({
      action: "saveProduct",
      data: {
        id,
        brand,
        category,
        name,
        price: "",
        image: thumbUrl,
        specs: "",
        description: detailUrl,
        status: "active"
      }
    });

    if (!saveRes.success) throw new Error(saveRes.message);

    alert(isEdit ? "✅ 產品已更新！" : `✅ 上架成功！圖片存入 Drive「${brand}/${category}」資料夾。`);
    resetProductForm();
    fetchData();
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
    btn.textContent = originalText;
  } finally {
    btn.disabled = false;
    if (!val("prodId")) btn.textContent = "上傳圖片並儲存產品";
    else btn.textContent = "儲存修改（不換圖可不選檔案）";
  }
}

// 一鍵將產品加入或移出首頁輪播 Banner
async function toggleProductBanner(productId, existingBannerId) {
  try {
    if (existingBannerId) {
      if (!confirm("確定要將此產品從首頁輪播 Banner 移除嗎？")) return;
      const res = await postApi({ action: "deleteById", sheet: "Banners", id: existingBannerId });
      if (res && res.success) fetchData();
      return;
    }

    const p = siteData.products.find(item => String(item.id) === String(productId));
    if (!p) return;

    const res = await postApi({
      action: "saveBanner",
      data: { image: p.image || "", title: p.name || "", link: "product:" + p.id }
    });
    if (res && res.success) {
      alert(`✅ 已將「${p.name}」加入首頁輪播 Banner！`);
      fetchData();
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  }
}

// ================= 2. 最新消息 =================
function previewNewsImage(input) {
  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = e => {
      document.getElementById("newsImagePreview").src = e.target.result;
      document.getElementById("newsImagePreviewWrap").classList.remove("hidden");
    };
    reader.readAsDataURL(input.files[0]);
  }
}

function clearNewsImage() {
  setVal("newsImageFile", "");
  setVal("newsExistingImage", "");
  document.getElementById("newsImagePreview").src = "";
  document.getElementById("newsImagePreviewWrap").classList.add("hidden");
}

function editNewsItem(id) {
  const newsObj = siteData.news.find(n => String(n.id) === String(id));
  if (!newsObj) return;
  setVal("newsId", newsObj.id);
  setVal("newsDate", String(newsObj.date).split("T")[0]);
  setVal("newsTitle", newsObj.title);
  setVal("newsContent", newsObj.content);
  setVal("newsImageFile", "");

  document.getElementById("editingNewsTitle").textContent = newsObj.title;
  document.getElementById("newsEditBanner").classList.remove("hidden");

  if (newsObj.image) {
    setVal("newsExistingImage", newsObj.image);
    document.getElementById("newsImagePreview").src = newsObj.image;
    document.getElementById("newsImagePreviewWrap").classList.remove("hidden");
  } else {
    clearNewsImage();
  }
}

function resetNewsForm() {
  ["newsId", "newsDate", "newsTitle", "newsContent"].forEach(id => setVal(id, ""));
  document.getElementById("newsEditBanner").classList.add("hidden");
  clearNewsImage();
}

async function submitNewsWithImage() {
  const id = val("newsId");
  const date = val("newsDate");
  const title = val("newsTitle").trim();
  const content = val("newsContent").trim();
  const fileInput = document.getElementById("newsImageFile");
  let imageUrl = val("newsExistingImage");

  if (!date || !title) return alert("請填寫日期與標題！");

  const btn = document.getElementById("btnSaveNews");
  btn.disabled = true;

  try {
    if (fileInput.files.length > 0) {
      btn.textContent = "⏳ 正在上傳消息圖片至 Drive...";
      imageUrl = await uploadOneImage("uploadNewsImage", fileInput.files[0], "");
    }

    btn.textContent = "⏳ 正在儲存消息...";
    const res = await postApi({
      action: "saveNews",
      data: { id, date, title, content, image: imageUrl }
    });

    if (res.success) {
      alert(id ? "✅ 消息與圖片已更新！" : "✅ 最新消息已發布！");
      resetNewsForm();
      fetchData();
    } else {
      throw new Error(res.message);
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "發布 / 儲存最新消息";
  }
}

// ================= 3. 首頁輪播圖上傳 =================
async function submitBannerWithUpload() {
  const title = val("bannerTitle").trim();
  const selectedProd = val("bannerProduct");
  const customLink = val("bannerLink").trim();
  const finalLink = selectedProd || customLink;

  const fileInput = document.getElementById("bannerFile");
  if (!fileInput.files.length) return alert("請先選擇輪播照片！");

  const btn = document.getElementById("btnSaveBanner");
  btn.disabled = true;
  btn.textContent = "⏳ 正在上傳至 Google Drive...";

  try {
    const imageUrl = await uploadOneImage("uploadImage", fileInput.files[0], "", {
      brand: "首頁輪播",
      category: "Banners"
    });

    const saveRes = await postApi({
      action: "saveBanner",
      data: { image: imageUrl, title, link: finalLink }
    });
    if (saveRes.success) {
      alert("✅ 輪播圖已上架！");
      setVal("bannerTitle", "");
      setVal("bannerProduct", "");
      setVal("bannerLink", "");
      fileInput.value = "";
      fetchData();
    } else {
      throw new Error(saveRes.message);
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "上傳輪播圖至 Google Drive";
  }
}

// ================= 4. 品牌、類別與經銷商 =================
async function submitSetting() {
  const type = val("setType");
  const name = val("setName").trim();
  if (!name) return alert("請輸入名稱");
  try {
    const res = await postApi({ action: "addSetting", type, name });
    if (res.success) {
      setVal("setName", "");
      fetchData();
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  }
}

async function renameSetting(type, oldName) {
  const newName = prompt("修改名稱（使用此名稱的產品會一併更新）", oldName);
  if (!newName || newName.trim() === oldName) return;
  try {
    const res = await postApi({ action: "renameSetting", type, oldName, newName: newName.trim() });
    if (res.success) {
      alert("✅ 已改名，相關產品已同步更新。");
      fetchData();
    } else if (res.message) {
      alert("❌ " + res.message);
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  }
}

async function deleteSetting(type, name) {
  if (!confirm(`確定刪除 ${name}？\n（已使用此${type === "brand" ? "品牌" : "類別"}的產品不會被刪除）`)) return;
  try {
    const res = await postApi({ action: "deleteSetting", type, name });
    if (res.success) fetchData();
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  }
}

async function deleteItem(sheet, id) {
  if (!confirm("確定刪除此筆資料？")) return;
  try {
    const res = await postApi({ action: "deleteById", sheet, id });
    if (res.success) fetchData();
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  }
}

async function submitDealer() {
  try {
    const res = await postApi({
      action: "addDealer",
      data: {
        region: val("dealerRegion"),
        name: val("dealerName"),
        phone: val("dealerPhone"),
        address: val("dealerAddr")
      }
    });
    if (res.success) {
      alert("已新增經銷商");
      ["dealerRegion", "dealerName", "dealerPhone", "dealerAddr"].forEach(id => setVal(id, ""));
      fetchData();
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  }
}

function getBannerLinkLabel(link) {
  if (!link) return "全部商品";
  if (link.startsWith("product:")) {
    const pid = link.replace("product:", "");
    const p = siteData.products.find(item => String(item.id) === pid);
    return p ? `連動產品：${esc(p.name)}` : "連動產品（已刪除）";
  }
  return "外部連結";
}

// ================= 後台列表 =================
function renderAdminLists() {
  const banners = siteData.banners || [];

  document.getElementById("admProductList").innerHTML = siteData.products.map(p => {
    const linkedBanner = banners.find(b => String(b.link) === "product:" + String(p.id));
    const isBanner = Boolean(linkedBanner);
    return `
      <div class="admin-list-item">
        <span class="adm-prod-info">
          <img src="${esc(p.image || "")}" class="adm-thumb" alt="">
          <span><strong>[${esc(p.brand)} / ${esc(p.category)}]</strong> ${esc(p.name)}</span>
        </span>
        <div class="list-item-actions">
          <button class="btn-banner ${isBanner ? "active" : ""}" onclick="toggleProductBanner('${q(p.id)}', '${isBanner ? q(linkedBanner.id) : ""}')">
            ${isBanner ? "★ 已在輪播" : "☆ 加入 Banner"}
          </button>
          <button class="btn-edit" onclick="editProduct('${q(p.id)}')">編輯</button>
          <button class="btn-del" onclick="deleteItem('Products', '${q(p.id)}')">刪除</button>
        </div>
      </div>
    `;
  }).join("") || "<p class='empty-pad'>尚無產品資料</p>";

  document.getElementById("admNewsList").innerHTML = siteData.news.map(n => `
    <div class="admin-list-item">
      <span>${n.image ? "🖼️ " : ""}<strong>[${esc(String(n.date).split("T")[0])}]</strong> ${esc(n.title)}</span>
      <div class="list-item-actions">
        <button class="btn-edit" onclick="editNewsItem('${q(n.id)}')">編輯 / 換圖</button>
        <button class="btn-del" onclick="deleteItem('News', '${q(n.id)}')">刪除</button>
      </div>
    </div>
  `).join("") || "<p class='empty-pad'>尚無最新消息</p>";

  // 品牌 / 類別：Settings 表的項目 + 只存在於產品中的項目（只能改名，不能刪除）
  const inSettings = (type, name) => siteData.settings.some(s => s.type === type && s.name === name);
  const settingRows = siteData.settings.map(s => `
    <div class="admin-list-item">
      <span>[${s.type === "brand" ? "品牌" : "類別"}] ${esc(s.name)}</span>
      <div class="list-item-actions">
        <button class="btn-edit" onclick="renameSetting('${q(s.type)}', '${q(s.name)}')">改名</button>
        <button class="btn-del" onclick="deleteSetting('${q(s.type)}', '${q(s.name)}')">刪除</button>
      </div>
    </div>
  `);

  const derivedBrands = [...new Set(siteData.products.map(p => p.brand))]
    .filter(b => b && !inSettings("brand", b));
  const derivedCats = [...new Set(siteData.products.map(p => p.category))]
    .filter(c => c && !defaultCategories.includes(c) && !inSettings("category", c));

  const derivedRows = [
    ...derivedBrands.map(b => ({ type: "brand", name: b })),
    ...derivedCats.map(c => ({ type: "category", name: c }))
  ].map(s => `
    <div class="admin-list-item">
      <span>[${s.type === "brand" ? "品牌" : "類別"}] ${esc(s.name)} <small style="color:#64748b;">（來自產品）</small></span>
      <div class="list-item-actions">
        <button class="btn-edit" onclick="renameSetting('${q(s.type)}', '${q(s.name)}')">改名</button>
      </div>
    </div>
  `);

  document.getElementById("admSettingList").innerHTML =
    [...settingRows, ...derivedRows].join("") || "<p class='empty-pad'>尚無品牌或類別</p>";

  document.getElementById("admDealerList").innerHTML = siteData.dealers.map(d => `
    <div class="admin-list-item">
      <span><strong>[${esc(d.region)}]</strong> ${esc(d.name)}</span>
      <button class="btn-del" onclick="deleteItem('Dealers', '${q(d.id)}')">刪除</button>
    </div>
  `).join("") || "<p class='empty-pad'>尚無經銷商資料</p>";

  document.getElementById("admBannerList").innerHTML = banners.map(b => `
    <div class="admin-list-item">
      <span class="adm-prod-info">
        <img src="${esc(b.image)}" style="width:72px;height:36px;object-fit:cover;border-radius:4px;">
        <span>
          <strong>${esc(b.title || "未命名輪播圖")}</strong>
          <small style="display:block;color:#64748b;">${getBannerLinkLabel(b.link)}</small>
        </span>
      </span>
      <button class="btn-del" onclick="deleteItem('Banners', '${q(b.id)}')">刪除</button>
    </div>
  `).join("") || "<p class='empty-pad'>尚無輪播圖</p>";
}
