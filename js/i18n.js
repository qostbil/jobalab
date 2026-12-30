// Сайт мәтіндері бір жерде. Әзірге тек қазақша толық; ағылшын мен орыс аудармасы кейін осы сөздікке қосылады.
// Жаңа мәтін қосқанда: кілтін осында жазып, app.js-те t('кілт') деп шақырыңыз. Аударма жоқ болса, қазақшасы шығады.
(function (root) {
  const LANGS = [['kk', 'Қазақша', true], ['en', 'English', false], ['ru', 'Русский', false]];
  const DICT = {
    kk: {
      'nav.home': 'Басты бет', 'nav.tasks': 'Тапсырмалар', 'nav.myProjects': 'Жобаларым', 'nav.projects': 'Жобалар',
      'nav.comps': 'Жарыстар', 'nav.myTeam': 'Командам', 'nav.teams': 'Командалар', 'nav.profile': 'Профилім', 'nav.settings': 'Баптаулар',
      'set.title': 'Баптаулар', 'set.theme': 'Түрі', 'set.dark': 'Қараңғы', 'set.light': 'Жарық', 'set.lang': 'Тілі', 'set.later': 'кейін',
      'set.home': 'Кіргенде ашылатын бет', 'set.privacy': 'Профилімді кім көреді', 'set.notify': 'Хабарландырулар',
      'gh.title': 'GitHub-ты байланыстыру', 'gh.login': 'GitHub логиніңіз', 'gh.org': 'qostbil ұйымының реполары', 'gh.own': 'Өз репозиторийлерім (өзім таңдаймын)', 'gh.pick': 'Қай реполарға рұқсат беремін', 'gh.data': 'GitHub-тан',
      'gh.none': 'Жоқ', 'gh.read': 'Тек оқу', 'gh.write': 'Оқу және жазу',
      'gh.orgHint': 'Жазу: VibeCoders тапсырмаларын qostbil реполарына жіберу (commit, PR) үшін керек.',
      'gh.ownHint': 'Тек белгілеген реполарыңызға ғана рұқсат беріледі. Оқу: жобаны портфолиоға шығару үшін. Жазу: JobaLab сол репоға файл жүктей алады.',
      'gh.demo': 'Демо: нақты нұсқада GitHub-тың өз беті ашылып, осы рұқсаттарды сұрайды. Кейін кез келген уақытта өзгертуге не алып тастауға болады.',
      'gh.access': 'Рұқсаттар', 'gh.ok': 'Рұқсат беру',
    },
    en: {}, ru: {},
  };
  let lang = 'kk';
  const t = (k) => DICT[lang][k] ?? DICT.kk[k] ?? k;
  root.PBL_I18N = { LANGS, DICT, t, setLang: (l) => { if (DICT[l]) lang = l; }, lang: () => lang };
  if (typeof module !== 'undefined') module.exports = root.PBL_I18N;
})(typeof window !== 'undefined' ? window : globalThis);
