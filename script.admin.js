const API_URL = "https://script.google.com/macros/s/AKfycbxIKermRZvjIvGkd4IiuHUQqGbHC4x4AHkcqzXlBNlmBwviaHzYNxNROwzObM0jfiY2/exec";
let siteData = { settings: [], products: [], dealers: [], news: [], banners: [] };
window.addEventListener("load", fetchData);

async function fetchData() {
  try {
    const res = await fetch(API_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    siteData = { settings:data.settings||[], products:data.products||[], dealers:data.dealers||[], news:data.news||[], banners:data.banners||[] };
    renderSelectOptions(); renderAdminLists();
  } catch (err) { console.error(err); alert("載入失敗，請確認網路或 Google Apps Script API。"); }
}
function switchAdminTab(tabId, btn) { document.querySelectorAll(".admin-tab-content").forEach(t => t.style.display="none"); document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active")); const target=document.getElementById(tabId); if(target) target.style.display="block"; if(btn) btn.classList.add("active"); }
const esc = v => String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function renderSelectOptions() {
  const brands=[...new Set([...siteData.settings.filter(s=>s.type==="brand").map(s=>s.name),...siteData.products.map(p=>p.brand)])].filter(Boolean);
  const categories=[...new Set(["球拍","球線","配件",...siteData.settings.filter(s=>s.type==="category").map(s=>s.name)])];
  const sports=[...new Set(["不分","網球","壁球","匹克球",...siteData.settings.filter(s=>s.type==="sport"||s.type==="運動").map(s=>s.name)])];
  setOptions("admBrand",brands,"請先新增品牌"); setOptions("admCategory",categories); setOptions("admSport",sports);
  const bp=document.getElementById("bannerProduct"); if(bp) bp.innerHTML='<option value="">不指定</option>'+siteData.products.map(p=>`<option value="product:${esc(p.id)}">[${esc(p.brand)}] ${esc(p.name)}</option>`).join("");
}
function setOptions(id,values,empty="") { const el=document.getElementById(id); if(!el)return; const old=el.value; el.innerHTML=values.length?values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join(""):`<option value="">${esc(empty)}</option>`; if(values.includes(old))el.value=old; }
async function postApi(payload) { const res=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(payload)}); if(!res.ok)throw new Error(`HTTP ${res.status}`); const result=await res.json(); if(result && result.success===false)throw new Error(result.message||"API 操作失敗"); return result; }
function fileToBase64(file) { return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file);}); }
function editProductItem(id) {
  const p=siteData.products.find(x=>String(x.id)===String(id));if(!p)return;
  document.getElementById("editProductId").value=p.id; document.getElementById("admBrand").value=p.brand||""; document.getElementById("admCategory").value=p.category||"球拍"; document.getElementById("admSport").value=p.sport||"不分"; document.getElementById("admPrice").value=p.price||""; document.getElementById("admName").value=p.name||""; document.getElementById("admSpecs").value=p.specs||""; document.getElementById("admStatus").checked=(!p.status||p.status==="active");
  document.getElementById("existingThumbImage").value=p.image||"";document.getElementById("existingDetailImage").value=p.description||"";document.getElementById("editingProductTitle").textContent=p.name;document.getElementById("productEditBanner").classList.remove("hidden");document.getElementById("btnSaveProduct").textContent="確認更新產品資料";window.scrollTo({top:0,behavior:"smooth"});
}
function resetProductForm() { ["editProductId","existingThumbImage","existingDetailImage","admName","admPrice","admSpecs"].forEach(id=>{const e=document.getElementById(id);if(e)e.value="";});["admImageFile","admDetailImageFile"].forEach(id=>{const e=document.getElementById(id);if(e)e.value="";});document.getElementById("admStatus").checked=true;document.getElementById("productEditBanner").classList.add("hidden");document.getElementById("btnSaveProduct").textContent="確認儲存並寫入 Google Sheets"; }
async function submitProductWithUpload() {
  const val=id=>document.getElementById(id).value;
  const id=val("editProductId"),brand=val("admBrand"),category=val("admCategory"),sport=val("admSport"),price=val("admPrice").trim(),name=val("admName").trim(),specs=val("admSpecs").trim(),status=document.getElementById("admStatus").checked?"active":"hidden";
  const thumb=document.getElementById("admImageFile"),detail=document.getElementById("admDetailImageFile");let thumbUrl=val("existingThumbImage"),detailUrl=val("existingDetailImage");if(!brand||!name)return alert("請填寫品牌與產品名稱！");
  const btn=document.getElementById("btnSaveProduct");btn.disabled=true;
  try {
    if(thumb.files.length){btn.textContent="正在上傳產品小圖...";const r=await postApi({action:"uploadImage",data:{base64Data:await fileToBase64(thumb.files[0]),fileName:thumb.files[0].name,mimeType:thumb.files[0].type,brand,category}});if(!r.success)throw new Error("產品小圖上傳失敗");thumbUrl=r.imageUrl;}
    if(detail.files.length){btn.textContent="正在上傳產品詳細介紹圖...";const r=await postApi({action:"uploadImage",data:{base64Data:await fileToBase64(detail.files[0]),fileName:detail.files[0].name,mimeType:detail.files[0].type,brand,category}});if(!r.success)throw new Error("詳細介紹圖上傳失敗");detailUrl=r.imageUrl;}
    btn.textContent="正在儲存至 Google Sheets...";await postApi({action:"saveProduct",data:{id,brand,category,sport,name,price,image:thumbUrl,specs,description:detailUrl,status}});alert(id?"產品資料更新成功！":"新產品上架成功！");resetProductForm();await fetchData();
  } catch(err){alert("發生錯誤："+err.message);} finally{btn.disabled=false;if(!document.getElementById("editProductId").value)btn.textContent="確認儲存並寫入 Google Sheets";}
}
async function quickSaveProduct(id) {
  const p=siteData.products.find(x=>String(x.id)===String(id));if(!p)return;const visible=document.getElementById(`status_${id}`).checked,bannerChecked=document.getElementById(`banner_chk_${id}`).checked,bannerId=document.getElementById(`banner_rec_id_${id}`).value,btn=document.getElementById(`btn_save_${id}`);btn.disabled=true;btn.textContent="儲存中...";
  try {await postApi({action:"saveProduct",data:{id:p.id,brand:p.brand,category:p.category,sport:p.sport,name:p.name,price:p.price,image:p.image,specs:p.specs,description:p.description,status:visible?"active":"hidden"}});
    if(bannerChecked&&!bannerId)await postApi({action:"saveBanner",data:{image:p.image||"",title:p.name||"",link:"product:"+p.id}});else if(!bannerChecked&&bannerId)await postApi({action:"deleteById",sheet:"Banners",id:bannerId});alert("變更儲存成功！");await fetchData();
  }catch(err){alert("儲存失敗："+err.message);btn.disabled=false;btn.textContent="儲存變更";}
}
async function submitSetting(){const type=document.getElementById("setType").value,name=document.getElementById("setName").value.trim();if(!name)return alert("請輸入名稱");await postApi({action:"addSetting",type,name});document.getElementById("setName").value="";alert("已新增設定");await fetchData();}
async function deleteSetting(type,name){if(!confirm(`確定刪除 ${type}: ${name}？`))return;await postApi({action:"deleteSetting",type,name});await fetchData();}
async function submitNewsWithImage(){const date=document.getElementById("newsDate").value,title=document.getElementById("newsTitle").value.trim(),content=document.getElementById("newsContent").value.trim(),file=document.getElementById("newsImageFile");if(!date||!title)return alert("請填寫日期與標題！");let image="";if(file.files.length){const r=await postApi({action:"uploadNewsImage",data:{base64Data:await fileToBase64(file.files[0]),fileName:file.files[0].name,mimeType:file.files[0].type}});if(!r.success)throw new Error("消息圖片上傳失敗");image=r.imageUrl;}await postApi({action:"saveNews",data:{date,title,content,image}});document.getElementById("newsTitle").value="";document.getElementById("newsContent").value="";file.value="";alert("最新消息發布成功！");await fetchData();}
async function submitDealer(){await postApi({action:"addDealer",data:{region:document.getElementById("dealerRegion").value,name:document.getElementById("dealerName").value,phone:document.getElementById("dealerPhone").value,address:document.getElementById("dealerAddr").value}});alert("經銷據點已新增");await fetchData();}
async function submitBannerWithUpload(){const file=document.getElementById("bannerFile");if(!file.files.length)return alert("請選擇圖片");const upload=await postApi({action:"uploadImage",data:{base64Data:await fileToBase64(file.files[0]),fileName:file.files[0].name,mimeType:file.files[0].type,brand:"首頁輪播",category:"Banners"}});if(!upload.success)throw new Error("Banner 圖片上傳失敗");await postApi({action:"saveBanner",data:{image:upload.imageUrl,title:document.getElementById("bannerTitle").value,link:document.getElementById("bannerProduct").value}});alert("輪播圖上傳成功");await fetchData();}
async function deleteItem(sheet,id){if(!confirm("確定刪除？"))return;await postApi({action:"deleteById",sheet,id});await fetchData();}
function renderAdminLists(){
  const banners=siteData.banners||[];
  document.getElementById("admProductList").innerHTML=siteData.products.map(p=>{const banner=banners.find(b=>String(b.link)==="product:"+p.id),visible=!p.status||p.status==="active";return `<div class="admin-list-item ${!visible?"is-hidden":""}"><span class="adm-prod-info"><strong>[${esc(p.brand)}/${esc(p.category)} · ${esc(p.sport||"不分")}]</strong> ${esc(p.name)} ${p.price?`(${esc(p.price)})`:""}</span><div class="admin-item-controls"><label><input type="checkbox" id="status_${esc(p.id)}" ${visible?"checked":""}> 前台顯示</label><label class="banner-check"><input type="checkbox" id="banner_chk_${esc(p.id)}" ${banner?"checked":""}> Banner</label><input type="hidden" id="banner_rec_id_${esc(p.id)}" value="${banner?esc(banner.id):""}"><button id="btn_save_${esc(p.id)}" class="btn-edit" onclick="quickSaveProduct('${esc(p.id)}')">儲存變更</button><button class="btn-edit" onclick="editProductItem('${esc(p.id)}')">編輯</button><button class="btn-del" onclick="deleteItem('Products','${esc(p.id)}')">刪除</button></div></div>`;}).join("")||"<p class='empty-pad'>尚無產品資料</p>";
  document.getElementById("admSettingList").innerHTML=siteData.settings.map(s=>`<div class="admin-list-item"><span>[${esc(s.type)}] ${esc(s.name)}</span><button class="btn-del" onclick="deleteSetting('${esc(s.type)}','${esc(s.name)}')">刪除</button></div>`).join("")||"<p class='empty-pad'>尚無自訂設定</p>";
  document.getElementById("admNewsList").innerHTML=siteData.news.map(n=>`<div class="admin-list-item"><span>${esc(n.title)}</span><button class="btn-del" onclick="deleteItem('News','${esc(n.id)}')">刪除</button></div>`).join("")||"<p class='empty-pad'>尚無消息</p>";
  document.getElementById("admDealerList").innerHTML=siteData.dealers.map(d=>`<div class="admin-list-item"><span>[${esc(d.region)}] ${esc(d.name)}</span><button class="btn-del" onclick="deleteItem('Dealers','${esc(d.id)}')">刪除</button></div>`).join("")||"<p class='empty-pad'>尚無經銷商</p>";
  document.getElementById("admBannerList").innerHTML=banners.map(b=>`<div class="admin-list-item"><span><img src="${esc(b.image)}" width="60" alt="" style="vertical-align:middle;margin-right:10px">${esc(b.title||"輪播圖")}</span><button class="btn-del" onclick="deleteItem('Banners','${esc(b.id)}')">刪除</button></div>`).join("")||"<p class='empty-pad'>尚無輪播圖</p>";
}
