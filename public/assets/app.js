
(() => {
  const $ = (s,r=document)=>r.querySelector(s);
  const $$ = (s,r=document)=>Array.from(r.querySelectorAll(s));
  const KEYS = {
    users:"hi_users_v1",
    session:"hi_session_v1",
    candidates:"hi_candidates_v1",
    fields:"hi_fields_v1",
    audit:"hi_audit_v1",
    last:"hi_last_section_v1"
  };

  const SCORE_MAX = {1:2,2:1,3:1,4:1,5:1,6:1,7:2,8:1};
  const nowISO = ()=>new Date().toISOString();
  const fmtDT = (iso)=>{ try{ return new Date(iso).toLocaleString('ar-BH',{hour12:true}); }catch{return iso;} };

  const DEFAULT_FIELDS = [
    { key:"name", label:"الاسم", type:"text", locked:true },
    { key:"nid", label:"الرقم الوطني", type:"text", locked:true },
    { key:"age", label:"العمر", type:"text", locked:true },
    { key:"interviewer", label:"اسم المقابل", type:"text", locked:true },

    { key:"mic", label:"جودة المايك", type:"select", options:["0","1","2"], locked:true },
    { key:"hours", label:"عدد ساعات التواجد", type:"text", locked:false },

    { key:"previous_job", label:"وظيفة سابقة", type:"select",
      options:["_","عاطل","كهرب","تكسي","قمامه","سطحه","عدل","شرطه","مطعم","ورشه","منجم","تدوير","خياطه"], locked:false },
    { key:"criminal", label:"سجل إجرامي", type:"select", options:["لا","نعم","غير واضح"], locked:false },
    { key:"experience", label:"خبرة بالمجال", type:"select", options:["0","1","2"], locked:false },
    { key:"license", label:"رخصة", type:"select", options:["لا","نعم","غير واضح"], locked:false },
    { key:"tattoos", label:"وشوم", type:"select", options:["لا","نعم","غير واضح"], locked:false },
    { key:"police_intent", label:"نية الذهاب للشرطة", type:"select", options:["لا","نعم","غير واضح"], locked:false },
    { key:"no_objection", label:"شهادة عدم ممانعة", type:"select", options:["لا","نعم","غير واضح"], locked:false },
    { key:"paramedic", label:"مسعف سابق", type:"select", options:["لا","نعم","غير واضح"], locked:false },
  ];

  // ---------- storage ----------
  const load = (k,fb)=>{ try{ const r=localStorage.getItem(k); return r?JSON.parse(r):fb; }catch{return fb;} };
  const save = (k,v)=>localStorage.setItem(k, JSON.stringify(v));
  const seed = ()=>{
    if(!load(KEYS.users,null)){
      save(KEYS.users,[{username:"admin",password:"admin",role:"super",createdAt:nowISO()}]);
    }
    if(!load(KEYS.fields,null)) save(KEYS.fields, DEFAULT_FIELDS);
    if(!load(KEYS.candidates,null)) save(KEYS.candidates, []);
    if(!load(KEYS.audit,null)) save(KEYS.audit, []);
  };

  const escapeHtml = (s)=>String(s??"").replace(/[&<>"']/g,c=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const toast = (t,m)=>{
    const host=$("#toastHost");
    const el=document.createElement("div");
    el.className="toast";
    el.innerHTML=`<div><div class="t">${escapeHtml(t)}</div><div class="m">${escapeHtml(m||"")}</div></div><button class="iconBtn">✕</button>`;
    el.querySelector("button").addEventListener("click",()=>el.remove());
    host.appendChild(el);
    setTimeout(()=>el.remove(), 2600);
  };

  const openModal=(id)=>{ const m=document.getElementById(id); if(!m) return; m.classList.add("open"); m.setAttribute("aria-hidden","false"); };
  const closeModal=(id)=>{ const m=document.getElementById(id); if(!m) return; m.classList.remove("open"); m.setAttribute("aria-hidden","true"); };

  const getSession=()=>load(KEYS.session,null);
  const setSession=(s)=>save(KEYS.session,s);
  const clearSession=()=>localStorage.removeItem(KEYS.session);

  const roleLabel=(r)=>({super:"Super Admin",manager:"مدير متقدم",reviewer:"مراجع",reader:"قارئ"}[r]||r||"");
  const canAdmin=(u)=>u && (u.role==="super" || u.role==="manager");
  const canReview=(u)=>u && (u.role==="super" || u.role==="manager" || u.role==="reviewer");

  const auditAdd=(action,details={})=>{
    const a=load(KEYS.audit,[]);
    const s=getSession();
    a.unshift({at:nowISO(),by:s?.username||"system",action,details});
    save(KEYS.audit,a);
    renderAudit();
  };

  // ---------- auth ----------
  const login=()=>{
    const u=($("#loginUsername").value||"").trim();
    const p=($("#loginPassword").value||"").trim();
    if(!u || !p) return toast("تنبيه","أدخل اسم المستخدم وكلمة المرور");
    const users=load(KEYS.users,[]);
    const user=users.find(x=>x.username===u && x.password===p);
    if(!user) return toast("خطأ","بيانات الدخول غير صحيحة");
    setSession({username:user.username,role:user.role,at:nowISO()});
    auditAdd("login",{username:user.username});
    showShell();
  };

  const logout=()=>{
    const s=getSession();
    if(s) auditAdd("logout",{username:s.username});
    clearSession();
    $("#screenShell").classList.add("hidden");
    $("#screenLogin").classList.remove("hidden");
    $("#userPill").classList.add("hidden");
    toast("تم","تم تسجيل الخروج");
  };

  const applyRoleVisibility=()=>{
    const s=getSession();
    const users=load(KEYS.users,[]);
    const me=users.find(u=>u.username===s?.username);
    const show=canAdmin(me);
    const adminBtn=$(`.navBtn[data-section="admin"]`);
    const ctrlBtn=$(`.navBtn[data-section="control"]`);
    const audBtn=$(`.navBtn[data-section="audit"]`);
    if(adminBtn) adminBtn.style.display=show?"":"none";
    if(ctrlBtn) ctrlBtn.style.display=show?"":"none";
    if(audBtn) audBtn.style.display=show?"":"none";
    const last=load(KEYS.last,"dashboard");
    if(!show && ["admin","control","audit"].includes(last)) save(KEYS.last,"dashboard");
  };

  const showShell=()=>{
    $("#screenLogin").classList.add("hidden");
    $("#screenShell").classList.remove("hidden");
    const s=getSession();
    $("#userPill").textContent=`${s.username} • ${roleLabel(s.role)}`;
    $("#userPill").classList.remove("hidden");
    applyRoleVisibility();
    renderAll();
    setSection(load(KEYS.last,"dashboard"));
  };

  // ---------- sections ----------
  const setSection=(name)=>{
    $$(".section").forEach(x=>x.classList.add("hidden"));
    const el=$(`#section-${name}`);
    if(el) el.classList.remove("hidden");
    save(KEYS.last,name);
  };

  // ---------- candidates ----------
  let page=1;
  const PER_PAGE=9;
  let currentId=null;

  const genId=()=>`c_${Math.random().toString(36).slice(2,9)}_${Date.now()}`;
  const getCandidates=()=>load(KEYS.candidates,[]);
  const setCandidates=(v)=>save(KEYS.candidates,v);

  const statusLabel=(s)=>s==="accepted"?"مقبول":s==="rejected"?"مرفوض":"قيد المراجعة";
  const sumScore=(sc={})=>{ let t=0; for(let i=1;i<=8;i++) t+=Number(sc[i]||0); return t; };

  const filtered=()=>{
    const q=($("#searchCandidates").value||"").trim().toLowerCase();
    const list=getCandidates();
    if(!q) return list;
    return list.filter(c=>(c.name||"").toLowerCase().includes(q)||(c.nid||"").toLowerCase().includes(q));
  };

  const renderCandidates=()=>{
    const grid=$("#candidatesGrid");
    if(!grid) return;
    grid.innerHTML="";
    const list=filtered();
    const totalPages=Math.max(1, Math.ceil(list.length/PER_PAGE));
    if(page>totalPages) page=totalPages;
    $("#pageNow").textContent=String(page);
    $("#pageTotal").textContent=String(totalPages);

    const items=list.slice((page-1)*PER_PAGE, (page-1)*PER_PAGE+PER_PAGE);
    if(!items.length){
      grid.innerHTML=`<div class="card"><div class="muted">لا يوجد مرشحين حالياً. اضغط "إضافة مرشح".</div></div>`;
      return;
    }
    for(const c of items){
      const el=document.createElement("div");
      el.className="cCard";
      el.innerHTML=`
        <div class="cTop">
          <div>
            <div class="cName">${escapeHtml(c.name||"—")}</div>
            <div class="muted tiny">${escapeHtml(c.nid||"")} • العمر: ${escapeHtml(String(c.age||""))}</div>
            <div class="muted tiny">المقابل: ${escapeHtml(c.interviewer||"")}</div>
          </div>
          <div class="badge ${(c.finalStatus||"pending")}">${statusLabel(c.finalStatus||"pending")}</div>
        </div>
        <div class="row" style="margin-top:12px;justify-content:space-between">
          <button class="btn ghost" data-action="openCandidate" data-id="${c.id}"><span class="i">👁️</span> عرض التفاصيل</button>
          <div class="muted tiny">مجموع: <b>${sumScore(c.scores||{})}</b></div>
        </div>`;
      grid.appendChild(el);
    }
  };

  const renderDashboard=()=>{
    const list=getCandidates();
    $("#statTotal").textContent=String(list.length);
    $("#statAccepted").textContent=String(list.filter(x=>x.finalStatus==="accepted").length);
    $("#statRejected").textContent=String(list.filter(x=>x.finalStatus==="rejected").length);
    const recent=[...list].sort((a,b)=>(b.updatedAt||"").localeCompare(a.updatedAt||"")).slice(0,5);
    const host=$("#recentList");
    host.innerHTML="";
    if(!recent.length){ host.innerHTML=`<div class="muted">لا يوجد بيانات بعد.</div>`; return; }
    for(const c of recent){
      const el=document.createElement("div");
      el.className="item";
      el.innerHTML=`
        <div class="meta">
          <div class="title">${escapeHtml(c.name||"—")} <span class="badge ${(c.finalStatus||"pending")}">${statusLabel(c.finalStatus||"pending")}</span></div>
          <div class="sub">${escapeHtml(c.nid||"")} • آخر تعديل: ${fmtDT(c.updatedAt||c.createdAt||nowISO())}</div>
        </div>
        <div class="btnRow"><button class="btn ghost" data-action="openCandidate" data-id="${c.id}">عرض</button></div>`;
      host.appendChild(el);
    }
  };

  const openAddCandidate=()=>{
    const s=getSession();
    $("#candInterviewer").value=s?.username||"";
    $("#candName").value=""; $("#candNid").value=""; $("#candAge").value="";
    openModal("modalAddCandidate");
  };

  const addCandidate=()=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]);
    const me=users.find(u=>u.username===s.username);
    if(!canReview(me)) return toast("غير مسموح","لا تملك صلاحية الإضافة");

    const name=($("#candName").value||"").trim();
    const nid=($("#candNid").value||"").trim();
    const age=($("#candAge").value||"").trim();
    if(!name || !nid) return toast("تنبيه","أدخل الاسم والرقم الوطني");
    const list=getCandidates();
    const c={id:genId(),name,nid,age,interviewer:s.username,createdAt:nowISO(),updatedAt:nowISO(),
             finalStatus:"pending",scores:{},values:{mic:"0"},pros:"",notes:"",photo:null};
    list.unshift(c); setCandidates(list);
    auditAdd("candidate_add",{name,nid});
    closeModal("modalAddCandidate");
    renderAll();
    toast("تم","تم إضافة المرشح");
  };

  // ---------- fields ----------
  let editingFieldKey=null;
  const normalizeKey=(label)=>{
    const k=(label||"").trim().toLowerCase().replace(/\s+/g,"_").replace(/[^\u0600-\u06FFa-z0-9_]/g,"");
    return k || ("f_"+Math.random().toString(36).slice(2,7));
  };

  const migrateKey=(oldKey,newKey)=>{
    const cs=getCandidates();
    cs.forEach(c=>{
      c.values=c.values||{};
      if(Object.prototype.hasOwnProperty.call(c.values, oldKey)){
        c.values[newKey]=c.values[oldKey];
        delete c.values[oldKey];
      }
    });
    setCandidates(cs);
  };

  const renderFields=()=>{
    const host=$("#fieldsList");
    if(!host) return;
    host.innerHTML="";
    const fields=load(KEYS.fields, DEFAULT_FIELDS);
    for(const f of fields){
      const el=document.createElement("div");
      el.className="item";
      const optCount=f.type==="select" ? (f.options||[]).length : "—";
      el.innerHTML=`
        <div class="meta">
          <div class="title">${escapeHtml(f.label)} ${f.locked?'<span class="badge pending">ثابت</span>':''}</div>
          <div class="sub">النوع: ${escapeHtml(f.type)} • خيارات: ${escapeHtml(optCount)} • key: ${escapeHtml(f.key)}</div>
        </div>
        <div class="btnRow">
          <button class="btn ghost" data-action="editField" data-key="${escapeHtml(f.key)}" ${f.locked?'disabled':''}>تعديل</button>
          <button class="btn danger" data-action="deleteField" data-key="${escapeHtml(f.key)}" ${f.locked?'disabled':''}>حذف</button>
        </div>`;
      host.appendChild(el);
    }
  };

  const clearField=()=>{
    $("#fieldName").value=""; $("#fieldKey").value=""; $("#fieldType").value="text"; $("#fieldOptions").value="";
    editingFieldKey=null;
  };

  const saveField=()=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!canAdmin(me)) return toast("غير مسموح","لا تملك صلاحية التحكم");
    const label=($("#fieldName").value||"").trim();
    const type=($("#fieldType").value||"text").trim();
    const keyIn=($("#fieldKey").value||"").trim();
    const optionsText=($("#fieldOptions").value||"").trim();
    if(!label) return toast("تنبيه","اسم الحقل مطلوب");
    const key=keyIn || normalizeKey(label);
    const options= type==="select" ? optionsText.split("\n").map(x=>x.trim()).filter(Boolean) : [];
    if(type==="select" && !options.length) return toast("تنبيه","أضف خيارات للقائمة");
    const fields=load(KEYS.fields, DEFAULT_FIELDS);

    if(editingFieldKey){
      const f=fields.find(x=>x.key===editingFieldKey);
      if(!f || f.locked) return toast("تنبيه","لا يمكن تعديل الحقول الثابتة");
      if(key!==editingFieldKey && fields.some(x=>x.key===key)) return toast("خطأ","المفتاح مستخدم");
      if(key!==editingFieldKey) migrateKey(editingFieldKey, key);
      f.key=key; f.label=label; f.type=type; f.options=options;
      auditAdd("field_edit",{key});
      toast("تم","تم تعديل الحقل");
    }else{
      if(fields.some(x=>x.key===key)) return toast("خطأ","المفتاح موجود");
      fields.push({key,label,type,options,locked:false});
      auditAdd("field_add",{key});
      toast("تم","تمت إضافة الحقل");
    }
    save(KEYS.fields, fields);
    clearField();
    renderFields();
    if(currentId) renderCandidateModal(currentId);
  };

  const editField=(key)=>{
    const fields=load(KEYS.fields, DEFAULT_FIELDS);
    const f=fields.find(x=>x.key===key);
    if(!f || f.locked) return toast("تنبيه","هذا حقل ثابت");
    editingFieldKey=key;
    $("#fieldName").value=f.label;
    $("#fieldKey").value=f.key;
    $("#fieldType").value=f.type;
    $("#fieldOptions").value=(f.options||[]).join("\n");
    toast("تعديل","تم تحميل بيانات الحقل");
  };

  const confirm=(title,text,onYes)=>{
    $("#confirmTitle").textContent=title;
    $("#confirmText").textContent=text;
    openModal("modalConfirm");
    const yes=$("#confirmYes");
    const handler=()=>{ closeModal("modalConfirm"); onYes?.(); yes.removeEventListener("click",handler); };
    yes.addEventListener("click",handler,{once:true});
  };

  const deleteField=(key)=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!canAdmin(me)) return toast("غير مسموح","لا تملك صلاحية");
    const fields=load(KEYS.fields, DEFAULT_FIELDS);
    const f=fields.find(x=>x.key===key);
    if(!f || f.locked) return toast("تنبيه","لا يمكن حذف هذا الحقل");
    confirm("حذف حقل",`هل أنت متأكد من حذف الحقل: ${f.label} ؟`,()=>{
      save(KEYS.fields, fields.filter(x=>x.key!==key));
      const cs=getCandidates();
      cs.forEach(c=>{ if(c.values) delete c.values[key]; });
      setCandidates(cs);
      auditAdd("field_delete",{key});
      renderFields(); renderCandidates(); if(currentId) renderCandidateModal(currentId);
      toast("تم","تم حذف الحقل");
    });
  };

  // ---------- users (admin) ----------
  const renderUsers=()=>{
    const host=$("#usersTable"); if(!host) return;
    host.innerHTML="";
    const users=load(KEYS.users,[]);
    for(const u of users){
      const el=document.createElement("div");
      el.className="item";
      el.innerHTML=`
        <div class="meta">
          <div class="title">${escapeHtml(u.username)}</div>
          <div class="sub">الدور: ${escapeHtml(roleLabel(u.role))}</div>
        </div>
        <div class="btnRow">
          <button class="btn ghost" data-action="editUser" data-username="${escapeHtml(u.username)}">تعديل</button>
          <button class="btn danger" data-action="deleteUser" data-username="${escapeHtml(u.username)}">حذف</button>
        </div>`;
      host.appendChild(el);
    }
  };

  const addUser=()=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!canAdmin(me)) return toast("غير مسموح","لا تملك صلاحية الإدارة");
    const username=($("#newUserName").value||"").trim();
    const password=($("#newUserPass").value||"").trim();
    const role=($("#newUserRole").value||"manager").trim();
    if(!username || !password) return toast("تنبيه","أدخل اسم المستخدم وكلمة المرور");
    if(users.some(u=>u.username===username)) return toast("خطأ","اسم المستخدم موجود");
    users.push({username,password,role,createdAt:nowISO()});
    save(KEYS.users,users);
    auditAdd("user_add",{username});
    $("#newUserName").value=""; $("#newUserPass").value="";
    renderUsers();
    toast("تم","تمت إضافة المستخدم");
  };

  const editUser=(username)=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!canAdmin(me)) return toast("غير مسموح","لا تملك صلاحية");
    const target=users.find(u=>u.username===username);
    if(!target) return toast("خطأ","المستخدم غير موجود");

    // lightweight editor using confirm modal HTML
    $("#confirmTitle").textContent="تعديل المستخدم";
    $("#confirmText").innerHTML=`
      <div class="field"><label>اسم المستخدم</label><input id="editUName" value="${escapeHtml(target.username)}"></div>
      <div class="field"><label>كلمة المرور الجديدة</label><input id="editUPass" type="password" placeholder="اتركها فارغة للإبقاء"></div>
      <div class="field"><label>الدور</label>
        <select id="editURole">
          <option value="manager">مدير متقدم</option>
          <option value="reviewer">مراجع</option>
          <option value="reader">قارئ</option>
          <option value="super">Super Admin</option>
        </select>
      </div>`;
    openModal("modalConfirm");
    setTimeout(()=>{ const sel=$("#editURole"); if(sel) sel.value=target.role; },0);

    const yes=$("#confirmYes");
    const handler=()=>{
      const newName=($("#editUName").value||"").trim();
      const newPass=($("#editUPass").value||"").trim();
      const newRole=($("#editURole").value||"").trim();
      if(!newName) return toast("تنبيه","اسم المستخدم مطلوب");
      if(newName!==target.username && users.some(u=>u.username===newName)) return toast("خطأ","اسم المستخدم مستخدم");
      const old=target.username;
      target.username=newName;
      if(newPass) target.password=newPass;
      target.role=newRole;
      save(KEYS.users,users);
      if(s.username===old) setSession({username:newName,role:newRole,at:s.at});
      auditAdd("user_edit",{from:old,to:newName,role:newRole});
      closeModal("modalConfirm");
      renderUsers();
      applyRoleVisibility();
      $("#userPill").textContent=`${getSession().username} • ${roleLabel(getSession().role)}`;
      toast("تم","تم حفظ التعديل");
      yes.removeEventListener("click",handler);
    };
    yes.addEventListener("click",handler,{once:true});
  };

  const deleteUser=(username)=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!canAdmin(me)) return toast("غير مسموح","لا تملك صلاحية");
    if(username==="admin") return toast("تنبيه","لا يمكن حذف admin");
    confirm("حذف مستخدم",`هل أنت متأكد من حذف المستخدم: ${username}؟`,()=>{
      save(KEYS.users, users.filter(u=>u.username!==username));
      auditAdd("user_delete",{username});
      renderUsers();
      toast("تم","تم حذف المستخدم");
    });
  };

  // ---------- candidate modal ----------
  const renderFieldControl=(f,val,locked)=>{
    const w=document.createElement("div");
    w.className="field";
    w.innerHTML=`<label>${escapeHtml(f.label)}</label>`;
    let input;
    if(f.type==="select"){
      input=document.createElement("select");
      for(const o of (f.options||[])){
        const opt=document.createElement("option");
        opt.value=o; opt.textContent=o;
        input.appendChild(opt);
      }
      if(val!==undefined && val!==null && String(val)!=="") input.value=String(val);
      else if((f.options||[]).length) input.value=f.options[0];
    }else{
      input=document.createElement("input");
      input.type="text";
      input.value=val??"";
    }
    input.dataset.fieldKey=f.key;
    if(locked) input.disabled=true;
    w.appendChild(input);
    return w;
  };

  const applyScoreColor=(sel)=>{
    const v=Number(sel.value||0);
    sel.style.borderColor="rgba(255,255,255,.12)";
    sel.style.boxShadow="none";
    if(v===0){ sel.style.borderColor="rgba(255,77,109,.55)"; sel.style.boxShadow="0 0 0 3px rgba(255,77,109,.10)"; }
    else if(v===1){ sel.style.borderColor="rgba(255,204,0,.50)"; sel.style.boxShadow="0 0 0 3px rgba(255,204,0,.10)"; }
    else { sel.style.borderColor="rgba(42,242,196,.55)"; sel.style.boxShadow="0 0 0 3px rgba(42,242,196,.10)"; }
  };

  const updateSummary=(c)=>{
    const total=sumScore(c.scores||{});
    const summary =
`الاسم : ${c.name||""}
الرقم الوطني : ${c.nid||""}
العمر : ${c.age||""}
جودة المايك : ${c.values?.mic ?? ""}
عدد ساعات التواجد : ${c.values?.hours ?? ""}
جميع الاجوبة : المجموع: ${total}
المميزات : ${c.pros||""}
الملاحظات : ${c.notes||""}
مسعف سابق: ${c.values?.paramedic ?? ""}
شهادة : ${c.values?.no_objection ?? ""}
المقابل: ${c.interviewer||""}
<@&827121686499295252>`;
    $("#summaryBox").textContent=summary;
  };

  const fileToDataURL=(file)=>new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file); });

  const setPhoto=(id,dataUrl)=>{
    const cs=getCandidates(); const c=cs.find(x=>x.id===id); if(!c) return;
    c.photo=dataUrl; c.updatedAt=nowISO();
    setCandidates(cs); auditAdd("photo_set",{id:c.id,name:c.name});
    const box=$("#photoBox"); box.classList.remove("empty"); box.innerHTML=`<img src="${dataUrl}" alt="Candidate photo">`;
  };

  const removePhoto=()=>{
    const cs=getCandidates(); const c=cs.find(x=>x.id===currentId); if(!c) return;
    c.photo=null; c.updatedAt=nowISO();
    setCandidates(cs); auditAdd("photo_remove",{id:c.id,name:c.name});
    const box=$("#photoBox"); box.classList.add("empty"); box.innerHTML="";
    toast("تم","تم حذف الصورة");
  };

  const renderScores=(c)=>{
    const host=$("#scoresGrid"); host.innerHTML="";
    for(let i=1;i<=8;i++){
      const max=SCORE_MAX[i];
      const v=Number(c.scores?.[i]||0);
      const el=document.createElement("div");
      el.className="scoreCard";
      el.innerHTML=`<div class="label">السؤال ${i} (${max===2?"درجتين":"درجة واحدة"})</div>
        <select data-score="${i}">
          ${Array.from({length:max+1},(_,n)=>`<option value="${n}">${n}</option>`).join("")}
        </select>`;
      const sel=$("select",el);
      sel.value=String(v);
      applyScoreColor(sel);
      sel.addEventListener("change",()=>{
        applyScoreColor(sel);
        const cs=getCandidates(); const cc=cs.find(x=>x.id===currentId); if(!cc) return;
        cc.scores=cc.scores||{}; cc.scores[i]=Number(sel.value||0);
        cc.updatedAt=nowISO();
        setCandidates(cs);
        $("#scoreTotal").textContent=String(sumScore(cc.scores));
        updateSummary(cc);
        renderCandidates(); renderDashboard();
      });
      host.appendChild(el);
    }
    $("#scoreTotal").textContent=String(sumScore(c.scores||{}));
  };

  const renderCandidateModal=(id)=>{
    currentId=id;
    const cs=getCandidates();
    const c=cs.find(x=>x.id===id);
    if(!c) return toast("خطأ","المرشح غير موجود");
    $("#candModalTitle").textContent=`ملف المرشح: ${c.name||"—"}`;

    // photo
    const box=$("#photoBox");
    box.innerHTML = c.photo ? `<img src="${c.photo}" alt="Candidate photo">` : "";
    box.classList.toggle("empty", !c.photo);

    // file input
    $("#photoInput").onchange = async (e)=>{
      const file=e.target.files?.[0];
      if(!file) return;
      const url=await fileToDataURL(file);
      setPhoto(id,url);
      toast("تم","تم حفظ الصورة");
    };

    // paste
    box.onpaste = async (ev)=>{
      const items=ev.clipboardData?.items||[];
      for(const it of items){
        if(it.type?.startsWith("image/")){
          const file=it.getAsFile();
          const url=await fileToDataURL(file);
          setPhoto(id,url);
          toast("تم","تم لصق الصورة");
          ev.preventDefault();
          return;
        }
      }
    };

    // basics
    const fields=load(KEYS.fields, DEFAULT_FIELDS);
    const basicHost=$("#basicFields");
    basicHost.innerHTML="";
    for(const k of ["name","nid","age","interviewer"]){
      const f=fields.find(x=>x.key===k) || {key:k,label:k,type:"text"};
      basicHost.appendChild(renderFieldControl(f, c[k]||"", true));
    }

    // scores
    renderScores(c);

    // dynamic
    const dyn=$("#dynamicFields");
    dyn.innerHTML="";
    const basicKeys=new Set(["name","nid","age","interviewer"]);
    for(const f of fields){
      if(basicKeys.has(f.key)) continue;
      const val = (c.values||{})[f.key] ?? "";
      dyn.appendChild(renderFieldControl(f,val,false));
    }

    $("#candPros").value=c.pros||"";
    $("#candNotes").value=c.notes||"";
    $("#finalStatus").value=c.finalStatus||"pending";
    updateSummary(c);

    // live update via delegation
    const modal=$("#modalCandidate");
    modal.oninput = (ev)=>{
      const t=ev.target;
      if(!t?.dataset?.fieldKey) return;
      const key=t.dataset.fieldKey;
      if(basicKeys.has(key)) return;
      const cs=getCandidates(); const cc=cs.find(x=>x.id===currentId); if(!cc) return;
      cc.values=cc.values||{}; cc.values[key]=t.value;
      cc.updatedAt=nowISO();
      setCandidates(cs);
      updateSummary(cc);
      renderCandidates(); renderDashboard();
    };

    $("#candPros").oninput=()=>{
      const cs=getCandidates(); const cc=cs.find(x=>x.id===currentId); if(!cc) return;
      cc.pros=$("#candPros").value; cc.updatedAt=nowISO(); setCandidates(cs);
      updateSummary(cc); renderCandidates(); renderDashboard();
    };
    $("#candNotes").oninput=()=>{
      const cs=getCandidates(); const cc=cs.find(x=>x.id===currentId); if(!cc) return;
      cc.notes=$("#candNotes").value; cc.updatedAt=nowISO(); setCandidates(cs);
      updateSummary(cc); renderCandidates(); renderDashboard();
    };
    $("#finalStatus").onchange=()=>{
      const cs=getCandidates(); const cc=cs.find(x=>x.id===currentId); if(!cc) return;
      cc.finalStatus=$("#finalStatus").value; cc.updatedAt=nowISO(); setCandidates(cs);
      auditAdd("candidate_status",{id:cc.id,status:cc.finalStatus,name:cc.name});
      updateSummary(cc); renderCandidates(); renderDashboard();
    };
  };

  const saveCandidate=()=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!canReview(me)) return toast("غير مسموح","لا تملك صلاحية الحفظ");
    const cs=getCandidates(); const c=cs.find(x=>x.id===currentId); if(!c) return;
    // persist already saved via live updates; ensure pros/notes/status
    c.pros=$("#candPros").value||""; c.notes=$("#candNotes").value||""; c.finalStatus=$("#finalStatus").value||"pending";
    c.updatedAt=nowISO();
    setCandidates(cs);
    auditAdd("candidate_save",{id:c.id,name:c.name});
    updateSummary(c);
    renderAll();
    toast("تم","تم حفظ التعديلات");
  };

  const deleteCandidate=()=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!canReview(me)) return toast("غير مسموح","لا تملك صلاحية");
    const cs=getCandidates(); const c=cs.find(x=>x.id===currentId); if(!c) return;
    confirm("حذف مرشح",`هل تريد حذف المرشح: ${c.name} ؟`,()=>{
      setCandidates(cs.filter(x=>x.id!==c.id));
      auditAdd("candidate_delete",{id:c.id,name:c.name});
      closeModal("modalCandidate");
      currentId=null;
      renderAll();
      toast("تم","تم حذف المرشح");
    });
  };

  const copyText=async (text)=>{
    try{ await navigator.clipboard.writeText(text); toast("تم","تم النسخ"); }
    catch{
      const ta=document.createElement("textarea"); ta.value=text; document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove(); toast("تم","تم النسخ");
    }
  };

  // ---------- audit ----------
  const renderAudit=()=>{
    const host=$("#auditList"); if(!host) return;
    const a=load(KEYS.audit,[]);
    host.innerHTML="";
    if(!a.length){ host.innerHTML=`<div class="muted">لا يوجد سجل بعد.</div>`; return; }
    for(const it of a.slice(0,150)){
      const el=document.createElement("div");
      el.className="item";
      el.innerHTML=`
        <div class="meta">
          <div class="title">${escapeHtml(it.action)} <span class="badge pending">${escapeHtml(it.by)}</span></div>
          <div class="sub">${fmtDT(it.at)} • ${escapeHtml(JSON.stringify(it.details||{}))}</div>
        </div>
        <div class="btnRow"><button class="btn ghost" data-action="auditDetails" data-at="${escapeHtml(it.at)}">تفاصيل</button></div>`;
      host.appendChild(el);
    }
  };

  const auditDetails=(at)=>{
    const a=load(KEYS.audit,[]);
    const it=a.find(x=>x.at===at);
    if(!it) return;
    $("#confirmTitle").textContent="تفاصيل السجل";
    $("#confirmText").textContent=`${fmtDT(it.at)}\nالمستخدم: ${it.by}\nالإجراء: ${it.action}\nالتفاصيل:\n${JSON.stringify(it.details||{},null,2)}`;
    openModal("modalConfirm");
    const yes=$("#confirmYes");
    yes.textContent="حسناً";
    const handler=()=>{ yes.textContent="نعم"; closeModal("modalConfirm"); yes.removeEventListener("click",handler); };
    yes.addEventListener("click",handler,{once:true});
  };

  const exportAudit=()=>{
    const data=load(KEYS.audit,[]);
    const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="audit.json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("تم","تم التصدير");
  };

  const clearAudit=()=>{
    const s=getSession(); if(!s) return;
    const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s.username);
    if(!(me && me.role==="super")) return toast("غير مسموح","فقط Super Admin");
    confirm("مسح السجل","هل تريد مسح سجل المراقبة بالكامل؟",()=>{
      save(KEYS.audit,[]);
      auditAdd("audit_clear",{});
      renderAudit();
      toast("تم","تم مسح السجل");
    });
  };

  // ---------- renderAll ----------
  const renderAll=()=>{
    renderDashboard();
    renderCandidates();
    renderUsers();
    renderFields();
    renderAudit();
  };

  // ---------- events ----------
  const bindEvents=()=>{
    $("#loginBtn").addEventListener("click", login);
    $("#loginUsername").addEventListener("keydown",e=>{ if(e.key==="Enter") login(); });
    $("#loginPassword").addEventListener("keydown",e=>{ if(e.key==="Enter") login(); });

    $("#resetDemoBtn").addEventListener("click",()=>{
      Object.values(KEYS).forEach(k=>localStorage.removeItem(k));
      localStorage.removeItem(KEYS.last);
      seed();
      location.reload();
    });

    $("#sidebar").addEventListener("click",(e)=>{
      const b=e.target.closest("button");
      if(!b) return;
      const section=b.dataset.section;
      const action=b.dataset.action;
      if(section){
        const s=getSession();
        const users=load(KEYS.users,[]); const me=users.find(u=>u.username===s?.username);
        if(["admin","control","audit"].includes(section) && !canAdmin(me)){
          toast("غير مسموح","لا تملك صلاحية هذا القسم");
          return;
        }
        setSection(section);
      }else if(action==="logout"){
        confirm("تسجيل خروج","هل تريد تسجيل الخروج؟", logout);
      }
    });

    document.addEventListener("click",(e)=>{
      const el=e.target.closest("[data-action]");
      if(!el) return;
      const act=el.dataset.action;
      const id=el.dataset.id;
      const key=el.dataset.key;
      const username=el.dataset.username;
      const modal=el.dataset.modal;
      const at=el.dataset.at;

      switch(act){
        case "closeModal": closeModal(modal); break;
        case "openAddCandidate": openAddCandidate(); break;
        case "addCandidate": addCandidate(); break;
        case "openCandidate": renderCandidateModal(id); openModal("modalCandidate"); break;
        case "saveCandidate": saveCandidate(); break;
        case "deleteCandidate": deleteCandidate(); break;
        case "removePhoto": removePhoto(); break;
        case "copySummary": copyText($("#summaryBox").textContent||""); break;
        case "copySummaryFinal": copyText($("#summaryBox").textContent||""); break;
        case "prevPage": page=Math.max(1,page-1); renderCandidates(); break;
        case "nextPage": page=page+1; renderCandidates(); break;
        case "goPage": page=Math.max(1, Number($("#gotoPage").value||1)); renderCandidates(); break;
        case "addUser": addUser(); break;
        case "editUser": editUser(username); break;
        case "deleteUser": deleteUser(username); break;
        case "saveField": saveField(); break;
        case "clearField": clearField(); break;
        case "editField": editField(key); break;
        case "deleteField": deleteField(key); break;
        case "auditDetails": auditDetails(at); break;
        case "exportAudit": exportAudit(); break;
        case "clearAudit": clearAudit(); break;
      }
    });

    $("#searchCandidates").addEventListener("input",()=>{ page=1; renderCandidates(); });

    // close modals by backdrop click
    $$(".modal").forEach(m=>{
      m.addEventListener("click",(e)=>{ if(e.target===m) closeModal(m.id); });
    });
  };

  const init=()=>{
    seed();
    bindEvents();
    const s=getSession();
    if(s) showShell();
  };

  document.addEventListener("DOMContentLoaded", init);
})();
