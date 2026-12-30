# PBL базасы (Supabase)

## Не бар

- `migrations/011_comments_open.sql` — ашық жобаларға пікір (`pbl_project_comments`, `pbl_add_comment`, `pbl_delete_comment`) және мұғалім жобаларын аккаунтсыз көру (`pbl_open_projects`). Сайттың жаңа нұсқасынан бұрын қолданылуы керек. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/010_teacher_projects.sql` — мұғалім де жоба қосады (`pbl_add_project`), оны сайтқа кірген әр адам көреді. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/009_club_github_org.sql` — үйірмеге GitHub ұйымын байлау (`pbl_clubs.github_org`, `pbl_set_club_org`); VibeCoders qostbil-ға байланады. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/008_team_manage.sql` — «Командалар» бөлімі: ұйым қосу мен баптау, команда құру, атауын өзгерту, өшіру, мүшелердің рөлі (`pbl_team_members.role`), жауапты оқушыны алып тастау. 007-ден кейін қолданылады. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/007_github_auth.sql` — GitHub-пен кіру, оқушының өзі тіркелуі (`pbl_register`), жобаға репо байланыстыру (`pbl_set_project_repo`). GitHub логині қолмен жазылмайды, Supabase Auth жазбасынан алынады. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/006_team_members.sql` — `pbl_set_member`: мұғалім өз үйірмесінің командасына оқушы қосады не шығарады. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/005_level_work.sql` — VibeCoders деңгей жұмыстары (`pbl_vc_work`) және `pbl_complete_level`: ағымдағы деңгейдің сілтемесін жібергенде келесі деңгей ашылады. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/004_profile.sql` — профиль бағандары (өзі туралы, дағдылар, түс, ClassFlow, баптаулар, GitHub рұқсаттары), `pbl_achievements` және 5 өзгерту функциясы. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/003_projects.sql` — жобалар кестесі (`pbl_projects`), оның оқу рұқсаттары және `pbl_add_project`; алғашқы жұмыстарға GitHub деректері бағаны. Lyceum Life базасына 2026-12-30 қолданылды.
- `migrations/001_pbl.sql` — 17 кесте (бәрі `pbl_` деп басталады, сондықтан бар жобадағы кестелерге тимейді), RLS және 18 өзгерту функциясы.
- `seed_clubs.sql` — үш үйірме (жеке дерек жоқ).
- `bootstrap_teacher.sql` — алғашқы мұғалімді қосу үлгісі.
- `functions/pbl-create-student` — мұғалім оқушы қосқанда логин мен құпиясөз жасайтын сервер функциясы.
- `functions/pbl-reset-password` — мұғалім өз үйірмесінің оқушысына жаңа құпиясөз береді (тексерулері `handler.mjs`-те, тесті `tests/functions.test.js`). Әлі орнатылған жоқ.
- `tests/` — RLS тексерісі (жергілікті Postgres-те).

## Кім нені көреді

| Рөл | Көреді | Өзгерте алады |
|---|---|---|
| Оқушы | Өз командалары, командаластары, өз үйірмесінің жарыстары, өз тіркелуі | Өз жұмысын жібереді, жарысқа тіркеледі, есеп қосады, GitHub логині, 1-деңгей жұмысы, ЖИ тексеру (күніне 3) |
| Жауапты оқушы | Оқушы көретіннің бәрі | Команданың қатысуын жібереді, еске салады, командаластың жұмысын бағалайды (өзінікін емес), PR мақұлдайды, өз командаластарынан жаңа команда құрады |
| Мұғалім | Өз үйірмелерінің бәрі | Қатысуды растайды, баға қояды, тапсырма мен жарыс қосады, тіркейді, жауапты оқушы мен рөлдерді тағайындайды, оқушы қосады, ұйым мен команда құрады |
| Бірнеше үйірме мұғалімі | Барлық өз үйірмесі | Сол үйірмелердің бәрінде мұғалім сияқты |

Кестелерге тікелей жазу жабық: әр өзгеріс `pbl_*` функциясы арқылы өтеді, ол рұқсатты өзі тексереді.

## Кіру

Оқушы мұғалім берген **логин мен құпиясөзбен** кіреді. Ішінде бұл Supabase-тің email + құпиясөз кіруі: `aruzhan` логині `aruzhan@pbl.local` болып жазылады, хат жіберілмейді. Мұғалім өз email-імен кіреді.

**GitHub арқылы.** Батырма GitHub-тың өз бетін ашады. Жаңа оқушы аты-жөні мен сыныбын жазып тіркеледі, командаға мұғалім қосады. Логині бар адам профильде GitHub-ты байланыстырады, сосын екі жолмен де кіре алады.

## GitHub-ты қосу (бір рет, Бағдаулет)

Бір GitHub App кіруге де, qostbil ұйымын көруге де жетеді.

1. GitHub: qostbil ұйымы > Settings > Developer settings > GitHub Apps > New GitHub App.
   - Homepage URL: `https://jobalab.qostbil.edu.kz`
   - Callback URL: `https://tsaqxuutacgbeaaqzivv.supabase.co/auth/v1/callback`
   - «Expire user authorization tokens» белгісін алу (әйтпесе тікелей деректер 8 сағаттан кейін тоқтап, GitHub-пен қайта кіру керек болады).
   - Webhook > Active белгісін алу.
   - Repository permissions, бәрі Read-only: Contents, Issues, Pull requests (Metadata өзі қосылады). Account permissions: Email addresses, Read-only.
   - «Only on this account» таңдау.
2. Сол App бетінде Install App арқылы qostbil ұйымына орнату (All repositories).
3. Client ID мен жаңа Client secret-ті Supabase > Authentication > Sign In / Providers > GitHub ішіне өзі енгізу. Құпияны чатқа не репоға жазбау.
4. Supabase > Authentication: «Allow manual linking» қосу; URL Configuration > Redirect URLs ішіне `https://jobalab.qostbil.edu.kz/` қосу.
5. GitHub репосы > Settings > Pages > «Enforce HTTPS» қосу: қазір сайт `http://`-пен ашылады, кіру деректері шифрсыз жүрмеуі керек.

Жабық репоны тек оған GitHub-та рұқсаты бар адам көреді, сондықтан оқушылар ұйымға мүше болуы керек.

## Іске қосу (рұқсаттан кейін)

1. Миграция: `migrations/001_pbl.sql`, `002_search_path.sql`, `003_projects.sql`, `004_profile.sql`, `005_level_work.sql`, `006_team_members.sql`, `007_github_auth.sql`, `008_team_manage.sql`, `009_club_github_org.sql`, `010_teacher_projects.sql`, `011_comments_open.sql`, сосын `seed_clubs.sql`.
2. Сервер функциялары: `functions/pbl-create-student` және `functions/pbl-reset-password` (екеуінде де JWT тексеру қосулы). Қажет болса `PBL_LOGIN_DOMAIN` айнымалысы.
3. Алғашқы мұғалім: `bootstrap_teacher.sql`.
4. `js/config.js` ішіне жобаның URL-і мен publishable кілтін жазу. Service role кілті сайтқа ешқашан жазылмайды.

## Тексеру

```
createdb pbltest
psql -v ON_ERROR_STOP=1 -d pbltest -f tests/stubs.sql -f migrations/001_pbl.sql -f migrations/003_projects.sql -f migrations/004_profile.sql -f migrations/005_level_work.sql -f migrations/006_team_members.sql -f migrations/007_github_auth.sql -f migrations/008_team_manage.sql -f migrations/009_club_github_org.sql -f migrations/010_teacher_projects.sql -f migrations/011_comments_open.sql -f tests/rls_test.sql
```
