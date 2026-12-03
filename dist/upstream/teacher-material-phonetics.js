/* IMI PDF Studio 85ff65af82fc: local phonetics, adapted for Sorting only. */
(function(root){'use strict';
    const filterPhoneticTokens = (str) => {
      if (!str) return [];
      const cleanedStr = str.replace(/[，。！？；：「」『』、\(\)（）"'.,~—《》〈〉…?!:;\-]/g, ' ');
      return cleanedStr.trim().split(/(?:\s+|　+)/).filter(Boolean);
    };


    // Browser-local phonetics. Source text and existing ruby/zhuyin renderers remain untouched.
    const PINYIN_INITIALS = Object.freeze({zh:'ㄓ',ch:'ㄔ',sh:'ㄕ',b:'ㄅ',p:'ㄆ',m:'ㄇ',f:'ㄈ',d:'ㄉ',t:'ㄊ',n:'ㄋ',l:'ㄌ',g:'ㄍ',k:'ㄎ',h:'ㄏ',j:'ㄐ',q:'ㄑ',x:'ㄒ',r:'ㄖ',z:'ㄗ',c:'ㄘ',s:'ㄙ'});
    const PINYIN_FINALS = Object.freeze({
      a:'ㄚ',o:'ㄛ',e:'ㄜ',ai:'ㄞ',ei:'ㄟ',ao:'ㄠ',ou:'ㄡ',an:'ㄢ',en:'ㄣ',ang:'ㄤ',eng:'ㄥ',ong:'ㄨㄥ',er:'ㄦ',
      i:'ㄧ',ia:'ㄧㄚ',ie:'ㄧㄝ',iao:'ㄧㄠ',iu:'ㄧㄡ',ian:'ㄧㄢ',in:'ㄧㄣ',iang:'ㄧㄤ',ing:'ㄧㄥ',iong:'ㄩㄥ',
      u:'ㄨ',ua:'ㄨㄚ',uo:'ㄨㄛ',uai:'ㄨㄞ',ui:'ㄨㄟ',uan:'ㄨㄢ',un:'ㄨㄣ',uang:'ㄨㄤ',ueng:'ㄨㄥ',
      v:'ㄩ',ve:'ㄩㄝ',van:'ㄩㄢ',vn:'ㄩㄣ',ue:'ㄩㄝ'
    });
    const pinyinToZhuyinLocal = syllable => {
      const raw = String(syllable || '').toLowerCase().trim();
      if (!raw) return '';
      let tone = 5; // 無調號視為輕聲；一聲由拼音長音符判斷
      for (const [mark,num] of [['\u0301',2],['\u030c',3],['\u0300',4],['\u0304',1]]) {
        if (raw.normalize('NFD').includes(mark)) { tone = num; break; }
      }
      if (/[1-4]$/.test(raw)) tone = Number(raw.slice(-1));
      let plain = raw.normalize('NFD').replace(/u\u0308/g,'v').replace(/[\u0300-\u036f]/g,'').replace(/[0-5]$/,'').replace(/u:/g,'v').replace(/ü/g,'v');
      const specialY = {yi:'ㄧ',ya:'ㄧㄚ',yo:'ㄧㄛ',ye:'ㄧㄝ',yao:'ㄧㄠ',you:'ㄧㄡ',yan:'ㄧㄢ',yin:'ㄧㄣ',yang:'ㄧㄤ',ying:'ㄧㄥ',yong:'ㄩㄥ',yu:'ㄩ',yue:'ㄩㄝ',yuan:'ㄩㄢ',yun:'ㄩㄣ'};
      const specialW = {wu:'ㄨ',wa:'ㄨㄚ',wo:'ㄨㄛ',wai:'ㄨㄞ',wei:'ㄨㄟ',wan:'ㄨㄢ',wen:'ㄨㄣ',wang:'ㄨㄤ',weng:'ㄨㄥ'};
      let bop = specialY[plain] || specialW[plain] || '';
      if (!bop) {
        const init = Object.keys(PINYIN_INITIALS).find(x=>plain.startsWith(x)) || '';
        let final = plain.slice(init.length);
        if (['j','q','x'].includes(init) && final.startsWith('u')) final = 'v'+final.slice(1);
        if (['zh','ch','sh','r','z','c','s'].includes(init) && final==='i') final='';
        if (final==='iou') final='iu';
        if (final==='uei') final='ui';
        if (final==='uen') final='un';
        bop=(PINYIN_INITIALS[init] || '')+(PINYIN_FINALS[final] || '');
      }
      if (!bop) return '';
      return tone===5?'˙'+bop:bop+({1:'',2:'ˊ',3:'ˇ',4:'ˋ'}[tone]||'');
    };
    // Official MOE dictionary remains read-only; IMI teaching defaults are independent.
    const MOE_WORDS = window.IMI_MOE_DICTIONARY?.words || {};
    const MOE_TEACHING_WORDS = Object.freeze({
      '怎麼樣':'zěn me yàng','一个':'yí ge','一個':'yí ge',
      '两个':'liǎng ge','兩個':'liǎng ge',
      '意思':'yì si','上個':'shàng ge','下個':'xià ge',
      '這個':'zhè ge','这个':'zhè ge','那個':'nà ge','那个':'nà ge',
      '每個':'měi ge','每个':'měi ge','幾個':'jǐ ge','几个':'jǐ ge',
    });
    // Classroom defaults, independent of dictionary entry order. Contextual words win.
    const COMMON_READINGS = Object.freeze({
      '一':['yī','yí','yì'],'不':['bù','bú'],
      '個':['ge','gè','gě'],'个':['ge','gè','gě'],'看':['kàn','kān'],'期':['qí','jī'],
      '中':['zhōng','zhòng'],'要':['yào','yāo'],'說':['shuō','shuì','yuè'],'说':['shuō','shuì','yuè'],
      '會':['huì','kuài'],'会':['huì','kuài'],'大':['dà','dài'],'重':['zhòng','chóng'],
      '的':['de','dí','dì'],'得':['de','dé','děi'],'地':['dì','de'],'了':['le','liǎo'],
      '著':['zhe','zhù','zháo','zhuó','zhāo'],'着':['zhe','zháo','zhuó','zhāo'],
      '還':['hái','huán'],'还':['hái','huán'],'好':['hǎo','hào'],'行':['xíng','háng'],
      '長':['cháng','zhǎng'],'长':['cháng','zhǎng'],'樂':['lè','yuè'],'乐':['lè','yuè'],
      '和':['hé','hàn','hè','huò','hú','huo'],'便':['biàn','pián'],'差':['chà','chā','chāi','cī'],
      '為':['wèi','wéi'],'为':['wèi','wéi'],'教':['jiāo','jiào'],'只':['zhǐ','zhī'],
      '都':['dōu','dū'],'哪':['nǎ','na','né'],'嗎':['ma','má','mǎ'],'吗':['ma','má','mǎ'],
      '呢':['ne','ní'],'吧':['ba','bā'],'覺':['jué','jiào'],'觉':['jué','jiào']
    });
    const MOE_MAX_WORD_LENGTH = 9;
    const contextualWordSegments = text => {
      const chars=Array.from(String(text||''));
      const segments=[];
      for(let i=0;i<chars.length;){
        if(!/[\u3400-\u9fff]/.test(chars[i])){i++;continue;}
        let chosen='';
        for(let n=Math.min(MOE_MAX_WORD_LENGTH,chars.length-i);n>1;n--){
          const candidate=chars.slice(i,i+n).join('');
          if(MOE_TEACHING_WORDS[candidate]||MOE_WORDS[candidate]){chosen=candidate;break;}
        }
        if(!chosen && /[一二三四五六七八九十百千兩两幾几這这那哪每]/.test(chars[i]) && /[個个]/.test(chars[i+1]||'')){
          chosen=chars.slice(i,i+2).join('');
        }
        if(!chosen)chosen=chars[i];
        segments.push({text:chosen,start:i,end:i+Array.from(chosen).length});
        i+=Array.from(chosen).length;
      }
      return segments;
    };
    const syllableBase=s=>String(s||'').normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g,'').normalize('NFC');
    const moeWordReading = (word,guess=[]) => {
      if(MOE_TEACHING_WORDS[word])return MOE_TEACHING_WORDS[word];
      const entries=(MOE_WORDS[word]||[]).filter(r=>filterPhoneticTokens(r).length===Array.from(word).length);
      // Prefer the contextual syllable bases, then its tone. Spoken neutral variants
      // remain available without letting a rare, unrelated reading become the default.
      const score=r=>filterPhoneticTokens(r).reduce((n,py,i)=>n+(guess[i]&&syllableBase(py)===syllableBase(guess[i])?10:0)+(py===guess[i]?2:0)+(/^[a-zü]+$/i.test(py)?.5:0),0);
      return entries.sort((a,b)=>score(b)-score(a))[0]||'';
    };
    const contextualReadingFor = (word, fullText, start, end, guess=[]) => {
      if(word==='東西'||word==='东西'){
        const left=fullText.slice(Math.max(0,start-3),start);
        const right=fullText.slice(end,end+4);
        // Directional compounds: 東西向、東西兩側、東西方等。
        if(/(?:南北|方向)$/.test(left)||/^(?:向|方|兩側|两侧|部|岸|南北|方向)/.test(right))return 'dōng xī';
        return 'dōng xi';
      }
      return moeWordReading(word,guess);
    };
    const localPhoneticsFor = text => {
      const pinyinTool = window.pinyinPro?.pinyin;
      if (!pinyinTool) return {pinyin:'',zhuyin:'',unavailable:true};
      const syllables=[];
      for (const group of String(text||'').match(/[\u3400-\u9fff]+/g)||[]) {
        const readings=pinyinTool(group,{type:'array',toneSandhi:{yi:true,bu:true,thirdTone:false}});
        const sequence=(Array.isArray(readings)?readings:String(readings).split(/\s+/)).filter(Boolean);
        const chars=Array.from(group);
        for(const segment of contextualWordSegments(group)){
          // Individual characters can have multiple official readings; do not use
          // the dictionary's first entry to override a contextual library guess.
          if(Array.from(segment.text).length<2)continue;
          const selected=filterPhoneticTokens(contextualReadingFor(segment.text,group,segment.start,segment.end,sequence.slice(segment.start,segment.end)));
          if(selected.length===segment.end-segment.start){
            sequence.splice(segment.start,selected.length,...selected);
          }
        }
        // Apply standalone defaults only outside recognised words. Fixed words such
        // as 看守 / 個人 keep their contextual readings; classifier phrases use ge.
        for(const segment of contextualWordSegments(group))if(segment.end-segment.start===1){
          const preferred=COMMON_READINGS[segment.text]?.[0];if(preferred)sequence[segment.start]=preferred;
        }
        const toneOf=s=>/\u0304/.test(s.normalize('NFD'))?1:/\u0301/.test(s.normalize('NFD'))?2:/\u030c/.test(s.normalize('NFD'))?3:/\u0300/.test(s.normalize('NFD'))?4:5;
        for(let i=0;i<sequence.length;i++){
          const next=i+1<sequence.length?toneOf(sequence[i+1]):0;
          if(chars[i]==='不')sequence[i]=next===4?'bú':'bù';
          if(chars[i]==='一' && !/[第一二三四五六七八九十百千零]/.test(chars[i-1]||'') && !/[一二三四五六七八九十百千零]/.test(chars[i+1]||''))sequence[i]=/[個个]/.test(chars[i+1]||'')?'yí':next===4?'yí':next>0&&next<4?'yì':'yī';
        }
        syllables.push(...sequence);
      }
      return {pinyin:syllables.join(' '),zhuyin:syllables.map(pinyinToZhuyinLocal).join(' '),unavailable:false};
    };

const choices=COMMON_READINGS;
const preferredAt=(text,index)=>{
 const chars=Array.from(String(text||'')),result=localPhoneticsFor(text);
 if(result.unavailable)return COMMON_READINGS[chars[index]]?.[0]||'';
 const offset=chars.slice(0,index).filter(c=>/[\u3400-\u9fff]/.test(c)).length;
 return filterPhoneticTokens(result.pinyin)[offset]||'';
};
const han=c=>/[\u3400-\u9fff]/.test(c);
const atom=(char,py)=>{const zy=pinyinToZhuyinLocal(py),mark=zy.match(/[ˊˇˋ˙]/)?.[0]||'';return {char,pinyin:py,zhuyin:zy.replace(/[ˊˇˋ˙]/g,''),mark,tone:py?({'ˊ':2,'ˇ':3,'ˋ':4,'˙':5}[mark]||1):null}};
root.SortPhonetics={
 withTone(py,tone){let s=String(py||'').normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g,'').normalize('NFC');if(tone===5)return s;let at=s.indexOf('a');if(at<0)at=s.indexOf('e');if(at<0&&s.includes('ou'))at=s.indexOf('o');if(at<0){for(let i=s.length-1;i>=0;i--)if(/[aeiouüê]/u.test(s[i])){at=i;break}}if(at<0)return s;return (s.slice(0,at+1)+({1:'\u0304',2:'\u0301',3:'\u030c',4:'\u0300'}[tone]||'')+s.slice(at+1)).normalize('NFC')},
 atom,segments:contextualWordSegments,
 preferred:preferredAt,
 candidates:(char,current='',text=char,index=0)=>Array.from(new Set([preferredAt(text,index),...(choices[char]||[]),localPhoneticsFor(char).pinyin,...(MOE_WORDS[char]||[]),current].filter(Boolean))),
 generate(text,kind,existing=[]){
  const aligned=root.SortAnnotations.align(text,existing);
  if(kind==='none')return aligned;
  const result=localPhoneticsFor(text);if(result.unavailable)throw Error('標音工具尚未載入，請稍後再試；原輸入仍保留。');
  const py=filterPhoneticTokens(result.pinyin);let n=0;
  return aligned.map(a=>{if(!han(a.char))return a;const fresh=atom(a.char,py[n++]||'');if(a.reviewed)return a;
   const out={...a},refresh=a.source==='generated';if(kind!=='zhuyin'&&(!a.pinyin||refresh))out.pinyin=fresh.pinyin;
   if(kind!=='pinyin'&&(!a.zhuyin||refresh)){const z=a.pinyin&&!refresh?atom(a.char,a.pinyin):fresh;out.zhuyin=z.zhuyin;out.mark=z.mark;out.tone=z.tone;}
   out.source=out.source||(a.pinyin||a.zhuyin?'imported':'generated');return out;});
 }
};
// Preserve a teacher reading only when every optimal ordered alignment agrees.
root.SortPhonetics.regenerate=function(text,kind,oldText,existing=[]){
 const before=root.SortAnnotations.align(oldText,existing),chars=Array.from(text),n=chars.length,m=before.length;
 const punctuation=ch=>/^[\p{P}\p{Z}\s]$/u.test(ch),content=before.filter(a=>!punctuation(a.char));
 if(text!==oldText&&chars.filter(ch=>!punctuation(ch)).join('')===content.map(a=>a.char).join('')){let i=0;return{atoms:chars.map(char=>punctuation(char)?{char,pinyin:'',zhuyin:'',mark:'',tone:null}:{...content[i++]}),reviewRequired:content.some(a=>a.reviewRequired)};}

 const prefix=Array.from({length:n+1},()=>new Uint16Array(m+1)),suffix=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)prefix[i+1][j+1]=chars[i]===before[j].char?prefix[i][j]+1:Math.max(prefix[i][j+1],prefix[i+1][j]);
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)suffix[i][j]=chars[i]===before[j].char?suffix[i+1][j+1]+1:Math.max(suffix[i+1][j],suffix[i][j+1]);
 const options=chars.map(()=>[]),reverse=before.map(()=>[]),score=suffix[0][0],ranks=new Uint32Array(score+1);
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)if(chars[i]===before[j].char&&prefix[i][j]+1+suffix[i+1][j+1]===score){options[i].push(j);reverse[j].push(i);ranks[prefix[i][j]+1]++}
 let reviewRequired=false;const aligned=chars.map((char,i)=>{
  const ids=options[i],unique=ids.length===1&&reverse[ids[0]].length===1&&ranks[prefix[i][ids[0]]+1]===1;
  if(unique)return{...before[ids[0]]};
  const ambiguous=ids.some(j=>before[j].reviewed);if(ambiguous)reviewRequired=true;
  return{char,pinyin:'',zhuyin:'',mark:'',tone:null,...(ambiguous?{reviewRequired:true}:{})};
 });
 // Removed/replaced corrected characters need review; no obsolete reading is reused.
 if(before.some((a,j)=>a.reviewed&&!reverse[j].length))reviewRequired=true;
 if(kind==='none')return{atoms:aligned,reviewRequired};
 const fresh=root.SortPhonetics.generate(text,'both');
 const atoms=aligned.map((a,i)=>{if(!han(a.char)||a.reviewed)return a;const out={...a};
  if(kind!=='zhuyin'||a.pinyin)out.pinyin=fresh[i].pinyin;
  if(kind!=='pinyin'||a.zhuyin){out.zhuyin=fresh[i].zhuyin;out.mark=fresh[i].mark;out.tone=fresh[i].tone;}
  out.source='generated';return out;
 });return{atoms,reviewRequired};
};
})(globalThis);
