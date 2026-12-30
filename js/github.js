// GitHub-тан тікелей оқу (тек оқу): ұйымның реполары мен жобаларға байланған реполар, олардың commit, PR және issue-лары.
// Токен кірген адамның өзінікі, сондықтан әркім GitHub-та өзі көре алатын репоны ғана көреді.
(function (root) {
  const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;
  // «https://github.com/qostbil/robot-sim.git» те, «qostbil/robot-sim» те жарайды; қате болса null
  const parseRepo = (v) => { const s = String(v || '').trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').split(/[?#]/)[0].split('/').slice(0, 2).join('/').replace(/\.git$/, ''); return REPO.test(s) ? s : null; };
  const FIELDS = `fragment R on Repository { nameWithOwner pushedAt primaryLanguage { name } pullRequests(states: OPEN) { totalCount }
    issues(states: OPEN, first: 20, orderBy: { field: UPDATED_AT, direction: DESC }) { totalCount nodes { number title assignees(first: 5) { nodes { login } } } }
    defaultBranchRef { target { ... on Commit { history(first: 30) { totalCount nodes { messageHeadline committedDate author { name user { login } } } } } } } }`;
  const ORG = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
  // shortcut: әр ұйымның соңғы өзгерген 50 репосы және жобалардың алғашқы 50 репосы; одан асса беттеп оқу керек.
  const query = (orgs, repos) => `query { __typename
    ${orgs.map((o, i) => (ORG.test(o) ? `o${i}: organization(login: ${JSON.stringify(o)}) { repositories(first: 50, orderBy: { field: PUSHED_AT, direction: DESC }) { nodes { ...R } } }` : '')).join('\n')}
    ${repos.filter((r) => REPO.test(r)).slice(0, 50).map((r, i) => { const [o, n] = r.split('/'); return `r${i}: repository(owner: ${JSON.stringify(o)}, name: ${JSON.stringify(n)}) { ...R }`; }).join('\n')} } ${FIELDS}`;

  // GitHub жауабын жоба карточкасындағы gh пішініне келтіреді. idOf: GitHub логині → JobaLab id (жоқ болса undefined).
  function toGh(r, idOf, day) {
    const h = r.defaultBranchRef?.target?.history, nodes = h?.nodes || [], c = nodes[0];
    const logins = nodes.map((x) => x.author?.user?.login).filter(Boolean);
    return { repo: r.nameWithOwner, lang: r.primaryLanguage?.name || '', commits: h?.totalCount || 0, prs: r.pullRequests.totalCount, issues: r.issues.totalCount,
      last: c ? { msg: c.messageHeadline, by: idOf(c.author?.user?.login), name: c.author?.user?.login || c.author?.name || '', date: day(new Date(c.committedDate)) } : null,
      people: [...new Set(logins.map(idOf).filter(Boolean))],
      tasks: r.issues.nodes.map((i) => ({ n: i.number, title: i.title, who: i.assignees.nodes.map((a) => ({ id: idOf(a.login), name: a.login })) })) };
  }

  // orgs: ұйым → реполары; ұйым табылмаса null
  async function load(token, orgs, repos, idOf, day) {
    const res = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: query(orgs, repos) }) });
    if (res.status === 401) throw Object.assign(new Error('GitHub рұқсаты ескірген'), { status: 401 });
    const { data } = await res.json().catch(() => ({}));
    if (!data) throw new Error('GitHub жауап бермей тұр'); // табылмаған репо қате емес: оның орны null болып келеді
    const all = {}, out = {}, put = (r) => { const g = toGh(r, idOf, day); return (all[g.repo.toLowerCase()] = g); };
    for (const [k, v] of Object.entries(data)) if (/^r\d/.test(k) && v) put(v);
    orgs.forEach((o, i) => { out[o.toLowerCase()] = data['o' + i] ? data['o' + i].repositories.nodes.filter(Boolean).map(put) : null; });
    return { orgs: out, all };
  }
  root.PBL_GITHUB = { ORG, parseRepo, query, toGh, load };
  if (typeof module !== 'undefined') module.exports = root.PBL_GITHUB;
})(typeof window !== 'undefined' ? window : globalThis);
