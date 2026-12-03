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
  return {json, rows, words: parsed};
}

export function makeCombinedMaterial(prepared, settings, variants, env = globalThis) {
  if (variants.length < 2) throw Error('請先完成至少兩種語言的翻譯。');
  const combinedTranslations = prepared.words.map((word, index) =>
    variants.map(({label, material}) => {
      const translation = material.words[index];
      if (translation?.word !== word || !translation.meaning.trim()) {
        throw Error(`「${word}」缺少對應的${label}翻譯。`);
      }
      return translation.meaning;
    }).join(' ／ ')
  );
  const combined = makeMaterial(prepared, settings, combinedTranslations, env);
  for (const {label, material} of variants) {
    if (material.rows.length !== combined.rows.length || material.rows.some((row, index) =>
      row.length !== 7 || combined.rows[index].slice(0, 6).some((cell, column) => row[column] !== cell)
    )) {
      throw Error(`${label}的詞彙或標音與本次教材不一致，請重新產生。`);
    }
  }
  return combined;
}

export function makeMaterialBatch(prepared, settings, variants, env = globalThis) {
  const combined = makeCombinedMaterial(prepared, settings, variants, env);
  const languages = variants.map(({code, label, material}) => ({code, label, rows: material.rows}));
  return {format: 'imi-vocab-batch', version: 1, languages, combined: {rows: combined.rows}};
}
