/* Builds practice questions for น้องฌอห์น's homework words (data/john-homework.js). */
(function(){
  'use strict';
  const source = window.AR_JOHN_HOMEWORK;
  if(!source || !source.sets || !source.sets.length) return;

  function hash(text){
    let value = 2166136261;
    for(const char of String(text)){ value ^= char.charCodeAt(0); value = Math.imul(value,16777619); }
    return value >>> 0;
  }
  function seededShuffle(values,seedText){
    const result = [...values];
    let seed = hash(seedText) || 1;
    for(let index=result.length-1;index>0;index--){
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      const target = seed % (index + 1);
      [result[index],result[target]] = [result[target],result[index]];
    }
    return result;
  }
  function makeItem(id,category,prompt,correct,wrong,explanation,extra={}){
    const choices = seededShuffle([String(correct),...wrong.map(String)],id);
    return {id,subject:'english',level:'john',category,question:prompt,choices,answer:choices.indexOf(String(correct)),explanation,track:'john',...extra};
  }
  function pickDistinct(pool,count,seed,exclude){
    const seen = new Set(exclude);
    const picked = [];
    for(const value of seededShuffle(pool,seed)){
      if(seen.has(value)) continue;
      seen.add(value);
      picked.push(value);
      if(picked.length === count) break;
    }
    return picked;
  }

  // ตัวลวงของการเติมตัวอักษรตามเสียงที่ครูไฮไลต์สีแดงในใบคำศัพท์
  const phonicsDistractors = {ar:['or','er','ur'],le:['el','al','ul'],ce:['se','ss','s'],ge:['je','dge','g'],ow:['oa','o','ou'],oa:['ow','o','oo']};
  const yDistractors = {y_eye:['i','ie','igh'],y_ee:['ee','ie','ey']};
  const vowels = 'aeiou';
  // คำจริงที่ไม่ควรใช้เป็นตัวสะกดผิด เพราะเด็กอาจสับสนกับคำที่มีความหมาย
  const realWords = new Set(['song','sung','sang','sacks','sicks','sucks','cot','cat','cut','shies','stir','true','hickey','dunce','eves','clan','skirt','dross','dress','chaf','sing','seng','sling','sting','merry','marry','holly','hilly','hall','hull','gifts','star','stare','soar','coot','coast','stay','sky','dry','fry','cry','tiny','tin','boot','bat','bit','but','rod','tod','got','gut','sock','sack','sick','page','cage','race','rice','lace','mice','nice','price','prize','huge','hug','bubble','title','ankle','fly','why','jelly','candy','sunny','funny','shark','barn','born','burn','garden','target']);
  function misspellings(word,seed){
    const letters = [...word];
    const isLetter = char => /[a-z]/i.test(char);
    const swaps = [], doubles = [], vowelChanges = [], drops = [];
    // สลับตัวอักษรที่อยู่ติดกัน
    for(let index=1;index<letters.length-1;index++){
      if(!isLetter(letters[index]) || !isLetter(letters[index+1]) || letters[index] === letters[index+1]) continue;
      const copy = [...letters]; [copy[index],copy[index+1]] = [copy[index+1],copy[index]]; swaps.push(copy.join(''));
    }
    // พยัญชนะซ้ำ หรือตัดตัวซ้ำออก
    for(let index=1;index<letters.length;index++){
      if(!isLetter(letters[index]) || vowels.includes(letters[index].toLowerCase())) continue;
      const copy = [...letters];
      if(letters[index] === letters[index-1]) copy.splice(index,1); else copy.splice(index,0,letters[index]);
      doubles.push(copy.join(''));
    }
    // เปลี่ยนสระ
    letters.forEach((char,index) => {
      const lower = char.toLowerCase();
      if(!vowels.includes(lower)) return;
      for(const vowel of vowels){
        if(vowel === lower) continue;
        const copy = [...letters]; copy[index] = char === lower ? vowel : vowel.toUpperCase(); vowelChanges.push(copy.join(''));
      }
    });
    // ตัดตัวอักษรตรงกลางออกหนึ่งตัว
    for(let index=1;index<letters.length-1;index++){
      if(!isLetter(letters[index])) continue;
      const copy = [...letters]; copy.splice(index,1); drops.push(copy.join(''));
    }
    const usable = value => value !== word && !realWords.has(value.toLowerCase()) && !/\s{2}|^\s|\s$/.test(value);
    const picked = [];
    const take = (pool,limit,tag) => {
      for(const value of seededShuffle(pool.filter(usable),`${seed}-${tag}`)){
        if(picked.length >= 3 || limit <= 0) break;
        if(picked.includes(value)) continue;
        picked.push(value); limit--;
      }
    };
    take(swaps,1,'swap'); take(doubles,1,'double'); take(vowelChanges,1,'vowel');
    take([...swaps,...doubles,...vowelChanges,...drops],3,'any');
    return picked;
  }

  const sets = source.sets.map(set => {
    const groupInfo = Object.fromEntries(set.groups.map(group => [group.id,group]));
    const words = set.words.map(([number,en,th,group,pattern,note]) => ({
      number,en,th,group,pattern:pattern || '',note:note || '',
      label:note ? `${en} (${note})` : en,
      noteTh:note === 'verb' ? 'คำกริยา' : note === 'noun' ? 'คำนาม' : ''
    }));
    const numberValue = {eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20};
    const numberDistractors = {11:['seven','one','twelve'],12:['twenty','two','eleven'],13:['thirty','three','fourteen'],14:['forty','four','fifteen'],15:['fifty','five','sixteen'],16:['sixty','six','seventeen'],17:['seventy','seven','sixteen'],18:['eighty','eight','nineteen'],19:['ninety','nine','eighteen'],20:['twelve','two','thirty']};

    function itemsForWord(word){
      const id = `john-${set.id}-${word.number}`;
      const category = `${groupInfo[word.group]?.titleEn || 'Homework'} · ${set.title}`;
      const others = words.filter(other => other !== word && other.en !== word.en);
      const sameGroup = others.filter(other => other.group === word.group);
      const otherGroup = others.filter(other => other.group !== word.group);
      const thaiWrong = pickDistinct(sameGroup.map(other => other.th),3,`${id}-th`,[word.th]);
      if(thaiWrong.length < 3) thaiWrong.push(...pickDistinct(otherGroup.map(other => other.th),3-thaiWrong.length,`${id}-th2`,[word.th,...thaiWrong]));
      const englishWrong = pickDistinct(sameGroup.map(other => other.en),3,`${id}-en`,[word.en]);
      if(englishWrong.length < 3) englishWrong.push(...pickDistinct(otherGroup.map(other => other.en),3-englishWrong.length,`${id}-en2`,[word.en,...englishWrong]));
      const shown = word.noteTh ? `“${word.en}” (${word.noteTh})` : `“${word.en}”`;
      const base = {word:word.en,group:word.group};
      const items = [
        makeItem(`${id}-meaning`,category,`${shown} แปลว่าอะไร`,word.th,thaiWrong,`${word.label} แปลว่า “${word.th}”`,{...base,activity:'meaning'}),
        makeItem(`${id}-english`,category,`“${word.th}” ภาษาอังกฤษคือคำใด`,word.en,englishWrong,`“${word.th}” ภาษาอังกฤษคือ “${word.en}”`,{...base,activity:'english'})
      ];
      // สะกดคำ: คำที่มีตัวอักษรสีแดงให้เติมเฉพาะส่วนนั้น คำอื่นให้เลือกตัวสะกดที่ถูก
      const yWrong = yDistractors[word.group];
      const patternWrong = word.pattern === 'y' ? yWrong : phonicsDistractors[word.pattern];
      const position = word.pattern ? word.en.lastIndexOf(word.pattern) : -1;
      if(patternWrong && position >= 0){
        const blank = `${word.en.slice(0,position)} ___ ${word.en.slice(position + word.pattern.length)}`.trim();
        items.push(makeItem(`${id}-spelling`,category,`เติมตัวอักษรให้ถูกต้อง\n“${word.th}” = ${blank}`,word.pattern,patternWrong,`“${word.th}” สะกดว่า ${word.en} (เสียง ${word.pattern})`,{...base,activity:'spelling'}));
      }else{
        const wrong = misspellings(word.en,`${id}-spell`);
        if(wrong.length === 3) items.push(makeItem(`${id}-spelling`,category,`เลือกคำที่สะกดถูกต้อง\n“${word.th}”`,word.en,wrong,`“${word.th}” สะกดว่า ${word.en}`,{...base,activity:'spelling'}));
      }
      // ฟังแล้วเลือก: ตัวเลือกมาจากกลุ่มเดียวกันซึ่งเสียงใกล้กัน
      if(englishWrong.length === 3) items.push(makeItem(`${id}-listen`,category,'🔊 ฟังเสียงแล้วเลือกคำที่ได้ยิน',word.en,englishWrong,`คำที่ได้ยินคือ “${word.en}” แปลว่า “${word.th}”`,{...base,activity:'listen',speak:word.en}));
      if(numberValue[word.en]){
        const value = numberValue[word.en];
        items.push(makeItem(`${id}-number`,category,`เลข ${value} ภาษาอังกฤษเขียนว่าอะไร`,word.en,numberDistractors[value],`${value} = ${word.en}`,{...base,activity:'spelling'}));
      }
      return items;
    }

    const items = words.flatMap(itemsForWord);
    const groups = [{id:'all',title:`ทุกคำ ${words.length} คำ`,titleEn:'All words',icon:'★'},...set.groups].map(group => ({
      ...group,
      wordCount:group.id === 'all' ? words.length : words.filter(word => word.group === group.id).length
    }));
    return {...set,words,items,groups};
  });

  window.AR_JOHN_STUDY = {
    student:source.student,
    sets,
    activities:{
      meaning:'แปลความหมาย',
      english:'หาคำอังกฤษ',
      spelling:'สะกดคำ',
      listen:'ฟังแล้วเลือก',
      mixed:'ผสมทุกแบบ',
      typing:'ฝึกพิมพ์คำ'
    },
    itemsFor(setId,groupId,activity,speechAvailable=true){
      const set = sets.find(item => item.id === setId) || sets[0];
      return set.items.filter(item =>
        (groupId === 'all' || item.group === groupId) &&
        (activity === 'mixed' || item.activity === activity) &&
        (speechAvailable || item.activity !== 'listen'));
    },
    wordsFor(setId,groupId){
      const set = sets.find(item => item.id === setId) || sets[0];
      return set.words.filter(word => groupId === 'all' || word.group === groupId);
    }
  };
})();
