// Same read-only dictionary projection used by imi-vocab-hub's teacher editor.
window.IMI_MOE_DICTIONARY = {
  words: Object.fromEntries(Object.entries(window.IMIToneLexicon.words).map(
    ([word, entries]) => [word, entries.flatMap(entry => [entry.pinyin, entry.variantPinyin].filter(value => value?.trim()))]
  ))
};
