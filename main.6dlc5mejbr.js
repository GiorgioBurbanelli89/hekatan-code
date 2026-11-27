// Hekatan Code web: el MISMO núcleo C# del escritorio (Nucleo/) compilado a WebAssembly + CodeMirror 6 (local, wwwroot/lib).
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
const FORMAS21 = LANGS.filter(l => l.id !== 's2k' && l.id !== 'e2k');

// ---------- 2) estado ----------
let de = 'math', a = 'cpp', vista = 'texto';
let ultimo = null;                 // última conversión {codigo, mate, ...}
let salidaNavegador = null;        // salida del último «Ejecutar» hecho en el navegador (para el renderizado)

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
const edIzq = new EditorView({
  parent: $('editor'),
  state: EditorState.create({
    doc: '', extensions: [basicSetup, tema, syntaxHighlighting(resaltado), lengIzq.of(modo(de)), EditorView.lineWrapping,
      keymap.of([{ key: 'Mod-Enter', run: () => { ejecutar(); return true; } }]),
      EditorView.updateListener.of(u => { if (u.docChanged) programar(); })]
  })
});
const edDer = new EditorView({
  parent: $('salida-cod'),
  state: EditorState.create({ doc: '', extensions: [basicSetup, tema, syntaxHighlighting(resaltado), lengDer.of(modo(a)), EditorState.readOnly.of(true), EditorView.editable.of(false)] })
});
const texto = () => edIzq.state.doc.toString();
function poner(view, t) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: t } }); }

// ---------- 4) selectores ----------
for (const id of ['de', 'a']) {
  const s = $(id);
  for (const l of LANGS) { const o = document.createElement('option'); o.value = l.id; o.textContent = l.titulo; s.appendChild(o); }
}
function marcarSelectores() {
  $('de').value = de; $('a').value = a; $('tit-de').textContent = INFO[de].titulo;
  edIzq.dispatch({ effects: lengIzq.reconfigure(modo(de)) }); edDer.dispatch({ effects: lengDer.reconfigure(modo(a)) });
}
$('de').onchange = () => {                         // escribo en otro lenguaje: el texto se pasa a ese lenguaje (como los botones del escritorio)
  const nuevo = $('de').value, r = JSON.parse(W.Convertir(de, nuevo, texto()));
  de = nuevo; marcarSelectores();
  if (!r.error) { poner(edIzq, r.codigo); } else aviso('No pude pasar el texto: ' + r.error);
  convertir();
};
$('a').onchange = () => { a = $('a').value; marcarSelectores(); salidaNavegador = null; ocultarResultado(); convertir(); };
$('cambiar').onclick = () => {
  if (!ultimo || ultimo.error) return;
  const cod = ultimo.codigo; [de, a] = [a, de]; marcarSelectores(); poner(edIzq, cod); convertir();
};

// ---------- 5) conversión al escribir ----------
let tConv = null;
function programar() { clearTimeout(tConv); tConv = setTimeout(convertir, 300); }
function convertir() {
  clearTimeout(tConv);
  const t0 = performance.now();
  const r = JSON.parse(W.Convertir(de, a, texto()));
  ultimo = r; salidaNavegador = null;
  if (r.error) estado(`<span class="mal">${esc(r.error)}</span>`);
  else {
    poner(edDer, r.codigo);
    const ms = Math.round(performance.now() - t0);
    estado(r.modelo ? `modelo: ${esc(r.modelo)}${r.nota ? ' · ' + esc(r.nota) : ''} · ${ms} ms`
      : `${r.sentencias} sentencias, <span class="${r.noEntendidas ? 'mal' : ''}">${r.noEntendidas} sin entender</span> · ${INFO[de].titulo} → ${INFO[a].titulo} · ${ms} ms`);
  }
  etiquetaEjecutar();
  if (vista === 'render') pintarRender(); else if (vista === 'todas') pintarTodas();
  guardarLocal('hc.ultimo', JSON.stringify({ de, a, texto: texto() }));
}
function estado(h) { $('estado').innerHTML = h; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- 6) vistas ----------
document.querySelectorAll('.vistas button').forEach(b => b.onclick = () => {
  vista = b.dataset.v;
  document.querySelectorAll('.vistas button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.vista').forEach(x => x.classList.toggle('on', x.id === 'v-' + vista));
  if (vista === 'render') pintarRender(); else if (vista === 'todas') pintarTodas();
});
function pintarRender() {
  if (!ultimo || ultimo.error) return;
  let h;
  const ej = INFO[a].ejecuta;
  if (ultimo.modelo || ej === 'nucleo') h = W.Vista('render', a, ultimo.codigo, ultimo.mate || '');
  else if (salidaNavegador != null) h = W.Render(a, ultimo.mate, salidaNavegador, true);
  else h = W.Vista('render', 'math', ultimo.mate, ultimo.mate)
    .replace('</div>', `</div><p style="font:12px Segoe UI;opacity:.6;margin:6px 10px">valores del evaluador de la hoja · ${esc(INFO[a].titulo)}: ${ej === 'navegador' ? 'pulsa ▶ Ejecutar para ver los de ESA forma' : 'solo conversión'}</p>`);
  $('render').srcdoc = h;
}
function pintarTodas() {
  const lista = JSON.parse(W.Todas(de, texto()));
  $('todas').innerHTML = lista.map(f => `<div class="forma" data-l="${f.lang}"><h3><span>${esc(f.titulo)}</span><small>${INFO[f.lang].ejecuta === 'no' ? 'solo conversión' : 'se ejecuta aquí'} · ver ›</small></h3><pre>${esc(f.r.error ? '⚠ ' + f.r.error : f.r.codigo)}</pre></div>`).join('');
  $('todas').querySelectorAll('.forma h3').forEach(h => h.onclick = () => { a = h.parentElement.dataset.l; marcarSelectores(); convertir(); document.querySelector('.vistas button[data-v="texto"]').click(); });
}

// ---------- 7) ejecutar ----------
function etiquetaEjecutar() {
  const ej = ultimo && ultimo.modelo ? (a === 's2k' || a === 'e2k' ? 'nucleo' : 'no') : INFO[a].ejecuta;
  const txt = { nucleo: 'se ejecuta aquí (intérprete Hekatan en C#)', navegador: 'se ejecuta en el navegador', no: 'solo conversión (ejecuta en Hekatan Code de escritorio)' }[ej];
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

async function ejecutar() {
  if (!ultimo || ultimo.error || $('ejecutar').disabled) return;
  const l = ultimo.modelo && (a === 's2k' || a === 'e2k') ? a : a;
  const cod = (l === 'js' || l === 'ts' || l === 'python') && W.Expandir ? W.Expandir(l, ultimo.codigo) : ultimo.codigo;   // from hekatan import… → las ayudas
  const ej = INFO[l].ejecuta;
  if (l === 'html') {
    $('resultado').hidden = false; $('rmotor').textContent = 'HTML · página aislada (sandbox)';
    $('rtexto').hidden = true; $('rhtml').hidden = false; $('rhtml').srcdoc = cod; return;
  }
  $('ejecutar').disabled = true; const t0 = performance.now();
  try {
    if (ej === 'nucleo') {
      const r = JSON.parse(W.Ejecutar(l, cod));
      if (r.html == null) mostrar(INFO[l].titulo, 'Este programa usa funciones auxiliares de matrices: el intérprete del navegador no lo corre.\nSe ejecuta compilado en Hekatan Code de escritorio (g++/gfortran).', true);
      else { mostrar(`${INFO[l].titulo} · ${r.motor} · ${Math.round(performance.now() - t0)} ms`, r.texto); salidaNavegador = r.texto; }
    } else if (l === 'js' || l === 'ts') {
      let js = cod;
      if (l === 'ts') { mostrar('TypeScript', 'cargando sucrase (quita los tipos)…'); sucrase ??= await import('./lib/sucrase.js'); js = sucrase.transform(cod, { transforms: ['typescript'] }).code; }
      const r = await enWorker(WORKER_JS, js, 10000);
      mostrar(`${INFO[l].titulo} · Web Worker del navegador · ${Math.round(performance.now() - t0)} ms`, r.out + (r.err ? '\n' + r.err : ''), !r.ok);
      if (r.ok) salidaNavegador = r.out;
    } else if (l === 'python') {
      mostrar('Python', 'cargando Pyodide (Python en WebAssembly, ~10 MB la primera vez)…');
      const r = await enWorker(WORKER_PY, cod, 120000);
      mostrar(`Python · Pyodide en el navegador · ${Math.round(performance.now() - t0)} ms`, r.out + (r.err ? '\n' + r.err : ''), !r.ok);
      if (r.ok) salidaNavegador = r.out;
    }
  } finally { $('ejecutar').disabled = false; etiquetaEjecutar(); }
  if (vista === 'render') pintarRender();
}
$('ejecutar').onclick = ejecutar;

// ---------- 8) compartir (#lz=) ----------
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
  try { await navigator.clipboard.writeText(url); aviso('Enlace copiado: quien lo abra ve esta hoja.'); }
  catch { if (navigator.share) navigator.share({ title: 'Hekatan Code', url }).catch(() => { }); else prompt('Copia el enlace:', url); }
};
function aviso(t) { const d = $('aviso'); d.textContent = t; d.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => d.hidden = true, 3500); }

// ---------- 9) ejemplos, tema, celular ----------
let EJEMPLOS = [];
try { EJEMPLOS = await (await fetch('ejemplos.json')).json(); } catch { }
for (const [i, e] of EJEMPLOS.entries()) { const o = document.createElement('option'); o.value = i; o.textContent = e.nombre; $('ejemplos').appendChild(o); }
$('ejemplos').onchange = () => { const e = EJEMPLOS[$('ejemplos').value]; if (!e) return; ocultarResultado(); de = e.de; if (e.a) a = e.a; marcarSelectores(); poner(edIzq, e.texto); convertir(); $('ejemplos').value = ''; };

function aplicarTema(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
aplicarTema(leerLocal('hc.tema'));
$('tema').onclick = () => {
  const oscuro = (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')) === 'dark';
  const t = oscuro ? 'light' : 'dark'; aplicarTema(t); guardarLocal('hc.tema', t);
};
document.querySelectorAll('.pestanas-movil button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.pestanas-movil button').forEach(x => x.classList.toggle('on', x === b));
  $('panel-izq').classList.toggle('on', b.dataset.p === 'izq'); $('panel-der').classList.toggle('on', b.dataset.p === 'der');
});

// ---------- 10) arranque: enlace #lz=, lo último, o el primer ejemplo ----------
let inicial = null;
if (location.hash.startsWith('#lz=')) { try { inicial = JSON.parse(await descomprimir(location.hash.slice(4))); } catch { aviso('El enlace está dañado.'); } }
if (!inicial) { try { inicial = JSON.parse(leerLocal('hc.ultimo')); } catch { } }
if (!inicial || typeof inicial.texto !== 'string') inicial = EJEMPLOS[0] ? { de: EJEMPLOS[0].de, a: EJEMPLOS[0].a || 'cpp', texto: EJEMPLOS[0].texto } : { de: 'math', a: 'cpp', texto: 'a = 3\nb = 4\nc = sqrt(a^2 + b^2)' };
if (INFO[inicial.de]) de = inicial.de; if (INFO[inicial.a]) a = inicial.a;
marcarSelectores(); poner(edIzq, inicial.texto); convertir();
$('carga').remove();

// para pruebas automáticas (Chrome headless): las mismas funciones que la pantalla
window.hekatan = {
  convertir: (d, b, t) => JSON.parse(W.Convertir(d, b, t)), ejecutarNucleo: (l, c) => JSON.parse(W.Ejecutar(l, c)),
  todas: (d, t) => JSON.parse(W.Todas(d, t)), langs: LANGS,
  fijar: (d, b, t) => { de = d; a = b; ocultarResultado(); marcarSelectores(); poner(edIzq, t); convertir(); }, ejecutar, ultimo: () => ultimo,
  resultado: () => $('rtexto').textContent,
};
