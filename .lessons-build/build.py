import json,subprocess,re
src=open('../.comps-demo/index.html').read().split('\n')
head='\n'.join(src[:97]).replace('JOBA X · Жарыстар демосы','JOBA X · Деңгей сабақтарының сызбасы')
data=json.loads(subprocess.check_output(['node','-e','''
global.window={};require("../js/data.js");const C=require("./content.js"),D=require("./diagrams.js");
console.log(JSON.stringify(window.PBL_LEVELS.map((l,i)=>({title:l.title,steps:l.steps,pose:C[i].pose,col:C[i].col,mods:C[i].mods,svg:D[i]()}))))''']))
css=open('lessons.css').read()
page=f'''{head}
{css}
</style>
<script>try{{if(localStorage.getItem('jobax-theme')==='light')document.documentElement.dataset.theme='light'}}catch(e){{}}</script>
</head>
<body>
<header class="top">
  <img class="mark" src="img/logo.svg" alt=""><span class="wmk">JOBA <b>X</b></span><span class="k">деңгей сабақтарының сызбасы</span><span class="sp"></span>
  <div class="seg" aria-label="Түрі"><button data-theme-set="dark">Қараңғы</button><button data-theme-set="light">Жарық</button></div>
  <div class="seg" aria-label="Көрініс"><button data-view="desk" aria-pressed="true">Компьютер</button><button data-view="phone" aria-pressed="false">Телефон</button></div>
</header>
<main class="wrap" id="app"></main>
<script type="application/json" id="data">{json.dumps(data,ensure_ascii=False).replace("</","<\\/")}</script>
<script>
{open('page.js').read()}
</script>
</body>
</html>'''
open('../.lessons-demo/index.html','w').write(page)
print(len(page))
