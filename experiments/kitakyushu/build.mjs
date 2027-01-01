import fs from "node:fs"
import {fileURLToPath} from "node:url"
import path from "node:path"
import {build} from "esbuild"
const here=path.dirname(fileURLToPath(import.meta.url))
const pkg=path.resolve(here,"../..")
const read=file=>fs.readFileSync(path.join(here,file),"utf8")
const output=path.join(pkg,"output/Kitakyushu")
const app=await build({entryPoints:[path.join(here,"app.js")],bundle:true,format:"iife",legalComments:"inline",target:["es2020"],minify:true,write:false})
const license=fs.readFileSync(path.join(pkg,"node_modules/three/LICENSE"),'utf8')
const html=read("kit.html").replace("/*STYLE*/",()=>read("kit.css")).replace("/*APP*/",()=>app.outputFiles[0].text.replace(/[ \t]+$/gm,"").replace(/<\/script/gi,"<\\/script")).replace("<!--THREE-->",()=>"<!--\n"+license+"\n-->")
fs.mkdirSync(output,{recursive:true})
fs.writeFileSync(path.join(output,"index.html"),html)
