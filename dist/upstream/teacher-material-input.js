/* Both preparation modes feed the existing vocabulary parser and editor. */
(function (root) {
  'use strict';
  const data = root.IMIVocabData;

  function importText(source) {
    const text = String(source).replace(/^\uFEFF/, '');
    const json = text.trim().replace(/^```json\s*\n([\s\S]*?)\n```$/iu, '$1');
    if (!/^[\[{]/.test(json)) return text;
    let value;
    try {
      value = JSON.parse(json);
    } catch (_) {
      throw Error('JSON 格式不正確，請檢查括號、引號與逗號。');
    }
    if (typeof value?.vText === 'string') return value.vText;
    const rows = Array.isArray(value) ? value : value?.rows ?? value?.words;
    if (!Array.isArray(rows)) throw Error('JSON 須包含詞彙列（rows）、詞彙組（words）或 vText。');
    const cells = rows.flatMap((record, index) => {
      if (Array.isArray(record)) {
        if (!record.every(cell => ['string', 'number'].includes(typeof cell))) {
          throw Error('JSON 詞彙欄位須為文字或數字。');
        }
        return [record];
      }
      if (!Array.isArray(record?.atoms) || !record.atoms.length) {
        throw Error('第 ' + (index + 1) + ' 組 JSON 詞彙缺少單字資料。');
      }
      return record.atoms.map(atom => {
        if (!atom || typeof atom !== 'object') throw Error('JSON 單字資料格式不正確。');
        const row = [
          record.id ?? 'W' + (index + 1), atom.tone, atom.char,
          atom.pinyin ?? '', atom.zhuyin ?? '', atom.mark ?? (atom.zhuyin ? data.marks[atom.tone] ?? '' : ''),
          atom.meaning ?? record.meaning ?? record.translation ?? ''
        ];
        if (!row.every(cell => ['string', 'number'].includes(typeof cell))) {
          throw Error('JSON 詞彙欄位須為文字或數字。');
        }
        return row;
      });
    });
    return data.stringify(cells);
  }

  function generate(source, phonetics) {
    const words = source.split(/[,，、､\r\n]+/u).map(word => word.trim()).filter(Boolean);
    const unresolved = new Set();
    const rows = words.flatMap((word, index) => {
      if (!/^\p{Script=Han}+$/u.test(word)) {
        throw Error('「' + word + '」包含非中文字元。詞與詞之間請用換行、頓號或逗號。');
      }
      return phonetics.generate(word, 'both').map(atom => {
        if (!atom.pinyin || !atom.zhuyin || !atom.tone) {
          unresolved.add(atom.char);
          return ['W' + (index + 1), 1, atom.char, '', '', '', ''];
        }
        return ['W' + (index + 1), atom.tone, atom.char, atom.pinyin, atom.zhuyin, atom.mark, ''];
      });
    });
    return {text: data.stringify(rows), unresolved: [...unresolved], count: words.length};
  }

  root.IMITeacherMaterialInput = {importText, generate};
})(globalThis);
