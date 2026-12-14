/** Build a fully self-contained HTML file. Only Node's standard library is used.
 *  node standalone.cjs dist Faraway-Post.html
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || 'dist');
const output = path.resolve(process.argv[3] || 'Faraway-Post.html');
const input = relative => fs.readFileSync(path.join(root, relative));
const read = relative => input(relative).toString('utf8');
const types = {'.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'};
const inline = name => 'data:'+types[path.extname(name)]+';base64,'+input(name).toString('base64');
const script = code => '<script>\n'+code.replace(/<\/script/ig,'<\\/script')+'\n</script>';
const art = Object.fromEntries(fs.readdirSync(path.join(root,'assets')).filter(name=>name.endsWith('.webp')).map(name=>[path.basename(name,'.webp'),inline('assets/'+name)]));
const vars = new Set();
const license = ['Font-licenses','Mux-license'].map(s=>read('assets/'+s+'.txt')).join('\n\n').replace(/<\/script/ig,'<\\/script');
let page = read('index.html')
  .replace(/<link rel="preload" [^>]+>\r?\n/g,'')
  .replace('href="assets/post.svg"',()=> 'href="'+inline('assets/post.svg')+'"')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,rel)=>{
    const styles=read(rel).replace(/url\("(assets\/([^"]+)\.webp)"\)/g,(_,file,key)=>{
      if(!art[key])throw Error('Missing '+file);
      vars.add(key);return 'var(--still-'+key+', none)';
    }).replace(/url\("(assets\/[^"]+)"\)/g,(_,file)=>'url("'+inline(file)+'")');
    return '<style>\n'+styles+'\n</style>';
  })
  .replace(/<script src="([^"]+)"><\/script>/g,(_,rel)=>{
     let src=read(rel);
     if(rel==='landscape.js'){
       const fetcher="F.asset = name=>'assets/'+name+'.webp';";
       if(!src.includes(fetcher))throw Error('Update asset lookup');
       const boot='const art='+JSON.stringify(art)+';\n    F.asset = name=>art[name];\n    for (const key of '+JSON.stringify([...vars])+') document.documentElement.style.setProperty("--still-"+key,"url("+art[key]+")");';
       src=src.replace(fetcher,()=>boot);
     }
     return script(src);
  })
  .replace('</body>',()=>'<script type="text/plain" id="credits">\n'+license+'\n</script>\n</body>');
if(page.includes('src="assets/')||page.includes('href="assets/')||page.includes('<script src=')||page.includes('url("assets/'))throw Error('External file left behind');
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,page);
console.log(path.basename(output),fs.statSync(output).size+' bytes',Object.keys(art).length+' embedded image plates');
