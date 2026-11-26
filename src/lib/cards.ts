import type { PracticeCard } from '@/components/practice/PracticeSession';
import { items, parentOf, relatedTo, similarTo } from '@/data/database';
import { formLabel, tenseLabels } from '@/data/verbs';
import type { Item, ItemForm } from '@/types/types';
import type { Verb } from '@/types/verbs';

/** A vocabulary word as a Review card: English → Lebanese. */
export function vocabularyCard(item: Item): PracticeCard {
  return {
    id: item.id,
    prompt: item.english,
    answer: item.lebanese,
    note: item.notes || undefined,
    // The card already shows this word, so Linked items starts with the others.
    linked: linkedItems(item, { withWord: false })
  };
}

/**
 * The word, all its forms (plural, feminine, my …, to a woman …) and its
 * related words (slow, slowly), shown under "Linked items" once answered. Verb conjugations are left
 * out: they have their own drill.
 */
function linkedItems(
  item: Item,
  { withWord = true } = {}
): PracticeCard['linked'] {
  const forms = item.forms.filter(
    (form) =>
      !(form.form in tenseLabels) &&
      !(form.person === 'singular' && form.lebanese === item.lebanese)
  );
  const related = relatedTo(item);
  const similar = similarTo(item);
  if (forms.length === 0 && related.length === 0 && similar.length === 0)
    return undefined;
  // When a form is the same as the word (to a man = the base), show it once.
  const baseIsForm = forms.some((form) => form.lebanese === item.lebanese);
  const entries = [
    ...(baseIsForm || !withWord
      ? []
      : [{ label: item.english, lebanese: item.lebanese }]),
    ...forms.map((form) => ({
      label: linkedLabel(item, form),
      lebanese: form.lebanese
    })),
    ...related.map((other) => ({
      label: other.english,
      lebanese: other.lebanese
    })),
    // Sound-alikes, marked so they're not mistaken for forms of the word.
    ...similar.map((other) => ({
      label: `≈ ${other.english} (sounds similar)`,
      lebanese: other.lebanese
    }))
  ];
  return entries.length > 0 ? entries : undefined;
}

function linkedLabel(item: Item, form: ItemForm) {
  if (form.form.startsWith('possessive')) {
    const variant = form.form.match(/\((.+)\)/)?.[1];
    const question = possessiveQuestion(item, form.person);
    return variant
      ? `${question} · ${form.person} (${variant})`
      : `${question} · ${form.person}`;
  }
  const label = formLabel({ tense: form.form, person: form.person });
  return form.form === 'person' && label.hint
    ? `${label.main} · ${label.hint}`
    : label.main;
}

/**
 * Topics where Review asks only the possessive forms, not the base word:
 * "my door" → beibei, rather than "door" → beib.
 */
const FORMS_ONLY_TOPICS = ['possessive-pronouns'];

/** Forms whose base is the answer for one of them, so only the forms are asked. */
const SAY_TO_FORMS = ['addressee', 'speaker & addressee', 'person'];

/** Forms that get their own Review cards (plurals too: "sentence" · plural). */
function isPracticeForm(form: ItemForm) {
  return (
    form.form.startsWith('possessive') ||
    SAY_TO_FORMS.includes(form.form) ||
    (form.form === 'number' && form.person !== 'singular')
  );
}

/** English pronouns per person, to build the question of a possessive form. */
const english: Record<string, { my: string; me: string; i: string }> = {
  anaa: { my: 'my', me: 'me', i: 'I' },
  enta: { my: 'your', me: 'you', i: 'you' },
  ente: { my: 'your', me: 'you', i: 'you' },
  huuwe: { my: 'his', me: 'him', i: 'he' },
  hiiye: { my: 'her', me: 'her', i: 'she' },
  nehna: { my: 'our', me: 'us', i: 'we' },
  entoo: { my: 'your', me: 'you', i: 'you' },
  henne: { my: 'their', me: 'them', i: 'they' }
};

/**
 * The English of a possessive form, without giving the Lebanese away:
 * door → "your door", with → "with him", at (someone’s place) → "at my place",
 * for your sake → "for our sake", because (+ person) → "because they".
 */
export function possessiveQuestion(item: Item, person: string) {
  const p = english[person];
  if (!p) return item.english;
  const text = item.english;
  if (item.type === 'noun') return `${p.my} ${text}`;
  if (/\(someone[’']s place\)/.test(text))
    return text.replace(/\(someone[’']s place\)/, `${p.my} place`);
  if (text.includes('(someone)')) return text.replace('(someone)', p.me);
  if (text.includes('(+ person)')) return text.replace('(+ person)', p.i);
  if (/\byour?\b/.test(text))
    return text.replace(/\byour\b/g, p.my).replace(/\byou\b/g, p.me);
  // A preposition: "with" → "with me", keeping a trailing "(destination)" last.
  const match = text.match(/^(.*?)(\s*\([^)]*\))?$/);
  return `${match?.[1] ?? text} ${p.me}${match?.[2] ?? ''}`;
}

/** One form as a Review card. */
function formCard(item: Item, form: ItemForm): PracticeCard {
  const id = `form:${item.id}:${form.form}:${form.person}`;
  if (form.form.startsWith('possessive')) {
    // "your door" in big, "enta" in small; the base word (beib) stays hidden.
    const variant = form.form.match(/\((.+)\)/)?.[1];
    return {
      id,
      prompt: possessiveQuestion(item, form.person),
      cue: variant ? `${form.person} · ${variant}` : form.person,
      answer: form.lebanese,
      linked: linkedItems(item)
    };
  }
  // Addressee, speaker and person forms: the phrase in big, who it is for in
  // small ("good night" · to a man, "How is … ?" · anaa · I).
  const label = formLabel({ tense: form.form, person: form.person });
  return {
    id,
    prompt: item.english,
    cue:
      form.form === 'person' && label.hint
        ? `${label.main} · ${label.hint}`
        : label.main,
    answer: form.lebanese,
    linked: linkedItems(item)
  };
}

/** The form asked this time: `person` when the word has it, otherwise a random one. */
function pickSayTo(forms: ItemForm[], person?: string) {
  return (
    forms.find((form) => form.person === person) ??
    forms[Math.floor(Math.random() * forms.length)]
  );
}

/**
 * The cards for one word: the word itself, plus one card per plural form.
 * Possessives (my door, your door …) and addressee, speaker or person forms
 * (to a man / a woman, anaa / enta …) get a single card for a randomly chosen
 * person (or `person`, when given); the others show under Linked items.
 * Words in forms-only topics are asked only through their forms.
 */
function cardsForItem(item: Item, person?: string): PracticeCard[] {
  if (!item.lebanese || !item.review) return [];
  // In Possessive pronouns only the possessives are asked; a plural there
  // (door → bweib) shows under Linked items instead.
  const practice = item.forms.filter(
    (form) =>
      isPracticeForm(form) &&
      (!FORMS_ONLY_TOPICS.includes(item.topicId) ||
        form.form.startsWith('possessive'))
  );
  const formsOnly =
    practice.length > 0 &&
    (FORMS_ONLY_TOPICS.includes(item.topicId) ||
      practice.some((form) => SAY_TO_FORMS.includes(form.form)));
  // Forms that differ only by person are asked as one card for a random
  // person: all say-to forms together, and each kind of possessive
  // (my door … / our two doors …) on its own. Plurals keep a card each.
  const perPerson = new Map<string, ItemForm[]>();
  const others: ItemForm[] = [];
  for (const form of practice) {
    const key = SAY_TO_FORMS.includes(form.form)
      ? 'say'
      : form.form.startsWith('possessive')
        ? form.form
        : undefined;
    if (key) perPerson.set(key, [...(perPerson.get(key) ?? []), form]);
    else others.push(form);
  }
  return [
    ...(formsOnly ? [] : [vocabularyCard(item)]),
    // One id per group, whichever person is asked, so progress is kept per word.
    ...[...perPerson.entries()].map(([key, forms]) => ({
      ...formCard(item, pickSayTo(forms, person)),
      id: key === 'say' ? `say:${item.id}` : `persons:${item.id}:${key}`
    })),
    ...others.map((form) => formCard(item, form))
  ];
}

/** The people a phrase can be said to or by (enta, ente, man to a woman …). */
function sayToPeople(item: Item) {
  return item.forms
    .filter((form) => SAY_TO_FORMS.includes(form.form))
    .map((form) => form.person);
}

/** The first phrase of a call-and-response chain ("peace be upon you"). */
function rootOf(item: Item): Item {
  const seen = new Set<string>();
  let current = item;
  for (
    let parent = parentOf(current);
    parent && !seen.has(parent.id);
    parent = parentOf(current)
  ) {
    seen.add(current.id);
    current = parent;
  }
  return current;
}

/**
 * All Review cards for a set of words. A phrase and its replies (the
 * `follows` column) form a group: they are always asked together, the reply
 * right after the phrase, showing what it answers ("↩ as salamo 3alaykom"),
 * both for the same randomly chosen person.
 */
export function reviewCards(words: Item[]): PracticeCard[] {
  const groups = new Map<string, Item[]>();
  for (const item of words) {
    const root = rootOf(item);
    groups.set(root.id, [...(groups.get(root.id) ?? []), item]);
  }
  return [...groups.entries()].flatMap(([rootId, members]) => {
    if (members.length === 1) return cardsForItem(members[0]);
    // The phrase and its reply are asked for the same person.
    const root = members.find((item) => item.id === rootId) ?? members[0];
    const people = sayToPeople(root).length
      ? sayToPeople(root)
      : members.flatMap(sayToPeople);
    const person = people[Math.floor(Math.random() * people.length)];
    return members.flatMap((item) => {
      const parent = parentOf(item);
      return cardsForItem(item, person).map((card) => {
        if (!parent) return { ...card, group: `pair:${rootId}` };
        // Show what this reply answers: the same person's form, or the base phrase.
        const answered =
          parent.forms.find(
            (form) => SAY_TO_FORMS.includes(form.form) && form.person === person
          )?.lebanese ?? parent.lebanese;
        return {
          ...card,
          group: `pair:${rootId}`,
          context: card.context
            ? `${card.context} · ↩ ${answered}`
            : `↩ ${answered}`
        };
      });
    });
  });
}

/** Review cards for one topic, or for every topic when no id is given. */
export function topicCards(topicId?: string): PracticeCard[] {
  return reviewCards(
    topicId ? items.filter((item) => item.topicId === topicId) : items
  );
}

/**
 * Every conjugated form of a verb in the chosen tenses as a drill card:
 * "to fail" in big, "Present · huuwe" in small (the base form stays hidden).
 */
export function verbCards(verb: Verb, tenses: string[]): PracticeCard[] {
  return verb.forms
    .filter(
      (form) => tenses.includes(form.tense) && form.person !== 'infinitive'
    )
    .map((form) => {
      const label = formLabel(form);
      const tense = tenseLabels[form.tense] ?? form.tense;
      // Each tense can have its own base form (past: raa7, present: ruu7).
      const base =
        verb.forms.find(
          (other) => other.tense === form.tense && other.person === 'infinitive'
        )?.lebanese ?? verb.infinitive;
      return {
        id: `verb:${verb.id}:${form.tense}:${form.person}`,
        prompt: verb.english,
        // Participles keep their pronoun hint: "masculine (anaa / enta / huuwe)".
        cue:
          form.tense === 'active participle' && label.hint
            ? `${tense} · ${label.main} (${label.hint})`
            : `${tense} · ${label.main}`,
        answer: form.lebanese,
        answerHint: base ? `(${base})` : undefined
      };
    });
}
