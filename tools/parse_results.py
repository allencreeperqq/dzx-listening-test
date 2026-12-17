r"""把 Google 試算表匯出的 CSV 拆成分析用的長表，並印出初步摘要。

用法：
  1. 試算表 →「檔案 → 下載 → 逗號分隔值 (.csv)」（下載「回收」工作表）
  2. python3 tools/parse_results.py ~/Downloads/大醉俠聽測_回收\ -\ 回收.csv

輸出到 analysis/results/（analysis/ 不會上傳 GitHub）：
  participants.csv  每人一列：基本資料、品質檢核、前後測態度、開放題
  mos.csv           Part A 長表：每人每段一列（含解盲欄位）
  pairs.csv         Part B 長表：每人每組一列（含勝者）
若 analysis/conditions.csv 存在，會自動加上 system / set 欄位（解盲）。
只用 Python 標準函式庫。
"""
import csv, json, os, sys
from collections import defaultdict

MIN_SEC = 360  # 作答總時長下限（純聆聽約 6 分鐘）

def load_conditions(path='analysis/conditions.csv'):
    if not os.path.exists(path):
        return {}
    with open(path, encoding='utf-8') as f:
        return {r['code']: r for r in csv.DictReader(f)}

def main(src):
    cond = load_conditions()
    label = lambda c: (cond[c]['system'] + ('' if cond[c]['set'] in ('', '-') else '-' + cond[c]['set'])) if c in cond else c
    with open(src, encoding='utf-8-sig') as f:
        rows = list(csv.DictReader(f))
    seen, people, mos, pairs = set(), [], [], []
    for r in rows:
        try:
            d = json.loads(r['raw'])
        except Exception:
            continue  # 非本網站送出的垃圾資料
        pid = d.get('pid')
        if not pid or pid in seen:
            continue  # 同一 pid 只保留第一份
        seen.add(pid)
        hp = d.get('headphone') or {}
        att = d.get('attention') or {}
        pilot = 'pilot' in str(d.get('version'))
        valid = bool(hp.get('pass')) and bool(att.get('pass')) and (d.get('duration_sec') or 0) >= MIN_SEC \
            and not pilot and not d.get('prior_completion')
        p = {
            'pid': pid, 'version': d.get('version'), 'block': d.get('block'),
            'block_assigned': d.get('block_assigned'), 'started_at': d.get('started_at'),
            'duration_sec': d.get('duration_sec'), 'ua_mobile': d.get('ua_mobile'),
            'headphone_correct': hp.get('correct'), 'headphone_pass': hp.get('pass'),
            'attention_pass': att.get('pass'), 'prior_completion': d.get('prior_completion'),
            'pilot': pilot, 'valid': valid,
        }
        for k, v in (d.get('pre') or {}).items():
            p[('pre_' + k) if k.startswith('a') and k[1:].isdigit() else k] = v
        for k, v in (d.get('post') or {}).items():
            p['post_' + k] = v
        for k, v in (d.get('open') or {}).items():
            p['open_' + k] = v
        people.append(p)
        for m in d.get('mos') or []:
            c = m['code']
            mos.append({'pid': pid, 'valid': valid, 'block': d.get('block'), 'code': c,
                        'system': cond.get(c, {}).get('system', ''), 'set': cond.get(c, {}).get('set', ''),
                        'score': m.get('score'), 'order': m.get('order'), 'plays': m.get('plays')})
        for q in d.get('pairs') or []:
            a = q.get('answer')
            win = q['x'] if a == 'X' else q['y'] if a == 'Y' else ''
            pairs.append({'pid': pid, 'valid': valid, 'block': d.get('block'), 'x': q['x'], 'y': q['y'],
                          'x_label': label(q['x']), 'y_label': label(q['y']),
                          'answer': a, 'winner': win, 'winner_label': label(win) if win else 'tie',
                          'order': q.get('order'), 'plays_x': q.get('plays_x'), 'plays_y': q.get('plays_y')})

    out = 'analysis/results'
    os.makedirs(out, exist_ok=True)
    def write(name, data):
        keys = []
        for r in data:
            keys += [k for k in r if k not in keys]
        with open(f'{out}/{name}', 'w', encoding='utf-8-sig', newline='') as f:
            w = csv.DictWriter(f, fieldnames=keys); w.writeheader(); w.writerows(data)
    write('participants.csv', people); write('mos.csv', mos); write('pairs.csv', pairs)

    # ---- 摘要 ----
    nv = sum(p['valid'] for p in people)
    print(f'份數：{len(people)}（有效 {nv}）｜輸出到 {out}/（Excel 可直接開）')
    blk = defaultdict(lambda: [0, 0])
    for p in people:
        blk[p['block']][0] += 1; blk[p['block']][1] += p['valid']
    print('各卷 全部/有效：' + '  '.join(f'{b}:{t}/{v}' for b, (t, v) in sorted(blk.items(), key=lambda x: int(x[0] or 0))))
    print('\nPart A 平均自然度（有效資料）')
    agg = defaultdict(list)
    for m in mos:
        if m['valid'] and m['score']:
            agg[m['code']].append(m['score'])
    for c, s in sorted(agg.items(), key=lambda x: -sum(x[1]) / len(x[1])):
        print(f'  {label(c):22s} {sum(s)/len(s):.2f}  (n={len(s)})')
    print('\nPart B 勝率（有效資料；平手算各半）')
    w, n = defaultdict(float), defaultdict(int)
    for q in pairs:
        if not q['valid'] or not q['answer']:
            continue
        n[q['x']] += 1; n[q['y']] += 1
        if q['answer'] == 'same':
            w[q['x']] += .5; w[q['y']] += .5
        else:
            w[q['winner']] += 1
    for c in sorted(n, key=lambda c: -w[c] / n[c]):
        print(f'  {label(c):22s} {w[c]/n[c]:.2f}  (n={n[c]})')

if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1])
