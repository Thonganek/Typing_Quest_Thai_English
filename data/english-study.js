/* Builds the primary vocabulary tests (ป.3–ป.6) and the topic lessons into quiz items.
   Loads after data/english-vocab.js and data/english-lessons/*.js.
   Original practice material for this app, not an official school or exam paper. */
(function(){
  'use strict';

  function hash(text){
    let value = 2166136261;
    for(const char of String(text)){
      value ^= char.charCodeAt(0);
      value = Math.imul(value,16777619);
    }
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
  function makeItem(id,level,category,prompt,correct,wrong,explanation,extra={}){
    const choices = seededShuffle([String(correct),...wrong.map(String)],id);
    return {id,subject:'english',level,category,question:prompt,choices,answer:choices.indexOf(String(correct)),explanation,track:'study',...extra};
  }

  /* ---------- Vocabulary tests ---------- */
  const gradeLabels = {p3:'ป.3',p4:'ป.4',p5:'ป.5',p6:'ป.6'};
  const categoryNames = window.AR_VOCAB_CATEGORIES || {};
  const vocabWords = window.AR_VOCAB_WORDS || {};
  // กลุ่มที่ความหมายทับกันได้ เช่น ผลไม้กับอาหาร: ไม่ใช้เป็นตัวลวงของกันและกันในโจทย์เติมประโยค
  const overlappingCategories = [
    ['food','fruit','vegetables','cooking','kitchen','shopping','festivals'],
    ['animals','wildlife','sea','nature'],
    ['house','town','community','travel','transport','shopping','environment'],
    ['jobs','family','community'],
    ['feelings','character','adjectives','adverbs'],
    ['weather','nature','environment','science','time','sea'],
    ['actions','routine','verbs','hobbies','sports','cooking','toys'],
    ['school','toys','hobbies','technology'],
    ['clothes','body','health']
  ];
  function relatedCategories(category){
    const related = new Set([category]);
    overlappingCategories.forEach(group => { if(group.includes(category)) group.forEach(name => related.add(name)); });
    return related;
  }
  function categoryLabel(category){
    const names = categoryNames[category];
    return names ? `${names[0]} · ${names[1]}` : category;
  }

  function buildVocabGrade(grade){
    const words = (vocabWords[grade] || []).map(([en,th,category,sentence]) => ({en,th,category,sentence}));
    const items = [];
    words.forEach((word,index) => {
      const sameCategory = words.filter(other => other !== word && other.category === word.category);
      const otherCategory = words.filter(other => other !== word && other.category !== word.category);
      const related = relatedCategories(word.category);
      const unrelated = words.filter(other => other !== word && !related.has(other.category));
      const pick = (pool,count,seed,key) => {
        const seen = new Set([key(word)]);
        const picked = [];
        for(const other of seededShuffle(pool,seed)){
          const value = key(other);
          if(seen.has(value)) continue;
          seen.add(value);
          picked.push(value);
          if(picked.length === count) break;
        }
        return picked;
      };
      const meaningWrong = pick(sameCategory,3,`${grade}-${word.en}-th`,item => item.th);
      if(meaningWrong.length < 3) meaningWrong.push(...pick(otherCategory,3-meaningWrong.length,`${grade}-${word.en}-th2`,item => item.th).filter(value => !meaningWrong.includes(value)));
      const englishWrong = pick(sameCategory,3,`${grade}-${word.en}-en`,item => item.en);
      if(englishWrong.length < 3) englishWrong.push(...pick(otherCategory,3-englishWrong.length,`${grade}-${word.en}-en2`,item => item.en).filter(value => !englishWrong.includes(value)));
      const sentenceWrong = pick(unrelated.length >= 3 ? unrelated : otherCategory,3,`${grade}-${word.en}-sentence`,item => item.en);
      const category = categoryLabel(word.category);
      const base = {word:word.en};
      items.push(makeItem(`vocab-${grade}-${index+1}-meaning`,grade,`Vocabulary · ${category}`,`คำว่า “${word.en}” แปลว่าอะไร`,word.th,meaningWrong,`“${word.en}” แปลว่า “${word.th}”`,{...base,questionType:'meaning'}));
      items.push(makeItem(`vocab-${grade}-${index+1}-english`,grade,`Vocabulary · ${category}`,`“${word.th}” ภาษาอังกฤษคือคำใด`,word.en,englishWrong,`“${word.th}” ภาษาอังกฤษคือ “${word.en}”`,{...base,questionType:'english'}));
      items.push(makeItem(`vocab-${grade}-${index+1}-sentence`,grade,`Vocabulary in context · ${category}`,`เลือกคำที่เติมแล้วได้ความหมายถูกต้อง\n${word.sentence}`,word.en,sentenceWrong,`เติม “${word.en}” (${word.th}) จึงได้ประโยคที่มีความหมาย: ${word.sentence.replace('___',word.en)}`,{...base,questionType:'context'}));
    });
    return {items,wordCount:words.length};
  }

  const vocab = {};
  const vocabMeta = {};
  Object.keys(gradeLabels).forEach(grade => {
    const built = buildVocabGrade(grade);
    vocab[grade] = built.items;
    vocabMeta[grade] = {words:built.wordCount,questions:built.items.length};
  });

  /* ---------- Topic lessons ---------- */
  const groupLabels = {
    basics:'พื้นฐานและการสื่อสาร',
    nouns:'คำนามและคำสรรพนาม',
    verbs:'คำกริยาและปัจจุบันกาล',
    tenses:'อดีต อนาคต และ Modal',
    words:'คำคุณศัพท์ คำวิเศษณ์ และบุพบท',
    sentences:'ประโยค คำถาม และการอ่าน'
  };
  const groupOrder = Object.keys(groupLabels);
  const rawTopics = [...(window.AR_LESSON_TOPICS || [])]
    .filter(topic => topic && topic.id && Array.isArray(topic.questions))
    .sort((a,b) => (groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group)) || (a.order - b.order));
  // คำสั่งทั่วไปที่ซ้ำกันในเรื่องเดียว เช่น "Choose the correct sentence. (milk)" มีวงเล็บไว้กันข้อซ้ำเท่านั้น
  // จึงตัดวงเล็บออกตอนแสดงผล แต่เก็บวงเล็บที่เป็นข้อมูลจริง เช่น เวลาบนหน้าปัด (9:30) หรือคำใบ้ในโจทย์เติมคำ
  const trailingTag = /^(.*?\S)\s*\(([^()]*)\)$/;
  function displayPrompts(rows){
    const bases = rows.map(([prompt]) => {
      const match = String(prompt).match(trailingTag);
      if(!match || prompt.includes('\n') || prompt.includes('___') || /\d/.test(match[2])) return null;
      return match[1];
    });
    return rows.map(([prompt],index) => {
      const base = bases[index];
      return base && bases.filter(other => other === base).length > 1 ? base : prompt;
    });
  }
  const topics = rawTopics.map(topic => {
    const prompts = displayPrompts(topic.questions);
    const questions = topic.questions.map(([,correct,wrong,explanation],index) =>
      makeItem(`lesson-${topic.id}-${index+1}`,topic.id,topic.titleEn,prompts[index],correct,wrong,explanation,{questionType:'lesson'}));
    return {
      id:topic.id, group:topic.group, groupLabel:groupLabels[topic.group] || topic.group, order:topic.order,
      title:topic.title, titleEn:topic.titleEn, grade:topic.grade, icon:topic.icon, lesson:topic.lesson, questions
    };
  });
  const lessons = {};
  topics.forEach(topic => { lessons[topic.id] = topic.questions; });

  window.AR_ENGLISH_STUDY = {
    vocab,
    lessons,
    topics,
    labels:{vocab:Object.fromEntries(Object.entries(gradeLabels).map(([key,label]) => [key,`คำศัพท์ ${label}`])),grades:gradeLabels,groups:groupLabels},
    meta:{
      vocab:vocabMeta,
      vocabWordCount:Object.values(vocabMeta).reduce((sum,item) => sum + item.words,0),
      topicCount:topics.length,
      lessonQuestionCount:topics.reduce((sum,topic) => sum + topic.questions.length,0),
      official:false
    }
  };
})();
