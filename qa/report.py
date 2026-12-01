"""Collect qa/out/*.json into qa/out/report.md (run after flows / tour / dead_scroll)."""
import glob, json, os
from qa_lib import OUT


def load(name):
    p = os.path.join(OUT, name)
    return json.load(open(p)) if os.path.exists(p) else None


lines = ['# QA report', '']
fails = 0
for dev in ('desktop', 'phone'):
    f = load(f'flows_{dev}.json')
    if not f:
        lines.append(f'- flows {dev}: not run'); continue
    bad = [c for c in f['checks'] if not c['pass']]
    fails += len(bad)
    lines.append(f"## Flows · {dev}: {len(f['checks']) - len(bad)}/{len(f['checks'])} pass")
    for c in f['checks']:
        lines.append(f"- {'PASS' if c['pass'] else '**FAIL**'} {c['check']}" + (f" — {c['detail']}" if c['detail'] else ''))
    lines.append('')
t = load('tour.json')
lines.append('## Screenshot tour')
if t:
    for dev, v in t.items():
        lines.append(f"- {dev}: {len(v['shots'])} shots, {len(v['errors'])} console errors → out/tour_{dev}.png")
        for e in v['errors'][:8]:
            lines.append(f'  - {e}')
        fails += len(v['errors'])
else:
    lines.append('- not run')
lines.append('')
lines.append('## Dead scroll (pinned sections)')
for dev in ('desktop', 'phone'):
    d = load(f'dead_scroll_{dev}.json')
    if not d:
        lines.append(f'- {dev}: not run'); continue
    for s in d['sections']:
        # the configurator pause at the very end of the sock story is intentional
        dead = [r for r in s['dead_ranges_vh'] if not (s['section'] == '#sock' and r[0] >= s['pinned_vh'] - 13)]
        fails += len(dead)
        lines.append(f"- {dev} {s['section']}: pinned {s['pinned_vh']}vh · dead {dead or 'none'} · barely moving {s['weak_ranges_vh'] or 'none'} → out/dead_scroll_{dev}.png")
lines.append('')
lines.append(f"**Automated result: {'PASS' if fails == 0 else f'{fails} problem(s)'}** — now look at the images (see .claude/agents/site-qa.md).")
open(os.path.join(OUT, 'report.md'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
