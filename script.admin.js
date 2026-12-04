const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";
let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };

window.onload = () => fetchData();

async function fetchData() {
  try {
    const res = await fetch(API_URL);
    siteData = await res.json();
    renderSelectOptions();
    renderAdminLists();
  } catch (err) { alert("載入失敗"); }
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
  const brands = [...new Set([...siteData.settings.filter(s => s.type === "brand").map(s => s.name), ...siteData.products.map(p => p.brand)])].filter(Boolean);
  document.getElementById("admBrand").innerHTML = brands.length ? brands.map(b => `<option value="${b}">${b}</option>`).join("") : `<option value="">請先新增品牌</option>`;
  document.getElementById("bannerProduct").innerHTML = `<option value="">不指定</option>` + siteData.products.map(p => `<option value="product:${p.id}">[${p.brand}] ${p.name}</option>`).join("");
}

async function postApi(payload) {
  const res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
  return await res.json();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function submitProductWithUpload() {
  const brand = document.getElementById("admBrand").value;
  const catSelect = document.getElementById("admCategory").value;
  const newCat = document.getElementById("admNewCategory").value.trim();
  const category = catSelect === "__NEW__" ? newCat : catSelect;
  const sport = document.getElementById("admSport").value;
  const price = document.getElementById("admPrice").value.trim();
  const name = document.getElementById("admName").value.trim();
  const specs = document.getElementById("admSpecs").value.trim();
  const thumbInput = document.getElementById("admImageFile");
  const detailInput = document.getElementById("admDetailImageFile");

  if (!brand || !name || !thumbInput.files.length || !detailInput.files.length) return alert("請完整填寫必填欄位與上傳兩張圖片！");

  const btn = document.getElementById("btnSaveProduct");
  btn.disabled = true;

  try {
    if (catSelect === "__NEW__" && newCat) await postApi({ action: "addSetting", type: "category", name: newCat });

    const thumbRes = await postApi({ action: "uploadImage", data: { base64Data: await fileToBase64(thumbInput.files[0]), fileName: thumbInput.files[0].name, mimeType: thumbInput.files[0].type, brand, category } });
    const detailRes = await postApi({ action: "uploadImage", data: { base64Data: await fileToBase64(detailInput.files[0]), fileName: detailInput.files[0].name, mimeType: detailInput.files[0].type, brand, category } });

    await postApi({ action: "saveProduct", data: { brand, category, sport, name, price, image: thumbRes.imageUrl, specs, description: detailRes.imageUrl, status: "active" } });
    alert("✅ 產品上架成功！");
    fetchData();
  } catch (err) { alert("❌ " + err.message); }
  finally { btn.disabled = false; btn.textContent = "上傳圖片並儲存產品"; }
}

async function toggleProductBanner(productId, existingBannerId) {
  if (existingBannerId) {
    await postApi({ action: "deleteById", sheet: "Banners", id: existingBannerId });
    fetchData();
    return;
  }
  const p = siteData.products.find(item => String(item.id) === String(productId));
  if (!p) return;
  await postApi({ action: "saveBanner", data: { image: p.image || "", title: p.name || "", link: "product:" + p.id } });
  fetchData();
}

async function submitSetting() {
  const type = document.getElementById("setType").value;
  const name = document.getElementById("setName").value.trim();
  if (!name) return;
  await postApi({ action: "addSetting", type, name });
  fetchData();
}

async function submitDealer() {
  await postApi({ action: "addDealer", data: { region: document.getElementById("dealerRegion").value, name: document.getElementById("dealerName").value, phone: document.getElementById("dealerPhone").value, address: document.getElementById("dealerAddr").value } });
  alert("已新增");
  fetchData();
}

async function submitBannerWithUpload() {
  const fileInput = document.getElementById("bannerFile");
  if (!fileInput.files.length) return alert("請選擇圖片");
  const uploadRes = await postApi({ action: "uploadImage", data: { base64Data: await fileToBase64(fileInput.files[0]), fileName: fileInput.files[0].name, mimeType: fileInput.files[0].type, brand: "首頁輪播", category: "Banners" } });
  await postApi({ action: "saveBanner", data: { image: uploadRes.imageUrl, title: document.getElementById("bannerTitle").value, link: document.getElementById("bannerProduct").value } });
  alert("輪播圖上傳成功");
  fetchData();
}

async function deleteItem(sheet, id) {
  if (!confirm("確定刪除？")) return;
  await postApi({ action: "deleteById", sheet, id });
  fetchData();
}

function renderAdminLists() {
  const banners = siteData.banners || [];
  document.getElementById("admProductList").innerHTML = siteData.products.map(p => {
    const lb = banners.find(b => String(b.link) === "product:" + p.id);
    return `<div class="admin-list-item"><span><strong>[${p.brand}/${p.category} - ${p.sport || '不分'}]</strong> ${p.name} ${p.price ? '('+p.price+')' : ''}</span><div><button class="btn-banner ${lb ? 'active' : ''}" onclick="toggleProductBanner('${p.id}', '${lb ? lb.id : ''}')">${lb ? '★ 已在輪播' : '☆ 加入 Banner'}</button><button class="btn-del" onclick="deleteItem('Products', '${p.id}')">刪除</button></div></div>`;
  }).join("") || "尚無產品";

  document.getElementById("admSettingList").innerHTML = siteData.settings.map(s => `<div class="admin-list-item"><span>[${s.type}] ${s.name}</span><button class="btn-del" onclick="deleteSetting('${s.type}', '${s.name}')">刪除</button></div>`).join("") || "尚無設定";
  document.getElementById("admBannerList").innerHTML = banners.map(b => `<div class="admin-list-item"><span><img src="${b.image}" width="60" style="vertical-align:middle;margin-right:10px;">${b.title || '輪播圖'}</span><button class="btn-del" onclick="deleteItem('Banners', '${b.id}')">刪除</button></div>`).join("") || "尚無輪播圖";
}
