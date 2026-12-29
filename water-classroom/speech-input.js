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
const fallback = t('可用键盘听写或打字。', 'Use keyboard dictation or type.');
const hint = Recognition
  ? t('语音可能由浏览器在线处理。请勿说出个人信息。',
      'Your browser may process audio online. Avoid personal details.')
  : t('此浏览器不支持网页语音输入。', 'Voice input is unavailable in this browser. ') + fallback;
const idle = t('语音输入', 'Dictate');
const canceled = t('听写已取消。', 'Dictation canceled.');
const limit = t('已到字数上限，请编辑后再试。', 'Character limit reached. Edit the text first.');
const messages = {
  'not-allowed': t('没有麦克风权限。', 'Microphone permission denied. '),
  'service-not-allowed': t('设备不允许语音识别。', 'Voice recognition is blocked. '),
  'audio-capture': t('无法使用麦克风。', 'Microphone unavailable. '),
  'no-speech': t('没有听清，请重试。', 'No speech detected. Try again. '),
  'network': t('语音服务连接失败。', 'Speech service offline. '),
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
  const {button, label, status, recognition} = session;
  button.setAttribute('aria-pressed', 'false');
  label.textContent = idle;
  status.textContent = message;
  try { recognition.abort(); } catch { /* Already ended. */ }
}

function cancel() {
  if (active) finish(active, canceled);
}

function fail(session, error) {
  const reason = messages[error] || t('暂时无法识别语音。', 'Voice recognition unavailable. ');
  finish(session, reason + fallback);
}

function toggle(ui) {
  const {input, button, status, label} = ui;
  if (active?.input === input) {
    const session = active;
    if (session.stopping || !session.recognition.stop) return cancel();
    session.stopping = true;
    label.textContent = t('取消', 'Cancel');
    status.textContent = t('正在转写…', 'Transcribing…');
    clearTimeout(session.timer);
    session.timer = setTimeout(() => fail(session, 'network'), 6000);
    try { session.recognition.stop(); } catch { finish(session, canceled); }
    return;
  }
  cancel();
  if (!Recognition || !writable(input)) return;
  const before = input.value;
  if (input.maxLength >= 0 && before.length >= input.maxLength) {
    status.textContent = limit;
    return;
  }

  const session = active = {...ui, before};
  try {
    const rec = session.recognition = new Recognition();
    rec.lang = en ? 'en-US' : 'zh-CN';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onstart = () => {
      if (active !== session || session.stopping) return;
      status.textContent = t('正在听，请说一句话。', 'Listening for one sentence.');
    };
    rec.onerror = event => fail(session, event.error);
    rec.onend = () => fail(session, 'no-speech');
    rec.onresult = event => {
      if (active !== session) return;
      if (!writable(input) || input.value !== before) return finish(session, canceled);
      const text = Array.from(event.results || [])
        .filter(result => result.isFinal !== false)
        .map(result => result[0]?.transcript || '').join(en ? ' ' : '').trim();
      if (!text) return;
      const space = en && before && !/\s$/.test(before) ? ' ' : '';
      const room = input.maxLength < 0 ? Infinity : input.maxLength - before.length - space.length;
      // maxlength counts UTF-16 code units. Never leave half a surrogate pair.
      const added = text.slice(0, Math.max(0, room)).replace(/[\uD800-\uDBFF]$/, '');
      if (!added) return finish(session, limit);
      finish(session, added.length < text.length
        ? t('已到字数上限，仅填入部分听写内容。', 'Only part of the dictation fits. Please review.')
        : t('已填入，核对后再发送。', 'Text added. Check it before sending.'));
      input.value = before + space + added;
      input.dispatchEvent(new Event('input', {bubbles: true}));
    };
    button.setAttribute('aria-pressed', 'true');
    label.textContent = t('停止', 'Stop');
    status.textContent = t('正在启动麦克风…', 'Starting microphone…');
    session.timer = setTimeout(() => fail(session, 'no-speech'), 30000);
    rec.start();
  } catch (error) {
    fail(session, /NotAllowed|Security/.test(error.name) ? 'not-allowed' : 'audio-capture');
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
  status.textContent = hint;
  label.textContent = idle;
  button.dataset.speechFor = input.id || 'fl-note';
  button.setAttribute('aria-describedby', status.id);
  button.disabled = !Recognition || input.disabled || input.readOnly;
  const ui = {input, label, button, status};
  controls.set(input, ui);
  button.addEventListener('click', () => toggle(ui));
  input.addEventListener('input', event => {
    if (active?.input === input) cancel();
    if (event.isTrusted) status.textContent = hint;
  });
  input.form?.addEventListener('submit', () => { status.textContent = hint; });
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
    if (ui) ui.button.disabled = !Recognition || target.readOnly || target.disabled;
    if (active && (!writable(active.input) || !active.button.isConnected ||
        active.input.value !== active.before ||
        (active.input.closest('.fl-note') && target.closest?.('.fl-frames')))) cancel();
  }
}).observe(document.documentElement, {
  subtree: true, childList: true, attributes: true,
  attributeFilter: ['readonly', 'disabled', 'hidden', 'inert']
});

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
