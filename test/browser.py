import os
CANDIDATES = [os.environ.get('CHROME', ''), '/usr/bin/google-chrome', '/usr/bin/chromium']

async def launch(p):
    path = next((c for c in CANDIDATES if c and os.path.exists(c)), None)
    return await p.chromium.launch(executable_path=path, args=['--no-sandbox'])
