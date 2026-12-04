window.addEventListener('DOMContentLoaded', () => {
  const pwd = sessionStorage.getItem('adminPwd');
  if (!pwd) { location.href = 'index.html'; return; }
  document.getElementById('adminPwd').value = pwd;
  fetchData();
});

const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";

let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };
const defaultCategories = ["球拍", "球線", "其他"];

window.onload = () => {
  const pwd = sessionStorage.getItem("adminPwd");
  if (!pwd) { location.href = "index.html"; return; }
  document.getElementById("adminPwd").value = pwd;
  fetchData();
};
function editProduct(id) {
  const p = siteData.products.find(x => String(x.id) === String(id));
  if (!p) return;
  document.getElementById("prodId").value = p.id;
  document.getElementById("prodImg").value = p.image || "";
  document.getElementById("prodDetailImg").value = p.description || "";
  document.getElementById("admBrand").value = p.brand;
  document.getElementById("admCategory").value = p.category;
  document.getElementById("admName").value = p.name;
  document.getElementById("btnSaveProduct").textContent = "儲存修改（不換圖可不選檔案）";
  window.scrollTo({ top: 0, behavior: "smooth" });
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
  const val = document.getElementById("admCategory").value;
  document.getElementById("admNewCategory").style.display = val === "__NEW__" ? "block" : "none";
}

function renderSelectOptions() {
  const brands = [...new Set([
    ...siteData.settings.filter(s => s.type === "brand").map(s => s.name),
    ...siteData.products.map(p => p.brand)
  ])].filter(Boolean);

  const categories = [...new Set([
    ...defaultCategories,
    ...siteData.settings.filter(s => s.type === "category").map(s => s.name),
    ...siteData.products.map(p => p.category)
  ])].filter(Boolean);

  document.getElementById("admBrand").innerHTML = brands.length
    ? brands.map(b => `<option value="${b}">${b}</option>`).join("")
    : `<option value="">請先至「品牌/類別」新增品牌</option>`;

  document.getElementById("admCategory").innerHTML = categories.map(c => `<option value="${c}">${c}</option>`).join("") +
    `<option value="__NEW__">+ 新增自訂類別...</option>`;

  document.getElementById("bannerProduct").innerHTML =
    `<option value="">不指定（點擊前往全部商品）</option>` +
    siteData.products.map(p => `<option value="product:${p.id}">[${p.brand || ''} / ${p.category || ''}] ${p.name}</option>`).join("");
}

async function postApi(payload) {
  const pwd = document.getElementById("adminPwd").value.trim();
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
  const json = await res.json();
  if (!json.success && json.message === "管理密碼錯誤") {
    alert("管理密碼錯誤，請重新確認！");
  }
  return json;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// 1. 上架產品（上傳小圖 + 介紹圖片 -> 寫入 Google Sheets）
async function submitProductWithUpload() {
  const brand = document.getElementById("admBrand").value;
  const catSelect = document.getElementById("admCategory").value;
  const newCat = document.getElementById("admNewCategory").value.trim();
  const category = catSelect === "__NEW__" ? newCat : catSelect;

  const name = document.getElementById("admName").value.trim();
  const thumbInput = document.getElementById("admImageFile");
  const detailInput = document.getElementById("admDetailImageFile");

  if (!brand) return alert("請先選擇或新增品牌！");
  if (!category) return alert("請選擇或輸入類別名稱！");
  if (!name) return alert("請輸入產品名稱！");
  if (!thumbInput.files.length) return alert("請選擇「產品小圖」！");
  if (!detailInput.files.length) return alert("請選擇「產品介紹圖片」！");

  const btn = document.getElementById("btnSaveProduct");
  btn.disabled = true;

  try {
    if (catSelect === "__NEW__" && newCat) {
      await postApi({ action: "addSetting", type: "category", name: newCat });
    }

    btn.textContent = "⏳ (1/3) 正在上傳產品小圖至 Google Drive...";
    const thumbFile = thumbInput.files[0];
    const thumbBase64 = await fileToBase64(thumbFile);
    const thumbRes = await postApi({
      action: "uploadImage",
      data: { base64Data: thumbBase64, fileName: "thumb_" + thumbFile.name, mimeType: thumbFile.type, brand, category }
    });
    if (!thumbRes.success) throw new Error(thumbRes.message || "產品小圖上傳失敗");

    btn.textContent = "⏳ (2/3) 正在上傳產品介紹圖片至 Google Drive...";
    const detailFile = detailInput.files[0];
    const detailBase64 = await fileToBase64(detailFile);
    const detailRes = await postApi({
      action: "uploadImage",
      data: { base64Data: detailBase64, fileName: "detail_" + detailFile.name, mimeType: detailFile.type, brand, category }
    });
    if (!detailRes.success) throw new Error(detailRes.message || "產品介紹圖片上傳失敗");

    btn.textContent = "⏳ (3/3) 正在寫入 Google Sheets...";
    const saveRes = await postApi({
      action: "saveProduct",
      data: {
        brand,
        category,
        name,
        price: "",
        image: thumbRes.imageUrl,
        specs: "",
        description: detailRes.imageUrl,
        status: "active"
      }
    });

    if (saveRes.success) {
      alert(`✅ 上架成功！已寫入 Google Sheets，圖片存入 Drive「${brand}/${category}」資料夾。`);
      document.getElementById("admName").value = "";
      document.getElementById("admNewCategory").value = "";
      thumbInput.value = "";
      detailInput.value = "";
      fetchData();
    } else {
      throw new Error(saveRes.message);
    }
  } catch (err) {
    alert("❌ 發生錯誤：" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "上傳圖片並儲存產品";
  }
}

// 一鍵將產品加入或移出首頁輪播 Banner
async function toggleProductBanner(productId, existingBannerId) {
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
    data: {
      image: p.image || "",
      title: p.name || "",
      link: "product:" + p.id
    }
  });
  if (res && res.success) {
    alert(`✅ 已將「${p.name}」加入首頁輪播 Banner！`);
    fetchData();
  }
}

// 2. 最新消息圖片預覽、編輯與上傳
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
  document.getElementById("newsImageFile").value = "";
  document.getElementById("newsExistingImage").value = "";
  document.getElementById("newsImagePreview").src = "";
  document.getElementById("newsImagePreviewWrap").classList.add("hidden");
}

function editNewsItem(id) {
  const newsObj = siteData.news.find(n => String(n.id) === String(id));
  if (!newsObj) return;
  document.getElementById("newsId").value = newsObj.id;
  document.getElementById("newsDate").value = String(newsObj.date).split('T')[0];
  document.getElementById("newsTitle").value = newsObj.title;
  document.getElementById("newsContent").value = newsObj.content;
  document.getElementById("newsImageFile").value = "";

  document.getElementById("editingNewsTitle").textContent = newsObj.title;
  document.getElementById("newsEditBanner").classList.remove("hidden");

  if (newsObj.image) {
    document.getElementById("newsExistingImage").value = newsObj.image;
    document.getElementById("newsImagePreview").src = newsObj.image;
    document.getElementById("newsImagePreviewWrap").classList.remove("hidden");
  } else {
    clearNewsImage();
  }
}

function resetNewsForm() {
  ["newsId", "newsDate", "newsTitle", "newsContent"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("newsEditBanner").classList.add("hidden");
  clearNewsImage();
}

async function submitNewsWithImage() {
  const id = document.getElementById("newsId").value;
  const date = document.getElementById("newsDate").value;
  const title = document.getElementById("newsTitle").value.trim();
  const content = document.getElementById("newsContent").value.trim();
  const fileInput = document.getElementById("newsImageFile");
  let imageUrl = document.getElementById("newsExistingImage").value;

  if (!date || !title) return alert("請填寫日期與標題！");

  const btn = document.getElementById("btnSaveNews");
  btn.disabled = true;

  try {
    if (fileInput.files.length > 0) {
      btn.textContent = "⏳ 正在上傳消息圖片至 Drive...";
      const file = fileInput.files[0];
      const base64Data = await fileToBase64(file);
      const uploadRes = await postApi({
        action: "uploadNewsImage",
        data: { base64Data, fileName: file.name, mimeType: file.type }
      });
      if (!uploadRes.success) throw new Error(uploadRes.message || "消息圖片上傳失敗");
      imageUrl = uploadRes.imageUrl;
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

// 3. 首頁輪播圖上傳
async function submitBannerWithUpload() {
  const title = document.getElementById("bannerTitle").value.trim();
  const selectedProd = document.getElementById("bannerProduct").value;
  const customLink = document.getElementById("bannerLink").value.trim();
  const finalLink = selectedProd || customLink;

  const fileInput = document.getElementById("bannerFile");
  if (!fileInput.files.length) return alert("請先選擇輪播照片！");

  const btn = document.getElementById("btnSaveBanner");
  btn.disabled = true;
  btn.textContent = "⏳ 正在上傳至 Google Drive...";

  try {
    const file = fileInput.files[0];
    const base64Data = await fileToBase64(file);
    const uploadRes = await postApi({
      action: "uploadImage",
      data: { base64Data, fileName: file.name, mimeType: file.type, brand: "首頁輪播", category: "Banners" }
    });
    if (!uploadRes.success) throw new Error(uploadRes.message || "上傳失敗");

    const saveRes = await postApi({
      action: "saveBanner",
      data: { image: uploadRes.imageUrl, title, link: finalLink }
    });
    if (saveRes.success) {
      alert("✅ 輪播圖已上架！");
      document.getElementById("bannerTitle").value = "";
      document.getElementById("bannerProduct").value = "";
      document.getElementById("bannerLink").value = "";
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

// 4. 品牌、類別與經銷商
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
    ["dealerRegion", "dealerName", "dealerPhone", "dealerAddr"].forEach(id => document.getElementById(id).value = "");
    fetchData();
  }
}

function getBannerLinkLabel(link) {
  if (!link) return "全部商品";
  if (link.startsWith("product:")) {
    const pid = link.replace("product:", "");
    const p = siteData.products.find(item => String(item.id) === pid);
    return p ? `連動產品：${p.name}` : "連動產品（已刪除）";
  }
  return "外部連結";
}
async function renameSetting(type, oldName) {
  const newName = prompt("修改名稱", oldName);
  if (!newName || newName.trim() === oldName) return;
  const res = await postApi({ action: "renameSetting", type, oldName, newName: newName.trim() });
  if (res.success) fetchData();
}
function renderAdminLists() {
  const banners = siteData.banners || [];

  document.getElementById("admProductList").innerHTML = siteData.products.map(p => {
    const linkedBanner = banners.find(b => String(b.link) === "product:" + String(p.id));
    const isBanner = Boolean(linkedBanner);
    return `
      <div class="admin-list-item">
        <span class="adm-prod-info">
          <img src="${p.image || ''}" class="adm-thumb" alt="">
          <span><strong>[${p.brand} / ${p.category}]</strong> ${p.name}</span>
        </span>
        <div class="list-item-actions">
          <button class="btn-banner ${isBanner ? 'active' : ''}" onclick="toggleProductBanner('${p.id}', '${isBanner ? linkedBanner.id : ''}')">
            ${isBanner ? '★ 已在輪播' : '☆ 加入 Banner'}
          </button>
          <button class="btn-del" onclick="deleteItem('Products', '${p.id}')">刪除</button>
        </div>
      </div>
    `;
  }).join("") || "<p class='empty-pad'>尚無產品資料</p>";

  document.getElementById("admNewsList").innerHTML = siteData.news.map(n => `
    <div class="admin-list-item">
      <span>${n.image ? '🖼️ ' : ''}<strong>[${String(n.date).split('T')[0]}]</strong> ${n.title}</span>
      <div class="list-item-actions">
        <button class="btn-edit" onclick="editNewsItem('${n.id}')">編輯 / 換圖</button>
        <button class="btn-del" onclick="deleteItem('News', '${n.id}')">刪除</button>
      </div>
    </div>
  `).join("") || "<p class='empty-pad'>尚無最新消息</p>";

  document.getElementById("admSettingList").innerHTML = siteData.settings.map(s => `
    <div class="admin-list-item">
      <span>[${s.type === 'brand' ? '品牌' : '類別'}] ${s.name}</span>
      <button class="btn-edit" onclick="renameSetting('${s.type}', '${s.name}')">改名</button>
<button class="btn-del" onclick="deleteSetting('${s.type}', '${s.name}')">刪除</button>
    </div>
  `).join("") || "<p class='empty-pad'>尚無品牌或類別</p>";

  document.getElementById("admDealerList").innerHTML = siteData.dealers.map(d => `
    <div class="admin-list-item">
      <span><strong>[${d.region}]</strong> ${d.name}</span>
      <button class="btn-del" onclick="deleteItem('Dealers', '${d.id}')">刪除</button>
    </div>
  `).join("") || "<p class='empty-pad'>尚無經銷商資料</p>";

  document.getElementById("admBannerList").innerHTML = banners.map(b => `
    <div class="admin-list-item">
      <span class="adm-prod-info">
        <img src="${b.image}" style="width:72px;height:36px;object-fit:cover;border-radius:4px;">
        <span>
          <strong>${b.title || '未命名輪播圖'}</strong>
          <small style="display:block;color:#64748b;">${getBannerLinkLabel(b.link)}</small>
        </span>
      </span>
      <button class="btn-del" onclick="deleteItem('Banners', '${b.id}')">刪除</button>
    </div>
  `).join("") || "<p class='empty-pad'>尚無輪播圖</p>";
}
