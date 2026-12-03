const converters = new Map();

export function splitWords(source) {
  return source.split(/[,，、､\r\n]+/u).map(word => word.trim()).filter(Boolean);
}

export function prepareMaterial(source, settings, env = globalThis) {
  const words = splitWords(source);
  if (!words.length) throw Error('請先貼上至少一組詞彙。');
  const invalid = words.find(word => !/^\p{Script=Han}+$/u.test(word));
  if (invalid) throw Error(`「${invalid}」包含非中文字元。請確認詞彙及分隔符號。`);

  if (!env.OpenCC || !env.SortPhonetics || !env.IMITeacherMaterialInput || !env.IMI_MOE_DICTIONARY) {
    throw Error('標音或中文轉換資料未載入，請重新整理後再試。');
  }
  const simplified = settings.script === 'simplified';
  if (!converters.has(settings.script)) {
    converters.set(settings.script, env.OpenCC.Converter(simplified ? {from:'tw', to:'cn'} : {from:'cn', to:'tw'}));
  }
  const normalized = words.map(converters.get(settings.script));
  const generated = env.IMITeacherMaterialInput.generate(normalized.join('\n'), env.SortPhonetics);
  const rows = env.IMIVocabData.csv(generated.text).map(({cells}) => cells);
  return {words: normalized, rows, unresolved: generated.unresolved};
}

export function makeMaterial(prepared, settings, translations, env = globalThis) {
  const { IMIVocabData: data, IMITeacherMaterialInput: input } = env;
  if (prepared.words.length !== translations.length) throw Error('翻譯筆數與詞彙筆數不符。');
  const rows = prepared.rows.map(([id, tone, char, pinyin, zhuyin, mark]) => [
    id, Number(tone), char, settings.pinyin ? pinyin : '', settings.zhuyin ? zhuyin : '',
    settings.zhuyin ? mark : '', translations[Number(id.slice(1)) - 1]
  ]);
  const json = JSON.stringify({rows}, null, 2);
  const parsed = data.parse(input.importText(json));
  if (parsed.length !== prepared.words.length || parsed.some((word, index) =>
    word.word !== prepared.words[index] || word.meaning !== translations[index] || word.errors.length
  )) {
    throw Error('七欄資料未通過 IMI 匯入檢查，請核對詞彙後重試。');
  }
  return {json, words: parsed};
}
