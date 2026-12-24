// Reuse only the tokenizer and WebAssembly forward pass from the 64M release.
// No title, context, workflow selector, search index or routing code.
const fs = require("node:fs");
const old = fs.readFileSync("dist/model.js", "utf8");
const src = old
  .slice(0, old.indexOf("let workflowMask="))
  .replace("function miniMindWorker()", "function directWorker()")
  .replace(
    /const prompt=.*;/,
    String.raw`const prompt=q=>[1,832,311,234,...encode(q.trim().toLowerCase().replace(/\s+/g," ")),2,234,1,1388,570,811,234,25,234,234,26,234,234];`,
  )
  .replace("id,question,title,context", "id,question")
  .replace("prompt(question,title,context)", "prompt(question)")
  .replace("x.length>395", "x.length>308")
  .replace("step<100", "step<194");
if (
  src.includes("Reference:") ||
  src.includes("question,title,context") ||
  !src.includes("const prompt=")
)
  throw Error("Unexpected runtime format");
const tail = String.raw`
if (typeof module!=="undefined" && module.exports) {
 module.exports={loadModel,generate,encode,prompt,decode};
} else {
 self.onmessage=async({data})=>{
   try{
     if(data.type==="init"){loadModel(data.buffer);self.postMessage({ready:true});}
     else if(data.type==="stop")active=-1;
     else if(data.type==="ask")await generate({id:data.id,question:data.question},msg=>self.postMessage(msg));
   } catch(e){self.postMessage({id:data.id,error:e.message})}
 };
}
}
if(typeof module!=="undefined"&&module.exports)directWorker();
`;
fs.writeFileSync("dist/direct.js", src + tail);
