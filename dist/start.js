// Load only static model assets. The worker handles prompts on the user's device.
async function startModel() {
  const partSize = 8029440, size = 8 * partSize, bar = $("loadBar");
  ready = failure = false;
  $("state").className = "";
  $("state").querySelector("span").textContent = "Loading";
  $("loading").hidden = bar.hidden = false;
  $("retry").hidden = true;
  $("loadLabel").textContent = "Loading MiniMind · 64 MB";
  bar.value = 0;
  buttons();
  try {
    const bytes = new Uint8Array(size);
    let next = 0;
    async function download() {
      while (next < 8) {
        const i = next++;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const resp = await fetch("mm-r2-" + i + ".bin", {cache: attempt?"reload":"default",signal:AbortSignal.timeout(90000)});
            if (!resp.ok) throw Error("Model file unavailable");
            const part = new Uint8Array(await resp.arrayBuffer());
            if (part.length !== partSize) throw Error("Incomplete file");
            bytes.set(part,i*partSize);
            bar.value += part.length;
            $("loadLabel").textContent = "Loading MiniMind · " + Math.round(bar.value / 1e6) + " of 64 MB";
            break;
          } catch (e) {
            if (attempt) { next=8; throw e; }
          }
        }
      }
    }
    const downloads = await Promise.allSettled(Array.from({length:4},download));
    if (downloads.some(x=>x.status==='rejected') || bar.value!==bytes.length) throw Error("Missing model segments");
    $("loadLabel").textContent="Starting MiniMind…";
    if (globalThis.crypto?.subtle) {
      const hash = await crypto.subtle.digest("SHA-256",bytes);
      const hex = Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
      if(hex!=='8562530ab43902bfde2733df853f77f3c6db354ac4f1faa261e8936eeb8e0559')throw Error("Unexpected checkpoint");
    }
    const url=URL.createObjectURL(new Blob(["("+miniMindWorker.toString()+")()"],{type:"application/javascript"}));
    worker = new Worker(url);
    worker.onmessage=onWorker;
    worker.onerror=engineFailure;
    worker.postMessage({type:"init",buffer:bytes.buffer},[bytes.buffer]);
    setTimeout(()=>URL.revokeObjectURL(url),20000);
  } catch (e) { engineFailure(); }
}
$("retry").onclick=()=>{worker?.terminate();worker=null;startModel()};
startModel();
