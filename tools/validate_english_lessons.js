#!/usr/bin/env node
/* Validates the English lesson topics and the primary vocabulary bank.
   Usage:  node tools/validate_english_lessons.js [file ...]
   With no arguments it checks data/english-vocab.js and every file in data/english-lessons/. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
let files = process.argv.slice(2).map(file => path.resolve(file));
if(!files.length){
  const lessonDir = path.join(root, 'data', 'english-lessons');
  if(fs.existsSync(lessonDir)) files = fs.readdirSync(lessonDir).filter(name => name.endsWith('.js')).sort().map(name => path.join(lessonDir, name));
  const vocab = path.join(root, 'data', 'english-vocab.js');
  if(fs.existsSync(vocab)) files.push(vocab);
}

const errors = [];
const warnings = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
const warn = (where, message) => warnings.push(`${where}: ${message}`);
const isText = value => typeof value === 'string' && value.trim().length > 0;

const sandbox = {window:{}, console};
vm.createContext(sandbox);
for(const file of files){
  try{
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, {filename:file});
  }catch(error){
    fail(path.relative(root, file), `does not run: ${error.message}`);
  }
}

const topics = sandbox.window.AR_LESSON_TOPICS || [];
const topicIds = new Set();
const lessonGroups = new Set(['basics','nouns','verbs','tenses','words','sentences']);
for(const topic of topics){
  const where = `topic ${topic && topic.id}`;
  if(!topic || !isText(topic.id)){ fail('topic', 'missing id'); continue; }
  if(!/^[a-z0-9_]+$/.test(topic.id)) fail(where, 'id must be lowercase letters, digits and _');
  if(topicIds.has(topic.id)) fail(where, 'duplicate id');
  topicIds.add(topic.id);
  if(!lessonGroups.has(topic.group)) fail(where, `group must be one of ${[...lessonGroups].join(', ')}`);
  if(typeof topic.order !== 'number') fail(where, 'order must be a number');
  for(const key of ['title','titleEn','grade','icon']) if(!isText(topic[key])) fail(where, `missing ${key}`);
  if(isText(topic.icon) && [...topic.icon].length > 6) warn(where, 'icon should be at most 6 characters');
  const lesson = topic.lesson;
  if(!lesson || !isText(lesson.summary)) fail(where, 'lesson.summary missing');
  if(!lesson || !Array.isArray(lesson.sections) || lesson.sections.length < 3) fail(where, 'lesson.sections needs at least 3 sections');
  (lesson && lesson.sections || []).forEach((section, index) => {
    const at = `${where} section ${index + 1}`;
    if(!isText(section.heading)) fail(at, 'heading missing');
    if(!isText(section.text)) fail(at, 'text missing');
    if(!Array.isArray(section.examples) || !section.examples.length) fail(at, 'examples missing');
    (section.examples || []).forEach(example => {
      if(!Array.isArray(example) || example.length !== 2 || !isText(example[0]) || !isText(example[1])) fail(at, `bad example ${JSON.stringify(example)}`);
    });
    if(section.table !== undefined){
      if(!Array.isArray(section.table) || section.table.length < 2 || !section.table.every(row => Array.isArray(row) && row.length === section.table[0].length)) fail(at, 'table must be rows of equal length, header first');
    }
  });
  if(!lesson || !Array.isArray(lesson.tips) || !lesson.tips.length) fail(where, 'lesson.tips missing');
  if(lesson && lesson.mistakes !== undefined){
    if(!Array.isArray(lesson.mistakes) || !lesson.mistakes.every(row => Array.isArray(row) && row.length === 3 && row.every(isText))) fail(where, 'mistakes rows must be [wrong, right, why]');
  }
  const questions = topic.questions;
  if(!Array.isArray(questions)){ fail(where, 'questions missing'); continue; }
  if(questions.length !== 60) fail(where, `needs exactly 60 questions, has ${questions.length}`);
  const prompts = new Set();
  questions.forEach((row, index) => {
    const at = `${where} q${index + 1}`;
    if(!Array.isArray(row) || row.length !== 4){ fail(at, 'row must be [prompt, correct, [w1,w2,w3], explanation]'); return; }
    const [prompt, correct, wrong, explanation] = row;
    if(!isText(prompt)) fail(at, 'prompt missing');
    if(!isText(correct)) fail(at, 'correct answer missing');
    if(!Array.isArray(wrong) || wrong.length !== 3 || !wrong.every(isText)) fail(at, 'needs exactly 3 wrong options');
    if(!isText(explanation)) fail(at, 'explanation missing');
    const options = [correct, ...(wrong || [])].map(value => String(value).trim());
    if(new Set(options).size !== options.length) fail(at, `options repeat: ${JSON.stringify(options)}`);
    if(new Set(options.map(value => value.toLowerCase().replace(/[.!?]$/,''))).size !== options.length) fail(at, `options differ only by case or end punctuation: ${JSON.stringify(options)}`);
    if(prompts.has(prompt)) fail(at, 'duplicate prompt in this topic');
    prompts.add(prompt);
    if(/undefined|null|NaN/.test(options.join(' ') + prompt)) fail(at, 'contains undefined/null/NaN');
    const blanks = (String(prompt).match(/___/g) || []).length;
    if(blanks > 2) warn(at, `${blanks} blanks in one prompt`);
  });
}

const vocab = sandbox.window.AR_VOCAB_WORDS;
const categories = sandbox.window.AR_VOCAB_CATEGORIES;
if(vocab){
  const seenAcrossGrades = new Map();
  for(const grade of ['p3','p4','p5','p6']){
    const words = vocab[grade];
    const where = `vocab ${grade}`;
    if(!Array.isArray(words)){ fail(where, 'missing'); continue; }
    if(words.length < 120) fail(where, `needs at least 120 words, has ${words.length}`);
    const english = new Set(), thai = new Set(), byCategory = new Map();
    words.forEach((row, index) => {
      const at = `${where} #${index + 1} ${row && row[0]}`;
      if(!Array.isArray(row) || row.length !== 4 || !row.every(isText)){ fail(at, 'row must be [english, thai, category, sentence]'); return; }
      const [en, th, category, sentence] = row;
      const key = en.toLowerCase();
      if(english.has(key)) fail(at, 'English word repeats in this grade');
      english.add(key);
      if(thai.has(th)) fail(at, `Thai meaning repeats in this grade: ${th}`);
      thai.add(th);
      if(seenAcrossGrades.has(key)) fail(at, `also appears in ${seenAcrossGrades.get(key)}`);
      seenAcrossGrades.set(key, grade);
      if(!categories || !categories[category]) fail(at, `category "${category}" is not in AR_VOCAB_CATEGORIES`);
      if((sentence.match(/___/g) || []).length !== 1) fail(at, 'sentence needs exactly one ___');
      if(new RegExp(`\\b${en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`, 'i').test(sentence.replace('___',''))) fail(at, 'sentence gives away the answer');
      byCategory.set(category, (byCategory.get(category) || 0) + 1);
    });
    for(const [category, count] of byCategory) if(count < 6) fail(where, `category ${category} has only ${count} words (needs 6+)`);
  }
  if(categories){
    for(const [key, value] of Object.entries(categories)){
      if(!Array.isArray(value) || value.length !== 2 || !value.every(isText)) fail(`category ${key}`, 'must be [English name, Thai name]');
    }
  }
}

console.log(`Checked ${files.length} file(s): ${topics.length} topic(s), ${topics.reduce((sum, topic) => sum + (topic.questions || []).length, 0)} lesson question(s)${vocab ? `, vocab ${['p3','p4','p5','p6'].map(grade => `${grade}=${(vocab[grade] || []).length}`).join(' ')}` : ''}.`);
warnings.forEach(message => console.log(`warning  ${message}`));
errors.forEach(message => console.log(`ERROR    ${message}`));
if(errors.length){ console.log(`${errors.length} error(s).`); process.exit(1); }
console.log('OK');
