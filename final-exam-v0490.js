/* ITB · Examen final oficial. La autorización, el plazo y la nota los decide el servidor. */
let OF_STATE=null,OF_OWNER='',OF_TIMER=null,OF_SAVE_TIMER=null,OF_QUEUE=Promise.resolve(),OF_GEN=0,OF_SUBMITTING=false,OF_LAST=null;
const OF_LABELS={PENDIENTE_HABILITACION:'Pendiente de habilitación',HABILITADO_ORDINARIO:'Ordinario habilitado',ORDINARIO_EN_CURSO:'Ordinario en curso',RECUPERATORIO_PENDIENTE:'Recuperatorio pendiente de habilitación',HABILITADO_RECUPERATORIO:'Recuperatorio habilitado',RECUPERATORIO_EN_CURSO:'Recuperatorio en curso',FINALIZADO:'Finalizado'};
function officialFinalMount(){
  if(document.getElementById('officialFinalModal'))return;
  const style=document.createElement('style');style.textContent='#officialFinalModal{z-index:15000}#ofBody{padding:24px 28px 28px;line-height:1.65}#ofBody>h3{margin:0 0 14px}#ofBody>p{margin:0 0 16px}#ofBody .btn{margin-top:6px}#officialFinalCourseMount{width:100%}.of-course-result{padding:18px;border:1px solid #395344;border-radius:14px;background:#14231b}.of-course-result.failed{border-color:#74343b;background:#27191d}.of-course-result h3{margin:0 0 8px;font-size:17px}.of-course-result strong{font-size:26px}.of-course-result p{margin:8px 0;line-height:1.5}.of-course-result small{display:block;color:#c2cbd3}.of-course-result .btn{margin-top:8px}@media(max-width:600px){#ofBody{padding:20px 18px 24px}}#officialFinalModal .ef-dialog{position:relative}#ofClockBar{position:sticky;top:0;z-index:1;background:#141a22;padding:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;border:1px solid #35414d;border-radius:12px}#ofClock{font-size:26px;color:#f0c97d}#ofMessage{min-height:22px;overflow-wrap:anywhere}#ofBody .of-summary{display:flex;gap:12px;flex-wrap:wrap}#ofBody .of-summary b{font-size:26px}#ofBody fieldset{min-width:0}#ofBody label{overflow-wrap:anywhere}';document.head.appendChild(style);
  const modal=document.createElement('div');modal.id='officialFinalModal';modal.className='ef-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','ofTitle');modal.innerHTML='<div class="ef-dialog"><div class="ef-head"><h2 id="ofTitle">Examen final oficial</h2><button class="btn" onclick="closeOfficialFinal()" aria-label="Cerrar examen">×</button></div><div id="ofBody"></div></div>';document.body.appendChild(modal);
}
function officialFinalReset(){OF_CARD=null;OF_CARD_OWNER='';OF_CARD_UPDATED=0;OF_CARD_REV++;OF_CARD_REQUEST=null;ofRenderCourseCard(null);OF_GEN++;clearInterval(OF_TIMER);clearTimeout(OF_SAVE_TIMER);OF_STATE=null;OF_OWNER='';OF_SUBMITTING=false;OF_LAST=null;OF_QUEUE=Promise.resolve();document.getElementById('officialFinalModal')?.classList.remove('open');}
function ofMessage(text){const el=document.getElementById('ofMessage');if(el)el.textContent=text;}
function ofEnqueue(action,extra={}){
  const owner=OF_OWNER,generation=OF_GEN;
  const job=OF_QUEUE.catch(()=>{}).then(async()=>{
    if(generation!==OF_GEN||getSession()?.token!==owner)throw Error('La sesión cambió. Ingresá nuevamente.');
    const r=await apiJsonpLong({action,token:owner,...extra},90000);
    if(generation!==OF_GEN||getSession()?.token!==owner)throw Error('La sesión cambió.');
    return r;
  });OF_QUEUE=job.catch(()=>{});return job;
}
function ofRules(){return '<p><b>70 preguntas · 45 minutos · aprobación: 70 % (49 aciertos).</b></p><p>Este examen registra una calificación oficial. Las preguntas sin responder cuentan como incorrectas. El tiempo sigue corriendo aunque cierres la ventana o pierdas conexión. Después del límite sólo cuentan las respuestas guardadas en el servidor.</p>';}
async function openOfficialFinal(){
  if(!ITB_USER){showGuestGate();return;}
  const role=String(ITB_USER.rol||'').toUpperCase();
  if(role!=='ALUMNO'){
    officialFinalMount();document.getElementById('officialFinalModal').classList.add('open');
    document.getElementById('ofBody').innerHTML=ofRules()+'<p>Para rendir se requiere alumno activo, 100 % de progreso, banco completo y habilitación del administrador.</p><p>El administrador habilita el ordinario o el recuperatorio desde <b>Panel docente → Alumnos → Certificación</b>, en la ficha individual.</p>'+(role==='ADMIN'?'<button class="btn primary" onclick="closeOfficialFinal();openStudentAdmin()">Administrar alumnos</button>':'');return;
  }
  if(OF_OWNER&&OF_OWNER!==getSession()?.token)officialFinalReset();
  OF_OWNER=getSession()?.token||'';officialFinalMount();document.getElementById('officialFinalModal').classList.add('open');
  if(OF_STATE){ofTick();return;}
  document.getElementById('ofBody').innerHTML='<p>Consultando habilitación…</p>';
  const generation=OF_GEN;
  try{const r=await ofEnqueue('finalExamStatus');if(generation!==OF_GEN)return;ofRenderStatus(r);}catch(e){if(generation===OF_GEN)document.getElementById('ofBody').innerHTML='<p>'+esc(e.message)+'</p><button class="btn" onclick="openOfficialFinal()">Reintentar</button>';}
}
function ofRenderStatus(r){
  ofAcceptCourseStatus(r);
  const st=r.estado||'PENDIENTE_HABILITACION';
  if(['ORDINARIO_EN_CURSO','RECUPERATORIO_EN_CURSO'].includes(st)){ofStart(true);return;}
  if(st==='FINALIZADO'||st==='RECUPERATORIO_PENDIENTE'){
    if(r.porcentaje!=null){ofRenderResult({...r,aprobado:Number(r.porcentaje)>=70});return;}
  }
  const enabled=['HABILITADO_ORDINARIO','HABILITADO_RECUPERATORIO'].includes(st);
  document.getElementById('ofBody').innerHTML='<h3>'+esc(OF_LABELS[st]||st)+'</h3>'+ofRules()+'<p>Requisitos habituales: alumno activo y 100 % de progreso del curso, incluidas las autoevaluaciones aprobadas. El administrador puede autorizar una excepción individual. La habilitación es manual.</p>'+(enabled?'<p>Al confirmar el inicio empiezan los 45 minutos. Podés navegar entre las preguntas y cambiar tus respuestas hasta entregar.</p><button class="btn primary" id="ofStart" onclick="ofStart(false)">Iniciar examen '+(st==='HABILITADO_RECUPERATORIO'?'recuperatorio':'ordinario')+'</button>':'<p>El examen aún no está disponible. Consultá al administrador.</p><button class="btn" onclick="openOfficialFinal()">Actualizar estado</button>')+'<p id="ofMessage" role="status"></p>';
}
async function ofStart(resume){
  if(OF_SUBMITTING)return;
  if(!resume&&!confirm('Vas a iniciar el examen final oficial. Tendrás 45 minutos continuos desde el inicio. ¿Comenzar?'))return;
  const generation=OF_GEN,btn=document.getElementById('ofStart');if(btn)btn.disabled=true;ofMessage('Preparando examen…');
  try{
    const r=await ofEnqueue('finalExamStart');if(generation!==OF_GEN)return;
    if(r.finished){ofFinish(r.result);return;}
    OF_STATE={...r,answers:{...r.answers},revision:0,savedRevision:0,offset:Date.parse(r.server_now)-Date.now()};OF_SUBMITTING=false;
    ofRenderQuestions();clearInterval(OF_TIMER);OF_TIMER=setInterval(ofTick,250);ofTick();
  }catch(e){if(generation===OF_GEN){ofMessage(e.message);if(btn)btn.disabled=false;if(resume)document.getElementById('ofBody').innerHTML='<p>'+esc(e.message)+'</p><button class="btn" onclick="openOfficialFinal()">Reintentar</button>';}}
}
function ofRenderQuestions(){
  const s=OF_STATE;
  document.getElementById('ofBody').innerHTML='<p><b>Instancia '+esc(s.instancia)+'</b> · Examen oficial</p><div id="ofClockBar"><strong id="ofClock" role="timer"></strong><span id="ofAnswered"></span><button class="btn primary" id="ofSubmit" onclick="ofSubmit(false)">Entregar examen</button></div><p id="ofMessage" role="status">Respuestas guardadas. Mantené la conexión.</p><div id="ofQuestions">'+s.questions.map((q,i)=>'<fieldset class="ef-question"><legend>'+(i+1)+'. Unidad '+Number(q.unidad_numero)+' · '+esc(q.enunciado)+'</legend>'+['a','b','c','d','e'].filter(k=>q['opcion_'+k]).map(k=>'<label><input type="radio" name="ofq_'+i+'" value="'+k.toUpperCase()+'" '+(s.answers[q.pregunta_id]===k.toUpperCase()?'checked':'')+' onchange="ofAnswer('+i+',this.value)"><span>'+k.toUpperCase()+'. '+esc(q['opcion_'+k])+'</span></label>').join('')+'</fieldset>').join('')+'</div>';
}
function ofRemaining(){return OF_STATE?Math.max(0,(Date.parse(OF_STATE.fecha_limite)-Date.now()-OF_STATE.offset)/1000):0;}
function ofTick(){
  if(!OF_STATE)return;if(getSession()?.token!==OF_OWNER){officialFinalReset();return;}
  const left=ofRemaining(),clock=document.getElementById('ofClock');if(clock)clock.textContent=efTime(left);
  const answered=document.getElementById('ofAnswered');if(answered)answered.textContent=Object.keys(OF_STATE.answers).length+'/70 respondidas';
  if(left<=0&&!OF_SUBMITTING)ofSubmit(true);
}
function ofAnswer(i,value){
  if(!OF_STATE||OF_SUBMITTING||ofRemaining()<=0){ofTick();return;}
  OF_STATE.answers[OF_STATE.questions[i].pregunta_id]=value;OF_STATE.revision++;
  ofMessage('Guardando respuestas…');clearTimeout(OF_SAVE_TIMER);OF_SAVE_TIMER=setTimeout(ofSave,180);ofTick();
}
async function ofSave(){
  if(!OF_STATE||OF_SUBMITTING)return;
  const state=OF_STATE,revision=state.revision,answers=JSON.stringify(state.answers),generation=OF_GEN;
  try{
    const r=await ofEnqueue('finalExamSave',{intento_id:state.intento_id,respuestas:answers});
    if(generation!==OF_GEN||OF_STATE!==state||OF_SUBMITTING)return;
    if(r.expired){ofSubmit(true);return;}if(r.finished){OF_STATE=null;openOfficialFinal();return;}
    state.savedRevision=Math.max(state.savedRevision,revision);ofMessage(state.savedRevision===state.revision?'Respuestas guardadas.':'Guardando respuestas…');
  }catch(e){if(generation===OF_GEN&&OF_STATE===state&&!OF_SUBMITTING){ofMessage('No se confirmó el guardado. Revisá la conexión; se reintentará.');clearTimeout(OF_SAVE_TIMER);OF_SAVE_TIMER=setTimeout(ofSave,2500);}}
}
async function ofSubmit(automatic){
  if(!OF_STATE||OF_SUBMITTING)return;
  if(!automatic&&!confirm('¿Entregar el examen oficial? Las preguntas sin responder cuentan como incorrectas. Esta entrega es definitiva.'))return;
  OF_SUBMITTING=true;clearInterval(OF_TIMER);clearTimeout(OF_SAVE_TIMER);
  document.querySelectorAll('#ofQuestions input').forEach(el=>el.disabled=true);const btn=document.getElementById('ofSubmit');if(btn)btn.disabled=true;
  ofMessage(automatic?'Tiempo agotado. Registrando las respuestas guardadas…':'Entregando examen…');await ofSendResult();
}
async function ofSendResult(){
  const state=OF_STATE,generation=OF_GEN;if(!state)return;
  try{const r=await ofEnqueue('finalExamSubmit',{intento_id:state.intento_id,respuestas:JSON.stringify(state.answers)});if(generation===OF_GEN&&OF_STATE===state)ofFinish(r);}
  catch(e){if(generation===OF_GEN&&OF_STATE===state){ofMessage('No se confirmó la entrega: '+e.message+'. Reintentá; no se creará otro intento.');const btn=document.getElementById('ofSubmit');if(btn){btn.disabled=false;btn.textContent='Reintentar entrega';btn.onclick=ofSendResult;}}}
}
function ofFinish(result){
  clearInterval(OF_TIMER);clearTimeout(OF_SAVE_TIMER);OF_STATE=null;OF_SUBMITTING=false;OF_LAST=result;ofAcceptCourseStatus(result);
  if(result.encuesta_habilitada&&typeof ITBSurveyBeforeFinalGrade==='function'){document.getElementById('ofBody').innerHTML='<p>Examen registrado.</p>';document.getElementById('officialFinalModal').classList.remove('open');ITBSurveyBeforeFinalGrade(result,()=>{if(!OF_OWNER||getSession()?.token!==OF_OWNER)return;document.getElementById('officialFinalModal').classList.add('open');ofRenderResult(result);});}else ofRenderResult(result);
}
function ofRenderResult(r){
  document.getElementById('ofBody').innerHTML='<h3>Examen '+(r.aprobado?'aprobado':'desaprobado')+'</h3><div class="of-summary"><p><b>'+Number(r.correctas||0)+'/70</b> aciertos</p><p><b>'+Number(r.porcentaje||0).toLocaleString('es-AR')+' %</b></p></div><p>Resultado oficial registrado. Aprobación con 70 % o más.</p>'+(r.cierre_motivo==='TIEMPO_AGOTADO'?'<p>Se agotó el tiempo. Se calificaron las respuestas guardadas antes del límite.</p>':'')+(r.estado==='RECUPERATORIO_PENDIENTE'?'<p>El recuperatorio requiere habilitación del administrador.</p>':'')+'<button class="btn" onclick="openOfficialFinal()">Actualizar estado</button>';
}
function closeOfficialFinal(){document.getElementById('officialFinalModal')?.classList.remove('open');}
function officialFinalAdminSection(d){
 const exam=d.final_exam,student=d.student||{},p=d.eligibility||{};
 if(!exam)return '<div class="cert-section"><h3>Examen final oficial</h3><p>No se pudo cargar el estado. Actualizá la ficha.</p></div>';
 const st=exam.estado||'PENDIENTE_HABILITACION',active=student.activo&&student.estado==='ACTIVO',full=Number(p.progress_total)>0&&Number(p.progress_completed)===Number(p.progress_total),bank=exam.bank?.ok;
 const ordinary=st==='PENDIENTE_HABILITACION',recovery=st==='RECUPERATORIO_PENDIENTE',ins=['RECUPERATORIO_PENDIENTE','HABILITADO_RECUPERATORIO'].includes(st)?'RECUPERATORIO':'ORDINARIO';
 const canException=active&&!full&&bank&&Number(p.progress_total)>0&&['PENDIENTE_HABILITACION','HABILITADO_ORDINARIO','RECUPERATORIO_PENDIENTE','HABILITADO_RECUPERATORIO'].includes(st);
 const pending=exam.pending||[],e=exam.exception;
 const history=(exam.exception_history||[]).length?'<details style="margin:14px 0"><summary>Historial de autorizaciones excepcionales</summary>'+exam.exception_history.map(x=>'<div style="margin-top:12px"><b>'+esc(x.instancia)+' · utilizada</b><p>'+esc(x.motivo)+'</p><small>'+esc(x.por)+' · '+esc(x.fecha)+' · Progreso: '+Number(x.progreso)+' %</small></div>').join('')+'</details>':'';
 let details=pending.length?'<details style="margin:14px 0"><summary>Ver pendientes ('+pending.length+')</summary><ul style="padding-left:22px;line-height:1.6">'+pending.map(x=>'<li><b>Unidad '+Number(x.unidad_numero)+' · '+esc(x.unidad)+'</b>: '+esc(x.titulo)+' <small>('+esc(x.tipo.toLowerCase())+(x.bloqueada?' · unidad bloqueada':'')+')</small></li>').join('')+'</ul></details>':full?'<p>No hay actividades pendientes.</p>':'<p>Actualizá la ficha para consultar los pendientes.</p>';
 const exception=e?'<div class="cert-readonly" style="margin:12px 0;padding:14px"><b>Autorización excepcional activa</b><p>'+esc(e.motivo)+'</p><small>'+esc(e.por)+' · '+esc(e.fecha)+' · Progreso al autorizar: '+Number(e.progreso)+' %. Válida para una instancia '+esc(e.instancia.toLowerCase())+'.</small></div>':canException?'<div style="margin:16px 0;padding:16px;border:1px solid var(--line);border-radius:12px"><h4 style="margin:0 0 10px">Autorizar con progreso incompleto</h4><p>Permite rendir esta instancia sin modificar el progreso ni aprobar actividades pendientes.</p><label for="ofExceptionReason">Motivo obligatorio</label><textarea id="ofExceptionReason" maxlength="1000" rows="3" style="display:block;width:100%;box-sizing:border-box;margin:8px 0 12px;padding:12px;background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:10px" placeholder="Explicá por qué autorizás al alumno a rendir con actividades pendientes."></textarea><button class="btn ghost" id="ofExceptionEnable" onclick="ofAdminException(\''+ins+'\')">Autorizar excepcionalmente</button></div>':'';
 return '<div class="cert-section"><h3>Examen final oficial</h3><p><b>'+esc(OF_LABELS[st]||st)+'</b>'+(exam.porcentaje!=null?' · '+Number(exam.porcentaje)+' %':'')+'</p><p>70 preguntas · 45 minutos · aprobación 70 %. Requiere alumno activo y habilitación manual. El progreso habitual es 100%; ADMIN puede registrar una excepción individual.</p><p>Banco: '+(bank?'completo':'incompleto')+'. Progreso real: '+Number(p.progress_percent||0)+' %.</p>'+(!bank?'<p>'+esc((exam.bank?.issues||[]).map(x=>'Unidad '+x.unidad+': '+x.disponibles+'/'+x.requeridas).join(' · '))+'</p>':'')+details+((ordinary||recovery)?'<button class="btn primary" id="ofEnable" onclick="ofAdminEnable(\''+(recovery?'RECUPERATORIO':'ORDINARIO')+'\')" '+(!active||!full||!bank?'disabled':'')+'>Habilitar '+(recovery?'recuperatorio':'ordinario')+'</button>':'')+exception+history+'<p id="ofAdminMessage" role="status"></p></div>';
}
async function ofAdminException(instancia){
 const d=ADMIN_CERT_DATA;if(!d||String(ITB_USER?.rol||'').toUpperCase()!=='ADMIN')return;
 const reason=document.getElementById('ofExceptionReason')?.value.trim()||'',msg=document.getElementById('ofAdminMessage'),btn=document.getElementById('ofExceptionEnable');
 if(!reason){if(msg)msg.textContent='Ingresá el motivo de la autorización excepcional.';return;}
 if(!confirm('¿Autorizar excepcionalmente a '+d.student.apellido+', '+d.student.nombre+' para rendir el '+instancia.toLowerCase()+' con '+Number(d.eligibility.progress_percent)+' % de progreso? Se registrarán el motivo, tu usuario y la fecha.'))return;
 const sid=d.student.alumno_id;if(btn)btn.disabled=true;
 try{if(msg)msg.textContent='Registrando autorización excepcional…';await apiJsonpLong({action:'adminFinalExamException',token:getSession().token,alumno_id:sid,instancia,motivo:reason},90000);if(ADMIN_CERT_DATA?.student?.alumno_id===sid)await reloadCertificationData();showITBToast('Examen autorizado. El progreso real se conserva.');}catch(e){if(msg)msg.textContent=e.message;if(btn)btn.disabled=false;}
}
async function ofAdminEnable(instancia){
  const d=ADMIN_CERT_DATA;if(!d||String(ITB_USER?.rol||'').toUpperCase()!=='ADMIN')return;
  if(!confirm('¿Habilitar el examen '+instancia.toLowerCase()+' para '+d.student.apellido+', '+d.student.nombre+'? El tiempo comenzará cuando el alumno lo inicie.'))return;
  const btn=document.getElementById('ofEnable'),msg=document.getElementById('ofAdminMessage');if(btn)btn.disabled=true;
  try{if(msg)msg.textContent='Comprobando requisitos…';await apiJsonpLong({action:'adminFinalExamEnable',token:getSession().token,alumno_id:d.student.alumno_id,instancia},90000);await reloadCertificationData();showITBToast('Examen habilitado para el alumno.');}catch(e){if(msg)msg.textContent=e.message;if(btn)btn.disabled=false;}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ofTick();});
window.addEventListener('beforeunload',e=>{if(OF_STATE){e.preventDefault();e.returnValue='';}});

// La tarjeta se recupera desde el servidor al volver al curso o iniciar otra sesión.
let OF_CARD=null,OF_CARD_OWNER='',OF_CARD_UPDATED=0,OF_CARD_REQUEST=null,OF_CARD_REV=0;
function ofGradeInstance(r){return ['RECUPERATORIO_PENDIENTE','HABILITADO_RECUPERATORIO','RECUPERATORIO_EN_CURSO'].includes(r.estado||r.examen_final_estado)?'ORDINARIO':String(r.instancia||r.examen_final_instancia||'ORDINARIO').toUpperCase();}
function ofCourseAccess(){return '<button type="button" class="course-shortcut course-shortcut-featured" onclick="openOfficialFinal()"><span class="course-shortcut-icon" aria-hidden="true">✎</span><span class="course-shortcut-copy"><strong>Examen final oficial</strong><small>70 preguntas · 45 minutos · requiere habilitación</small></span></button>';}
function ofRenderCourseCard(r){
  const mount=document.getElementById('officialFinalCourseMount');if(!mount)return;
  const hasGrade=r&&r.porcentaje!==null&&r.porcentaje!==undefined&&r.porcentaje!=='';
  if(!hasGrade){mount.innerHTML=ofCourseAccess();return;}
  const passed=Number(r.porcentaje)>=70,instance=ofGradeInstance(r);
  const recovery=['RECUPERATORIO_PENDIENTE','HABILITADO_RECUPERATORIO','RECUPERATORIO_EN_CURSO'].includes(r.estado);
  mount.innerHTML='<section class="of-course-result '+(passed?'':'failed')+'" aria-label="Resultado del examen final"><h3>Examen final · '+(passed?'Aprobado':'Desaprobado')+'</h3><strong>'+Number(r.porcentaje).toLocaleString('es-AR')+' %</strong><p>'+Number(r.correctas||0)+'/70 respuestas correctas</p><small>Instancia '+esc(instance.toLowerCase())+' · Resultado oficial registrado</small>'+(recovery?'<p>'+esc(OF_LABELS[r.estado]||r.estado)+'</p>':'')+'<button class="btn ghost" onclick="openOfficialFinal()">'+(r.estado==='HABILITADO_RECUPERATORIO'?'Ver recuperatorio':r.estado==='RECUPERATORIO_EN_CURSO'?'Continuar recuperatorio':'Ver resultado')+'</button></section>';
}
function ofAcceptCourseStatus(r){OF_CARD=r;OF_CARD_OWNER=getSession()?.token||'';OF_CARD_UPDATED=Date.now();OF_CARD_REV++;ofRenderCourseCard(r);}
async function refreshOfficialFinalCard(force=false){
  const owner=getSession()?.token||'';
  if(String(ITB_USER?.rol||'').toUpperCase()!=='ALUMNO'||!owner){ofRenderCourseCard(null);return;}
  if(OF_CARD_OWNER&&OF_CARD_OWNER!==owner){OF_CARD=null;OF_CARD_UPDATED=0;OF_CARD_REQUEST=null;ofRenderCourseCard(null);}
  if(OF_CARD_OWNER===owner&&OF_CARD){ofRenderCourseCard(OF_CARD);if(!force&&Date.now()-OF_CARD_UPDATED<30000)return;}
  if(OF_STATE||OF_SUBMITTING||OF_CARD_REQUEST)return;
  const revision=OF_CARD_REV,request=apiJsonpLong({action:'finalExamStatus',token:owner},90000);OF_CARD_REQUEST=request;
  try{const r=await request;if(getSession()?.token===owner&&OF_CARD_REV===revision&&!OF_STATE&&!OF_SUBMITTING)ofAcceptCourseStatus(r);}catch(_){/* Conservar la última nota confirmada durante un fallo de conexión. */}
  finally{if(OF_CARD_REQUEST===request)OF_CARD_REQUEST=null;}
}
officialFinalMount();refreshOfficialFinalCard();