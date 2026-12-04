import {splitWords, prepareMaterial, makeMaterial, makeCombinedMaterial, makeMaterialBatch} from './material.mjs';
import {testConnection, translate} from './gemini.mjs';
import {greetingAt} from './greeting.mjs';

const presets = [
  ['英文', 'English', '英語'], ['越南文', 'Vietnamese', '越南語'], ['印尼文', 'Indonesian', '印尼語'],
  ['法文', 'French', '法語'], ['西班牙文', 'Spanish', '西班牙語'],
  ['菲律賓文', 'Filipino (Tagalog)', '菲律賓語', '他加祿語', 'Filipino', 'Tagalog'],
  ['柬埔寨文', 'Khmer', '柬埔寨語', '高棉文', '高棉語'], ['捷克文', 'Czech', '捷克語'],
  ['韓文', 'Korean', '韓語'], ['日文', 'Japanese', '日語'], ['泰文', 'Thai', '泰語']
];
const languageCodes = new Map([
  ['英文', 'en'], ['越南文', 'vi'], ['印尼文', 'id'], ['法文', 'fr'], ['西班牙文', 'es'],
  ['菲律賓文', 'fil'], ['柬埔寨文', 'km'], ['捷克文', 'cs'], ['韓文', 'ko'], ['日文', 'ja'], ['泰文', 'th'],
]);
const policyUrl = document.querySelector('meta[name="imi-translation-policy"]')?.content;
let allowedModes = new Set((document.querySelector('meta[name="imi-translation-modes"]')?.content ?? 'single,multiple,combined').split(','));
const canUse = feature => !policyUrl || allowedModes.has(feature);
const selectedLanguages = () => (mode === 'combined' ? pair : settings.languages).filter(Boolean)
  .slice(0, mode === 'separate' && !canUse('multiple') ? 1 : undefined);
const featureFor = (output, count) => output === 'combined' ? 'combined' : count > 1 ? 'multiple' : 'single';

async function checkModePolicy(feature, signal) {
  if (!policyUrl) return;
  const response = await fetch(policyUrl, {cache:'no-store', signal});
  signal.throwIfAborted();
  if (response.status === 403) {
    allowedModes = new Set();
    renderLanguages();
    throw Error('教師端暫停開放，或目前無權限使用。');
  }
  if (!response.ok) throw Error('目前無法查驗翻譯權限，請稍後再試。');
  const {modes} = await response.json();
  signal.throwIfAborted();
  if (!Array.isArray(modes)) throw Error('目前無法查驗翻譯權限，請稍後再試。');
  allowedModes = new Set(modes);
  renderLanguages();
  if (feature ? !canUse(feature) : !modes.length) throw Error('目前未開放此翻譯功能。');
}

const example = '以前、以後、經驗、體驗、這樣、奇怪、辦法、幫忙、打算';
const storageKey = 'imi-vocab-studio-settings-v1';
const defaultSettings = {script:'traditional', zhuyin:true, pinyin:true, languages:['印尼文'], custom:[], removedPresets:[]};
const $ = id => document.getElementById(id);
const matchingKey = value => value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
const safeLabel = value => /[<>]/u.test(value) ? '' : value.trim();
const modeNames = {separate:'模式一｜分語產出', combined:'模式二｜雙外語合併'};
const pairFields = ['first-language', 'second-language'];

let settings = loadSettings();
let mode = !canUse('single') && !canUse('multiple') && canUse('combined') ? 'combined' : 'separate';
let pair = ['', ''];
let tested = false;
let generation;
let testing;
const completedLanguages = new Map();
let batchJson;
let clearWordsTimer;
let clearKeyTimer;
const greeting = greetingAt(new Date());
$('greeting-date').textContent = greeting.date;
$('greeting-message').textContent = greeting.message;
$('greeting').hidden = false;

function findLanguage(name, custom = settings.custom) {
  const key = matchingKey(name);
  return presets.find(names => names.some(value => matchingKey(value) === key))?.[0]
    ?? custom.find(value => matchingKey(value) === key);
}

function loadSettings() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    return {...defaultSettings};
  }
  const custom = [];
  if (Array.isArray(saved?.custom)) {
    for (const label of saved.custom) {
      if (typeof label === 'string' && label.trim() && label.length <= 60 && !findLanguage(label, custom)) custom.push(label);
    }
  }
  const savedLanguages = Array.isArray(saved?.languages) ? saved.languages :
    (typeof saved?.language === 'string' ? [saved.language] : defaultSettings.languages);
  const removedPresets = presets.map(([label]) => label)
    .filter(label => Array.isArray(saved?.removedPresets) && saved.removedPresets.includes(label));
  const languages = [...new Set(savedLanguages
    .filter(name => typeof name === 'string')
    .map(name => findLanguage(name, custom))
    .filter(label => label && !removedPresets.includes(label)))];
  return {
    script: saved?.script === 'simplified' ? 'simplified' : 'traditional',
    zhuyin: typeof saved?.zhuyin === 'boolean' ? saved.zhuyin : true,
    pinyin: typeof saved?.pinyin === 'boolean' ? saved.pinyin : true,
    languages,
    custom,
    removedPresets
  };
}

function saveSettings() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    return false;
  }
  return true;
}

function status(target, message = '', tone = '') {
  const node = typeof target === 'string' ? $(target) : target;
  node.textContent = message;
  node.dataset.tone = tone;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function visiblePresets() {
  return presets.map(([label]) => label).filter(label => !settings.removedPresets.includes(label));
}

function renderLanguages() {
  const labels = [...visiblePresets(), ...settings.custom];
  const separate = canUse('single') || canUse('multiple');
  if (mode === 'combined' && !canUse('combined') && separate) mode = 'separate';
  if (mode === 'separate' && !separate && canUse('combined')) mode = 'combined';
  for (const option of document.querySelectorAll('input[name=output-mode]')) {
    const permitted = option.value === 'combined' ? canUse('combined') : separate;
    option.disabled = !permitted;
    option.closest('label').hidden = !permitted;
    option.checked = option.value === mode;
  }
  const combined = mode === 'combined';
  $('language-multiple').hidden = combined;
  $('language-cards').hidden = combined;
  $('language-pair').hidden = !combined;
  const options = labels.map(label => {
    const card = element('label', undefined, 'option');
    const checkbox = element('input');
    checkbox.type = canUse('multiple') ? 'checkbox' : 'radio';
    checkbox.name = 'language';
    checkbox.value = label;
    checkbox.checked = selectedLanguages().includes(label);
    card.append(checkbox, element('span', label));
    return card;
  });
  $('language-cards').replaceChildren(...options);
  $('add-language-button').textContent = combined ? '＋ 新增至語言清單' : '＋ 新增語言';
  if (combined) {
    pairFields.forEach((id, index) => {
      const picker = $(id);
      const current = labels.includes(pair[index]) ? pair[index] : '';
      $(id + '-value').textContent = current || '請選擇語言';
      const choices = ['', ...labels].map(label => {
        const button = element('button', label || '請選擇語言');
        button.type = 'button';
        button.disabled = !!label && label === pair[1 - index];
        button.setAttribute('aria-pressed', String(label === current));
        button.addEventListener('click', () => {
          picker.open = false;
          if (pair[index] !== label) {
            pair[index] = label;
            clearResult();
            renderLanguages();
          }
          picker.querySelector('summary').focus();
        });
        return button;
      });
      picker.querySelector('.pair-options').replaceChildren(...choices);
    });
  } else {
    pairFields.forEach(id => { $(id).open = false; });
  }
  $('add-language').hidden = !separate && !canUse('combined');
  if (!options.length) status('language-status', '目前沒有語言可選擇。');
}

function stopGeneration() {
  if (generation) {
    generation.abort();
    generation = undefined;
  }
  setGenerating(false);
}

function clearResult() {
  completedLanguages.clear();
  batchJson = undefined;
  $('download-batch').hidden = true;
  status('batch-status');
  $('results').hidden = true;
  $('result-list').replaceChildren();
  status('generation-status');
  stopGeneration();
  updateClearWords();
}

function updateSettings(changes, message = '', destination = 'language-status') {
  settings = {...settings, ...changes};
  const saved = saveSettings();
  clearResult();
  status(destination, saved ? message : '目前瀏覽器無法儲存設定，這次仍可使用。', saved ? '' : 'error');
}

function setGenerating(active, success = false) {
  const partiallyComplete = completedLanguages.size > 0 && completedLanguages.size < selectedLanguages().length;
  const button = $('generate');
  button.disabled = active;
  button.dataset.success = String(success);
  button.textContent = active ? '產生中…' : success ? '已產生 JSON' :
    (partiallyComplete ? '重試未完成語種' : '產生教材 JSON');
  $('cancel-generation').hidden = !active;
}

$('cancel-generation').addEventListener('click', () => {
  stopGeneration();
  const message = mode === 'separate' && completedLanguages.size ? `已取消，已完成的 ${completedLanguages.size} 種語言仍可複製。` : '已取消產生，詞彙仍保留在輸入框。';
  status('generation-status', message);
  $('generate').focus();
});

for (const radio of document.querySelectorAll('input[name=output-mode]')) {
  radio.addEventListener('change', () => {
    mode = radio.value;
    clearResult();
    renderLanguages();
  });
}
pairFields.forEach((id, index) => {
  const picker = $(id);
  const summary = picker.querySelector('summary');
  summary.addEventListener('click', () => { $(pairFields[1 - index]).open = false; });
  picker.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !picker.open) return;
    picker.open = false;
    summary.focus();
    event.preventDefault();
  });
  picker.addEventListener('focusout', event => {
    if (event.relatedTarget && !picker.contains(event.relatedTarget)) picker.open = false;
  });
});
document.addEventListener('click', event => {
  pairFields.forEach(id => {
    if (!$(id).contains(event.target)) $(id).open = false;
  });
});

for (const radio of document.querySelectorAll('input[name=script]')) {
  radio.checked = radio.value === settings.script;
  radio.addEventListener('change', () => updateSettings({script:radio.value}));
}
for (const kind of ['zhuyin','pinyin']) {
  $(kind).checked = settings[kind];
  $(kind).addEventListener('change', () => updateSettings({[kind]:$(kind).checked}));
}
renderLanguages();
$('language-cards').addEventListener('change', event => {
  const {checked, value} = event.target;
  const languages = checked
    ? canUse('multiple') ? [...settings.languages, value] : [value]
    : settings.languages.filter(language => language !== value);
  updateSettings({languages});
});

$('add-language').addEventListener('submit', event => {
  event.preventDefault();
  const input = $('new-language');
  const name = safeLabel(input.value);
  if (!name) {
    status('language-status', '請先輸入語言名稱。', 'error');
    input.focus();
    return;
  }
  const existing = findLanguage(name);
  if (settings.removedPresets.includes(existing)) {
    const removedPresets = settings.removedPresets.filter(label => label !== existing);
    const languages = mode === 'separate' ? (canUse('multiple') ? [...settings.languages, existing] : [existing]) : settings.languages;
    updateSettings({removedPresets, languages}, `已重新加入「${existing}」。`);
    input.value = '';
    renderLanguages();
    return;
  }
  if (mode === 'combined') {
    if (existing) {
      status('language-status', `「${existing}」已在語言清單中。`);
    } else {
      updateSettings({custom:[...settings.custom, name]}, `已將「${name}」加入共用語言清單，可在外語 1 或外語 2 選用。`);
    }
    input.value = '';
    renderLanguages();
    return;
  }
  if (existing && settings.languages.includes(existing)) {
    status('language-status', `「${existing}」已勾選。`);
  } else if (existing) {
    updateSettings({languages:canUse('multiple') ? [...settings.languages, existing] : [existing]}, `已勾選「${existing}」。`);
  } else {
    updateSettings({languages:canUse('multiple') ? [...settings.languages, name] : [name], custom:[...settings.custom, name]}, `已新增並勾選「${name}」。`);
  }
  input.value = '';
  renderLanguages();
});

function removeLanguage(label, changes) {
  const languages = settings.languages.filter(value => value !== label);
  pair = pair.map(value => value === label ? '' : value);
  updateSettings({...changes, languages}, `已移除「${label}」。`, 'custom-status');
  status('language-status');
  renderLanguages();
  renderLanguageManager();
}

function renderLanguageManager() {
  const presetList = $('preset-list');
  presetList.replaceChildren();
  const labels = visiblePresets();
  $('preset-management').hidden = !labels.length;
  for (const label of labels) {
    const row = element('div', undefined, 'custom-item spread');
    const remove = element('button', '移除', 'button secondary danger');
    remove.type = 'button';
    remove.setAttribute('aria-label', `移除 ${label}`);
    remove.addEventListener('click', () => removeLanguage(label, {removedPresets:[...settings.removedPresets, label]}));
    row.append(element('span', label), remove);
    presetList.append(row);
  }
  const list = $('custom-list');
  list.replaceChildren();
  if (!settings.custom.length) {
    list.append(element('p', '目前沒有自訂語言。', 'hint'));
    return;
  }
  for (const label of settings.custom) {
    const row = element('form', undefined, 'custom-item');
    const input = element('input');
    input.type = 'text';
    input.value = label;
    input.maxLength = 60;
    input.setAttribute('aria-label', `編輯 ${label} 的名稱`);
    const rename = element('button', '儲存名稱', 'button secondary');
    rename.type = 'submit';
    const remove = element('button', '移除', 'button secondary danger');
    remove.type = 'button';
    remove.setAttribute('aria-label', `移除 ${label}`);
    row.append(input, rename, remove);
    list.append(row);
    row.addEventListener('submit', event => {
      event.preventDefault();
      const name = safeLabel(input.value);
      const existing = findLanguage(name);
      if (!name || (existing && existing !== label)) {
        status('custom-status', name ? `「${existing}」已在語言清單中。` : '請輸入語言名稱。', 'error');
        input.focus();
        return;
      }
      if (name === label) return;
      const custom = settings.custom.map(value => value === label ? name : value);
      const languages = settings.languages.map(value => value === label ? name : value);
      pair = pair.map(value => value === label ? name : value);
      updateSettings({custom, languages}, `已更名為「${name}」。`, 'custom-status');
      renderLanguages();
      renderLanguageManager();
    });
    remove.addEventListener('click', () => {
      const custom = settings.custom.filter(value => value !== label);
      removeLanguage(label, {custom});
    });
  }
}

$('manage-language').addEventListener('click', () => {
  renderLanguageManager();
  status('custom-status');
  $('language-dialog').showModal();
});
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => $(button.dataset.close).close());
}

function updateCount() {
  $('word-count').textContent = `${splitWords($('word-input').value).length} 組詞彙`;
}
function updateClearWords() {
  $('clear-words').disabled = !$('word-input').value && $('results').hidden;
}
$('clear-words').addEventListener('click', () => {
  const dialog = $('clear-words-dialog');
  dialog.returnValue = '';
  dialog.showModal();
});
$('clear-words-dialog').addEventListener('close', event => {
  if (event.currentTarget.returnValue !== 'confirm') return;
  $('word-input').value = '';
  updateCount();
  clearResult();
  const button = $('clear-words');
  button.textContent = '已清除詞彙';
  clearTimeout(clearWordsTimer);
  clearWordsTimer = setTimeout(() => { button.textContent = '清除詞彙'; }, 1800);
  $('word-input').focus();
});
$('word-input').addEventListener('input', () => {
  clearTimeout(clearWordsTimer);
  $('clear-words').textContent = '清除詞彙';
  updateCount();
  clearResult();
});
$('sample').addEventListener('click', () => {
  if ($('word-input').value.trim() && $('word-input').value !== example &&
      !window.confirm('用範例取代目前輸入的詞彙？')) return;
  $('word-input').value = example;
  $('word-input').dispatchEvent(new Event('input'));
  $('word-input').focus();
});

function showKey(visible) {
  $('api-key').type = visible ? 'text' : 'password';
  $('toggle-key').textContent = visible ? '隱藏' : '顯示';
  $('toggle-key').setAttribute('aria-pressed', String(visible));
}

function updateConnection() {
  const hasKey = Boolean($('api-key').value.trim());
  $('connection').dataset.state = tested ? 'ready' : 'pending';
  $('connection-label').textContent = tested ? 'Gemini 已連線' : (hasKey ? '已輸入 Key，尚未驗證' : '尚未連線');
  $('clear-key').disabled = !$('api-key').value;
}
$('toggle-key').addEventListener('click', () => showKey($('api-key').type === 'password'));
function resetKeyStatus() {
  testing?.abort();
  testing = undefined;
  setTesting(false);
  tested = false;
  updateConnection();
  status('key-status');
}
function setTesting(active, success = false) {
  const button = $('test-key');
  button.disabled = active;
  button.dataset.success = String(success);
  button.textContent = active ? '測試中…' : success ? '連線成功' : '測試連線';
  $('cancel-test').hidden = !active;
}
$('cancel-test').addEventListener('click', () => {
  resetKeyStatus();
  status('key-status', '已取消測試。');
  $('test-key').focus();
});
function updateApiSettings() {
  resetKeyStatus();
  if (generation) {
    stopGeneration();
    status('generation-status', 'API 設定已變更，請重新開始未完成的翻譯。');
  }
}
$('api-key').addEventListener('input', () => {
  clearTimeout(clearKeyTimer);
  $('clear-key').textContent = '清除 API Key';
  updateApiSettings();
});
$('gemini-model').addEventListener('change', updateApiSettings);
$('clear-key').addEventListener('click', () => {
  $('api-key').value = '';
  showKey(false);
  updateApiSettings();
  const button = $('clear-key');
  button.textContent = '已清除 API Key';
  clearTimeout(clearKeyTimer);
  clearKeyTimer = setTimeout(() => { button.textContent = '清除 API Key'; }, 1800);
  $('api-key').focus();
});
$('test-key').addEventListener('click', async () => {
  if (testing) return;
  const key = $('api-key').value.trim();
  if (!key) {
    status('key-status', '請先輸入 Gemini API Key。', 'error');
    $('api-key').focus();
    return;
  }
  const controller = new AbortController();
  testing = controller;
  tested = false;
  updateConnection();
  setTesting(true);
  status('key-status', '正在驗證 API Key 與模型權限…');
  let keyVerified = false;
  let success = false;
  try {
    await checkModePolicy(null, controller.signal);
    await testConnection(key, controller.signal, $('gemini-model').value, () => {
      if (testing !== controller) return;
      keyVerified = true;
      status('key-status', 'Key 驗證成功，正在翻譯測試詞彙…');
    });
    if (testing !== controller) return;
    tested = true;
    success = true;
    status('key-status', '測試翻譯成功，可以產生教材 JSON。', 'success');
  } catch (error) {
    if (testing !== controller) return;
    tested = false;
    status('key-status', keyVerified ? `Key 驗證成功。${error.message}` : error.message, 'error');
  } finally {
    if (testing === controller) {
      testing = undefined;
      setTesting(false, success);
      updateConnection();
    }
  }
});

function renderResult(prepared, material, options, language, order = options.languages.indexOf(language)) {
  const card = $('result-template').content.firstElementChild.cloneNode(true);
  const title = card.querySelector('.result-language');
  title.textContent = language;
  title.id = `result-language-${order}`;
  card.dataset.order = order;
  card.setAttribute('aria-labelledby', title.id);
  card.querySelector('.table-scroll').setAttribute('aria-label', `${language}詞彙預覽`);

  const head = element('tr');
  const columns = [['中文', word => word.word]];
  if (options.zhuyin) columns.push(['注音', word => word.atoms.map(atom => atom.tone === 5 ? atom.mark + atom.zhuyin : atom.zhuyin + atom.mark).join(' ')]);
  if (options.pinyin) columns.push(['拼音', word => word.pinyin]);
  columns.push([language, word => word.meaning]);
  for (const [name] of columns) {
    const cell = element('th', name);
    cell.scope = 'col';
    head.append(cell);
  }
  card.querySelector('thead').append(head);
  const rows = document.createDocumentFragment();
  for (const word of material.words) {
    const tr = element('tr');
    for (const [, value] of columns) tr.append(element('td', value(word)));
    rows.append(tr);
  }
  card.querySelector('tbody').append(rows);
  card.querySelector('.result-caption').textContent = `${prepared.words.length} 組詞彙 · ${prepared.rows.length} 列 · 七欄 JSON`;
  const output = card.querySelector('.json-output');
  output.setAttribute('aria-label', `${language}教材 JSON`);
  output.value = material.json;

  const review = card.querySelector('.review-note');
  review.hidden = !prepared.unresolved.length || !(options.pinyin || options.zhuyin);
  review.textContent = `請在 IMI 教師端核對這些字的標音：${prepared.unresolved.join('、')}`;
  const exportStatus = card.querySelector('.export-status');
  const copy = card.querySelector('.copy-result');
  copy.setAttribute('aria-label', `複製 ${language} JSON`);
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(material.json);
      status(exportStatus, `已複製${language} JSON。`, 'success');
    } catch {
      output.closest('details').open = true;
      output.select();
      status(exportStatus, '請使用鍵盤複製已選取的 JSON，或下載檔案。');
    }
  });
  const download = card.querySelector('.download-result');
  download.setAttribute('aria-label', `下載 ${language} JSON`);
  download.addEventListener('click', () => {
    const safeName = language.replace(/[<>:"/\\|?*\u0000-\u001f]/gu, '-');
    downloadJson(material.json, `IMI-vocabulary-${safeName}.json`);
    status(exportStatus, `已開始下載${language} JSON。`, 'success');
  });

  const list = $('result-list');
  const following = [...list.children].find(result => Number(result.dataset.order) > order);
  list.insertBefore(card, following ?? null);
  $('results-mode').textContent = modeNames[options.mode];
  $('results-hint').textContent = options.mode === 'combined'
    ? '將合併的 JSON 貼到蜂巢詞序活動教師端的「匯入 JSON 資料」，再確認詞彙校正。'
    : '各語種的 JSON 請分別貼到蜂巢詞序活動教師端的「匯入 JSON 資料」，再確認詞彙校正。';
  $('results').hidden = false;
  updateClearWords();
}

function downloadJson(json, filename) {
  const url = URL.createObjectURL(new Blob([json + '\n'], {type:'application/json;charset=utf-8'}));
  const link = element('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function prepareBatch(prepared, options) {
  const {languages} = options;
  if (languages.length < 2 || !canUse('multiple') || !canUse('combined')) return;
  const missing = languages.filter(label => !completedLanguages.has(label));
  if (missing.length) {
    status('batch-status', `待完成的語言：${missing.join('、')}。完成後可下載整批教材。`);
    return;
  }
  try {
    const variants = languages.map(label => ({
      code: languageCodes.get(label) ?? null,
      label,
      material: completedLanguages.get(label),
    }));
    batchJson = JSON.stringify(makeMaterialBatch(prepared, options, variants), null, 2);
    $('download-batch').hidden = false;
  } catch (error) {
    status('batch-status', error.message, 'error');
  }
}

$('download-batch').addEventListener('click', () => {
  if (!batchJson || !canUse('multiple') || !canUse('combined')) return;
  downloadJson(batchJson, 'IMI-vocabulary-batch.json');
  status('batch-status', '已開始下載本次多語教材。', 'success');
});

$('generate').addEventListener('click', async () => {
  if (generation) return;
  const key = $('api-key').value.trim();
  if (!key) {
    status('key-status', '請先輸入自己的 Gemini API Key。', 'error');
    $('api-key').focus();
    return;
  }
  const languages = selectedLanguages();
  if (mode === 'combined' && (languages.length !== 2 || languages[0] === languages[1])) {
    status('generation-status', '請為外語 1 和外語 2 選擇兩種不同的語言。', 'error');
    $(pairFields[!pair[0] ? 0 : 1]).querySelector('summary').focus();
    return;
  }
  if (!languages.length) {
    status('generation-status', '請至少勾選一種輔助語言。', 'error');
    $('language-cards').querySelector('input')?.focus();
    return;
  }
  if (!canUse(featureFor(mode, languages.length))) {
    status('generation-status', '目前未開放此翻譯功能。', 'error');
    return;
  }
  let prepared;
  try {
    prepared = prepareMaterial($('word-input').value, settings);
  } catch (error) {
    status('generation-status', error.message, 'error');
    $('word-input').focus();
    return;
  }
  if ([...completedLanguages.keys()].some(label => !languages.includes(label)) ||
      languages.every(label => completedLanguages.has(label))) clearResult();
  status('batch-status');
  const options = {...settings, languages, mode};
  const model = $('gemini-model').value;
  const controller = new AbortController();
  generation = controller;
  setGenerating(true);
  const failures = [];
  for (const language of options.languages) {
    if (completedLanguages.has(language)) continue;
    const target = presets.find(([label]) => label === language)?.[1] ?? language;
    try {
      await checkModePolicy(featureFor(options.mode, options.languages.length), controller.signal);
      if (generation !== controller) return;
      const translations = await translate(prepared.words, target, key, controller.signal, (start, end) => {
        if (generation !== controller) return;
        status('generation-status', `正在翻譯${language}（第 ${start + 1}–${end} 組）。已完成 ${completedLanguages.size}／${options.languages.length} 種語言。`);
      }, model);
      if (generation !== controller) return;
      const material = makeMaterial(prepared, options, translations);
      if (options.mode === 'separate') renderResult(prepared, material, options, language);
      completedLanguages.set(language, material);
    } catch (error) {
      if (generation !== controller) return;
      failures.push(`${language}：${error.message}`);
      if ([400, 401, 402, 403, 404, 429].includes(error.httpStatus)) break;
    }
  }
  if (generation !== controller) return;
  stopGeneration();
  const completion = `已產生 ${completedLanguages.size}／${options.languages.length} 種語言的教材 JSON。`;
  status('generation-status', [completion, ...failures].join(' '), failures.length ? 'error' : 'success');
  let success = !failures.length && completedLanguages.size === languages.length;
  if (options.mode === 'combined' && canUse('combined') && languages.every(label => completedLanguages.has(label))) {
    try {
      const variants = languages.map(label => ({label, material:completedLanguages.get(label)}));
      const material = makeCombinedMaterial(prepared, options, variants);
      const json = JSON.stringify({rows:material.rows, translationLanguages:[...languages]}, null, 2);
      renderResult(prepared, {...material, json}, options, languages.join(' ＋ '), 0);
      status('generation-status', '已產生一份雙外語合併教材 JSON。', 'success');
    } catch (error) {
      success = false;
      status('generation-status', error.message, 'error');
    }
  } else if (options.mode === 'separate' && completedLanguages.size) {
    prepareBatch(prepared, options);
  }
  if (success) {
    setGenerating(false, true);
    tested = true;
    updateConnection();
  }
  if (completedLanguages.size && document.activeElement === document.body) $('results-heading').focus();
});
