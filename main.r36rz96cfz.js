// Hekatan Code web: el MISMO núcleo C# del escritorio (Nucleo/) compilado a WebAssembly + CodeMirror 6 (local, wwwroot/lib).
// Pantalla de conversión: pegar / abrir / arrastrar un script → detectar el lenguaje → elegir destino → copiar, descargar, ejecutar, comparar.
import { dotnet } from './_framework/dotnet.js';
import {
  EditorView, basicSetup, EditorState, Compartment, keymap, StreamLanguage, HighlightStyle, syntaxHighlighting, tags,
  javascript, python, cpp, rust, html, xml, fortran, commonLisp, octave, csharp
} from './lib/cm.js';

const $ = id => document.getElementById(id);
const leerLocal = k => { try { return localStorage.getItem(k); } catch { return null; } };
const guardarLocal = (k, v) => { try { localStorage.setItem(k, v); } catch { } };

// ---------- 1) núcleo .NET ----------
const { getAssemblyExports, getConfig, runMain } = await dotnet.create();
const W = (await getAssemblyExports(getConfig().mainAssemblyName)).HekatanMulti.Web;
runMain();
const LANGS = JSON.parse(W.Langs());
const INFO = Object.fromEntries(LANGS.map(l => [l.id, l]));
const SCRIPTS = Object.fromEntries(JSON.parse(W.Scripts()).map(l => [l.id, l]));
// el orden del selector: primero los lenguajes de programación, después las formas de la hoja
const PRIMERO = ['python', 'matlab', 'octave', 'js', 'ts', 'cpp', 'c', 'fortran', 'rust', 'lisp', 'math'];
const ORDEN = PRIMERO.filter(l => INFO[l]).concat(LANGS.map(l => l.id).filter(l => !PRIMERO.includes(l)));
const EXT = { python: 'py', matlab: 'm', octave: 'm', lab: 'm', js: 'js', ts: 'ts', cpp: 'cpp', c: 'c', fortran: 'f90', rust: 'rs', lisp: 'lisp', lispx: 'lsp', autolisp: 'lsp', math: 'math', html: 'html', xaml: 'xaml', cs: 'cs', calcpad: 'cpd', hlisp: 'hlisp', hpy: 'hpy', mathstudio: 'hms', s2k: 's2k', e2k: 'e2k' };
const DE_EXT = { py: 'python', m: 'matlab', js: 'js', mjs: 'js', ts: 'ts', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', c: 'c', h: 'c', f90: 'fortran', f95: 'fortran', f: 'fortran', for: 'fortran', rs: 'rust', lisp: 'lisp', lsp: 'lisp', cl: 'lisp', math: 'math', s2k: 's2k', e2k: 'e2k', cpd: 'calcpad', html: 'html', cs: 'cs' };

// ---------- 2) estado ----------
let de = 'auto', a = 'cpp', vista = 'render';          // al abrir: la hoja (o el script) DIBUJADA
let deReal = 'math';               // el lenguaje que de verdad se usa (el detectado si de = auto)
let ultimo = null;                 // última conversión {codigo, mate, avisos, ...}
let salidaNavegador = null;        // salida del último «Ejecutar» hecho en el navegador (para el renderizado)
const movil = () => matchMedia('(max-width: 800px)').matches;

// ---------- 3) editores ----------
function modo(l) {
  switch (l) {
    case 'js': return javascript();
    case 'ts': return javascript({ typescript: true });
    case 'python': case 'hpy': case 'openseespy': return python();
    case 'c': case 'cpp': return cpp();
    case 'rust': return rust();
    case 'html': return html();
    case 'xaml': return xml();
    case 'fortran': return StreamLanguage.define(fortran);
    case 'lisp': case 'lispx': case 'autolisp': case 'mathstudio': return StreamLanguage.define(commonLisp);
    case 'matlab': case 'octave': case 'lab': case 'hlisp': case 'math': return StreamLanguage.define(octave);
    case 'cs': return StreamLanguage.define(csharp);
    default: return [];
  }
}
const resaltado = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--cm-kw)' }, { tag: [tags.number, tags.bool], color: 'var(--cm-num)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--cm-str)' }, { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--cm-com)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--cm-fn)' },
  { tag: [tags.typeName, tags.className], color: 'var(--cm-tipo)' }, { tag: [tags.operator, tags.punctuation], color: 'var(--cm-op)' },
  { tag: [tags.meta, tags.processingInstruction], color: 'var(--cm-meta)' }, { tag: tags.tagName, color: 'var(--cm-kw)' }, { tag: tags.attributeName, color: 'var(--cm-fn)' },
]);
const tema = EditorView.theme({
  '&': { backgroundColor: 'var(--editor)', color: 'var(--texto)', height: '100%' },
  '.cm-content': { caretColor: 'var(--oro)' },
  '.cm-gutters': { backgroundColor: 'var(--editor)', color: 'var(--tenue)', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'rgba(230,196,99,.06)' }, '.cm-activeLineGutter': { backgroundColor: 'rgba(230,196,99,.1)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--sel) !important' },
  '.cm-cursor': { borderLeftColor: 'var(--oro)' },
});
const lengIzq = new Compartment(), lengDer = new Compartment();
let pegado = false;
const edIzq = new EditorView({
  parent: $('editor'),
  state: EditorState.create({
    doc: '', extensions: [basicSetup, tema, syntaxHighlighting(resaltado), lengIzq.of(modo('math')), EditorView.lineWrapping,
      keymap.of([{ key: 'Mod-Enter', run: () => { ejecutar(); return true; } }]),
      EditorView.domEventHandlers({ paste: () => { pegado = true; } }),
      EditorView.updateListener.of(u => { if (u.docChanged) { if (pegado) { pegado = false; alPegar(); } else programar(); } })]
  })
});
const edDer = new EditorView({
  parent: $('salida-cod'),
  state: EditorState.create({ doc: '', extensions: [basicSetup, tema, syntaxHighlighting(resaltado), lengDer.of(modo(a)), EditorState.readOnly.of(true), EditorView.editable.of(false)] })
});
const texto = () => edIzq.state.doc.toString();
function poner(view, t) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: t } }); }

// ---------- 4) selectores ----------
{
  const s = $('de'); const o = document.createElement('option'); o.value = 'auto'; o.textContent = '🔎 detectar solo'; s.appendChild(o);
}
for (const id of ['de', 'a']) {
  const s = $('de' === id ? 'de' : 'a');
  for (const l of ORDEN) { const o = document.createElement('option'); o.value = l; o.textContent = INFO[l].titulo + (SCRIPTS[l] ? '' : ' (hoja)'); s.appendChild(o); }
}
function titulo(l) { return INFO[l] ? INFO[l].titulo : l; }
function marcarSelectores() {
  $('de').value = de; $('a').value = a;
  $('tit-de').textContent = titulo(deReal);
  $('detectado').textContent = de === 'auto' ? 'detectado' : '';
  edIzq.dispatch({ effects: lengIzq.reconfigure(modo(deReal)) }); edDer.dispatch({ effects: lengDer.reconfigure(modo(a)) });
}
$('de').onchange = () => {                         // escribo en otro lenguaje: el texto se pasa a ese lenguaje (como los botones del escritorio)
  const nuevo = $('de').value;
  if (nuevo === 'auto') { de = 'auto'; convertir(); return; }
  if (nuevo !== deReal && texto().trim()) {
    const r = JSON.parse(W.Traducir(deReal, nuevo, texto()));
    de = nuevo; deReal = nuevo;
    if (!r.error) poner(edIzq, r.codigo); else aviso('No pude pasar el texto: ' + r.error);
  } else { de = nuevo; deReal = nuevo; }
  marcarSelectores(); convertir();
};
$('a').onchange = () => { a = $('a').value; salidaNavegador = null; ocultarResultado(); limpiarComparar(); marcarSelectores(); convertir(); };
$('cambiar').onclick = () => {
  if (!ultimo || ultimo.error) return;
  const cod = ultimo.codigo; const viejo = deReal;
  de = a; deReal = a; a = viejo; marcarSelectores(); poner(edIzq, cod); convertir();
};

// ---------- 5) conversión al escribir ----------
let tConv = null;
function programar() { clearTimeout(tConv); tConv = setTimeout(convertir, 300); }
function alPegar() {
  // pegar un script: se detecta su lenguaje; en el celular se pasa directo al resultado
  const t = texto(); const d = W.Detectar(t);
  if (de !== 'auto' && d !== 'math' && d !== deReal && SCRIPTS[d]) { de = 'auto'; aviso('Detecté ' + titulo(d) + ': lo leo como ' + titulo(d)); }
  convertir();
  if (movil()) verPanel('der');
}
function convertir() {
  clearTimeout(tConv);
  const t0 = performance.now();
  const t = texto();
  deReal = de === 'auto' ? W.Detectar(t) : de;
  if (a === deReal) {                               // mismo lenguaje: se ofrece el destino más útil
    a = deReal === 'python' ? 'matlab' : 'python';
  }
  marcarSelectores();
  const r = JSON.parse(W.Traducir(deReal, a, t));
  ultimo = r; salidaNavegador = null;
  pintarAvisos(r);
  if (r.error) estado(`<span class="mal">${esc(r.error)}</span>`);
  else {
    poner(edDer, r.codigo);
    const ms = Math.round(performance.now() - t0);
    const via = r.via === 'traductor' ? 'traductor de scripts' : r.via === 'hoja→MATLAB→traductor' ? 'hoja → MATLAB → traductor' : 'hoja';
    estado(r.modelo ? `modelo: ${esc(r.modelo)}${r.nota ? ' · ' + esc(r.nota) : ''} · ${ms} ms`
      : `${titulo(deReal)} → ${titulo(a)} · ${via}${r.via === 'hoja' ? ` · ${r.sentencias} sentencias, <span class="${r.noEntendidas ? 'mal' : ''}">${r.noEntendidas} sin entender</span>` : ''} · ${ms} ms`);
  }
  etiquetaEjecutar(); limpiarComparar();
  if (vista === 'render') pintarRender(); else if (vista === 'todas') pintarTodas();
  guardarLocal('hc.ultimo', JSON.stringify({ de, a, texto: t }));
}
function pintarAvisos(r) {
  const av = (r.avisos || []).filter(x => x);
  $('avisos').hidden = av.length === 0;
  $('avisos').innerHTML = av.map(x => `<div>${x.startsWith('⚠') ? '' : 'ℹ '}${esc(x)}</div>`).join('');
}
function estado(h) { $('estado').innerHTML = h; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- 6) vistas ----------
document.querySelectorAll('.vistas button').forEach(b => b.onclick = () => {
  vista = b.dataset.v;
  document.querySelectorAll('.vistas button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.vista').forEach(x => x.classList.toggle('on', x.id === 'v-' + vista));
  if (vista === 'render') pintarRender(); else if (vista === 'todas') pintarTodas(); else if (vista === 'comparar') comparar();
});
function pintarRender() {
  if (!ultimo || ultimo.error) return;
  let h;
  const ej = INFO[a].ejecuta;
  if (!ultimo.mate && !ultimo.modelo) {
    // un script: se lee al IR (camino inverso) y se dibuja con los valores del intérprete
    h = W.RenderScript(deReal, texto());
  }
  else if (ultimo.modelo || ej === 'nucleo') {
    h = W.Vista('render', a, ultimo.codigo, ultimo.mate || '');
    // si esa forma no corre aquí (C++/Fortran con ayudas de matrices), los valores los da el evaluador de la hoja
    if (!ultimo.modelo && ultimo.mate && h.includes('sin valor en esta forma'))
      h = W.Vista('render', 'math', ultimo.mate, ultimo.mate).replace('</div>', `</div><p style="font:12px Segoe UI;opacity:.6;margin:6px 10px">valores del evaluador de la hoja · el ${esc(titulo(a))} con ayudas de matrices se compila en Hekatan Code de escritorio</p>`);
  }
  else if (salidaNavegador != null) h = W.Render(a, ultimo.mate, salidaNavegador, true);
  else h = W.Vista('render', 'math', ultimo.mate, ultimo.mate)
    .replace('</div>', `</div><p style="font:12px Segoe UI;opacity:.6;margin:6px 10px">valores del evaluador de la hoja · ${esc(titulo(a))}: ${ej === 'navegador' ? 'pulsa ▶ Ejecutar para ver los de ESA forma' : 'solo conversión'}</p>`);
  $('render').srcdoc = h;
}
function pintarTodas() {
  const lista = JSON.parse(W.Todas(deReal, texto()));
  $('todas').innerHTML = lista.map(f => `<div class="forma" data-l="${f.lang}"><h3><span>${esc(f.titulo)}</span><small>ver ›</small></h3><pre>${esc(f.r.error ? '⚠ ' + f.r.error : f.r.codigo)}</pre></div>`).join('');
  $('todas').querySelectorAll('.forma h3').forEach(h => h.onclick = () => { a = h.parentElement.dataset.l; marcarSelectores(); convertir(); document.querySelector('.vistas button[data-v="texto"]').click(); });
}
function verPanel(p) {
  document.querySelectorAll('.pestanas-movil button').forEach(x => x.classList.toggle('on', x.dataset.p === p));
  $('panel-izq').classList.toggle('on', p === 'izq'); $('panel-der').classList.toggle('on', p === 'der');
}

// ---------- 7) ejecutar (en el navegador) ----------
/** Cómo se ejecuta un lenguaje aquí: navegador (JS/TS/Python/HTML), núcleo (hoja, LISP simple) o el intérprete del IR (scripts). */
function como(l) {
  if (l === 'js' || l === 'ts' || l === 'python' || l === 'html') return 'navegador';
  if (SCRIPTS[l] && SCRIPTS[l].lee) return 'interprete';
  return INFO[l] ? INFO[l].ejecuta : 'no';
}
function etiquetaEjecutar() {
  const ej = ultimo && ultimo.modelo ? (a === 's2k' || a === 'e2k' ? 'nucleo' : 'no') : como(a);
  const txt = { nucleo: 'se ejecuta aquí (intérprete Hekatan en C#)', navegador: 'se ejecuta en el navegador', interprete: 'se ejecuta con el intérprete de Hekatan Code (no es el compilador real)', no: 'solo conversión (ejecuta en Hekatan Code de escritorio)' }[ej];
  $('etiqueta').textContent = txt; $('ejecutar').disabled = ej === 'no';
}
function mostrar(motor, txt, err) {
  $('resultado').hidden = false; $('rmotor').textContent = motor; $('rhtml').hidden = true;
  $('rtexto').hidden = false; $('rtexto').textContent = txt; $('rtexto').classList.toggle('err', !!err);
}
function ocultarResultado() { $('resultado').hidden = true; }
$('rcerrar').onclick = ocultarResultado;

function enWorker(codigoWorker, mensaje, ms) {
  return new Promise(res => {
    const url = URL.createObjectURL(new Blob([codigoWorker], { type: 'text/javascript' }));
    const w = new Worker(url); URL.revokeObjectURL(url);
    const t = setTimeout(() => { w.terminate(); res({ ok: false, out: '', err: `se cortó a los ${ms / 1000} s (¿bucle sin fin?)` }); }, ms);
    w.onmessage = e => { clearTimeout(t); w.terminate(); res(e.data); };
    w.onerror = e => { clearTimeout(t); w.terminate(); res({ ok: false, out: '', err: e.message }); };
    w.postMessage(mensaje);
  });
}
const WORKER_JS = `self.onmessage = e => {
  const out = []; const fmt = x => typeof x === 'object' ? JSON.stringify(x) : String(x);
  const log = (...a) => out.push(a.map(fmt).join(' '));
  const consola = { log, info: log, warn: log, error: log };
  try { new Function('console', e.data)(consola); self.postMessage({ ok: true, out: out.join('\\n') }); }
  catch (err) { self.postMessage({ ok: false, out: out.join('\\n'), err: String(err) }); }
};`;
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const WORKER_PY = `importScripts('${PYODIDE}pyodide.js');
let py = null;
self.onmessage = async e => {
  try {
    if (!py) py = await loadPyodide({ indexURL: '${PYODIDE}' });
    const out = []; py.setStdout({ batched: s => out.push(s) }); py.setStderr({ batched: s => out.push(s) });
    await py.loadPackagesFromImports(e.data);
    await py.runPythonAsync(e.data);
    self.postMessage({ ok: true, out: out.join('\\n') });
  } catch (err) { self.postMessage({ ok: false, out: '', err: String(err) }); }
};`;
let sucrase = null;

/** Corre un programa en el navegador: {ok, out, err, motor}. */
async function correr(l, cod, avance) {
  const t0 = performance.now(); const ms = () => Math.round(performance.now() - t0) + ' ms';
  if (l === 'js' || l === 'ts' || l === 'python') cod = W.Expandir(l, cod);     // from hekatan import… → las ayudas
  if (l === 'js' || l === 'ts') {
    let js = cod;
    if (l === 'ts') { avance && avance('cargando sucrase (quita los tipos)…'); sucrase ??= await import('./lib/sucrase.js'); js = sucrase.transform(cod, { transforms: ['typescript'] }).code; }
    const r = await enWorker(WORKER_JS, js, 15000);
    return { ok: r.ok, out: r.out, err: r.err, motor: `${titulo(l)} · Web Worker del navegador · ${ms()}` };
  }
  if (l === 'python') {
    avance && avance('cargando Pyodide (Python en WebAssembly, ~10 MB la primera vez; con numpy algo más)…');
    const r = await enWorker(WORKER_PY, cod, 180000);
    return { ok: r.ok, out: r.out, err: r.err, motor: `Python · Pyodide en el navegador · ${ms()}` };
  }
  if (SCRIPTS[l] && SCRIPTS[l].lee) {
    const r = JSON.parse(W.Interpretar(l, cod));
    if (!r.error) return { ok: true, out: r.texto, motor: `${titulo(l)} · ${r.motor} · ${ms()}` };
    if (INFO[l] && INFO[l].ejecuta !== 'nucleo') return { ok: false, out: '', err: r.error, motor: titulo(l) };
  }
  if (INFO[l] && INFO[l].ejecuta === 'nucleo') {
    const r = JSON.parse(W.Ejecutar(l, cod));
    if (r.html == null) return { ok: false, out: '', err: 'Este programa usa funciones auxiliares de matrices: el intérprete del navegador no lo corre. Se ejecuta compilado en Hekatan Code de escritorio.', motor: titulo(l) };
    return { ok: true, out: r.texto, motor: `${titulo(l)} · ${r.motor} · ${ms()}` };
  }
  return { ok: false, out: '', err: 'esta forma no se ejecuta en el navegador', motor: titulo(l) };
}

async function ejecutar() {
  if (!ultimo || ultimo.error || $('ejecutar').disabled) return;
  const l = a, cod = ultimo.codigo;
  if (l === 'html') {
    $('resultado').hidden = false; $('rmotor').textContent = 'HTML · página aislada (sandbox)';
    $('rtexto').hidden = true; $('rhtml').hidden = false; $('rhtml').srcdoc = cod; return;
  }
  $('ejecutar').disabled = true;
  try {
    const r = await correr(l, cod, t => mostrar(titulo(l), t));
    mostrar(r.motor, (r.out || '') + (r.err ? '\n' + r.err : ''), !r.ok);
    if (r.ok) salidaNavegador = r.out;
  } finally { $('ejecutar').disabled = false; etiquetaEjecutar(); }
  if (vista === 'render') pintarRender();
}
$('ejecutar').onclick = ejecutar;

// ---------- 8) comparar: el original y el convertido, número por número ----------
const NUM = /(?<![\w.])[-+]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][-+]?\d+)?(?![\w.])/g;
const numeros = t => (String(t).match(NUM) || []).map(x => parseFloat(x.replace(/[dD]/, 'e'))).filter(x => !isNaN(x));
function limpiarComparar() {
  $('veredicto').className = 'veredicto'; $('veredicto').textContent = 'Pulsa «Ejecutar los dos y comparar».';
  $('c-de').textContent = ''; $('c-a').textContent = '';
  $('c-tit-de').textContent = 'original · ' + titulo(deReal); $('c-tit-a').textContent = 'convertido · ' + titulo(a);
  const se = como(deReal) !== 'no' && como(a) !== 'no';
  $('comparar').disabled = !se || !ultimo || !!ultimo.error;
  $('etiqueta-c').textContent = se ? '' : 'uno de los dos no se ejecuta en el navegador';
}
let comparando = false;
async function comparar() {
  if (comparando || !ultimo || ultimo.error || $('comparar').disabled) return;
  comparando = true; $('comparar').disabled = true;
  const v = $('veredicto'); v.className = 'veredicto'; v.textContent = 'ejecutando el original…';
  try {
    const r1 = await correr(deReal, texto(), t => v.textContent = t);
    $('c-de').textContent = (r1.out || '') + (r1.err ? '\n' + r1.err : ''); $('c-tit-de').textContent = 'original · ' + r1.motor;
    v.textContent = 'ejecutando el convertido…';
    const r2 = await correr(a, ultimo.codigo, t => v.textContent = t);
    $('c-a').textContent = (r2.out || '') + (r2.err ? '\n' + r2.err : ''); $('c-tit-a').textContent = 'convertido · ' + r2.motor;
    if (!r1.ok || !r2.ok) { v.className = 'veredicto mal'; v.textContent = '✗ ' + (!r1.ok ? 'el original' : 'el convertido') + ' no corrió: ' + ((!r1.ok ? r1.err : r2.err) || ''); return; }
    const n1 = numeros(r1.out), n2 = numeros(r2.out);
    if (n1.length === 0) { v.className = 'veredicto'; v.textContent = 'el original no imprime números: compara el texto a ojo'; return; }
    if (n1.length !== n2.length) { v.className = 'veredicto mal'; v.textContent = `✗ el original imprime ${n1.length} números y el convertido ${n2.length}`; return; }
    let peor = 0, k = -1;
    for (let i = 0; i < n1.length; i++) { const d = Math.abs(n1[i] - n2[i]) / Math.max(1, Math.abs(n1[i]), Math.abs(n2[i])); if (d > peor) { peor = d; k = i; } }
    if (peor <= 1e-10) { v.className = 'veredicto bien'; v.textContent = `✓ los ${n1.length} números son iguales (diferencia relativa máxima ${peor.toExponential(1)})`; }
    else { v.className = 'veredicto mal'; v.textContent = `✗ el número ${k + 1} difiere: ${n1[k]} ≠ ${n2[k]} (relativa ${peor.toExponential(1)})`; }
  } finally { comparando = false; $('comparar').disabled = false; }
}
$('comparar').onclick = comparar;

// ---------- 9) copiar, descargar, abrir, arrastrar ----------
$('copiar').onclick = async () => {
  if (!ultimo || ultimo.error) return;
  try { await navigator.clipboard.writeText(ultimo.codigo); aviso('Código copiado'); }
  catch { const t = document.createElement('textarea'); t.value = ultimo.codigo; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); aviso('Código copiado'); }
};
$('descargar').onclick = () => {
  if (!ultimo || ultimo.error) return;
  const nombre = (leerLocal('hc.nombre') || 'hekatan') + '.' + (EXT[a] || 'txt');
  const b = new Blob([ultimo.codigo], { type: 'text/plain;charset=utf-8' });
  const u = URL.createObjectURL(b); const e = document.createElement('a'); e.href = u; e.download = nombre; document.body.appendChild(e); e.click(); e.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000); aviso('Descargado: ' + nombre);
};
$('abrir').onclick = () => $('archivo').click();
$('archivo').onchange = () => { const f = $('archivo').files[0]; if (f) abrirArchivo(f); $('archivo').value = ''; };
async function abrirArchivo(f) {
  const t = await f.text();
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  guardarLocal('hc.nombre', f.name.replace(/\.[^.]+$/, ''));
  const porExt = DE_EXT[ext];
  // .m puede ser MATLAB u Octave; el resto: la extensión manda, y si no la conozco, el contenido
  if (porExt && INFO[porExt]) { de = porExt; } else de = 'auto';
  poner(edIzq, t); convertir();
  aviso(`Abrí ${f.name} como ${titulo(deReal)}`);
  if (movil()) verPanel('der');
}
const zona = $('panel-izq');
zona.addEventListener('dragover', e => { e.preventDefault(); $('soltar').hidden = false; });
zona.addEventListener('dragleave', e => { if (!zona.contains(e.relatedTarget)) $('soltar').hidden = true; });
zona.addEventListener('drop', e => { e.preventDefault(); $('soltar').hidden = true; const f = e.dataTransfer.files[0]; if (f) abrirArchivo(f); });

// ---------- 10) compartir (#lz=) ----------
async function comprimir(t) {
  const s = new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const b = new Uint8Array(await new Response(s).arrayBuffer()); let bin = '';
  for (const x of b) bin += String.fromCharCode(x);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function descomprimir(c) {
  const bin = atob(c.replace(/-/g, '+').replace(/_/g, '/'));
  const s = new Blob([Uint8Array.from(bin, ch => ch.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(s).text();
}
$('compartir').onclick = async () => {
  const lz = await comprimir(JSON.stringify({ de, a, texto: texto() }));
  const url = location.origin + location.pathname + '#lz=' + lz;
  history.replaceState(null, '', '#lz=' + lz);
  try { await navigator.clipboard.writeText(url); aviso('Enlace copiado: quien lo abra ve este texto.'); }
  catch { if (navigator.share) navigator.share({ title: 'Hekatan Code', url }).catch(() => { }); else prompt('Copia el enlace:', url); }
};
function aviso(t) { const d = $('aviso'); d.textContent = t; d.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => d.hidden = true, 3500); }

// ---------- 11) ejemplos, tema, celular ----------
let EJEMPLOS = [];
try { EJEMPLOS = await (await fetch('ejemplos.json')).json(); } catch { }
{
  const grupos = {};
  for (const [i, e] of EJEMPLOS.entries()) {
    const g = SCRIPTS[e.de] && e.de !== 'math' ? 'Scripts (convertir entre lenguajes)' : 'Hojas de Hekatan';
    (grupos[g] ??= document.createElement('optgroup')).label = g;
    const o = document.createElement('option'); o.value = i; o.textContent = e.nombre; grupos[g].appendChild(o);
  }
  for (const g of ['Scripts (convertir entre lenguajes)', 'Hojas de Hekatan']) if (grupos[g]) $('ejemplos').appendChild(grupos[g]);
}
$('ejemplos').onchange = () => {
  const e = EJEMPLOS[$('ejemplos').value]; if (!e) return;
  ocultarResultado(); de = e.de; deReal = e.de; if (e.a) a = e.a; marcarSelectores(); poner(edIzq, e.texto); convertir(); $('ejemplos').value = '';
  if (movil()) verPanel('der');
};

function aplicarTema(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
aplicarTema(leerLocal('hc.tema'));
$('tema').onclick = () => {
  const oscuro = (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')) === 'dark';
  const t = oscuro ? 'light' : 'dark'; aplicarTema(t); guardarLocal('hc.tema', t);
};
document.querySelectorAll('.pestanas-movil button').forEach(b => b.onclick = () => verPanel(b.dataset.p));

// ---------- 12) arranque: enlace #lz=, lo último, o el primer ejemplo ----------
let inicial = null;
if (location.hash.startsWith('#lz=')) { try { inicial = JSON.parse(await descomprimir(location.hash.slice(4))); } catch { aviso('El enlace está dañado.'); } }
if (!inicial) { try { inicial = JSON.parse(leerLocal('hc.ultimo')); } catch { } }
// si lo guardado es un ejemplo de script sin tocar, se abre la hoja de ejemplo renderizada (lo esencial de Hekatan Code)
if (inicial && !location.hash && EJEMPLOS.some(x => x.script && x.texto === inicial.texto)) inicial = null;
if (!inicial || typeof inicial.texto !== 'string') {
  const e = EJEMPLOS.find(x => x.de === 'math' && !x.script) || EJEMPLOS[0];      // como antes: una hoja de Hekatan, renderizada
  inicial = e ? { de: e.de, a: e.a || 'cpp', texto: e.texto } : { de: 'auto', a: 'cpp', texto: 'a = 3\nb = 4\nc = sqrt(a^2 + b^2)' };
}
if (inicial.de === 'auto' || INFO[inicial.de]) de = inicial.de; if (INFO[inicial.a]) a = inicial.a;
deReal = de === 'auto' ? 'math' : de;
marcarSelectores(); poner(edIzq, inicial.texto); convertir();
document.querySelector(`.vistas button[data-v="${vista}"]`).click();
if (!movil()) verPanel('der'), $('panel-izq').classList.add('on');
$('carga').remove();

// para pruebas automáticas (Chrome headless): las mismas funciones que la pantalla
window.hekatan = {
  convertir: (d, b, t) => JSON.parse(W.Convertir(d, b, t)), traducir: (d, b, t) => JSON.parse(W.Traducir(d, b, t)),
  detectar: t => W.Detectar(t), interpretar: (l, c) => JSON.parse(W.Interpretar(l, c)),
  ejecutarNucleo: (l, c) => JSON.parse(W.Ejecutar(l, c)),
  todas: (d, t) => JSON.parse(W.Todas(d, t)), langs: LANGS,
  fijar: (d, b, t) => { de = d; deReal = d === 'auto' ? deReal : d; a = b; ocultarResultado(); marcarSelectores(); poner(edIzq, t); convertir(); }, ejecutar, comparar, ultimo: () => ultimo,
  resultado: () => $('rtexto').textContent, veredicto: () => $('veredicto').textContent,
};
