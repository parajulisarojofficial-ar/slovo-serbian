import type { LessonItem, UnitData } from '../../types/curriculum';

export interface FillBlankOption {
  id: string;
  cyrillic: string;
  latin: string;
  english: string;
  isCorrect: boolean;
}

export interface FillBlankQuiz {
  sentenceCyrillic: string;
  sentenceLatin: string;
  sentenceEnglish: string;
  correctCyrillic: string;
  correctLatin: string;
  options: FillBlankOption[];
  correctIndex: number;
  explanation: string;
  isGrammarQuiz?: boolean;
}

interface ContextTemplate {
  cyrillic: string;
  latin: string;
  english: string;
}

const CONTEXT_TEMPLATES: Record<string, ContextTemplate> = {
  мама: { cyrillic: 'Ово је моја ______.', latin: 'Ovo je moja ______.', english: 'This is my mom.' },
  београд: { cyrillic: '______ је главни град Србије.', latin: '______ je glavni grad Srbije.', english: 'Belgrade is the capital of Serbia.' },
  вода: { cyrillic: 'Овде је хладна ______.', latin: 'Ovde je hladna ______.', english: 'Here is cold water.' },
  град: { cyrillic: 'Ово је леп ______.', latin: 'Ovo je lep ______.', english: 'This is a beautiful city.' },
  дан: { cyrillic: 'Данас је леп ______.', latin: 'Danas je lep ______.', english: 'Today is a nice day.' },
  ђак: { cyrillic: 'Он је добар ______.', latin: 'On je dobar ______.', english: 'He is a good student.' },
  европа: { cyrillic: '______ је континент.', latin: '______ je kontinent.', english: 'Europe is a continent.' },
  жена: { cyrillic: 'Ова ______ говори српски.', latin: 'Ova ______ govori srpski.', english: 'This woman speaks Serbian.' },
  зима: { cyrillic: 'Ово је хладна ______.', latin: 'Ovo je hladna ______.', english: 'This is a cold winter.' },
  име: { cyrillic: 'Моје ______ је Ана.', latin: 'Moje ______ je Ana.', english: 'My name is Ana.' },
  јаје: { cyrillic: 'На столу је ______.', latin: 'Na stolu je ______.', english: 'There is an egg on the table.' },
  кафа: { cyrillic: 'Ово је топла ______.', latin: 'Ovo je topla ______.', english: 'This is warm coffee.' },
  лист: { cyrillic: 'На трави је зелен ______.', latin: 'Na travi je zelen ______.', english: 'There is a green leaf on the grass.' },
  љубав: { cyrillic: 'То је велика ______.', latin: 'To je velika ______.', english: 'That is great love.' },
  море: { cyrillic: 'Ово ______ је плаво.', latin: 'Ovo ______ je plavo.', english: 'This sea is blue.' },
  нос: { cyrillic: 'Ово је мој ______.', latin: 'Ovo je moj ______.', english: 'This is my nose.' },
  њива: { cyrillic: 'Испред села је ______.', latin: 'Ispred sela je ______.', english: 'In front of the village is a field.' },
  око: { cyrillic: 'Ово је лево ______.', latin: 'Ovo je levo ______.', english: 'This is the left eye.' },
  пут: { cyrillic: 'Ово је дуг ______.', latin: 'Ovo je dug ______.', english: 'This is a long road.' },
  река: { cyrillic: 'Сава је велика ______.', latin: 'Sava je velika ______.', english: 'The Sava is a big river.' },
  сунце: { cyrillic: 'Данас сија ______.', latin: 'Danas sija ______.', english: 'Today the sun is shining.' },
  тамо: { cyrillic: 'Станица је ______, лево.', latin: 'Stanica je ______, levo.', english: 'The station is there, on the left.' },
  ћао: { cyrillic: '______, видимо се сутра!', latin: '______, vidimo se sutra!', english: 'Hi / bye, see you tomorrow!' },
  улица: { cyrillic: 'Ово је мирна ______.', latin: 'Ovo je mirna ______.', english: 'This is a quiet street.' },
  филм: { cyrillic: 'Ово је добар ______.', latin: 'Ovo je dobar ______.', english: 'This is a good movie.' },
  хлеб: { cyrillic: 'На столу је свеж ______.', latin: 'Na stolu je svež ______.', english: 'There is fresh bread on the table.' },
  цвет: { cyrillic: 'У вази је бели ______.', latin: 'U vazi je beli ______.', english: 'There is a white flower in the vase.' },
  чај: { cyrillic: 'Ово је топао ______.', latin: 'Ovo je topao ______.', english: 'This is hot tea.' },
  џак: { cyrillic: 'У углу је тежак ______.', latin: 'U uglu je težak ______.', english: 'In the corner is a heavy sack.' },
  шума: { cyrillic: 'Иза села је зелена ______.', latin: 'Iza sela je zelena ______.', english: 'Behind the village is a green forest.' },
  рука: { cyrillic: 'Ово је десна ______.', latin: 'Ovo je desna ______.', english: 'This is the right hand.' },
  сто: { cyrillic: 'Ово је дрвени ______.', latin: 'Ovo je drveni ______.', english: 'This is a wooden table.' },
  вино: { cyrillic: 'Ово је црвено ______.', latin: 'Ovo je crveno ______.', english: 'This is red wine.' },
  ветар: { cyrillic: 'Данас дува јак ______.', latin: 'Danas duva jak ______.', english: 'A strong wind is blowing today.' },
  ноћ: { cyrillic: 'Ово је мирна ______.', latin: 'Ovo je mirna ______.', english: 'This is a peaceful night.' },
  храна: { cyrillic: 'Овде је добра ______.', latin: 'Ovde je dobra ______.', english: 'The food is good here.' },
  врата: { cyrillic: 'Ова ______ су отворена.', latin: 'Ova ______ su otvorena.', english: 'This door is open.' },
  небо: { cyrillic: 'Данас је плаво ______.', latin: 'Danas je plavo ______.', english: 'The sky is blue today.' },
  риба: { cyrillic: 'Ово је свежа ______.', latin: 'Ovo je sveža ______.', english: 'This is fresh fish.' },
  со: { cyrillic: 'На столу је ______.', latin: 'Na stolu je ______.', english: 'There is salt on the table.' },
  хотел: { cyrillic: 'Ово је наш ______.', latin: 'Ovo je naš ______.', english: 'This is our hotel.' },
  уторак: { cyrillic: 'Данас је ______.', latin: 'Danas je ______.', english: 'Today is Tuesday.' },
  брат: { cyrillic: 'Ово је мој ______.', latin: 'Ovo je moj ______.', english: 'This is my brother.' },
  џеп: { cyrillic: 'Ово је празан ______.', latin: 'Ovo je prazan ______.', english: 'This is an empty pocket.' },
  људи: { cyrillic: 'Овде су добри ______.', latin: 'Ovde su dobri ______.', english: 'Good people are here.' },
  коњ: { cyrillic: 'На ливади је брз ______.', latin: 'Na livadi je brz ______.', english: 'A fast horse is in the meadow.' },
  бол: { cyrillic: 'То је јак ______.', latin: 'To je jak ______.', english: 'That is a strong pain.' },
  глас: { cyrillic: 'Он има леп ______.', latin: 'On ima lep ______.', english: 'He has a nice voice.' },
  дом: { cyrillic: 'Ово је мој ______.', latin: 'Ovo je moj ______.', english: 'This is my home.' },
  кућа: { cyrillic: 'Ово је наша ______.', latin: 'Ovo je naša ______.', english: 'This is our house.' },
  човек: { cyrillic: 'Он је добар ______.', latin: 'On je dobar ______.', english: 'He is a good person.' },
  шала: { cyrillic: 'То је само ______.', latin: 'To je samo ______.', english: 'That is just a joke.' },
  сала: { cyrillic: 'Ово је велика ______.', latin: 'Ovo je velika ______.', english: 'This is a big hall.' },
  жут: { cyrillic: 'Лимун је ______.', latin: 'Limun je ______.', english: 'A lemon is yellow.' },
  зуб: { cyrillic: 'Ово је бели ______.', latin: 'Ovo je beli ______.', english: 'This is a white tooth.' },
  прст: { cyrillic: 'Ово је мој ______.', latin: 'Ovo je moj ______.', english: 'This is my finger.' },
  крв: { cyrillic: 'Ово је црвена ______.', latin: 'Ovo je crvena ______.', english: 'This is red blood.' },
  црн: { cyrillic: 'Овај капут је ______.', latin: 'Ovaj kaput je ______.', english: 'This coat is black.' },
  трг: { cyrillic: 'Ово је главни ______.', latin: 'Ovo je glavni ______.', english: 'This is the main city square.' },
  чист: { cyrillic: 'Овај сто је ______.', latin: 'Ovaj sto je ______.', english: 'This table is clean.' },
  ћутати: { cyrillic: 'Понекад је боље ______.', latin: 'Ponekad je bolje ______.', english: 'Sometimes it is better to be silent.' },
  брз: { cyrillic: 'Овај воз је ______.', latin: 'Ovaj voz je ______.', english: 'This train is fast.' },
  здраво: { cyrillic: '______, како си данас?', latin: '______, kako si danas?', english: 'Hello, how are you today?' },
  'добро јутро': { cyrillic: '______, време је за кафу.', latin: '______, vreme je za kafu.', english: 'Good morning, it is time for coffee.' },
  'добар дан': { cyrillic: '______, изволите ући.', latin: '______, izvolite ući.', english: 'Good afternoon, please come in.' },
  'добро вече': { cyrillic: '______, добро дошли!', latin: '______, dobro došli!', english: 'Good evening, welcome!' },
  'лаку ноћ': { cyrillic: '______, лепо спавај!', latin: '______, lepo spavaj!', english: 'Good night, sleep well!' },
  хвала: { cyrillic: '— Изволите кафу. — ______!', latin: '— Izvolite kafu. — ______!', english: '— Here is your coffee. — Thank you!' },
  молим: { cyrillic: '— Хвала пуно! — ______.', latin: '— Hvala puno! — ______.', english: "— Thank you very much! — You're welcome." },
  извини: { cyrillic: '______, где је станица?', latin: '______, gde je stanica?', english: 'Excuse me, where is the station?' },
  довиђења: { cyrillic: '______, пријатан дан!', latin: '______, prijatan dan!', english: 'Goodbye, have a nice day!' },
  да: { cyrillic: '— Говориш српски? — ______, мало.', latin: '— Govoriš srpski? — ______, malo.', english: '— Do you speak Serbian? — Yes, a little.' },
  не: { cyrillic: '— Јеси ли уморан? — ______, нисам.', latin: '— Jesi li umoran? — ______, nisam.', english: '— Are you tired? — No, I am not.' },
  'како си?': { cyrillic: '— Здраво! ______ — Добро сам.', latin: '— Zdravo! ______ — Dobro sam.', english: '— Hello! How are you? — I am good.' },
  'добро сам': { cyrillic: '— Како си? — ______, хвала.', latin: '— Kako si? — ______, hvala.', english: '— How are you? — I am good, thanks.' },
  'не разумем': { cyrillic: 'Извини, ______. Понови, молим те.', latin: 'Izvini, ______. Ponovi, molim te.', english: "Sorry, I don't understand. Please repeat." },
  пријатно: { cyrillic: 'Ручак је спреман. ______!', latin: 'Ručak je spreman. ______!', english: 'Lunch is ready. Enjoy your meal!' },
  живели: { cyrillic: 'Подигнимо чаше — ______!', latin: 'Podignimo čaše — ______!', english: "Let's raise our glasses — cheers!" },
  'видимо се': { cyrillic: 'Морам да идем. ______ сутра!', latin: 'Moram da idem. ______ sutra!', english: 'I have to go. See you tomorrow!' },
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = hashString(seedStr) || 1;
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

const FALLBACK_DISTRACTORS: Array<{ cyrillic: string; latin: string; english: string }> = [
  { cyrillic: 'вода', latin: 'voda', english: 'water' },
  { cyrillic: 'град', latin: 'grad', english: 'city' },
  { cyrillic: 'сунце', latin: 'sunce', english: 'sun' },
  { cyrillic: 'хлеб', latin: 'hleb', english: 'bread' },
];

/**
 * Deterministically builds a 4-option contextual Serbian fill-in-the-blank
 * exercise for any unit item.
 * - For A1+ items with explicit grammatical `fill_blank.options`, uses those
 *   handcrafted 4 options (1 exact answer + 3 realistic grammatical distractors).
 * - For A0 items without explicit options, uses CONTEXT_TEMPLATES + 3 sibling items.
 */
export function buildFillBlankQuiz(unit: UnitData, item: LessonItem): FillBlankQuiz {
  const fb = item.fill_blank;
  if (fb && Array.isArray(fb.options) && fb.options.length === 4) {
    const answerCyrNorm = fb.answer_cyrillic.trim().toLowerCase();
    const answerLatNorm = fb.answer_latin.trim().toLowerCase();
    const rawOptions: FillBlankOption[] = fb.options.map((opt, idx) => {
      const isCorrect =
        opt.cyrillic.trim().toLowerCase() === answerCyrNorm ||
        opt.latin.trim().toLowerCase() === answerLatNorm;
      return {
        id: `${item.id}-opt-${idx}`,
        cyrillic: opt.cyrillic,
        latin: opt.latin,
        english: opt.english ?? '',
        isCorrect,
      };
    });

    const options = deterministicShuffle(rawOptions, `${unit.unit_id}:${item.id}:order`);
    const correctIndex = options.findIndex((o) => o.isCorrect);

    return {
      sentenceCyrillic: fb.prompt_cyrillic,
      sentenceLatin: fb.prompt_latin,
      sentenceEnglish: fb.sentence_english ?? item.text.english,
      correctCyrillic: fb.answer_cyrillic,
      correctLatin: fb.answer_latin,
      options,
      correctIndex,
      explanation:
        fb.explanation ??
        (item.note
          ? `"${item.text.cyrillic}/${item.text.latin}" — ${item.note}`
          : `"${item.text.cyrillic}/${item.text.latin}" means "${item.text.english}".`),
      isGrammarQuiz: true,
    };
  }

  const target = item.text;
  const key = target.cyrillic.trim().toLowerCase();
  const tpl = CONTEXT_TEMPLATES[key] ?? {
    cyrillic: 'Ово је ______.',
    latin: 'Ovo je ______.',
    english: `This is "${target.english}".`,
  };

  // Prioritize same-unit sound-trap contrast word if present, then other sibling items
  const pool: Array<{ id: string; cyrillic: string; latin: string; english: string }> = [];
  const seen = new Set<string>([key]);

  if (item.sound_trap) {
    for (const opt of item.sound_trap.options) {
      const k = opt.cyrillic.trim().toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        pool.push({
          id: `st-${opt.audio_key}`,
          cyrillic: opt.cyrillic,
          latin: opt.latin,
          english: opt.english,
        });
      }
    }
  }

  const siblings = deterministicShuffle(
    unit.items.filter((u) => u.id !== item.id),
    `${unit.unit_id}:${item.id}:siblings`
  );

  for (const sib of siblings) {
    if (pool.length >= 3) break;
    const k = sib.text.cyrillic.trim().toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      pool.push({
        id: sib.id,
        cyrillic: sib.text.cyrillic,
        latin: sib.text.latin,
        english: sib.text.english,
      });
    }
  }

  for (const fb of FALLBACK_DISTRACTORS) {
    if (pool.length >= 3) break;
    const k = fb.cyrillic.trim().toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      pool.push({ id: `fb-${k}`, ...fb });
    }
  }

  const rawOptions: FillBlankOption[] = [
    {
      id: item.id,
      cyrillic: target.cyrillic,
      latin: target.latin,
      english: target.english,
      isCorrect: true,
    },
    ...pool.slice(0, 3).map((d) => ({
      id: d.id,
      cyrillic: d.cyrillic,
      latin: d.latin,
      english: d.english,
      isCorrect: false,
    })),
  ];

  const options = deterministicShuffle(rawOptions, `${unit.unit_id}:${item.id}:order`);
  const correctIndex = options.findIndex((o) => o.isCorrect);

  return {
    sentenceCyrillic: tpl.cyrillic,
    sentenceLatin: tpl.latin,
    sentenceEnglish: tpl.english,
    correctCyrillic: target.cyrillic,
    correctLatin: target.latin,
    options,
    correctIndex,
    explanation: item.note
      ? `"${target.cyrillic}/${target.latin}" means "${target.english}". ${item.note}`
      : `"${target.cyrillic}/${target.latin}" means "${target.english}".`,
  };
}
