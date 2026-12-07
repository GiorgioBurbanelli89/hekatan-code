# Hekatan Code (web)

[![Demo en vivo](https://img.shields.io/badge/%E2%96%B6%20demo-en%20vivo-2ea44f)](https://giorgioburbanelli89.github.io/hekatan-code/)

**Pega un script o una hoja de cálculo y léelo en otro lenguaje: Python, MATLAB, C++, Fortran, Rust, LISP, Calcpad… — y ejecuta los dos para comparar.**

### ▶ Pruébalo ya · Try it now
**https://giorgioburbanelli89.github.io/hekatan-code/** — el núcleo C# corre en tu navegador (WebAssembly). Estado: beta.

![Python → C++: viga simplemente apoyada, con la hoja renderizada](docs/img/python_a_cpp.png)

---

## Español

### Qué hace
- **Convierte entre 23 formas**: Python, MATLAB, Octave, JavaScript, TypeScript, C++, C, Fortran, Rust, LISP, matemática (hoja), LISP simple, HTML, Hekatan Lab, Calcpad, Hekatan LISP, Hekatan Py, C#, XAML, AutoLISP, script de Math Studio y modelos **s2k (SAP2000)** y **e2k (ETABS)**.
- **Detecta solo** el lenguaje de entrada.
- **Vistas**: Renderizado (la hoja como matemática), Código, Comparar y Todas.
- **⇆ Ejecutar los dos y comparar**: corre el original y la conversión y pone los resultados lado a lado.
- **Se ejecutan en el navegador**: matemática y LISP simple, C++ y Fortran (intérpretes Hekatan), JavaScript y TypeScript, Python (Pyodide) y HTML. Las demás formas se convierten y se ejecutan en Hekatan Code de escritorio.

### Ejemplos (menú *Ejemplos…*, 23 en total)
- Python → C++: viga simplemente apoyada (funciones, `for`, `if`, f-strings)
- MATLAB → Python: rigidez K de un cuadrilátero Q4 (Gauss 2×2, Bᵀ·D·B)
- Python (numpy) → Rust: armadura de 3 barras (ensamblaje + solución)
- Hoja → C++: K de placa DKQ 12×12 (Batoz-Tahar)
- Voladizo de SAP2000 (s2k) → Python

### Cómo se verifica
La conversión usa el **mismo núcleo C#** de Hekatan Code de escritorio compilado a WebAssembly; el botón *Ejecutar los dos y comparar* muestra el resultado del original y de la conversión juntos para revisarlos.

---

## English

**Paste a script or a worksheet and read it in another language — Python, MATLAB, C++, Fortran, Rust, LISP, Calcpad… — then run both and compare.**

**▶ Try it now:** https://giorgioburbanelli89.github.io/hekatan-code/ (beta)

- Converts between 23 forms, including SAP2000 `.s2k` and ETABS `.e2k` models; auto-detects the input language.
- Views: rendered math, code, side-by-side compare.
- Runs in the browser: math and simple LISP, C++ and Fortran (Hekatan interpreters), JavaScript/TypeScript, Python (Pyodide), HTML. Other forms are converted and run in the desktop version.
- 23 built-in examples (*Ejemplos…* menu). Interface in Spanish.

---

## Familia Hekatan · Hekatan family
| Programa | Para qué · What for | Abrir |
|---|---|---|
| **Hekatan Struct** | Estructuras FEM · structural FEM | [web](https://giorgioburbanelli89.github.io/hekatan-struct-lineal/workspace/) |
| **Hekatan Geotechnic** | Taludes y muros (GeoFEM) · slopes & walls | [web](https://giorgioburbanelli89.github.io/hekatan-geotechnic/) |
| **Hekatan CAE (demos)** | Conexiones y piezas, resultados ya calculados · connections, precomputed results | [web](https://giorgioburbanelli89.github.io/hekatan-cae-demos/) |
| **Hekatan LISP** | Hojas de cálculo simbólicas · symbolic worksheets | [web](https://giorgioburbanelli89.github.io/hekatan-lisp/) |
| **Hekatan Math Studio** | Ecuaciones por nodos, simbólico, CAD · node-based equations | [web](https://giorgioburbanelli89.github.io/hekatan-mathstudio-web/) |
| **Hekatan Lab** | MATLAB `.m` → reporte · MATLAB `.m` → report | [web](https://giorgioburbanelli89.github.io/hekatan-lab/) · [Windows](https://github.com/GiorgioBurbanelli89/hekatan-lab/releases/latest) |
| **Hekatan Code** | Una hoja en 20+ lenguajes · one sheet, 20+ languages | [web](https://giorgioburbanelli89.github.io/hekatan-code/) |
| **Hekatan Modelos** | Formatos de archivo para escribir modelos (también con IA) · file formats | [repo](https://github.com/GiorgioBurbanelli89/hekatan-modelos) |

## Canales · Channels
[YouTube @hekatanengineers](https://www.youtube.com/@hekatanengineers) ·
[Telegram Hekatan Struct](https://t.me/+O8LNWA-kfuszZmI5) ·
[Telegram Hekatan Engineers](https://t.me/+q4ncaHE85t43Yjgx) ·
[LinkedIn — Jorge Burbano](https://www.linkedin.com/in/jorge-burbano-037444113/) ·
[TikTok @hekatan.engineers](https://www.tiktok.com/@hekatan.engineers)

## Licencia · License
Sin licencia declarada por ahora · No license file yet.

> Esta rama `main` solo tiene este texto; el sitio está en la rama `gh-pages`.
