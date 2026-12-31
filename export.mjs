import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
const js='/*'+read('vendor/LICENSE-anime.txt')+'*/'+read('vendor/anime.js')+'\n;'+read('samples.js')+'\n;'+read('ui.js'),css=read('ui.css')
const hash=s=>createHash('sha256').update(s).digest('base64')
const policy="default-src 'none'; media-src data:; img-src data:; script-src 'sha256-"+hash(js)+"'; style-src 'sha256-"+hash(css)+"'; base-uri 'none'; form-action 'none'"
writeFileSync('../HerFlow-Garden.html',read('index.html').replace('<script src="/samples.js"></script>','').replace('<script src="/vendor/anime.js"></script>','').replace('intro.mp4','data:video/mp4;base64,'+readFileSync('intro.mp4').toString('base64')).replace('<link rel="stylesheet" href="/ui.css">','<meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>'+css+'</style>').replace('<script src="/ui.js"></script>',()=>'<script>'+js+'</script>'))
