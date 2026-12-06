const fs = require('node:fs');
const path = require('node:path');
const out = path.resolve(__dirname, '../dist');
fs.rmSync(out, {recursive:true, force:true});
function copy(source, target = source) {
  fs.mkdirSync(path.dirname(path.join(out,target)), {recursive:true});
  fs.copyFileSync(source,path.join(out,target));
}
for (const name of ['index.html','email-admin.html']) copy(name);
function copyAssets(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    if (entry.name.startsWith('.')) continue;
    const file = path.join(dir,entry.name);
    if (entry.isDirectory()) copyAssets(file);
    else if (entry.isFile() && (/\.(jpe?g|png|webp)$/i.test(file) || /^assets\/newsletter\/[\w-]+\.(js|css)$/.test(file))) {
      copy(file);
      if (file !== file.toLowerCase()) copy(file,file.toLowerCase());
    }
  }
}
copyAssets('assets');
