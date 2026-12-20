// Run with Node.js. Local only. No dependencies.
const fs=require('node:fs'),path=require('node:path'),rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout})
const join=path.join, exists=fs.existsSync, read=f=>fs.readFileSync(f,'utf8')
async function folder(label,marker){
 const p=path.resolve((await rl.question(label+' folder path: ')).trim().replace(/^"|"$/g,''))
 if(!exists(join(p,marker)))throw Error('Expected '+marker+' inside '+p)
 return p
}
async function main(){
 const config=join(__dirname,'PoolsideNotes.local.json')
 if(!exists(config)||process.argv.includes('--setup')){
 const project=await folder('poolside_project','artisan'),vault=await folder('Obsidian vault','.obsidian')
 fs.writeFileSync(config,JSON.stringify({project,vault}))
 }
 rl.close()
 const {project,vault}=JSON.parse(read(config))
 if(!exists(join(project,'artisan'))||!exists(join(vault,'.obsidian')))throw Error('Check paths with --setup')
 const dest=join(vault,'Poolside Tracker'),state=join(dest,'.snapshot.json'),log=join(dest,'Poolside Changes.md'),summary=join(dest,'Poolside Progress.md'),source=join(project,'docs','Poolside Progress.md')
 if(exists(dest)&&!exists(state))throw Error('Existing folder without tracker state. Rename Poolside Tracker before running.')
 if(!exists(dest)){fs.mkdirSync(dest);fs.writeFileSync(state,'null',{flag:'wx'})}
 let prev=JSON.parse(read(state))
 if(prev&&prev.project!==project)throw Error('This tracker belongs to another project.')
 if(!exists(log))fs.writeFileSync(log,'# Poolside changes\n\n[[Poolside Progress]] · Automatic file history, newest at the bottom.\n')
 const header='<!-- Poolside generated copy -->\n'
 function sync(){
 const now={}
 function walk(dir=''){
 for(const e of fs.readdirSync(join(project,dir),{withFileTypes:true})){
 const n=e.name,key=dir?dir+'/'+n:n
 if(e.isSymbolicLink()||n.startsWith('.')||['node_modules','vendor','storage','build','dist','coverage','cache','uploads','Poolside Tracker'].includes(n))continue
 if(e.isDirectory()){if(dir||['app','bootstrap','config','database','prototype','public','resources','routes','tests','src'].includes(n))walk(key)}
 else if(e.isFile()&&/\.(php|css|scss|html?|js|jsx|ts|tsx|vue|mjs|cjs|sql|json|lock)$/i.test(n)&&!/(secret|credential|auth\.json|private.key)/i.test(n)){
 const s=fs.statSync(join(project,key));now[key]=s.mtimeMs+'-'+s.size
 }
 }}
 walk()
 const changes=[]
 if(prev){
 for(const k of new Set([...Object.keys(now),...Object.keys(prev.files)])){
 if(now[k]!==prev.files[k])changes.push('- '+(!now[k]?'Deleted':!prev.files[k]?'Added':'Updated')+' `'+k.replace(/[`\r\n]/g,'_')+'`')
 }}
 const copy=header+(exists(source)?read(source):'# Poolside progress\n\n[[Poolside Changes]]\n\nWaiting for Orca to write docs/Poolside Progress.md.')
 const old=exists(summary)?read(summary):null
 if(old!==copy){
 if(old!==null&&(!old.startsWith(header)||(prev?.copy&&prev.copy!==old)))throw Error('Progress note edited in vault. Back it up and move it out of the tracker folder to resume.')
 fs.writeFileSync(summary,copy)
 }
 if(!prev||changes.length||old!==copy){
 const stamp=new Date().toLocaleString('en-PH',{timeZone:'Asia/Manila'})
 const msg=!prev?'Baseline · '+Object.keys(now).length+' files':changes.join('\n')||'Progress note refreshed'
 fs.appendFileSync(log,'\n## '+stamp+' PHT\n\n'+msg+'\n')
 prev={project,files:now,copy}
 fs.writeFileSync(state+'.tmp',JSON.stringify(prev));fs.renameSync(state+'.tmp',state)
 console.log(stamp,msg)
 }
 }
 sync()
 console.log('Watching '+project+' every 5 seconds. Ctrl+C stops tracking.')
 if(!process.argv.includes('--once'))setInterval(()=>{try{sync()}catch(e){console.error(e.message)}},5000)
}
main().catch(e=>{rl.close();console.error(e.message);process.exitCode=1})
