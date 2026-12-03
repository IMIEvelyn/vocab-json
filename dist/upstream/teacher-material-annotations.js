/* Sorting adapters for the shared vocabulary parser and renderer. */
(function(root){
'use strict';
const A={styles:{combined:'中文＋已填寫的拼音／注音',chinese:'只顯示中文',pinyin:'只顯示拼音',zhuyin:'只顯示注音',hanpy:'中文＋拼音',hanzh:'中文＋注音',pyzh:'拼音＋注音'}};
A.sortingStyles={...A.styles,combined:'中文＋拼音＋注音',chinese:'純中文',pinyin:'純拼音',zhuyin:'純注音'};
A.config=s=>({style:Object.hasOwn(A.styles,s?.textStyle)?s.textStyle:'combined',showMeaning:s?.showMeaning!==false,meaningMode:s?.meaningMode||'both'});
// Retained readings are not enabled readings. Explicit teacher generation mode wins.
A.enabled=group=>{
 const atoms=(group?.cardAtoms||[]).flat(),kind=group?.phoneticType;
 return {py:kind!=='none'&&kind!=='zhuyin'&&atoms.some(a=>a.pinyin),zh:kind!=='none'&&kind!=='pinyin'&&atoms.some(a=>a.zhuyin)};
};
A.available=groups=>(groups||[]).reduce((out,g)=>{const f=A.enabled(g);return {py:out.py||f.py,zh:out.zh||f.zh}},{py:false,zh:false});
A.allowedStyles=groups=>{const a=A.available(groups);return Object.entries(A.sortingStyles).filter(([v])=>v==='chinese'||v==='combined'&&a.py&&a.zh||v==='pinyin'&&a.py||v==='zhuyin'&&a.zh||v==='hanpy'&&a.py||v==='hanzh'&&a.zh||v==='pyzh'&&a.py&&a.zh)};
A.display=(settings,groups)=>{const a=A.available(groups),styles=A.allowedStyles(groups),requested=A.config(settings).style;return {...settings,textStyle:styles.some(([v])=>v===requested)?requested:a.py&&a.zh?'combined':a.zh?'hanzh':a.py?'hanpy':'chinese'}};
A.parse=(source)=>{const groups=new Map;for(const row of IMIVocabularyCore.csvRows(source)){
 const c=row.cells;if(['組別','詞彙組別'].includes(c[0]))continue;
 const fail=m=>{throw Error('第 '+row.line+' 行：'+m)};
 if(c.length!==7)fail('需要七欄；空欄請保留逗號，翻譯含逗號請用雙引號。');
 const [raw,toneText,char,pinyin,zhuyin,mark,meaning]=c,id=raw.toUpperCase();
 if(!/^W\d+$/.test(id))fail('組別請使用 W1、W2 等編號。');
 if(!char||Array.from(char).length!==1||!/\p{Script=Han}/u.test(char))fail('中文欄每行請填一個中文字。');
 if(toneText&&!/^[1-5]$/.test(toneText))fail('聲調請填 1～5，或保留空欄。');
 if(pinyin.length>40||meaning.length>2000)fail('標音或翻譯過長。');
 if(zhuyin&&!/^[\u3105-\u3129]+$/.test(zhuyin))fail('注音欄只填注音，聲調放第六欄。');
 if(mark&&!['ˊ','ˇ','ˋ','˙','ˉ'].includes(mark))fail('注音聲調格式不正確。');
 if(!zhuyin&&mark)fail('沒有注音時，第六欄請留空。');
 const tone=toneText?Number(toneText):({'ˊ':2,'ˇ':3,'ˋ':4,'˙':5,'ˉ':1}[mark]||null);
 if(tone&&mark&&mark!==({1:'ˉ',2:'ˊ',3:'ˇ',4:'ˋ',5:'˙'}[tone]))fail('聲調與注音聲調不一致，請老師確認。');
 if(!groups.has(id))groups.set(id,{id,atoms:[],meanings:[]});const g=groups.get(id);
 g.atoms.push({char,pinyin,zhuyin,mark,tone});if(meaning&&!g.meanings.includes(meaning))g.meanings.push(meaning);
 if(g.atoms.length>500)fail(id+' 超過 500 字，請分組整理。');
 }if(!groups.size)throw Error('請先貼上七欄資料。');
 return [...groups.values()].map(g=>({...g,text:g.atoms.map(a=>a.char).join(''),meaning:g.meanings.length===1?g.meanings[0]:'',conflict:g.meanings.length>1}));
};
// Keep annotations on unchanged characters; inserted characters remain unannotated.
// Ordered alignment also handles repeated characters and punctuation edits.
A.align=(text,atoms=[])=>{const chars=Array.from(text),a=atoms,n=chars.length,m=a.length;
 const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=chars[i]===a[j].char?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
 const result=chars.map(char=>({char,pinyin:'',zhuyin:'',mark:'',tone:null}));let i=0,j=0;
 while(i<n&&j<m){if(chars[i]===a[j].char){result[i]={...a[j]};i++;j++}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}return result;
};
A.cardAtoms=(item)=>{const aligned=A.align(item.text,item.atoms),out=[];let offset=0;for(const card of item.tokens||[item.text]){const length=Array.from(card).length;out.push(aligned.slice(offset,offset+length));offset+=length}return out};
A.punctuation=text=>/[。！？!?]$/.test(text)?'':/[嗎呢？?]$/.test(text)?'？':'。';
A.flags=(atoms,s)=>{const c=A.config(s),f=IMIVocabExport.presentation(c.style,false);if(!f.han&&!atoms.some(a=>f.py&&a.pinyin||f.zh&&a.zhuyin))f.han=true;return f};
A.render=(text,atoms,s)=>{const aligned=A.align(text,atoms),f=A.flags(aligned,s),style=f.han&&!IMIVocabExport.presentation(A.config(s).style,false).han?'chinese':A.config(s).style;
 const visible=f.han?aligned:aligned.filter(a=>f.py&&a.pinyin||f.zh&&a.zhuyin||!/\p{Script=Han}/u.test(a.char));const node=IMIVocabularyCore.renderRecord({atoms:visible},style,false);node.classList.add('sorting-annotated');const units=node.querySelectorAll('.glyph-unit');visible.forEach((a,i)=>{if(s?.sortingLineBreaks&&a.char==='\n'){const br=document.createElement('br');br.className='sorting-line-break';units[i]?.replaceWith(br)}});return node};
root.SortAnnotations=A;
})(globalThis);
