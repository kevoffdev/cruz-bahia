import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const BUCKET = "product-images";
const CART_KEY = "futbolstore_cart_v1";
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(n || 0);
const categoryNames = {all:"Productos",botines:"Botines",f11:"Botines F11",zapatillas:"Zapatillas",ojotas:"Ojotas",ofertas:"Ofertas"};
let products = [], cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
let activeCategory="all", activeBrand="all", searchTerm="", currentSession=null, selectedExistingImages=[], routeChanging=false, activeProductId=null;

function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400);}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function isOffer(p){return Number(p.old_price)>Number(p.price);}
function imageUrl(path){return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;}
function productImages(p){return Array.isArray(p.images)?p.images:[];}
function saveCart(){localStorage.setItem(CART_KEY,JSON.stringify(cart));}
function setStatus(message){$("admin-status").textContent=message;}

async function loadProducts(){
  const {data,error}=await supabase.from("products").select("*").eq("active",true).order("created_at",{ascending:false});
  if(error){console.error(error);toast("No se pudo cargar el catálogo");return;}
  products=data||[];renderProducts();renderCart();
}
function normalizeText(value=""){
 return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
}
function filteredProducts(){
 const query=normalizeText(searchTerm);
 let list=products.filter(p=>p.active!==false).filter(p=>{
  const categoryOk=activeCategory==="all"||(activeCategory==="ofertas"?isOffer(p):p.category===activeCategory);
  const brandOk=activeBrand==="all"||normalizeText(p.brand)===normalizeText(activeBrand);
  const searchable=normalizeText([p.name,p.brand,categoryNames[p.category]||p.category,p.description,p.sizes].filter(Boolean).join(" "));
  const searchOk=!query||searchable.includes(query);
  return categoryOk&&brandOk&&searchOk;
 });
 const sort=$("sort-select").value;
 if(sort==="low")list.sort((a,b)=>a.price-b.price);
 if(sort==="high")list.sort((a,b)=>b.price-a.price);
 if(sort==="name")list.sort((a,b)=>a.name.localeCompare(b.name));
 if(sort==="featured")list.sort((a,b)=>Number(b.featured)-Number(a.featured));
 return list;
}
function renderProducts(){
 const list=filteredProducts();
 $("products-title").textContent=categoryNames[activeCategory].toUpperCase();
 $("products-eyebrow").textContent=activeCategory==="ofertas"?"PRECIOS ESPECIALES":"SELECCIÓN DE LA TIENDA";
 $("product-count").textContent=`${list.length} PRODUCTOS`;
 $("product-grid").innerHTML=list.map(p=>{
  const imgs=productImages(p), first=imgs[0]?imageUrl(imgs[0]):"";
  return `<article class="product-card" data-product="${escapeHtml(p.id)}" tabindex="0" role="link" aria-label="Ver detalles de ${escapeHtml(p.name)}">
   <div class="product-image">${first?`<img src="${escapeHtml(first)}" alt="${escapeHtml(p.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'">`:""}<span class="product-placeholder" ${first?'style="display:none"':""}>${escapeHtml((p.brand||"").toUpperCase())}</span>
    ${imgs.length>1?`<span class="photo-count">${imgs.length} FOTOS</span>`:""}
    ${isOffer(p)?'<span class="product-tag">OFERTA</span>':p.featured?'<span class="product-tag">DESTACADO</span>':""}
    <button class="add-btn" data-add="${p.id}" aria-label="Agregar al carrito">+</button>
   </div>
   <div class="product-info"><div class="product-brand">${escapeHtml(p.brand)} · ${escapeHtml(categoryNames[p.category]||p.category)}</div><div class="product-name">${escapeHtml(p.name)}</div>
    <div class="price-row"><span class="price">${money(p.price)}</span>${isOffer(p)?`<span class="old-price">${money(p.old_price)}</span>`:""}</div>
    <div class="product-sizes">${p.sizes?`Talles: ${escapeHtml(p.sizes)}`:"Consultá talles disponibles"}</div>
   </div></article>`;
 }).join("");
 $("empty-state").classList.toggle("hidden",list.length!==0);
 $("product-grid").classList.toggle("hidden",list.length===0);
}
function setCategory(category){
 activeCategory=category;activeBrand="all";
 document.querySelectorAll(".main-nav a").forEach(a=>a.classList.toggle("active",a.dataset.category===category));
 document.querySelectorAll("#brand-filters .chip").forEach(b=>b.classList.toggle("active",b.dataset.brand==="all"));
 renderProducts();
 document.querySelector(".main-nav")?.classList.remove("open");
 $("products-section").scrollIntoView({behavior:"smooth",block:"start"});
}
document.querySelectorAll("[data-category]").forEach(el=>el.addEventListener("click",()=>setCategory(el.dataset.category)));
document.querySelectorAll("#brand-filters .chip").forEach(el=>el.addEventListener("click",()=>{
 activeBrand=el.dataset.brand;document.querySelectorAll("#brand-filters .chip").forEach(b=>b.classList.toggle("active",b===el));renderProducts();
}));
$("search-toggle").addEventListener("click",()=>{
 document.querySelector(".main-nav")?.classList.remove("open");
 $("products-section").scrollIntoView({behavior:"smooth",block:"start"});
 window.setTimeout(()=>$("search-input").focus({preventScroll:true}),250);
});
$("search-input").addEventListener("input",e=>{searchTerm=e.target.value;renderProducts();});
$("search-clear").addEventListener("click",()=>{$("search-input").value="";searchTerm="";renderProducts();$("search-input").focus();});
$("sort-select").addEventListener("change",renderProducts);
$("reset-filters").addEventListener("click",()=>{activeCategory="all";activeBrand="all";searchTerm="";$("search-input").value="";document.querySelectorAll("#brand-filters .chip").forEach(b=>b.classList.toggle("active",b.dataset.brand==="all"));document.querySelectorAll(".main-nav a").forEach(a=>a.classList.toggle("active",a.dataset.category==="all"));renderProducts();});
$("product-grid").addEventListener("click",e=>{
 const btn=e.target.closest("[data-add]");
 if(btn){addToCart(btn.dataset.add);return;}
 const card=e.target.closest("[data-product]");
 if(card)showProductDetail(card.dataset.product);
});
$("product-grid").addEventListener("keydown",e=>{
 if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-product]")){
  e.preventDefault();showProductDetail(e.target.dataset.product);
 }
});

function renderProductDetail(p){
 const images=productImages(p), first=images[0]?imageUrl(images[0]):"";
 const sizes=String(p.sizes||"").split(/[,;]+/).map(size=>size.trim()).filter(Boolean);
 const category=categoryNames[p.category]||p.category||"Producto";
 $("product-detail-content").innerHTML=`
  <section class="detail-layout" aria-label="Detalles del producto">
   <div class="detail-gallery">
    <div class="detail-main-image">${first?`<img id="detail-main-image" src="${escapeHtml(first)}" alt="${escapeHtml(p.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">`:""}<div class="detail-placeholder" ${first?'style="display:none"':""}>${escapeHtml((p.brand||"").toUpperCase())}</div>${images.length>1?`<span class="detail-photo-count">${images.length} FOTOS</span>`:""}</div>
    ${images.length>1?`<div class="detail-thumbnails" aria-label="Fotos del producto">${images.map((path,index)=>`<button class="detail-thumbnail${index===0?" active":""}" type="button" data-detail-image="${index}" aria-label="Ver foto ${index+1}" aria-current="${index===0?"true":"false"}"><img src="${escapeHtml(imageUrl(path))}" alt=""></button>`).join("")}</div>`:""}
   </div>
   <div class="detail-copy">
    <p class="eyebrow">${escapeHtml((p.brand||"").toUpperCase())} · ${escapeHtml(category.toUpperCase())}</p>
    ${isOffer(p)?'<span class="detail-offer">PRECIO DE REFERENCIA · OFERTA</span>':""}
    <h1>${escapeHtml(p.name)}</h1>
    <div class="detail-price-row"><strong>${money(p.price)}</strong>${isOffer(p)?`<span>${money(p.old_price)}</span>`:""}</div>
    <p class="detail-disclaimer">Precio y disponibilidad informativos. Consultá con la tienda para confirmar los datos.</p>
    <div class="detail-rule"></div>
    <div class="detail-specs">
     <div><span>CATEGORÍA</span><strong>${escapeHtml(category)}</strong></div>
     <div><span>MARCA</span><strong>${escapeHtml(p.brand||"—")}</strong></div>
     <div><span>DISPONIBILIDAD</span><strong>${Number(p.stock)>0?"Disponible":"Consultar"}</strong></div>
    </div>
    <div class="detail-sizes"><h2>TALLES</h2>${sizes.length?`<div class="detail-size-list">${sizes.map(size=>`<span>${escapeHtml(size)}</span>`).join("")}</div>`:'<p>Consultá los talles disponibles.</p>'}</div>
    <div class="detail-description"><h2>DESCRIPCIÓN</h2><p>${escapeHtml(p.description||"Sin descripción adicional. Consultá con la tienda para más información.")}</p></div>
    <p class="detail-note">Esta ficha es solo una referencia visual y no confirma stock ni realiza una compra.</p>
   </div>
  </section>`;
}
async function showProductDetail(id,{updateRoute=true}={}){
 const p=products.find(item=>String(item.id)===String(id)&&item.active!==false);
 if(!p){toast("No encontramos ese producto");showStore();return false;}
 activeProductId=p.id;
 renderProductDetail(p);
 $("store-view").classList.add("hidden");$("admin-view").classList.add("hidden");$("product-detail-view").classList.remove("hidden");
 closeLogin();document.querySelector(".main-nav")?.classList.remove("open");
 document.title=`${p.name} | FÚTBOL STORE`;
 if(updateRoute)setRoute(`product/${encodeURIComponent(p.id)}`);
 window.scrollTo(0,0);
 return true;
}
$("product-detail-view").addEventListener("click",e=>{
 const thumb=e.target.closest("[data-detail-image]");
 if(!thumb)return;
 const p=products.find(item=>String(item.id)===String(activeProductId));
 if(!p)return;
 const index=Number(thumb.dataset.detailImage), path=productImages(p)[index];
 if(!path)return;
 const image=$("detail-main-image");
 if(image){image.src=imageUrl(path);image.style.display="block";image.nextElementSibling.style.display="none";}
 document.querySelectorAll(".detail-thumbnail").forEach(button=>{
  const active=button===thumb;button.classList.toggle("active",active);button.setAttribute("aria-current",String(active));
 });
});
$("detail-back").addEventListener("click",()=>showStore());

function addToCart(id){
 const p=products.find(x=>x.id===id);if(!p||p.stock<1){toast("Producto sin stock");return;}
 const item=cart.find(x=>x.id===id);if(item){if(item.qty>=p.stock){toast("No hay más unidades disponibles");return;}item.qty++;}
 else cart.push({id,qty:1});saveCart();renderCart();toast("Agregado al carrito");
}
function renderCart(){
 cart=cart.filter(x=>products.some(p=>p.id===x.id));$("cart-count").textContent=cart.reduce((n,x)=>n+x.qty,0);
 $("cart-items").innerHTML=cart.length?cart.map(item=>{const p=products.find(x=>x.id===item.id);return `<div class="cart-item"><div class="cart-thumb">${escapeHtml((p.brand||"").slice(0,3).toUpperCase())}</div><div><strong>${escapeHtml(p.name)}</strong><small>${money(p.price)} · ${money(p.price*item.qty)}</small><div class="qty-controls"><button data-qty="${p.id}" data-delta="-1">−</button><span>${item.qty}</span><button data-qty="${p.id}" data-delta="1">+</button></div></div><button class="text-btn" data-remove="${p.id}">✕</button></div>`}).join(""):'<div class="empty-state"><span>♧</span><h3>EL CARRITO ESTÁ VACÍO</h3><p>Sumá productos para empezar.</p></div>';
 $("cart-total").textContent=money(cart.reduce((sum,x)=>sum+products.find(p=>p.id===x.id).price*x.qty,0));saveCart();
}
$("cart-items").addEventListener("click",e=>{
 const qty=e.target.closest("[data-qty]"),remove=e.target.closest("[data-remove]");
 if(remove)cart=cart.filter(x=>x.id!==remove.dataset.remove);
 if(qty){const item=cart.find(x=>x.id===qty.dataset.qty),p=products.find(x=>x.id===qty.dataset.qty);if(item){item.qty+=Number(qty.dataset.delta);if(item.qty<=0)cart=cart.filter(x=>x.id!==qty.dataset.qty);if(item&&p&&item.qty>p.stock)item.qty=p.stock;}}
 renderCart();
});
function openCart(){$("cart-drawer").classList.add("open");$("drawer-backdrop").classList.remove("hidden");}
function closeCart(){$("cart-drawer").classList.remove("open");$("drawer-backdrop").classList.add("hidden");}
$("cart-toggle").addEventListener("click",openCart);$("cart-close").addEventListener("click",closeCart);$("drawer-backdrop").addEventListener("click",closeCart);
$("checkout").addEventListener("click",()=>{
 if(!cart.length){toast("Tu carrito está vacío");return;}
 const lines=cart.map(x=>{const p=products.find(y=>y.id===x.id);return `• ${p.name} x${x.qty} - ${money(p.price*x.qty)}`;});
 const total=cart.reduce((s,x)=>s+products.find(p=>p.id===x.id).price*x.qty,0);
 window.open(`https://wa.me/?text=${encodeURIComponent(`Hola! Quiero consultar por estos productos:\n${lines.join("\n")}\nTotal estimado: ${money(total)}`)}`,"_blank");
});

// Navegación por hash: permite recargar el panel si se está en #admin,
// pero volver a la tienda deja #store para no reabrir ADMIN automáticamente.
function openLogin(){$("login-backdrop").classList.remove("hidden");$("login-error").textContent="";$("login-password").value="";}
function closeLogin(){$("login-backdrop").classList.add("hidden");}
function isAdmin(user){return user?.app_metadata?.role==="admin";}
function setRoute(route){
 const hash=`#${route}`;
 if(location.hash!==hash){routeChanging=true;location.hash=hash;}
}
async function showAdmin({updateRoute=true}={}){
 const {data:{session},error}=await supabase.auth.getSession();
 if(error||!session){openLogin();return false;}
 if(!isAdmin(session.user)){toast("Esta cuenta no tiene permisos de administrador");await supabase.auth.signOut();openLogin();return false;}
 currentSession=session;closeLogin();$("store-view").classList.add("hidden");$("product-detail-view").classList.add("hidden");$("admin-view").classList.remove("hidden");
 document.querySelector(".main-nav")?.classList.remove("open");
 $("admin-user-label").textContent=session.user.email||"Administrador";
 if(updateRoute)setRoute("admin");
 await loadAdminProducts();window.scrollTo(0,0);
 return true;
}
function showStore({updateRoute=true}={}){
 activeProductId=null;
 $("admin-view").classList.add("hidden");$("product-detail-view").classList.add("hidden");$("store-view").classList.remove("hidden");
 closeLogin();document.querySelector(".main-nav")?.classList.remove("open");
 document.title="FÚTBOL STORE | Botines & Sneakers";
 if(updateRoute)setRoute("store");
 window.scrollTo(0,0);
}
$("admin-open").addEventListener("click",async()=>{
 const {data:{session}}=await supabase.auth.getSession();
 if(session&&isAdmin(session.user))await showAdmin();else openLogin();
});
$("back-store").addEventListener("click",()=>showStore());
$("login-close").addEventListener("click",closeLogin);
$("login-backdrop").addEventListener("click",e=>{if(e.target===$("login-backdrop"))closeLogin();});
$("login-form").addEventListener("submit",async e=>{
 e.preventDefault();const btn=$("login-submit");btn.disabled=true;btn.textContent="INGRESANDO...";
 const {data,error}=await supabase.auth.signInWithPassword({email:$("login-email").value.trim(),password:$("login-password").value});
 btn.disabled=false;btn.textContent="INICIAR SESIÓN ↗";
 if(error){$("login-error").textContent="No se pudo iniciar sesión. Revisá el correo y la contraseña.";return;}
 if(!isAdmin(data.user)){$("login-error").textContent="La cuenta no tiene permisos de administrador.";await supabase.auth.signOut();return;}
 closeLogin();await showAdmin();
});
$("admin-logout").addEventListener("click",async()=>{
 await supabase.auth.signOut();currentSession=null;resetForm();showStore();toast("Sesión cerrada");
});
$("mobile-menu").addEventListener("click",()=>document.querySelector(".main-nav").classList.toggle("open"));
document.querySelectorAll(".main-nav a").forEach(a=>a.addEventListener("click",()=>document.querySelector(".main-nav").classList.remove("open")));
window.addEventListener("hashchange",async()=>{
 if(routeChanging){routeChanging=false;return;}
 if(location.hash==="#admin")await showAdmin({updateRoute:false});
 else if(location.hash.startsWith("#product/")){
  let id="";
  try{id=decodeURIComponent(location.hash.slice("#product/".length));}catch{showStore({updateRoute:false});return;}
  await showProductDetail(id,{updateRoute:false});
 }
 else showStore({updateRoute:false});
});

async function loadAdminProducts(){
 const {data,error}=await supabase.from("products").select("*").order("created_at",{ascending:false});
 if(error){setStatus("Error cargando inventario: "+error.message);return;}
 products=data||[];renderAdmin();renderProducts();renderCart();setStatus("Conectado a Supabase. Los cambios se guardan en la nube.");
}
function renderAdmin(){
 $("stat-products").textContent=products.length;$("stat-stock").textContent=products.reduce((s,p)=>s+Number(p.stock),0);$("stat-offers").textContent=products.filter(isOffer).length;
 const q=$("admin-search").value.toLowerCase();
 $("admin-table").innerHTML=products.filter(p=>normalizeText(p.name).includes(normalizeText(q))||normalizeText(p.brand).includes(normalizeText(q))).map(p=>`<tr><td class="table-product">${escapeHtml(p.name)}<br><small>${escapeHtml(p.brand)} · ${escapeHtml(categoryNames[p.category])}</small></td><td>${money(p.price)}</td><td>${p.stock}</td><td>${isOffer(p)?"Sí":"—"}</td><td><div class="table-actions"><button data-edit="${p.id}">Editar</button><button class="delete-btn" data-delete="${p.id}">Borrar</button></div></td></tr>`).join("")||'<tr><td colspan="5">No hay productos cargados.</td></tr>';
}
$("admin-search").addEventListener("input",renderAdmin);
$("admin-table").addEventListener("click",async e=>{
 const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
 if(edit)loadProduct(edit.dataset.edit);
 if(del){const p=products.find(x=>x.id===del.dataset.delete);if(p&&confirm(`¿Eliminar "${p.name}" del catálogo?`)){await deleteProduct(p);}}
});

function renderImagePreview(){
 const urls=selectedExistingImages.map(path=>({path,url:imageUrl(path),existing:true}));
 const files=[...($("p-images").files||[])].map(file=>({name:file.name,url:URL.createObjectURL(file),existing:false}));
 $("image-preview").innerHTML=[...urls,...files].map((img,i)=>`<div class="preview-thumb"><img src="${img.url}" alt="Foto ${i+1}"><span>${img.existing?"Guardada":"Nueva"}</span></div>`).join("");
}
$("p-images").addEventListener("change",renderImagePreview);
function resetForm(){
 $("product-form").reset();$("product-id").value="";$("p-stock").value=1;selectedExistingImages=[];$("image-preview").innerHTML="";
 $("form-title").textContent="AGREGAR PRODUCTO";$("save-product").textContent="GUARDAR PRODUCTO ↗";$("cancel-edit").classList.add("hidden");
}
function loadProduct(id){
 const p=products.find(x=>x.id===id);if(!p)return;
 $("product-id").value=p.id;$("p-name").value=p.name;$("p-brand").value=p.brand;$("p-category").value=p.category;
 $("p-price").value=p.price;$("p-old-price").value=p.old_price||"";$("p-stock").value=p.stock;$("p-sizes").value=p.sizes||"";
 $("p-description").value=p.description||"";$("p-featured").checked=!!p.featured;
 selectedExistingImages=[...productImages(p)];$("p-images").value="";renderImagePreview();
 $("form-title").textContent="EDITAR PRODUCTO";$("save-product").textContent="ACTUALIZAR PRODUCTO ↗";$("cancel-edit").classList.remove("hidden");$("product-form").scrollIntoView({behavior:"smooth"});
}
$("cancel-edit").addEventListener("click",resetForm);

async function uploadProductImages(files, productId){
 const paths=[];
 for(const file of files){
  if(!file.type.startsWith("image/"))throw new Error(`El archivo ${file.name} no es una imagen.`);
  if(file.size>8*1024*1024)throw new Error(`${file.name} supera el límite de 8 MB.`);
  const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
  const path=`${productId}/${crypto.randomUUID()}.${ext}`;
  const {error}=await supabase.storage.from(BUCKET).upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
  if(error)throw error;paths.push(path);
 }
 return paths;
}
async function deleteProduct(p){
 const {error}=await supabase.from("products").delete().eq("id",p.id);
 if(error){toast("No se pudo eliminar: "+error.message);return;}
 if(productImages(p).length)await supabase.storage.from(BUCKET).remove(productImages(p));
 products=products.filter(x=>x.id!==p.id);renderAdmin();renderProducts();renderCart();toast("Producto eliminado");
}
$("product-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const id=$("product-id").value||crypto.randomUUID(), old=products.find(x=>x.id===id);
 const btn=$("save-product");btn.disabled=true;btn.textContent="GUARDANDO...";
 try{
  const newPaths=await uploadProductImages([...($("p-images").files||[])],id);
  const p={name:$("p-name").value.trim(),brand:$("p-brand").value,category:$("p-category").value,
   price:Number($("p-price").value),old_price:Number($("p-old-price").value)||0,stock:Number($("p-stock").value),
   sizes:$("p-sizes").value.trim(),description:$("p-description").value.trim(),featured:$("p-featured").checked,
   images:[...selectedExistingImages,...newPaths],active:true};
  if(!p.name||p.price<=0||p.stock<0)throw new Error("Revisá los datos del producto.");
  const {error}=await supabase.from("products").upsert(old?{...p,id}:{...p,id});
  if(error)throw error;
  const removed=old?productImages(old).filter(path=>!p.images.includes(path)):[];
  if(removed.length)await supabase.storage.from(BUCKET).remove(removed);
  resetForm();await loadAdminProducts();toast(old?"Producto actualizado":"Producto agregado");
 }catch(err){console.error(err);toast(err.message||"No se pudo guardar el producto");}
 finally{btn.disabled=false;btn.textContent=$("product-id").value?"ACTUALIZAR PRODUCTO ↗":"GUARDAR PRODUCTO ↗";}
});

supabase.auth.onAuthStateChange((event,session)=>{
 currentSession=session;
 if(event==="SIGNED_OUT"&&!$("admin-view").classList.contains("hidden"))showStore();
});
(async()=>{
 if(!SUPABASE_URL||SUPABASE_URL.includes("TU_PROYECTO")||!SUPABASE_ANON_KEY||SUPABASE_ANON_KEY.includes("TU_ANON")){
  setStatus("Falta configurar supabase-config.js. La tienda todavía no está conectada.");
 }else{
  await loadProducts();
  const {data:{session}}=await supabase.auth.getSession();
  if(location.hash==="#admin"){
   if(session&&isAdmin(session.user))await showAdmin({updateRoute:false});
   else{showStore({updateRoute:false});if(session)toast("Esta cuenta no tiene permisos de administrador");}
  }else if(location.hash.startsWith("#product/")){
   let id="";
   try{id=decodeURIComponent(location.hash.slice("#product/".length));}catch{}
   if(id)await showProductDetail(id,{updateRoute:false});else showStore({updateRoute:false});
  }else showStore({updateRoute:false});
 }
 if("serviceWorker" in navigator){
  navigator.serviceWorker.register("./sw.js").catch(console.warn);
 }
})();
