#!/usr/bin/env python3
"""SenseNova U1.6 Lite 生图：OpenAI 兼容 /v1/images/generations，返回 b64_json"""
import sys, json, base64, os, time, urllib.request

KEY_FILE = os.path.expanduser('~/.dsh/.credentials.yaml')
URL = 'https://token.sensenova.cn/v1/images/generations'

def load_key():
    env = os.environ.get('SENSENOVA_API_KEY')
    if env: return env
    for line in open(KEY_FILE):
        if 'SENSENOVA_API_KEY' in line:
            return line.split(':', 1)[1].strip().strip('"').strip("'")
    raise SystemExit('no SENSENOVA_API_KEY')

def gen(prompt, out, size=None, n=1):
    body = {"model": "sensenova-u1.6-lite", "prompt": prompt, "n": n}
    if size: body["size"] = size
    req = urllib.request.Request(URL, method='POST', data=json.dumps(body).encode(),
        headers={'Authorization': 'Bearer ' + load_key(), 'Content-Type': 'application/json'})
    t0 = time.time()
    with urllib.request.urlopen(req, data=None, timeout=300) as r:
        d = json.loads(r.read().decode())
    saved = []
    for i, item in enumerate(d.get('data', [])):
        p = out if n == 1 else out.replace('.png', f'-{i}.png')
        open(p, 'wb').write(base64.b64decode(item['b64_json']))
        saved.append(p)
    print(f'OK {len(saved)} img in {time.time()-t0:.1f}s ->', saved)
    return saved

if __name__ == '__main__':
    prompt = sys.argv[1]
    out = sys.argv[2]
    size = sys.argv[3] if len(sys.argv) > 3 else None
    gen(prompt, out, size)
