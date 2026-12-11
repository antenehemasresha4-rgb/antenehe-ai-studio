#!/usr/bin/env python3
"""Authenticated loopback bridge for ComfyUI; standard library only."""
import base64,json,os,re,secrets,sys,urllib.error,urllib.parse,urllib.request
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
HOST=os.environ.get("STUDIO_HOST","127.0.0.1");PORT=int(os.environ.get("STUDIO_PORT","8765"));COMFY=os.environ.get("COMFY_URL","http://127.0.0.1:8188").rstrip("/")
TOKEN=os.environ.get("STUDIO_TOKEN") or secrets.token_urlsafe(32);ALLOWED={x.strip() for x in os.environ.get("STUDIO_ORIGINS","http://127.0.0.1:8000,http://localhost:8000").split(",") if x.strip()}
def proxy(path,method="GET",body=None,ctype="application/json"):
 req=urllib.request.Request(COMFY+path,data=body,method=method,headers={"Content-Type":ctype} if body is not None else {})
 with urllib.request.urlopen(req,timeout=120) as r:return r.headers.get("Content-Type","application/json"),r.read()
class H(BaseHTTPRequestHandler):
 def sendh(self,s=200,ct="application/json; charset=utf-8",n=None):
  self.send_response(s);self.send_header("Content-Type",ct);self.send_header("Cache-Control","no-store");o=self.headers.get("Origin")
  if o in ALLOWED:self.send_header("Access-Control-Allow-Origin",o);self.send_header("Vary","Origin")
  self.send_header("Access-Control-Allow-Headers","Content-Type, X-Studio-Token");self.send_header("Access-Control-Allow-Methods","GET, POST, OPTIONS")
  if n is not None:self.send_header("Content-Length",str(n))
  self.end_headers()
 def js(self,d,s=200):
  b=json.dumps(d).encode();self.sendh(s,n=len(b));self.wfile.write(b)
 def auth(self):
  o=self.headers.get("Origin")
  if o and o not in ALLOWED:self.js({"error":"Origin not allowed."},403);return False
  if not secrets.compare_digest(self.headers.get("X-Studio-Token",""),TOKEN):self.js({"error":"Invalid session token."},401);return False
  return True
 def do_OPTIONS(self):
  if self.headers.get("Origin") and self.headers.get("Origin") not in ALLOWED:self.js({"error":"Origin not allowed."},403);return
  self.sendh(204,n=0)
 def do_GET(self):
  if not self.auth():return
  u=urllib.parse.urlparse(self.path)
  try:
   if u.path=="/api/health":
    _,b=proxy("/system_stats");d=json.loads(b);dev=d.get("devices",[]);self.js({"ok":True,"comfyui":"online","device":dev[0].get("name","GPU connected") if dev else "CPU / device not reported"});return
   if u.path in ("/api/queue","/api/object_info"):p="/"+u.path.split("/")[-1]
   elif u.path.startswith("/api/history/"):
    j=u.path.rsplit("/",1)[-1]
    if not re.fullmatch(r"[A-Za-z0-9-]{1,100}",j):self.js({"error":"Invalid job id."},400);return
    p="/history/"+urllib.parse.quote(j,safe="")
   elif u.path=="/api/view":
    d=urllib.parse.parse_qs(u.query);f=d.get("filename",[""])[0];sub=d.get("subfolder",[""])[0];typ=d.get("type",["output"])[0]
    if not f or "/" in f or "\\" in f or typ not in ("output","temp","input"):self.js({"error":"Invalid output path."},400);return
    ct,b=proxy("/view?"+urllib.parse.urlencode({"filename":f,"subfolder":sub,"type":typ}));self.sendh(200,ct,len(b));self.wfile.write(b);return
   else:self.js({"error":"Unknown route."},404);return
   ct,b=proxy(p);self.sendh(200,ct,len(b));self.wfile.write(b)
  except urllib.error.URLError as e:self.js({"error":"ComfyUI unavailable: "+str(e)},502)
  except Exception as e:self.js({"error":str(e)},500)
 def do_POST(self):
  if not self.auth():return
  if self.path not in ("/api/prompt","/api/upload"):self.js({"error":"Unknown route."},404);return
  try:
   n=int(self.headers.get("Content-Length","0"))
   if n<=0 or n>36*1024*1024:self.js({"error":"Request body exceeds 36 MB."},413);return
   d=json.loads(self.rfile.read(n))
   if self.path=="/api/prompt":
    if not isinstance(d.get("prompt"),dict):self.js({"error":"Expected API workflow graph."},400);return
    ct,b=proxy("/prompt","POST",json.dumps(d).encode());self.sendh(200,ct,len(b));self.wfile.write(b);return
   name=os.path.basename(str(d.get("filename","input.png")));name=re.sub(r"[^A-Za-z0-9._-]","_",name)[:120] or "input.png";content=base64.b64decode(d.get("content_base64",""),validate=True)
   if not content or len(content)>25*1024*1024:self.js({"error":"Image must be <=25 MB."},413);return
   boundary="----Studio"+secrets.token_hex(12);head=(f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\nContent-Type: application/octet-stream\r\n\r\n").encode();tail=f"\r\n--{boundary}--\r\n".encode()
   ct,b=proxy("/upload/image","POST",head+content+tail,"multipart/form-data; boundary="+boundary);self.sendh(200,ct,len(b));self.wfile.write(b)
  except (ValueError,json.JSONDecodeError) as e:self.js({"error":"Invalid JSON/base64: "+str(e)},400)
  except urllib.error.HTTPError as e:self.js({"error":"ComfyUI HTTP "+str(e.code)},502)
  except urllib.error.URLError as e:self.js({"error":"ComfyUI unavailable: "+str(e)},502)
  except Exception as e:self.js({"error":str(e)},500)
 def log_message(self,fmt,*args):sys.stderr.write("[media-bridge] "+fmt%args+"\n")
if __name__=="__main__":
 print("Antenehe Media Bridge · http://"+HOST+":"+str(PORT));print("ComfyUI: "+COMFY);print("Allowed origins: "+", ".join(sorted(ALLOWED)));print("SESSION TOKEN: "+TOKEN,flush=True);ThreadingHTTPServer((HOST,PORT),H).serve_forever()
