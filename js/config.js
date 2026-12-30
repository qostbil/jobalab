// Supabase жобасының мекенжайы мен publishable (anon) кілті. Бұл кілттің ашық тұруы қалыпты: кім нені көретінін базадағы RLS шешеді.
// Құпия (service role) кілт мұнда ешқашан жазылмайды. Екеуі де бос болса, сайт демо режимде жұмыс істейді.
window.PBL_CONFIG = {
  supabaseUrl: 'https://tsaqxuutacgbeaaqzivv.supabase.co',
  supabaseKey: 'sb_publishable_X1YnKHhoBgRMr-hFxN7zWA_lgvKIgL5',
  // Оқушы логинмен кіреді: «aruzhan» → aruzhan@pbl.local. supabase/functions/pbl-create-student ішіндегі PBL_LOGIN_DOMAIN-мен бірдей болсын.
  loginDomain: 'pbl.local',
  // Реполары мен issue-лары мұғалімге тікелей көрінетін GitHub ұйымы. 007_github_auth.sql ішіндегі атаумен бірдей болсын.
  githubOrg: 'qostbil',
};
