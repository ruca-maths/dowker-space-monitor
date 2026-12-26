const FOLDER_ID = '1G8XAqk6msEU2jz107k9jzbwax5W6J7A9';
const STATE_CACHE_KEY = 'dowker_m3m1_compat_v1';
const STATE_CACHE_SEC = 30;
const TOP_DIRS = ['problem', 'record', 'ledger', 'rounds', 'lean', 'final'];

const DEFS = [
  { id: 'D-DOWKER', label: 'Dowker 空間', spec: 'T₄（正規かつ T₁）かつ非可算パラコンパクトな位相空間。同値条件：X×[0,1] が非正規。' },
  { id: 'D-CP', label: '可算パラコンパクト', spec: '任意の可算開被覆が局所有限な開細分を持つ性質。正規空間では減少閉集合列の開分離と同値（L-0001）。' },
  { id: 'D-ALEPH1', label: '濃度 ℵ₁', spec: '台集合 X が最小の非可算基数 ℵ₁ と厳密に等しいこと（|X| = ℵ₁）。' },
  { id: 'D-PHI', label: '肯定命題 Φ', spec: 'ZFC のみ（追加公理なし）で濃度 ℵ₁ の Dowker 空間が存在する。' },
  { id: 'D-PSI', label: '独立性命題 Ψ', spec: 'Con(ZFC + Λ) ⇒ Con(ZFC + 濃度 ℵ₁ の Dowker 空間は存在しない)。' }
];

const TERMS_DICT = [
  { id: 'C-HFD', label: 'HFD_w / TG', re: /HFD_w|Trace Guessing|\bTG\b/i, def: 'Carvalho–Rodrigues (2026) の ω₁×ω₁ 行列および Trace Guessing 原理。存在から濃度 ℵ₁ Dowker 空間が構成される。', ref: 'arXiv:2612.09821' },
  { id: 'C-ADDM', label: 'add(M) / Cichoń', re: /add\(M\)|add\(\mathcal\{M\}\)|cov\(M\)|Cichoń/i, def: '実数上の meager イデアルの加法性などの基数不変量。Ψ モデルの必要条件は add(M) > ℵ₁。', ref: 'L-0005, L-0039' },
  { id: 'C-PFA', label: 'PFA / 強制法', re: /\bPFA\b|MA_|forcing|強制|Suslin|Souslin/i, def: '固有強制公理（PFA）および反復強制法。既知の ℵ₁-Dowker 構成原理の排除に用いる。', ref: 'L-0039, DE-0002' },
  { id: 'C-PID', label: 'PID (P-イデアル二分律)', re: /\bPID\b|P-イデアル|P-ideal|I_cd|I_cc/i, def: 'Todorčević の P-イデアル二分律。局所コンパクト空間の非 Dowker 性に関与。', ref: 'L-0037' },
  { id: 'C-PSPACE', label: 'P-space', re: /P-space|P-空間/i, def: '可算個の開集合の交わりが開となる空間。濃度 ≤ ℵ₁ の正則 P-space は非 Dowker。', ref: 'L-0003, DE-0001' },
  { id: 'C-META', label: 'メタコンパクト性', re: /metacompact|メタコンパクト|θ-refinable|subparacompact/i, def: '可算メタコンパクト性・準メタコンパクト性。正規空間では可算パラコンパクト性と同値。', ref: 'L-0012, L-0038' },
  { id: 'C-LC', label: '局所コンパクト / 局所可算', re: /局所コンパクト|局所可算|locally compact|locally countable/i, def: '非局所コンパクト・局所可算な ℵ₁-Dowker 空間の存否が Ψ 方向の核心未解決領域。', ref: 'L-0035, L-0037, L-0038' },
  { id: 'C-SHRINK', label: 'Shrinking / 閉和定理', re: /Shrinking|閉和|closed sum|閉部分空間/i, def: '正規・可算パラコンパクト空間の開被覆縮小および閉部分空間・閉和への遺伝。', ref: 'L-0001, L-0002, L-0006, L-0036' }
];

function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = params.action || 'state';
  try {
    if (action === 'file') {
      const txt = getFileRawText(params.p, params.id);
      return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.TEXT);
    }
    const st = buildState(params.nocache === '1');
    return ContentService.createTextOutput(JSON.stringify(st)).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function isIgnored(name) {
  return !name || name.charAt(0) === '.' || /_bak($|\.)/i.test(name) || /\.bak$/i.test(name);
}

function readDriveText(file) {
  try {
    if (file.getMimeType() === MimeType.GOOGLE_DOCS) {
      return DocumentApp.openById(file.getId()).getBody().getText();
    }
    return file.getBlob().getDataAsString('UTF-8');
  } catch (e) {
    return '[読み込みエラー: ' + e + ']';
  }
}

function safeJson(text, fallback) {
  try { return JSON.parse(text); } catch (_) { return fallback; }
}

function padRound(n) {
  const num = parseInt(n, 10);
  if (isNaN(num)) return 'R00';
  return 'R' + (num < 10 ? '0' + num : String(num));
}

function getFileRawText(relPath, fileId) {
  if (fileId) return readDriveText(DriveApp.getFileById(fileId));
  if (!relPath) throw new Error('Missing p parameter');
  const root = DriveApp.getFolderById(FOLDER_ID);
  const parts = relPath.split('/').filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const it = cur.getFoldersByName(parts[i]);
    if (!it.hasNext()) throw new Error('Folder not found: ' + parts[i]);
    cur = it.next();
  }
  const fit = cur.getFilesByName(parts[parts.length - 1]);
  if (!fit.hasNext()) throw new Error('File not found: ' + relPath);
  return readDriveText(fit.next());
}

function walkFolder(folder, prefix, byPath, meta) {
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    const name = f.getName();
    if (isIgnored(name)) continue;
    const path = prefix ? prefix + '/' + name : name;
    const mtime = f.getLastUpdated().getTime();
    if (mtime > meta.lastTs) meta.lastTs = mtime;
    byPath[path] = { file: f, mtime: mtime, name: name, path: path };
  }
  const subs = folder.getFolders();
  while (subs.hasNext()) {
    const sf = subs.next();
    const sname = sf.getName();
    if (isIgnored(sname)) continue;
    walkFolder(sf, prefix ? prefix + '/' + sname : sname, byPath, meta);
  }
}

function parseStateMd(entry) {
  if (!entry) return { raw: '', fields: {}, mtime: 0 };
  const raw = readDriveText(entry.file);
  const fields = {};
  raw.split('\n').forEach(function (line) {
    const m = line.match(/^\s*[-*]\s*([^:：]+)[:：]\s*(.+)$/);
    if (m) fields[m[1].trim()] = m[2].trim();
  });
  return { raw: raw, fields: fields, mtime: entry.mtime };
}

function buildGraph(ledger, deadEnds, rounds, calls) {
  const nodes = [{ id: 'P', kind: 'problem', label: '主問題  |X|=ℵ₁ Dowker 空間 ?', round: 'R00', ri: 0 }];
  const edges = [];
  const nodeSet = { P: true };

  DEFS.forEach(function (d) {
    nodes.push({ id: d.id, kind: 'def', label: d.label, round: 'R00', ri: 0, spec: d.spec });
    nodeSet[d.id] = true;
    edges.push({ from: d.id, to: 'P', type: 'def' });
  });

  const terms = [];
  TERMS_DICT.forEach(function (t) {
    const hits = [];
    let firstRi = 999;
    ledger.forEach(function (l) {
      if (t.re.test(l.statement + ' ' + l.notes)) {
        hits.push(l.id);
        const ri = parseInt(String(l.round || 'R0').replace(/\D/g, ''), 10) || 0;
        if (ri < firstRi) firstRi = ri;
      }
    });
    deadEnds.forEach(function (d) {
      if (t.re.test(d.statement + ' ' + d.counterexample)) {
        hits.push(d.id);
        const ri = parseInt(String(d.round || 'R0').replace(/\D/g, ''), 10) || 0;
        if (ri < firstRi) firstRi = ri;
      }
    });
    terms.push({ id: t.id, label: t.label, def: t.def, ref: t.ref, mentions: hits.length, hits: hits });
    if (hits.length > 0) {
      const rStr = firstRi < 999 ? padRound(firstRi) : 'R01';
      nodes.push({ id: t.id, kind: 'concept', label: t.label, round: rStr, ri: firstRi < 999 ? firstRi : 1, mentions: hits.length, def: t.def, src: t.ref, ref: t.ref });
      nodeSet[t.id] = true;
      edges.push({ from: t.id, to: /PFA|PID|PSPACE|ADDM|LC/.test(t.id) ? 'D-PSI' : 'D-DOWKER', type: 'uses' });
      hits.forEach(function (hid) {
        edges.push({ from: hid, to: t.id, type: 'uses' });
      });
    }
  });

  ledger.forEach(function (l) {
    const ri = parseInt(String(l.round || 'R0').replace(/\D/g, ''), 10) || 1;
    const isVer = l.formal_status === 'verified' || l.formal_status === '形式検証済み';
    nodes.push({ id: l.id, kind: 'lemma', label: l.id, round: l.round, ri: ri, verified: isVer, deferred: false });
    nodeSet[l.id] = true;
  });

  deadEnds.forEach(function (d) {
    const ri = parseInt(String(d.round || 'R0').replace(/\D/g, ''), 10) || 1;
    nodes.push({ id: d.id, kind: 'dead', label: d.id, round: d.round, ri: ri });
    nodeSet[d.id] = true;
    edges.push({ from: d.id, to: 'P', type: 'ref' });
  });

  ledger.forEach(function (l) {
    (l.depends_on || []).forEach(function (dep) {
      edges.push({ from: dep, to: l.id, type: 'dep' });
    });
  });

  deadEnds.forEach(function (d) {
    const refs = (d.source || '').match(/L-\d{4}/g) || [];
    refs.forEach(function (r) { edges.push({ from: r, to: d.id, type: 'ref' }); });
  });

  // 最新ラウンドの補題を主問題へ goal エッジで接続
  const recentVerified = ledger.filter(function (l) { return l.formal_status === 'verified' || l.formal_status === '形式検証済み'; }).slice(-5);
  recentVerified.forEach(function (l) { edges.push({ from: l.id, to: 'P', type: 'goal' }); });

  const seen = {};
  const cleanEdges = edges.filter(function (e) {
    if (!e.from || !e.to || e.from === e.to || !nodeSet[e.from] || !nodeSet[e.to]) return false;
    const k = e.from + '>' + e.to;
    if (seen[k]) return false;
    seen[k] = true;
    return true;
  });

  const lastCall = calls.length ? calls[calls.length - 1] : null;
  const active = lastCall ? {
    id: ((lastCall.target || '').match(/L-\d{4}/) || [null])[0],
    n: lastCall.n,
    role: lastCall.role,
    target: lastCall.target,
    mtime: lastCall.mtime
  } : null;

  return { nodes: nodes, edges: cleanEdges, active: active, terms: terms };
}

function buildState(noCache) {
  const cache = CacheService.getScriptCache();
  if (!noCache) {
    const hit = cache.get(STATE_CACHE_KEY);
    if (hit) return JSON.parse(hit);
  }
  const root = DriveApp.getFolderById(FOLDER_ID);
  const byPath = {};
  const meta = { lastTs: 0 };
  TOP_DIRS.forEach(function (d) {
    const it = root.getFoldersByName(d);
    if (it.hasNext()) walkFolder(it.next(), d, byPath, meta);
  });

  const readOpt = function (p) { return byPath[p] ? readDriveText(byPath[p].file) : ''; };
  const problemText = readOpt('problem/PROBLEM.md');
  const firstHeading = (problemText.match(/^#\s+(.+)$/m) || [])[1] || '濃度 ℵ₁ の Dowker 空間の存在性 (ZFC)';
  const state = parseStateMd(byPath['record/STATE.md']);
  const colab = safeJson(readOpt('record/colab_check_log.json'), null);
  const rawLedger = safeJson(readOpt('ledger/lemmas.json'), []);
  const rawDead = safeJson(readOpt('ledger/dead_ends.json'), []);

  const ledger = rawLedger.map(function (l) {
    const stmtText = l.statement || '';
    const deps = (stmtText.match(/L-\d{4}/g) || []).filter(function (x, i, a) { return x !== l.id && a.indexOf(x) === i; });
    let fStatus = l.formal_status || '未着手';
    if (fStatus === '形式検証済み') fStatus = 'verified';
    return {
      id: l.id,
      statement: l.title ? ('**' + l.title + '** — ' + stmtText) : stmtText,
      status: l.paper_status === '検証済み' ? 'verified' : (l.paper_status || 'verified'),
      formal_status: fStatus,
      round: padRound(l.round_added || l.round),
      difficulty: (l.tags && l.tags[0]) || '',
      confidence: l.paper_confidence != null ? l.paper_confidence : null,
      source: l.source_prover || '',
      depends_on: deps,
      unverified_premises: [],
      hypotheses: l.axioms ? [l.axioms] : [],
      notes: (l.tags || []).join(', '),
      proof_file: l.proof_file || null
    };
  });

  const deadEnds = rawDead.map(function (d) {
    return {
      id: d.id,
      round: padRound(d.round_added || d.round),
      statement: d.title || '',
      counterexample: d.reason || '',
      how_verified: d.revisit_condition || '',
      source: (d.supporting_lemmas || []).join(', ')
    };
  });

  const roundMap = {};
  Object.keys(byPath).forEach(function (p) {
    const m = p.match(/^rounds\/(R\d+)\/(.+)$/i);
    if (!m) return;
    const rid = m[1].toUpperCase();
    if (!roundMap[rid]) {
      roundMap[rid] = {
        id: rid, critical: [], situation: null, termination: null,
        slots: [], verdicts: {}, candidates: {}, files: [], drafts: [], briefings: [],
        auditCandidates: null, auditDeadEnds: null, mtime: 0
      };
    }
    const r = roundMap[rid];
    const ent = byPath[p];
    if (ent.mtime > r.mtime) r.mtime = ent.mtime;
    r.files.push(p);
    if (m[2] === 'plan.json') {
      const plan = safeJson(readDriveText(ent.file), null);
      if (plan) {
        r.situation = plan.colab_intake ? ('Colab ' + plan.colab_intake.status + ': ' + (plan.colab_intake.action || '')) : (plan.phase ? 'Phase ' + plan.phase : null);
        if (Array.isArray(plan.tracks)) {
          r.slots = plan.tracks.map(function (tr) {
            return { slot: tr.id, type: tr.role || 'track', target: tr.target_lemma || tr.target || tr.goal || '' };
          });
        }
      }
    }
  });
  const rounds = Object.keys(roundMap).map(function (k) { return roundMap[k]; })
    .sort(function (a, b) { return parseInt(a.id.slice(1), 10) - parseInt(b.id.slice(1), 10); });

  // 呼び出し履歴（ラウンド報告書と最新Colabログからタイムライン生成）
  const calls = [];
  let seq = 1;
  rounds.forEach(function (r) {
    const rep = r.files.find(function (f) { return /_report\.md$/i.test(f); }) || r.files[0];
    if (rep) {
      calls.push({ n: seq++, code: '10', role: 'ラウンド完了', slug: r.id, target: r.id, file: rep, mtime: r.mtime });
    }
  });
  if (byPath['record/colab_check_log.json'] && colab) {
    calls.push({
      n: seq++,
      code: '21',
      role: 'Colab Lean検証',
      slug: colab.status || 'CHECK',
      target: (colab.lemmas_verified || []).slice(-1)[0] || colab.status || 'Colab',
      file: 'record/colab_check_log.json',
      mtime: byPath['record/colab_check_log.json'].mtime
    });
  }

  const queue = rawLedger.filter(function (l) { return /形式化中|待機|待ち/.test(l.formal_status || ''); }).map(function (l) {
    return { id: l.id, status: l.formal_status, priority: 'high', difficulty: '', round: padRound(l.round_added) };
  });

  const reports = [];
  if (colab) {
    reports.push({
      id: 'colab-latest',
      lemma: (colab.build_targets || []).slice(-1)[0] || 'dowker_space',
      round: state.fields.completed_rounds ? padRound(state.fields.completed_rounds) : 'R00',
      fidelity: colab.freeze_ok ? '一致 (freeze_ok)' : 'NG',
      check: colab.status || 'UNKNOWN',
      formal_status: colab.status === 'PASS' ? 'verified' : 'failed',
      axioms: colab.axioms_ok ? ['propext', 'Classical.choice', 'Quot.sound'] : [],
      file: 'record/colab_check_log.json'
    });
  }

  const literature = [];
  ['problem/SURVEY.md', 'problem/MATHLIB_MAP.md', 'record/AUTO_DECISIONS.md'].forEach(function (p) {
    if (byPath[p]) literature.push({ id: byPath[p].name, title: byPath[p].name, file: p });
  });

  const finalFiles = Object.keys(byPath).filter(function (p) { return p.indexOf('final/') === 0; });
  const topFiles = ['problem/PROBLEM.md', 'problem/SPEC.md', 'problem/SURVEY.md', 'problem/MATHLIB_MAP.md', 'record/STATE.md', 'record/AUTO_DECISIONS.md']
    .filter(function (p) { return !!byPath[p]; });

  const lastActivity = Math.max(meta.lastTs, state.mtime, calls.length ? calls[calls.length - 1].mtime : 0);
  const payload = {
    workspace: root.getName(),
    now: Date.now(),
    lastActivity: lastActivity || Date.now(),
    static: true,
    problem: firstHeading,
    problemText: problemText,
    state: state,
    calls: calls,
    rounds: rounds,
    ledger: ledger,
    deadEnds: deadEnds,
    queue: queue,
    reports: reports,
    literature: literature,
    final: finalFiles,
    graph: buildGraph(ledger, deadEnds, rounds, calls),
    attempts: [],
    topFiles: topFiles
  };

  const json = JSON.stringify(payload);
  if (json.length < 95000) {
    try { cache.put(STATE_CACHE_KEY, json, STATE_CACHE_SEC); } catch (_) {}
  }
  return payload;
}