"""Pair one USB debug build with the local FieldSky gateway without printing credentials."""
import json
import os
from pathlib import Path
import subprocess
import sys

adb = sys.argv[1]
config = Path(os.environ.get('XDG_CONFIG_HOME') or Path.home() / '.config') / 'fieldsky/local-ai.json'
if not config.is_file():
    sys.exit('请先打开 http://127.0.0.1:8788/ 保存模型配置。')
token = json.loads(config.read_text())['SKY_TOKEN']
if not isinstance(token, str) or len(token) < 32 or not token.isascii() or not token.isalnum():
    sys.exit('本机访问令牌格式有误。')
serial = subprocess.check_output([adb, 'get-serialno'], text=True).strip()
device = [adb, '-s', serial]
rules = subprocess.check_output(device + ['reverse', '--list'], text=True)
existing = [line.split()[-1] for line in rules.splitlines() if line.split()[-2:-1] == ['tcp:8787']]
if not existing:
    subprocess.run(device + ['reverse', '--no-rebind', 'tcp:8787', 'tcp:8787'], check=True)
elif existing != ['tcp:8787']:
    sys.exit('手机 8787 端口已有其他转发，未覆盖。')
subprocess.run(device + ['shell', '-T', "run-as org.fieldsky.app sh -c 'umask 077; cat > files/sky-token.tmp && mv files/sky-token.tmp files/sky-token'"],
               input=token.encode('ascii'), check=True)
print('已连接寻星调试版和本机 AI 服务。')
