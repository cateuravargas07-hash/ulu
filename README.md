# Ulu · descansa la vista

Ulu es un búho que vive en la bandeja de Windows y te avisa para descansar la vista con la regla
**20-20-20**: cada 20 minutos, mira algo a más de 6 metros durante 20 segundos.
Es la pauta habitual de los oftalmólogos; la evidencia es modesta, pero no cuesta nada.

Gratis, sin cuenta, sin anuncios y sin conexión a internet: todo se queda en tu PC.

**Web:** https://cateuravargas07-hash.github.io/ulu/ o https://ulu.surge.sh (con un descanso de prueba de 20 segundos)

## Instalar

1. Descarga **`Ulu-Setup.exe`** de la [última versión](../../releases/latest).
2. Ábrelo. Se instala solo para tu usuario, sin pedir permisos de administrador, y Ulu se abre al acabar.
3. Como el instalador no está firmado, Windows puede mostrar **«Windows protegió su PC»**: pulsa **Más información → Ejecutar de todas formas**.

Requisitos: Windows 10 u 11 de 64 bits. Para comprobar que la descarga está intacta, compara su huella con `SHA256SUMS.txt` de la misma versión:

```powershell
Get-FileHash .\Ulu-Setup.exe   # o .\Ulu-Portable.zip  (en Linux: sha256sum Ulu-Linux-x86_64.AppImage)
```

Para desinstalarla: Configuración → Aplicaciones → Ulu → Desinstalar. Tus ajustes se conservan en `%APPDATA%\Ulu`.

### Versión portable (si Windows bloquea el instalador)

Con **Smart App Control** activado, Windows puede bloquear el instalador porque no está firmado, y ahí no hay
botón de «ejecutar de todas formas». Para esos casos está **`Ulu-Portable.zip`**:

1. Descárgalo de la [última versión](../../releases/latest) y descomprímelo donde quieras tenerlo (por ejemplo, en Documentos).
2. Abre `Ulu.exe` de la carpeta `Ulu`. No se instala nada.

Pasa el filtro porque dentro solo hay archivos de Electron sin modificar, que Windows ya conoce (por eso `Ulu.exe`
lleva el icono de Electron; en la bandeja verás el búho). Para quitarla: desactiva «Iniciar con Windows» en
Ajustes, sal y borra la carpeta.

### Linux (beta)

1. Descarga **`Ulu-Linux-x86_64.AppImage`** de la [última versión](../../releases/latest).
2. Dale permiso de ejecución: clic derecho → Propiedades → «Permitir ejecutar como programa», o `chmod +x Ulu-Linux-x86_64.AppImage`.
3. Ábrelo. El búho aparece en la bandeja (la barra de arriba en la mayoría de escritorios).

Es beta porque solo se ha probado en Ubuntu dentro de WSL, no en un escritorio Linux completo. Diferencias con Windows:

- **No molestar** no existe en Linux (no hay una forma común de saber si estás en pantalla completa o en una llamada); el ajuste no aparece.
- **GNOME** (el escritorio de Ubuntu) no muestra iconos de bandeja sin la extensión
  [AppIndicator](https://extensions.gnome.org/extension/615/appindicator-support/) (Ubuntu ya la trae activada). En KDE, Xfce o Cinnamon funciona tal cual.
- Si tu sistema no tiene FUSE 2 (`libfuse2`), ábrelo con `./Ulu-Linux-x86_64.AppImage --appimage-extract-and-run`.
- **Abrir al iniciar sesión** crea `~/.config/autostart/ulu.desktop` apuntando al AppImage: si lo mueves de sitio, ábrelo una vez desde el nuevo.
- Con Wayland el panel puede salir centrado en vez de en la esquina: Wayland no deja a las apps elegir dónde poner sus ventanas.
- Ajustes y estadísticas en `~/.config/Ulu`.

Para Mac todavía no hay versión: sin firmar y notarizar con una cuenta de desarrollador de Apple (de pago), macOS no deja abrir la app sin pasos extra.

## Cómo funciona

- Vive en la bandeja (el búho azul). **Clic** en el búho abre o cierra el panel; **clic derecho** → **Salir** para cerrarla del todo.
- **Tamaño**: *Compacta* es un panel pegado al icono de la bandeja que se esconde al hacer clic fuera, como los de Windows. *Pantalla completa* ocupa el monitor. Se cambia en Ajustes o con el botón de las cuatro esquinas.
- **Ulu se va llenando** mientras se acerca el descanso: azul claro recién descansado, azul a media cuenta y, en el último tramo, lila y luego coral. En pausa se pone gris.
- **El aviso** empieza con 5 s de preparación. Durante el descanso, si el sonido está activado, no muestra cuenta atrás: puedes apartar la vista y un «ding» de tres notas te avisa al acabar. **+5 min** lo pospone y **Saltar** (o `Esc`) lo descarta; el primer segundo y medio ignora los clics, por si estabas haciendo clic justo cuando apareció.
- **No molestar** (activo por defecto): si estás con algo a pantalla completa (vídeo, juego, presentación) o con el micrófono en uso (una llamada), el aviso espera y vuelve a mirar cada minuto.
- **Recordar parpadear** (activo por defecto): cada 4 minutos Ulu parpadea dos veces en la bandeja.
- **Detectar si me voy**: 5 min sin tocar ratón ni teclado, o bloquear o suspender el PC, reinicia la cuenta.
- **La semana**: barritas de los últimos 7 días (azul = hechos, gris = saltados). Si en una semana saltas al menos el 40 % de 6 o más descansos, te propone un intervalo más largo; si dices que no, no insiste en 7 días.
- **Abrir con Windows** (activo por defecto) la arranca al iniciar sesión, oculta en la bandeja.

Los ajustes y las estadísticas (60 días) se guardan en `%APPDATA%\Ulu`. Si vienes de cuando la app se llamaba «Descansa la Vista», la primera vez copia tus ajustes y estadísticas de la carpeta antigua (que no se toca) y quita su arranque con Windows.

## Créditos

- [Electron](https://www.electronjs.org) (licencia MIT), que lleva dentro [Chromium](https://www.chromium.org) y [Node.js](https://nodejs.org). Sus licencias van en la carpeta de instalación: `LICENSE.electron.txt` y `LICENSES.chromium.html`.
- La fuente [Nunito](https://github.com/googlefonts/nunito), de The Nunito Project Authors (SIL Open Font License 1.1), vía [Fontsource](https://fontsource.org).
- El instalador lo construye [electron-builder](https://www.electron.build) con [NSIS](https://nsis.sourceforge.io).

## Desarrollo

```
npm install
npm start
```

- `npm test`: temporizador, ajustes, historial, sugerencias, «no molestar», migración y dibujo del búho.
- `VISTA_CAPTURA=<carpeta>`: recorre todas las pantallas con una semana de datos de ejemplo, guarda un PNG de cada una y se cierra (usa datos temporales y no toca el arranque con Windows). Con `VISTA_CAPTURA_SALTOS=1` los datos tienen muchos saltados, para ver la sugerencia.
- `npm run empaquetar`: pasa los tests, dibuja el icono (`build/icono.ico`) y deja en `release/` lo del sistema en el que lo ejecutas: en Windows el instalador `Ulu-Setup.exe` y la versión portable `Ulu-Portable.zip`; en Linux `Ulu-Linux-x86_64.AppImage`. Además, sus huellas `SHA256SUMS.txt` y las notas `NOTAS.md` (de `CHANGELOG.md`). El `.exe` es el de Electron sin tocar (sin asar ni edición de recursos) para que Smart App Control no lo bloquee.
- `npm run web`: la web de descarga en http://localhost:4321. Al subir cambios de `web/` a `main`, `.github/workflows/web.yml` la publica en GitHub Pages. La copia de Surge se actualiza a mano con `npm run web:surge`. Para enlazarla con las releases, pon el repositorio en `REPO` de `web/web.js`.
- Si lanzas Electron desde la terminal de VS Code, quita antes `ELECTRON_RUN_AS_NODE`, que la mete VS Code y hace que Electron arranque como Node.

### Publicar una versión

1. Sube `version` en `package.json` y añade su sección (`## 1.2.0`) en `CHANGELOG.md`.
2. Haz commit, crea la etiqueta y súbela:
   ```
   git tag v1.2.0
   git push origin main v1.2.0
   ```
3. GitHub Actions (`.github/workflows/publicar.yml`) pasa los tests, construye el instalador en Windows y construye en Windows y en Linux a la vez y crea la release con `Ulu-Setup.exe`, `Ulu-Portable.zip`, `Ulu-Linux-x86_64.AppImage`, `SHA256SUMS.txt` y las notas. Si falla cualquiera de los dos, no se publica nada. Si la etiqueta no coincide con `package.json`, falla sin publicar nada.
