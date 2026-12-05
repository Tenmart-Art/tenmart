// 在 renderSelectOptions() 裡面補上右側新品篩選的品牌下拉選單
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

// 專門渲染右側「新品上市」卡片的清單與勾選互動
async function quickToggleNewProduct(id) {
  const p = siteData.products.find(item => String(item.id) === String(id));
  if (!p) return;

  const isNewChecked = document.getElementById(`tab_new_chk_${id}`).checked;
  const btn = document.getElementById(`btn_new_save_${id}`);
  btn.textContent = "儲存中...";
  btn.disabled = true;

  try {
    await postApi({ 
      action: "saveProduct", 
      data: { 
        id: p.id, 
        brand: p.brand, 
        category: p.category, 
        sport: p.sport, 
        name: p.name, 
        price: p.price, 
        image: p.image, 
        specs: p.specs, 
        description: p.description, 
        status: p.status || "active",
        isNew: isNewChecked ? "true" : "false"
      } 
    });

    alert("✅ 新品上市狀態更新成功！");
    fetchData();
  } catch (err) {
    alert("❌ 儲存失敗：" + err.message);
    btn.textContent = "儲存";
    btn.disabled = false;
  }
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

// 在 renderAdminLists() 的結尾順便呼叫 renderNewProductsAdmin()
// 讓切換到分頁 4 時右側卡片也能同步載入
