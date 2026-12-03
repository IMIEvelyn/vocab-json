import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {prepareMaterial, makeMaterial, makeMaterialBatch} from '../dist/material.mjs';
import {testConnection, translate} from '../dist/gemini.mjs';

const runtime = vm.createContext({});
runtime.window = runtime;
for (const file of [
  'upstream/vocab-data.js', 'upstream/teacher-material-input.js',
  'upstream/teacher-material-annotations.js', 'upstream/pinyin-pro.js',
  'upstream/teacher-lexicon.js', 'upstream/opencc.js',
  'dictionary.js', 'upstream/teacher-material-phonetics.js'
]) {
  vm.runInContext(readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8'), runtime, {filename: file});
}
const options = {script:'traditional', pinyin:true, zhuyin:true};
const sample = '　以前、以後､經驗,體驗，，這樣\r\n奇怪\n\n辦法、 幫忙、打算　';
const meanings = ['dahulu','setelah itu','pengalaman','mengalami','seperti ini','aneh','cara','membantu','berencana'];

test('nine words round-trip through the unmodified main importer as 18 seven-column rows', () => {
  const material = prepareMaterial(sample, options, runtime);
  const {json, words} = makeMaterial(material, options, meanings, runtime);
  const {rows} = JSON.parse(json);
  assert.deepEqual(Array.from(words, item => item.word), '以前 以後 經驗 體驗 這樣 奇怪 辦法 幫忙 打算'.split(' '));
  assert.deepEqual(Array.from(words, item => item.meaning), meanings);
  assert.equal(rows.length, 18);
  assert.ok(rows.every(row => row.length === 7 && row[3] && row[4]));
  assert.deepEqual(rows[0], ['W1', 3, '以', 'yǐ', 'ㄧ', 'ˇ', 'dahulu']);
  assert.equal(rows[17][0], 'W9');
});

test('one batch keeps separate and combined meanings in importable seven-column rows', () => {
  const settings = {...options, pinyin:false, zhuyin:false};
  const prepared = prepareMaterial('以前、以前', settings, runtime);
  const indonesian = makeMaterial(prepared, settings, ['dulu', 'dulu, “pada masa lalu”'], runtime);
  const vietnamese = makeMaterial(prepared, settings, ['trước đây', 'trước đó, "ngày trước"'], runtime);
  const variants = [
    {code:'id', label:'印尼文', material:indonesian},
    {code:'vi', label:'越南文', material:vietnamese},
  ];
  const {format, version, languages, combined} = makeMaterialBatch(prepared, settings, variants, runtime);
  assert.equal(format, 'imi-vocab-batch');
  assert.equal(version, 1);
  assert.deepEqual(languages.map(({code}) => code), ['id', 'vi']);
  for (const [section, meanings] of [
    [languages[0], ['dulu', 'dulu, “pada masa lalu”']],
    [languages[1], ['trước đây', 'trước đó, "ngày trước"']],
    [combined, ['dulu ／ trước đây', 'dulu, “pada masa lalu” ／ trước đó, "ngày trước"']],
  ]) {
    const words = runtime.IMIVocabData.parse(runtime.IMITeacherMaterialInput.importText(JSON.stringify(section)));
    assert.deepEqual(Array.from(words, word => word.id), ['W1', 'W2']);
    assert.deepEqual(Array.from(words, word => word.meaning), meanings);
    assert.ok(section.rows.every(row => row.length === 7 && row.slice(3, 6).every(cell => cell === '')));
  }
  const other = makeMaterial(prepared, options, ['trước đây', 'trước đó'], runtime);
  assert.throws(() => makeMaterialBatch(prepared, settings, [
    variants[0], {...variants[1], material:other},
  ], runtime), /不一致/);
});

test('script selection, annotation choices and repeated words keep complete rows', () => {
  for (const [pinyin, zhuyin] of [[true,false],[false,true],[false,false]]) {
    const settings = {script:'simplified', pinyin, zhuyin};
    const prepared = prepareMaterial('幫忙，幫忙、一個', settings, runtime);
    const result = makeMaterial(prepared, settings, ['help, assist','help','one'], runtime);
    const {rows} = JSON.parse(result.json);
    assert.deepEqual(Array.from(result.words, item => item.word), ['帮忙','帮忙','一个']);
    assert.deepEqual(Array.from(result.words, item => item.id), ['W1','W2','W3']);
    assert.equal(rows[5][1], 5);
    assert.equal(rows[0][3] !== '', pinyin);
    assert.equal(rows[5][4] !== '', zhuyin);
    assert.equal(rows[5][5], zhuyin ? '˙' : '');
  }
  const prepared = prepareMaterial('帮忙、𠮷', options, runtime);
  assert.deepEqual(prepared.words, ['幫忙','𠮷']);
  assert.deepEqual(Array.from(prepared.unresolved), ['𠮷']);
  assert.throws(() => prepareMaterial('上課,abc', options, runtime), /非中文字元/);
});

test('Gemini translates index-matched words and rejects duplicate indices', async (t) => {
  const controller = new AbortController();
  const key = 'test-placeholder';
  let invalid = false;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(url).host, 'generativelanguage.googleapis.com');
    assert.ok(!url.includes(key));
    assert.equal(init.headers['x-goog-api-key'], key);
    assert.equal(init.credentials, 'omit');
    if (init.method === 'GET') {
      assert.ok(url.endsWith('/gemini-3.8-flash'));
      return Response.json({supportedGenerationMethods:['generateContent']});
    }
    assert.equal(init.method, 'POST');
    const body = JSON.parse(init.body);
    const task = JSON.parse(body.contents[0].parts[0].text);
    if (task.targetLanguage === 'English') {
      assert.ok(url.endsWith('/gemini-3.8-flash:generateContent'));
      assert.equal(body.generationConfig.thinkingConfig.thinkingLevel, 'low');
      assert.deepEqual(task.items, [{index:0,word:'你好'}]);
      return generationResponse([{index:0,translation:'hello'}]);
    }
    assert.deepEqual(task, {targetLanguage:'Indonesian', items:[{index:0,word:'以前'},{index:1,word:'以後'}]});
    const data = [{index:invalid ? 0 : 1,translation:'setelah itu'},{index:0,translation:'dahulu'}];
    return generationResponse(data);
  });
  let verified = false;
  await testConnection(key, controller.signal, 'gemini-3.8-flash', () => { verified = true; });
  assert.equal(verified, true);
  const words = ['以前','以後'];
  assert.deepEqual(await translate(words,'Indonesian',key,controller.signal,()=>{}), ['dahulu','setelah itu']);
  invalid = true;
  await assert.rejects(translate(words,'Indonesian',key,controller.signal,()=>{}), /編號/);
});

function generationResponse(data) {
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(data)}]}}]});
}

test('temporary HTTP failures retry the same request and preserve the selected model', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push([url, init.body]);
    if (calls.length === 1) return Response.json({}, {status:503});
    return generationResponse([{index:0,translation:'dahulu'}]);
  });
  const {signal} = new AbortController();
  assert.deepEqual(await translate(['以前'], 'Indonesian', 'test-placeholder', signal, () => {}), ['dahulu']);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], calls[1]);
  assert.ok(calls[0][0].endsWith('/gemini-3.5-flash-lite:generateContent'));
});

test('persistent server errors stop after two retries and auth errors do not retry', async (t) => {
  let status = 503;
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    attempts++;
    return Response.json({}, {status});
  });
  const {signal} = new AbortController();
  await assert.rejects(translate(['以前'], 'Indonesian', 'test-placeholder', signal, () => {}), /HTTP 503.*重試 2 次/);
  assert.equal(attempts, 3);
  status = 403;
  await assert.rejects(testConnection('test-placeholder', signal), /無法驗證/);
  assert.equal(attempts, 4);
});

test('the connection test distinguishes a successful key lookup from a timed-out translation', async (t) => {
  t.mock.method(AbortSignal, 'timeout', seconds => {
    const controller = new AbortController();
    assert.ok(seconds === 8000 || seconds === 15000);
    if (seconds === 15000) setTimeout(() => controller.abort(), 10);
    return controller.signal;
  });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, {method, signal}) => {
    calls.push(method);
    if (method === 'GET') return Response.json({supportedGenerationMethods:['generateContent']});
    return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), {once:true}));
  });
  let verified = false;
  await assert.rejects(testConnection('test-placeholder', new AbortController().signal, undefined, () => { verified = true; }), /翻譯在 15 秒內未回應/);
  assert.equal(verified, true);
  assert.deepEqual(calls, ['GET', 'POST']);
});
