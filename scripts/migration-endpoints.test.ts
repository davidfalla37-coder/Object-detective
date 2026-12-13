// Exercise the real request handlers with mocked upstream responses. No network permission.
type Handler = (request: Request) => Promise<Response>;
const endpoints = [
  "investigate-object",
  "investigate-object-preview",
  "investigate-object-free-preview",
  "investigate-object-preview-preview",
];
function equal(actual: unknown, expected: unknown, label: string) {
  if (actual !== expected) throw new Error(label + ": expected " + String(expected) + ", got " + String(actual));
}
function request(body: unknown) {
  return new Request("http://localhost", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
}
for (const slug of endpoints) {
  Deno.test(slug + " request contract and safe upstream failure handling", async () => {
    const originalServe = Deno.serve;
    const originalFetch = globalThis.fetch;
    const originalKey = Deno.env.get("OPENAI_API_KEY");
    let handler: Handler | undefined;
    let calls = 0;
    let mode = "success";
    try {
      Deno.env.set("OPENAI_API_KEY", "offline-test-key");
      Object.defineProperty(Deno,"serve",{configurable:true,writable:true,value:(fn:Handler)=>{handler=fn;}});
      globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        if (String(url) !== "https://api.openai.com/v1/responses") throw new Error("Unexpected network request");
        calls++;
        const payload = JSON.parse(String(init?.body));
        equal(payload.model,"gpt-6-luna","chat model");
        equal(payload.store,false,"response storage");
        equal(payload.reasoning.effort,"none","reasoning setting");
        if (mode === "http-error") return Response.json({error:{message:"mock upstream error"}},{status:503});
        if (mode === "incomplete") return Response.json({status:"incomplete",output_text:"partial reply"});
        return Response.json({status:"completed",output:[{type:"reasoning"},{type:"message",role:"assistant",content:[{type:"output_text",text:"Mock follow-up answer"}]}]});
      }) as typeof fetch;
      await import("../supabase/functions/_migration_candidates/"+slug+"/index.ts");
      if (!handler) throw new Error("Handler not registered");
      const run = handler as Handler;
      equal((await run(new Request("http://localhost",{method:"OPTIONS"}))).status,204,"CORS");
      equal((await run(new Request("http://localhost"))).status,405,"unsupported method");
      equal((await run(new Request("http://localhost",{method:"POST",body:"{"}))).status,400,"bad JSON");
      equal((await run(request({mode:"chat",question:""}))).status,400,"missing chat question");
      equal((await run(request({}))).status,400,"missing image");
      // Reject malformed and oversized image requests before any paid model call.
      const validPhoto = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/h0AAAAASUVORK5CYII=";
      const maxPhotos = slug === "investigate-object" || slug === "investigate-object-free-preview" ? 5 : 15;
      equal((await run(request({images:["https://example.invalid/photo.png"]}))).status,400,"remote image rejected");
      equal((await run(request({images:[null]}))).status,400,"non-string image rejected");
      equal((await run(request({images:Array(maxPhotos+1).fill(validPhoto)}))).status,400,"photo limit");
      equal((await run(new Request("http://localhost",{method:"POST",headers:{"Content-Type":"application/json","Content-Length":"1000000000"},body:"{}"}))).status,413,"oversized request");
      if (slug === "investigate-object-preview" || slug === "investigate-object-preview-preview") {
        equal((await run(request({mode:"reference-search",query:" "}))).status,400,"empty reference search");
      }
      equal(calls,0,"validation must not consume API credits");
      const ok=await run(request({mode:"chat",question:"What is the object?"}));
      equal(ok.status,200,"chat result status");
      equal((await ok.json()).answer,"Mock follow-up answer","chat output");
      mode="incomplete";
      equal((await run(request({mode:"chat",question:"What is the object?"}))).status,502,"incomplete AI reply");
      mode="http-error";
      equal((await run(request({mode:"chat",question:"What is the object?"}))).status,502,"upstream failure");
      equal(calls,3,"bounded calls");
    } finally {
      Object.defineProperty(Deno,"serve",{configurable:true,writable:true,value:originalServe});
      globalThis.fetch=originalFetch;
      if(originalKey===undefined)Deno.env.delete("OPENAI_API_KEY");else Deno.env.set("OPENAI_API_KEY",originalKey);
    }
  });
}
