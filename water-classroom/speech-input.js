// A single utterance appends editable text. Only the existing forms can send it.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const en = document.documentElement.lang.toLowerCase().startsWith('en');
const t = (zh, english) => en ? english : zh;
const fields = [
  '#p1-chat-input', '#p2-intro-input', '#p2-reflect-input', '#p4-chat-input',
  '#p1-conjecture-input', '#hyp-question-input', '#hyp-organisms-input',
  '#hyp-reasoning-input', '#env-note-input', '#slot-target-input',
  '#slot-prediction-input', '#slot-reasoning-input', '.fl-note input'
].join(',');
const lang=en?'en-US':'zh-CN';
const wechat=/MicroMessenger/i.test(navigator.userAgent);
const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints>1;
const setting='labmate.keyboardPreferred.v2';
let keyboardMode=!Recognition || wechat;
try { keyboardMode ||= sessionStorage.getItem(setting)==='yes'; } catch {}
const keyboardLabel=mobile?t('键盘听写','Keyboard mic'):t('键盘输入','Keyboard');
const keyboardHint=mobile
  ? t('打开键盘，再点键盘上的麦克风。请勿说出个人信息。','Open the keyboard and tap its mic. Avoid personal details.')
  : t('点此回到输入框，用系统听写或打字。','Focus the field to use system dictation or type.');
const webHint=t('浏览器可能在线处理语音。请勿说出个人信息。','Your browser may process audio online. Avoid personal details.');
const idle=t('语音输入','Dictate');
const hint=()=>keyboardMode?keyboardHint:webHint;
const mounted=new Set();
let localReady=false;
// Prefer an already available on-device recognizer. Never initiate downloads.
if (Recognition?.available && Recognition.prototype && 'processLocally' in Recognition.prototype) {
  Promise.resolve().then(()=>Recognition.available({langs:[lang],processLocally:true}))
    .then(result=>{localReady=result==='available';}).catch(()=>{});
}
function idleControls(ui) {
  ui.label.textContent=keyboardMode?keyboardLabel:idle;
  ui.button.dataset.inputMode=keyboardMode?'keyboard':'speech';
  ui.retry.hidden=!keyboardMode || !Recognition;
  ui.button.disabled=ui.retry.disabled=ui.input.disabled || ui.input.readOnly;
  ui.status.textContent=hint();
}
function preferKeyboard() {
  keyboardMode=true;
  try { sessionStorage.setItem(setting,'yes'); } catch {}
  for (const ui of mounted) {
    if(ui.button.isConnected && ui.input.isConnected) idleControls(ui);
    else mounted.delete(ui);
  }
}
const canceled = t('听写已取消。', 'Dictation canceled.');
const limit = t('已到字数上限，请编辑后再试。', 'Character limit reached. Edit the text first.');
const messages = {
  'not-allowed': t('没有麦克风权限。', 'Microphone permission denied. '),
  'service-not-allowed': t('设备不允许语音识别。', 'Voice recognition is blocked. '),
  'audio-capture': t('无法使用麦克风。', 'Microphone unavailable. '),
  'no-speech': t('没有听清，请重试。', 'No speech detected. Try again. '),
  'network': t('网页听写未连上，已切到键盘。', 'Speech service offline. Switched to keyboard. '),
  'language-not-supported': t('设备不支持当前听写语言。', 'Dictation language unsupported. '),
  'aborted': t('语音输入已中断。', 'Dictation interrupted. ')
};
const controls = new WeakMap();
let active = null;
let serial = 0;

function writable(input) {
  return input.isConnected && !input.readOnly && !input.matches(':disabled') &&
    !input.closest('[hidden], [inert]');
}

function finish(session, message) {
  if (active !== session) return;
  active = null; // Ignore any late events, even synchronous abort callbacks.
  clearTimeout(session.timer);
  const {button, status, recognition} = session;
  button.setAttribute('aria-pressed', 'false');
  idleControls(session);
  status.textContent = message;
  try { recognition.abort(); } catch { /* Already ended. */ }
}

function cancel() {
  if (active) finish(active, canceled);
}

// Keep the latest complete snapshot. Interim results may be revised, so
// repeatedly appending result events would duplicate words.
function complete(session,error='') {
  if (active !== session) return;
  const {input,before,transcript,final}=session;
  if (!writable(input) || input.value!==before) return cancel();
  if (!transcript && !error) error='no-speech';
  const fallback=error && error!=='no-speech' && error!=='aborted';
  if (fallback && session.recognition?.processLocally) localReady=false;
  if (fallback) preferKeyboard();
  const reason=error ? messages[error] || t('网页听写不可用。','Browser dictation unavailable. ') : '';
  if (!transcript) return finish(session,reason+(fallback?keyboardHint:''));
  const space=en && before && !/\s$/.test(before)?' ':'';
  const room=input.maxLength<0?Infinity:input.maxLength-before.length-space.length;
  const added=transcript.slice(0,Math.max(0,room)).replace(/[\uD800-\uDBFF]$/,'');
  if (!added) return finish(session,limit);
  const notice=added.length<transcript.length
    ? t('已到字数上限，只填入了部分内容。','Only part of the dictation fits. Please review.')
    : (error || !final) ? t('已保留听到的部分，请核对补充。','Partial text saved. Please review.')
      : t('已填入，核对后再发送。','Text added. Check it before sending.');
  finish(session,reason+notice);
  input.value=before+space+added;
  input.dispatchEvent(new Event('input',{bubbles:true}));
}

function toggle(ui,web=false) {
  const {input,button,status,label,retry}=ui;
  if (active?.input===input) {
    const session=active;
    if (session.stopping) return cancel();
    session.stopping=true;
    label.textContent=t('取消','Cancel');
    status.textContent=t('正在转写…','Transcribing…');
    clearTimeout(session.timer);
    session.timer=setTimeout(()=>complete(session,session.transcript?'':'network'),4500);
    try { session.recognition.stop(); } catch { complete(session,'aborted'); }
    return;
  }
  cancel();
  if (!writable(input)) return;
  if (!Recognition || (keyboardMode && !web)) {
    // Focusing synchronously preserves the user's tap. The keyboard mic
    // stays under the student's control and never sends the form.
    input.focus();
    try { input.setSelectionRange(input.value.length,input.value.length); } catch {}
    status.textContent=mobile?t('请点键盘上的麦克风，核对文字后再发送。','Tap the keyboard mic and check the text before sending.'):keyboardHint;
    return;
  }
  const before = input.value;
  if (input.maxLength >= 0 && before.length >= input.maxLength) {
    status.textContent = limit;
    return;
  }

  const session = active = {...ui,before,transcript:'',final:false};
  retry.hidden=true;
  button.dataset.inputMode='speech';
  try {
    const rec = session.recognition = new Recognition();
    rec.lang=lang;
    if (localReady) rec.processLocally=true;
    rec.continuous = false;
    rec.interimResults = true;
    rec.onstart = () => {
      if (active !== session || session.stopping) return;
      status.textContent = t('正在听，请说一句话。', 'Listening for one sentence.');
    };
    rec.onerror=event=>complete(session,event.error || 'aborted');
    rec.onend=()=>complete(session);
    rec.onresult=event=>{
      if (active!==session) return;
      if (!writable(input) || input.value!==before) return cancel();
      const results=Array.from(event.results || []);
      const text=results.map(r=>r[0]?.transcript?.trim()).filter(Boolean).join(en?' ':'');
      if (!text) return;
      session.transcript=text;
      session.final=results.every(r=>r.isFinal!==false);
      status.textContent=text;
    };
    button.setAttribute('aria-pressed', 'true');
    label.textContent = t('停止', 'Stop');
    status.textContent = t('正在启动麦克风…', 'Starting microphone…');
    session.timer=setTimeout(()=>complete(session,session.transcript?'':'no-speech'),30000);
    rec.start();
  } catch (error) {
    complete(session, /NotAllowed|Security/.test(error.name) ? 'not-allowed' : 'audio-capture');
  }
}

function mount(input) {
  if (controls.get(input)?.button.isConnected) return;
  const row = document.createElement('div');
  row.className = 'speech-controls';
  row.innerHTML = '<button type="button" class="speech-toggle" aria-pressed="false">' +
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
    '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/></svg>' +
    '<span></span></button><span class="speech-status" role="status" aria-atomic="true"></span>';
  const button = row.querySelector('button');
  const label = button.querySelector('span');
  const status = row.querySelector('.speech-status');
  status.id = 'speech-status-' + ++serial;
  const retry=document.createElement('button');
  retry.type='button';
  retry.className='speech-retry';
  retry.textContent=t('试用网页听写','Try browser mic');
  retry.setAttribute('aria-describedby',status.id);
  row.append(retry);
  button.dataset.speechFor = input.id || 'fl-note';
  button.setAttribute('aria-describedby', status.id);
  const ui={input,label,button,status,retry};
  controls.set(input,ui);
  mounted.add(ui);
  idleControls(ui);
  retry.addEventListener('click',()=>toggle(ui,true));
  button.addEventListener('click', () => toggle(ui));
  input.addEventListener('input', event => {
    if (active?.input === input) cancel();
    if (event.isTrusted) status.textContent=hint();
  });
  input.form?.addEventListener('submit', () => { status.textContent=hint(); });
  (input.closest('.guided-chat-input-row, .fl-note') || input).after(row);
}

// The microscope form is created dynamically. Also watch replacements and
// programmatic form locks, without polling or scanning the whole page again.
function scan(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  if (node.matches(fields)) mount(node);
  node.querySelectorAll(fields).forEach(mount);
}
scan(document.documentElement);
new MutationObserver(changes => {
  for (const change of changes) {
    const target = change.target;
    if (change.type === 'childList') change.addedNodes.forEach(scan);
    const ui = controls.get(target);
    if (ui) ui.button.disabled=ui.retry.disabled=target.readOnly || target.disabled;
    if (change.removedNodes.length) for (const item of mounted) {
      if (!item.input.isConnected || !item.button.isConnected) mounted.delete(item);
    }
    if (active && (!writable(active.input) || !active.button.isConnected ||
        active.input.value !== active.before ||
        (active.input.closest('.fl-note') && target.closest?.('.fl-frames')))) cancel();
  }
}).observe(document.documentElement, {
  subtree: true, childList: true, attributes: true,
  attributeFilter: ['readonly', 'disabled', 'hidden', 'inert']
});

document.addEventListener('submit',event=>{
  if (active && active.input.form===event.target) {
    // Stop on an early Send, then let the student check the result.
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!active.stopping) toggle(active);
  }
},true);
for (const name of ['submit', 'reset', 'lab-clear']) document.addEventListener(name, cancel, true);
document.addEventListener('click', event => {
  if (active && event.target.closest?.(
    '.stage-tab, [data-goto-stage], .language-link, .version-switch-link, #reset-student-btn, ' +
    '#p1-ask-coach-btn, #p4-ask-coach-btn, #p4-lock-verify-btn, #spot-action-card button, ' +
    '.fl-clear, .fl-frames button, .practice button, .habitat-hint-card, [data-vote]'
  )) cancel();
}, true);
for (const name of ['change', 'drop']) document.addEventListener(name, event => {
  if (event.target.closest?.('.upload-zone, input[type=file]')) cancel();
}, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
window.addEventListener('pagehide', cancel);
